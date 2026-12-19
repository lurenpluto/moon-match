"use strict"

const MoonMailbox = ((Sync, Post) => {
  const lifetime = 7 * 86400000
  const userName = (s) => typeof s === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/.test(s)
  const identifier = () => crypto.randomUUID().replaceAll("-", "")
  const prefixOf = (to, id) => "letters/" + to + "/" + id + "/"
  function prefixFor(entry) {
    const id = entry.key.split("/")[2]
    if (!userName(entry.from) || !userName(entry.to) || !/^[a-f0-9]{32}$/.test(id)) return null
    const prefix = prefixOf(entry.to, id)
    return entry.key === prefix + "card.json" ? prefix : null
  }
  const matches = (grant, bucket, prefix, to) => grant.bucket_id === bucket && grant.prefix === prefix &&
    grant.grantee?.kind === "user" && grant.grantee.id === to && grant.actions?.length === 2 &&
    grant.actions.includes("list") && grant.actions.includes("read") && typeof grant.grant_id === "string"
  function connect({ user, zone, client, bucket, check }) {
    const box = (name) => bucket.userBucketId(Sync.app, name, "postcards")
    const own = box(user)
    async function request(operation) {
      await check()
      const value = await operation()
      await check()
      return value
    }
    const grants = () => request(() => client.listGrants(own))
    async function read(from, key) {
      const response = await request(() => client.fetchObject(box(from), key))
      if (Number(response.headers.get("content-length")) > Post.maxBody) throw Error("size")
      const raw = await response.text()
      await check()
      return Post.parse(raw)
    }
    function prepare(to, letter) {
      if (!userName(to) || !userName(user) || user === to) throw Error("recipient")
      const prefix = prefixOf(to, identifier()), key = prefix + "card.json"
      const body = JSON.stringify(Post.parse(JSON.stringify(letter)))
      const expires = Date.now() + lifetime
      let running
      async function send() {
        if (expires <= Date.now()) throw Error("expired")
        let exists = false
        try {
          const saved = await request(() => client.putBytes(own, key, body, {
            contentType: "application/json", if_none_match: "*", expiresAt: expires,
            metadata: { title: encodeURIComponent(letter.card.title) },
          }))
          if (saved.key !== key || saved.bucket_id !== own || !saved.created) throw Error("receipt")
        } catch (e) {
          if (e.code !== "precondition_failed" && e.status !== 412) throw e
          if (!Sync.equal(await read(user, key), letter)) throw Error("receipt")
          exists = true
        }
        const confirmed = (g) => matches(g, own, prefix, to) && g.expires_at === expires
        if (exists && (await grants()).some(confirmed)) return
        const receipt = await request(() => client.grant(own, {
          grantee: { kind: "user", id: to }, actions: ["list", "read"], expires_at: expires, prefix,
        }))
        if (!confirmed(receipt) || !(await grants()).some((g) => g.grant_id === receipt.grant_id && confirmed(g))) {
          throw Error("receipt")
        }
      }
      return () => running ??= send().catch((e) => { running = null; throw e })
    }
    async function objects(from, sent) {
      const id = box(from), prefix = sent ? "letters/" : "letters/" + user + "/"
      const entries = []
      let start_after
      do {
        const page = await request(() => client.listObjects(id, { prefix, start_after, limit: 100 }))
        for (const row of page.items) {
          const to = row.key.split("/")[1]
          if ((!sent && to !== user) || !prefixFor({ from, to, key: row.key }) || !(row.expires_at > Date.now())) continue
          let title
          try { title = decodeURIComponent(row.metadata?.title || "") } catch {}
          entries.push({ from, to, key: row.key, title: Post.validTitle(title) ? title : "月光明信片",
            created: row.created_at, expires: row.expires_at, etag: row.etag })
        }
        if (page.next_start_after && start_after && page.next_start_after <= start_after) throw Error("receipt")
        start_after = page.next_start_after
      } while (start_after)
      return entries
    }
    const related = (g, entry) => matches(g, own, prefixFor(entry), entry.to)
    async function list(sent) {
      const boxes = await request(() => client.list({ scope: "user", appid: Sync.app }))
      const entries = []
      let unavailable = 0
      for (const info of boxes) {
        if (info.appid !== Sync.app || info.scope !== "user" || info.name !== "postcards" ||
          !userName(info.owner) || info.bucket_id !== box(info.owner) || (info.owner === user) !== sent) continue
        if (sent) {
          const active = await grants()
          const rows = await objects(user, true)
          entries.push(...rows.filter((row) => active.some((g) => related(g, row) && g.expires_at > Date.now())))
        } else {
          try { entries.push(...await objects(info.owner, false)) } catch (e) {
            if (e.message === "changed" || e.message === "offline") throw e
            unavailable++
          }
        }
      }
      return { entries: entries.sort((a, b) => b.created - a.created), unavailable }
    }
    function open(entry) {
      if (entry.expires <= Date.now()) throw Error("expired")
      if (!prefixFor(entry) || entry.to !== user && entry.from !== user) throw Error("recipient")
      return read(entry.from, entry.key)
    }
    async function revoke(entry) {
      if (entry.from !== user || !prefixFor(entry) || !entry.etag) throw Error("recipient")
      const match = (g) => related(g, entry)
      for (const g of (await grants()).filter(match)) {
        const result = await request(() => client.revoke(g.grant_id))
        if (!result.revoked) throw Error("receipt")
      }
      if ((await grants()).some(match)) throw Error("receipt")
      try {
        await request(() => client.delete(own, entry.key, { ifMatch: entry.etag }))
      } catch (e) {
        if (e.code !== "no_such_key") throw e
      }
    }
    return { zone, user, prepare, list, open, revoke }
  }
  return { connect }
})(typeof module === "undefined" ? BakerySync : require("./sync.js"),
  typeof module === "undefined" ? MoonPost : require("./post.js"))
if (typeof module !== "undefined") module.exports = MoonMailbox
