"use strict"

const BakerySync = ((B, Save, Practice) => {
  const app = "moon-match.lurenpluto.bns.did"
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
  const game = (g, trip) => object(g) && Object.keys(g).every((k) => gameKeys.includes(k)) && Save.validGame(g, trip)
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
  function validRun(r, trip) {
    return exact(r, ["clock", "game"]) && object(r.clock) && Object.keys(r.clock).length > 0 &&
      Object.entries(r.clock).every(([id, n]) => writerId(id) && serial(n) && n > 0) && game(r.game, trip)
  }
  function validate(doc, scope, trip) {
    if (trip) {
      if (!exact(doc, ["version", "scope", "stars", "runs"]) || doc.version !== 1 || doc.scope !== scope ||
        !Array.isArray(doc.stars) || doc.stars.length !== trip.main.length || !doc.stars.every((n) => serial(n) && n <= 3) ||
        !Array.isArray(doc.runs) || doc.runs.length > 64 || !doc.runs.every((r) => validRun(r, trip))) throw Error("invalid")
      return doc
    }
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
    const progress = {
      version: a.version, scope: a.scope,
      stars: a.stars.map((n, i) => Math.max(n, b.stars[i])),
      runs: runs.filter((r) => !runs.some((other) => covers(other.clock, r.clock) && !covers(r.clock, other.clock))),
    }
    if (a.version === 1) return progress
    return {
      ...progress,
      seen: union(a.seen, b.seen), recipes: union(a.recipes, b.recipes), cards: union(a.cards, b.cards),
      sound: later(a.sound, b.sound), lessons: later(a.lessons, b.lessons),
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
  function view(doc, trip) {
    const { stars, seen, recipes, cards, runs, sound, lessons } = doc
    return structuredClone({
      stars, seen: seen ?? [], recipes: recipes ?? [], cards: cards ?? [], sound: sound?.value, lessons: lessons?.value,
      game: runs[0]?.game ?? B.start(trip?.main[0]), choices: union(runs.map((r) => r.game)),
    })
  }
  function checkSize(raw) {
    if (new TextEncoder().encode(raw).length > maxBytes) throw Error("size")
    return raw
  }
  async function readBody(response) {
    if (Number(response.headers.get("content-length")) > maxBytes) throw Error("size")
    const reader = response.body?.getReader()
    if (!reader) throw Error("invalid")
    const decoder = new TextDecoder("utf-8", { fatal: true })
    let bytes = 0, raw = ""
    while (true) {
      const { value, done } = await reader.read()
      if (done) return raw + decoder.decode()
      bytes += value.byteLength
      if (bytes > maxBytes) {
        await reader.cancel()
        throw Error("size")
      }
      raw += decoder.decode(value, { stream: true })
    }
  }
  async function authorized(check, operation, retryRead = false) {
    await check()
    let result
    try {
      result = await operation()
    } catch (e) {
      if (e.status !== 401 && !["invalid_token", "session_expired", "unauthorized"].includes(e.code)) throw e
      await check(true)
      if (!retryRead) throw e
      result = await operation()
    }
    await check()
    return result
  }
  function bucket(client, id, check, trip) {
    const key = trip ? "journeys/" + trip.id + "-v1.json" : "profile.json"
    async function read(scope) {
      let response
      try {
        response = await client.fetchObject(id, key)
      } catch (e) {
        if (e.code !== "no_such_key" || e.status != null && e.status !== 404) throw e
        return null
      }
      const header = response?.headers.get("x-bucky-version")
      const version = Number(header)
      if (response?.status !== 200 || !/^[1-9]\d*$/.test(header) || !serial(version)) throw Error("invalid")
      const raw = await readBody(response)
      try {
        const saved = JSON.parse(raw)
        return { version, doc: validate(saved, scope, trip), migrated: saved.version === 6 }
      } catch { throw Error("invalid") }
    }
    return {
      read: (scope) => authorized(check, () => read(scope), true),
      async put(doc, version) {
        const body = checkSize(JSON.stringify(doc))
        const receipt = await authorized(check, () => client.putBytes(id, key, body, {
          contentType: "application/json", ...(version ? { if_version: version } : { if_none_match: "*" }),
        }))
        if (receipt?.bucket_id !== id || receipt.key !== key || typeof receipt.obj_id !== "string" ||
          !receipt.obj_id.trim() || !serial(receipt.version) || receipt.version <= (version ?? 0)) throw Error("receipt")
        return receipt.version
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
  function open({ user = null, zone = null, did = null, remote, storage, trip, safe = () => true, changed = () => {} }) {
    if (user && (!zone || !did) || remote && !user) throw Error("missing identity")
    const scope = scopeOf(zone, user) + (trip ? "/" + trip.id : "")
    const suffix = user ? ".account." + encodeURIComponent(scope) : ""
    const partition = JSON.stringify(trip ? [zone, user, app, did, trip.id] : [zone, user, app, did])
    const localKey = trip ? "moon-match.journey." + trip.id + ".v1." + (user ? encodeURIComponent(partition) : "guest") :
      user ? "moon-match.v8.account." + encodeURIComponent(partition) : "moon-match.v7"
    const claimKey = (source) => "moon-match.v8.claim." + encodeURIComponent(source)
    let raw, doc, warning = "", device = uuid()
    const blank = trip ? { version: 1, scope, stars: trip.main.map(() => 0), runs: [] } : fromLegacy(Save.fresh(), scope, device)
    let meta = { version: 8, known: 0, revision: 0, confirmed: 0, guard: false, imports: [] }
    let status = user ? "等待同步" : "访客 · 仅存本机"
    let timer, flight, again = false, deferred = false, disposed = false, ready = false, missing = false
    function cached(value, version) {
      const saved = JSON.parse(value)
      if (saved.book?.version !== (trip ? 1 : Math.min(version, 7)) || !writerId(saved.writer)) throw Error("invalid")
      if (version === 8) {
        const { writer, book, ...state } = saved
        if (!exact(state, Object.keys(meta)) || state.version !== 8 || typeof state.guard !== "boolean" ||
          ![state.known, state.revision, state.confirmed].every(serial) || state.confirmed > state.revision ||
          !Array.isArray(state.imports) || !state.imports.every((s) => typeof s === "string")) throw Error("invalid")
        meta = state
      }
      device = saved.writer
      checkSize(JSON.stringify(saved.book))
      return validate(saved.book, scope, trip)
    }
    function load() {
      raw = storage.getItem(localKey)
      if (raw !== null) return cached(raw, user ? 8 : 7)
      if (trip) return blank
      for (const version of user ? [7, 6] : [6]) {
        const source = "moon-match.v" + version + suffix
        const previous = storage.getItem(source)
        if (previous === null) continue
        if (user) {
          const target = storage.getItem(claimKey(source))
          if (target && target !== partition) return blank
        }
        const book = cached(previous, version)
        if (user) {
          storage.setItem(claimKey(source), partition)
          meta = { ...meta, guard: true, revision: 1, imports: [source] }
        }
        return book
      }
      if (user) return blank
      const old = Save.open(null, storage)
      warning = old.warning
      return old.hasData ? validate(fromLegacy(old.data, scope, device), scope) : blank
    }
    function notify(text) {
      if (disposed) return
      status = text
      changed(false)
    }
    function current() {
      if (warning || disposed) return false
      try {
        if (storage.getItem(localKey) === raw) return true
        warning = "另一页已更新进度，本页暂停保存。刷新后可读取最新存档。"
      } catch {
        warning = "无法访问本机存档，请检查浏览器权限。"
      }
      return false
    }
    function persist(next, state = meta) {
      if (!current()) return false
      try {
        const value = JSON.stringify({ writer: device, book: next, ...(user ? state : {}) })
        if (value !== raw) {
          checkSize(JSON.stringify(next))
          storage.setItem(localKey, value)
          raw = value
        }
        doc = next
        meta = state
        return true
      } catch {
        warning = "无法保存进度，请检查存储空间或浏览器权限。"
        return false
      }
    }
    function schedule(delay = 400) {
      if (!remote || warning || disposed) return
      notify("本机已保存 · 待同步")
      clearTimeout(timer)
      timer = setTimeout(sync, delay)
    }
    function edit(next, imports = meta.imports) {
      if (!persist(next, { ...meta, revision: meta.revision + 1, imports })) return false
      schedule()
      return true
    }
    function offer() {
      if (!user || !ready || !current()) return
      try {
        const earlier = "moon-match.v6.imported." + encodeURIComponent(user)
        const binding = storage.getItem(earlier)
        if (!trip && !meta.imports.length && (!binding || binding === scope) &&
          !storage.getItem("moon-match.v7" + suffix) && !storage.getItem("moon-match.v6" + suffix)) {
          const source = "account." + user
          const target = storage.getItem(claimKey(source))
          const old = Save.open(user, storage)
          if ((!target || target === partition) && old.hasData && !old.warning) {
            return { source, label: "旧版账号", data: view(fromLegacy(old.data, scope, device)) }
          }
        }
        const guest = open({ storage, trip })
        const data = guest.data
        if (guest.warning || !data.choices.length && !data.stars.some(Boolean) && !data.recipes.length && !data.cards.length) return
        const source = (trip ? trip.id + "." : "") + "guest." + guest.writer
        const target = storage.getItem(claimKey(source))
        if (target && target !== partition) return
        const runs = guest.runs
        const stamp = source + ":" + JSON.stringify([runs.map((r) => r.clock), data.stars, data.cards.length, data.recipes.length, data.seen.length])
        if (!meta.imports.includes(stamp)) return { source, stamp, label: "本机访客", data, runs }
      } catch {}
    }
    function claim(candidate) {
      const latest = offer()
      if (!latest || !equal(candidate, latest)) return false
      const { source, stamp, data, runs } = latest
      const incoming = trip ? { ...blank, stars: data.stars, runs } : fromLegacy(data, scope, uuid())
      if (!trip) {
        incoming.cards = data.cards
        incoming.recipes = data.recipes
        incoming.sound = doc.sound
        incoming.lessons = doc.lessons
        if (runs) incoming.runs = runs
      }
      const next = merge(doc, incoming)
      if (next.runs.length > 64) return false
      try {
        storage.setItem(claimKey(source), partition)
      } catch { return false }
      const keep = meta.imports.filter((item) => !item.startsWith(source + ":"))
      return edit(next, [...keep, stamp ?? source])
    }
    function write(data) {
      if (!current()) return warning
      if (doc.runs.length > 1 && view(doc, trip).choices.length > 1) return "请先选择要继续的那一盘。"
      const next = { ...doc, stars: doc.stars.map((n, i) => Math.max(n, data.stars[i])) }
      if (!trip) {
        next.seen = union(doc.seen, data.seen)
        next.recipes = union(doc.recipes, data.recipes)
        next.cards = union(doc.cards, data.cards)
        for (const k of ["sound", "lessons"]) {
          if (data[k] !== doc[k].value) next[k] = { value: data[k], rev: doc[k].rev + 1, by: device }
        }
      }
      const same = equal(data.game, doc.runs[0]?.game ?? B.start(trip?.main[0]))
      if (!same && !game(data.game, trip)) {
        warning = "棋盘未通过校验，保留上次进度。请刷新后重试。"
        return warning
      }
      const update = same ? next : nextRun(next, device, data.game)
      if (!equal(doc, update)) edit(update)
      return warning
    }
    function choose(index) {
      const game = view(doc, trip).choices[index]
      return !!game && edit(nextRun(doc, device, game))
    }
    async function exchange(restore) {
      deferred = ready = missing = false
      notify("同步中…")
      for (let attempt = 0; attempt < 3; attempt++) {
        const head = await bounded(remote.read(scope))
        if (!current()) return
        if (!head && (meta.known || meta.guard || attempt) && !(restore && !attempt)) {
          missing = true
          return notify("Zone 存档缺失 · 已暂停上传")
        }
        if (head && head.version < meta.known) return notify("Zone 版本回退 · 已暂停上传")
        if (head && (head.version !== meta.known || meta.guard)) {
          if (!persist(doc, { ...meta, known: head.version, guard: false })) return
        }
        if (restore && head) return notify("Zone 存档已重新出现 · 请重新同步")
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
        if (!current()) return
        const { revision } = meta
        const snapshot = doc
        if (head?.migrated || !equal(snapshot, head?.doc ?? blank)) {
          let version
          try {
            version = await bounded(remote.put(snapshot, head?.version))
          } catch (e) {
            if (!current()) return
            if (e.code === "precondition_failed" || e.status === 412) {
              if (!meta.known && !meta.guard && !persist(doc, { ...meta, guard: true })) return
              continue
            }
            if (e.status || e.message === "changed") throw e
            throw Error("receipt")
          }
          if (!current() || !persist(doc, { ...meta, known: version, guard: false, confirmed: revision })) return
        } else if (meta.confirmed !== revision && !persist(doc, { ...meta, confirmed: revision })) return
        if (revision !== meta.revision) {
          again = true
          return
        }
        ready = true
        return notify(head || meta.known ? "已同步到此 Zone" : "已连接 · 暂无 Zone 存档")
      }
      notify("多台设备正在更新 · 稍后重试")
    }
    function sync(restore = false) {
      if (disposed) return Promise.resolve()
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
      flight = exchange(restore === true && missing).catch((e) => {
        if (disposed) return
        if (e.message === "changed") warning = "登录账号或 Zone 已变化，本页暂停保存。请刷新后继续。"
        const messages = {
          invalid: "Zone 存档不兼容 · 已保留两端记录",
          size: "存档过大 · 已暂停同步",
          receipt: "上传结果待核实 · 请重新同步",
        }
        const full = e.status === 507 || e.code === "quota_exceeded"
        notify(messages[e.message] || (full ? "Zone 空间不足 · 进度留在本机" :
          e.status === 403 ? "同步未获授权 · 进度留在本机" : "同步暂不可用 · 进度留在本机"))
      }).finally(() => {
        flight = null
        if (disposed) return
        if (warning) changed(false)
        if (again) {
          again = false
          schedule(0)
        }
      })
      return flight
    }
    try {
      doc = load()
      if (raw === null && doc !== blank) persist(doc)
    } catch {
      doc = blank
      warning = "读不到本机存档，已保留原记录。本次进度暂不保存。"
    }
    return {
      write, sync, choose, offer, claim,
      dispose() {
        disposed = true
        clearTimeout(timer)
      },
      flush() { if (timer) return sync() },
      retry() { if (deferred && safe()) schedule(0) },
      get writer() { return device },
      get runs() { return structuredClone(doc.runs) },
      get ready() { return ready && !disposed && !warning },
      get missing() { return missing && !disposed && !warning },
      get progress() {
        return { version: meta.known, revision: meta.revision, confirmed: meta.confirmed }
      },
      get data() { return view(doc, trip) },
      get warning() { return warning },
      get status() { return warning ? "已暂停保存" : status },
    }
  }
  return { app, open, bucket, authorized, bounded, favorite, equal, merge, validate, scopeOf }
})(typeof module === "undefined" ? Bakery : require("./engine.js"),
  typeof module === "undefined" ? BakerySave : require("./save.js"),
  typeof module === "undefined" ? Practice : require("./practice.js"))
if (typeof module !== "undefined") module.exports = BakerySync
