"use strict"

const BakerySync = ((B, Save, Practice) => {
  const app = "moon-match.lurenpluto.bns.did"
  const key = "profile.json"
  const maxBytes = 2 * 1024 * 1024
  const scopeOf = (zone, user) => user ? JSON.stringify([zone, user, app]) : "guest"
  const object = (v) => v && typeof v === "object" && !Array.isArray(v)
  const canonical = (v) => JSON.stringify(v, (_, x) =>
    object(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x)
  const equal = (a, b) => canonical(a) === canonical(b)
  const union = (a, b = []) => [...new Map([...a, ...b].map((x) => [canonical(x), x]))]
    .sort(([x], [y]) => x < y ? -1 : x > y ? 1 : 0).map(([, x]) => x)
  const exact = (v, keys) => object(v) && Object.keys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k))
  const serial = (n) => Number.isSafeInteger(n) && n >= 0 && n < Number.MAX_SAFE_INTEGER
  const writerId = (s) => typeof s === "string" && /^[a-f0-9]{32}$/.test(s)
  const uuid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("")
  const setting = (s) => exact(s, ["value", "rev", "by"]) && typeof s.value === "boolean" &&
    serial(s.rev) && (s.rev ? writerId(s.by) : s.by === "" && s.value)
  function later(a, b) {
    if (a.rev !== b.rev) return a.rev > b.rev ? a : b
    if (a.by !== b.by) return a.by > b.by ? a : b
    return a.value ? a : b
  }
  const gameKeys = ["level", "slow", "recipe", "seed", "steps", "used", "score", "got", "jam", "flavors",
    "pin", "fold", "status", "lit", "cover", "tiles", "oven"]
  const game = (g) => object(g) && Object.keys(g).every((k) => gameKeys.includes(k)) && Save.validGame(g)
  function move(m, size) {
    const pos = (i) => Number.isInteger(i) && i >= 0 && i < size
    return exact(m, ["a", "b"]) && pos(m.a) && pos(m.b) ||
      exact(m, ["tool"]) && ["x", "y"].includes(m.tool) || exact(m, ["tool", "a"]) && m.tool === "pin" && pos(m.a)
  }
  function validCard(c) {
    return exact(c, ["title", "goal", "ban", "limit", "start", "paths"]) &&
      typeof c.title === "string" && c.title.trim() && c.title.length <= 24 && !/[\r\n]/.test(c.title) &&
      typeof c.goal === "string" && typeof c.ban === "string" && game(c.start) && c.start.status === "playing" &&
      Array.isArray(c.paths) && c.paths.length <= 2 &&
      c.paths.every((p) => Array.isArray(p) && p.length <= 4 && p.every((m) => move(m, c.start.tiles.length))) && Practice.verified(c, c)
  }
  function favorite({ goal, ban, limit, start, paths }, title) {
    const card = structuredClone({ title: title.trim(), goal, ban, limit, start, paths })
    if (!validCard(card)) throw Error("invalid")
    return card
  }
  function validRun(r) {
    return exact(r, ["clock", "game"]) && object(r.clock) && Object.keys(r.clock).length > 0 &&
      Object.entries(r.clock).every(([id, n]) => writerId(id) && serial(n) && n > 0) && game(r.game)
  }
  function validate(doc, scope) {
    const size = doc?.version === 6 ? 20 : B.levels.length
    if (!exact(doc, ["version", "scope", "stars", "seen", "recipes", "cards", "runs", "sound", "lessons"]) ||
      ![6, 7].includes(doc.version) || doc.scope !== scope ||
      !Array.isArray(doc.stars) || doc.stars.length !== size ||
      !doc.stars.every((n) => serial(n) && n <= 3) ||
      !Array.isArray(doc.seen) || !doc.seen.every((s) => typeof s === "string" && s.length <= 80) ||
      !Array.isArray(doc.recipes) || !doc.recipes.every(B.validRecipe) ||
      !Array.isArray(doc.cards) || !doc.cards.every((c) => validCard(c) && c.start.level < size) ||
      !Array.isArray(doc.runs) || doc.runs.length > 64 || !doc.runs.every((r) => validRun(r) && r.game.level < size) ||
      !setting(doc.sound) || !setting(doc.lessons)) throw Error("invalid")
    return doc.version === 6 ? { ...doc, version: 7, stars: B.levels.map((_, i) => doc.stars[i] ?? 0) } : doc
  }
  function merge(a, b) {
    if (a.scope !== b.scope || a.version !== b.version) throw Error("invalid")
    const runs = union(a.runs, b.runs)
    function covers(x, y) {
      return Object.entries(y).every(([id, n]) => x[id] >= n)
    }
    return {
      version: 7, scope: a.scope,
      stars: a.stars.map((n, i) => Math.max(n, b.stars[i])),
      seen: union(a.seen, b.seen), recipes: union(a.recipes, b.recipes), cards: union(a.cards, b.cards),
      sound: later(a.sound, b.sound), lessons: later(a.lessons, b.lessons),
      runs: runs.filter((r) => !runs.some((other) => covers(other.clock, r.clock) && !covers(r.clock, other.clock))),
    }
  }
  function nextRun(doc, writer, game) {
    const clock = {}
    for (const run of doc.runs) {
      for (const [id, n] of Object.entries(run.clock)) clock[id] = Math.max(clock[id] ?? 0, n)
    }
    clock[writer] = (clock[writer] ?? 0) + 1
    return { ...doc, runs: [{ clock, game: structuredClone(game) }] }
  }
  function fromLegacy(data, scope, writer) {
    const pref = (value) => value ? { value, rev: 0, by: "" } : { value, rev: 1, by: writer }
    const doc = {
      version: 7, scope, stars: data.stars.slice(), seen: union(data.seen),
      recipes: data.custom ? [data.custom] : [], cards: [], runs: [],
      lessons: pref(data.lessons), sound: pref(data.sound),
    }
    return equal(data.game, B.start()) ? doc : nextRun(doc, writer, data.game)
  }
  function view(doc) {
    const { stars, seen, recipes, cards, runs, sound, lessons } = doc
    return structuredClone({
      stars, seen, recipes, cards, sound: sound.value, lessons: lessons.value,
      game: runs[0]?.game ?? B.start(), choices: union(runs.map((r) => r.game)),
    })
  }
  function checkSize(raw) {
    if (new TextEncoder().encode(raw).length > maxBytes) throw Error("size")
    return raw
  }
  function bucket(client, id, check) {
    return {
      async read(scope) {
        await check()
        let response
        try {
          response = await client.fetchObject(id, key)
        } catch (e) {
          if (e.code !== "no_such_key") throw e
          await check()
          return null
        }
        const version = Number(response.headers.get("x-bucky-version"))
        if (!serial(version) || !version) throw Error("invalid")
        if (Number(response.headers.get("content-length")) > maxBytes) throw Error("size")
        const raw = checkSize(await response.text())
        await check()
        try {
          const saved = JSON.parse(raw)
          return { version, doc: validate(saved, scope), migrated: saved.version === 6 }
        } catch { throw Error("invalid") }
      },
      async put(doc, version) {
        const body = checkSize(JSON.stringify(doc))
        await check()
        const receipt = await client.putBytes(id, key, body, {
          contentType: "application/json", ...(version ? { if_version: version } : { if_none_match: "*" }),
        })
        await check()
        if (receipt.bucket_id !== id || receipt.key !== key || !serial(receipt.version) || receipt.version <= (version ?? 0)) {
          throw Error("receipt")
        }
      },
    }
  }
  async function bounded(operation) {
    let timer
    try {
      return await Promise.race([operation, new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error("timeout")), 12000)
      })])
    } finally { clearTimeout(timer) }
  }
  function open({ user = null, zone = null, remote, storage, safe = () => true, changed = () => {} }) {
    if (user && !zone || remote && !user) throw Error("missing identity")
    const scope = scopeOf(zone, user)
    const suffix = user ? ".account." + encodeURIComponent(scope) : ""
    const localKey = "moon-match.v7" + suffix
    let raw, doc, legacy, warning = "", device = uuid(), imported = false
    const blank = fromLegacy(Save.fresh(), scope, device)
    try {
      raw = storage.getItem(localKey)
      const cached = raw ?? storage.getItem("moon-match.v6" + suffix)
      if (cached !== null) {
        const saved = JSON.parse(cached)
        if (saved.book?.version !== (raw === null ? 6 : 7)) throw Error("invalid")
        if (!writerId(saved.writer)) throw Error("invalid")
        device = saved.writer
        checkSize(JSON.stringify(saved.book))
        doc = validate(saved.book, scope)
        imported = raw === null
      } else {
        const claim = "moon-match.v6.imported." + encodeURIComponent(user)
        const previous = user && storage.getItem(claim)
        if (!previous || previous === scope) {
          const old = Save.open(user, storage)
          warning = old.warning
          legacy = old.legacy
          doc = validate(fromLegacy(old.data, scope, device), scope)
          imported = old.hasData && !warning
          if (imported && user && !previous) storage.setItem(claim, scope)
        }
      }
    } catch {
      warning = "读不到本机存档，已保留原记录。本次进度暂不保存。"
    }
    doc ??= blank
    let status = user ? "等待同步" : "访客 · 仅存本机"
    let timer, flight, again = false, deferred = false
    function notify(text) {
      status = text
      changed(false)
    }
    function current() {
      if (warning) return false
      try {
        if (storage.getItem(localKey) === raw) return true
        warning = "另一页已更新进度，本页暂停保存。刷新后可读取最新存档。"
      } catch {
        warning = "无法访问本机存档，请检查浏览器权限。"
      }
      return false
    }
    function persist(next) {
      if (!current()) return false
      try {
        const value = JSON.stringify({ writer: device, book: next })
        if (value !== raw) {
          checkSize(JSON.stringify(next))
          storage.setItem(localKey, value)
          raw = value
        }
        doc = next
        return true
      } catch {
        warning = "无法保存进度，请检查存储空间或浏览器权限。"
        return false
      }
    }
    function schedule(delay = 400) {
      if (!remote || warning) return
      notify("本机已保存 · 待同步")
      clearTimeout(timer)
      timer = setTimeout(sync, delay)
    }
    function write(data) {
      if (doc.runs.length > 1 && view(doc).choices.length > 1) return "请先选择要继续的那一盘。"
      const next = {
        ...doc, stars: doc.stars.map((n, i) => Math.max(n, data.stars[i])),
        seen: union(doc.seen, data.seen), recipes: union(doc.recipes, data.recipes), cards: union(doc.cards, data.cards),
      }
      for (const k of ["sound", "lessons"]) {
        if (data[k] !== doc[k].value) next[k] = { value: data[k], rev: doc[k].rev + 1, by: device }
      }
      const same = equal(data.game, doc.runs[0]?.game ?? B.start())
      if (!same && !game(data.game)) {
        warning = "棋盘未通过校验，保留上次进度。请刷新后重试。"
        return warning
      }
      if (persist(same ? next : nextRun(next, device, data.game))) schedule()
      return warning
    }
    function choose(index) {
      const game = view(doc).choices[index]
      if (!game || !persist(nextRun(doc, device, game))) return false
      schedule(0)
      return true
    }
    async function exchange() {
      deferred = false
      notify("同步中…")
      for (let attempt = 0; attempt < 3; attempt++) {
        const head = await bounded(remote.read(scope))
        if (!current()) return
        if (head && !equal(head.doc, doc)) {
          const merged = merge(doc, head.doc)
          if (merged.runs.length > 64) throw Error("size")
          if (!equal(merged, doc)) {
            if (!safe()) {
              deferred = true
              return notify("返回烤盘后合并")
            }
            if (!persist(merged)) return
            changed(true)
          }
        }
        const snapshot = doc
        if (head?.migrated || !equal(snapshot, head?.doc ?? blank)) {
          try { await bounded(remote.put(snapshot, head?.version)) } catch (e) {
            if (e.code === "precondition_failed" || e.status === 412) continue
            throw e
          }
        }
        if (!current()) return
        if (snapshot !== doc) {
          again = true
          return
        }
        return notify("已同步到此 Zone")
      }
      notify("多台设备正在更新 · 稍后重试")
    }
    function sync() {
      if (!remote || !current()) {
        changed(false)
        return Promise.resolve()
      }
      clearTimeout(timer)
      timer = null
      if (flight) {
        again = true
        return flight
      }
      flight = exchange().catch((e) => {
        if (e.message === "changed") warning = "登录账号或 Zone 已变化，本页暂停保存。请刷新后继续。"
        const messages = {
          invalid: "Zone 存档不兼容 · 已保留两端记录",
          size: "存档过大 · 已暂停同步",
        }
        notify(messages[e.message] || (e.status === 403 ? "同步未获授权 · 进度留在本机" : "同步暂不可用 · 进度留在本机"))
      }).finally(() => {
        flight = null
        if (warning) changed(false)
        if (again) {
          again = false
          schedule(0)
        }
      })
      return flight
    }
    if (imported) persist(doc)
    return {
      write, sync, choose, legacy,
      flush() { if (timer) return sync() },
      retry() { if (deferred && safe()) schedule(0) },
      get data() { return view(doc) },
      get warning() { return warning },
      get status() { return warning ? "已暂停保存" : status },
    }
  }
  return { app, open, bucket, favorite, equal, merge, validate, scopeOf }
})(typeof module === "undefined" ? Bakery : require("./engine.js"),
  typeof module === "undefined" ? BakerySave : require("./save.js"),
  typeof module === "undefined" ? Practice : require("./practice.js"))
if (typeof module !== "undefined") module.exports = BakerySync
