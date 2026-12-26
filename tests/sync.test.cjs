"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const B = require("../web/engine.js")
const Save = require("../web/save.js")
const S = require("../web/sync.js")
const P = require("../web/practice.js")

const zone = "patisserie.test", user = "alice"
const scope = S.scopeOf(zone, user)
const did = "did:example:alice"
const localKey = "moon-match.v8.account." + encodeURIComponent(JSON.stringify([zone, user, S.app, did]))
const id = "user/" + S.app + "/alice/saves"
const key = "profile.json"
const recipes = [0, 1].map((flavor) => ({ name: "双子月光", flavor, effect: "twins" }))
const cards = P.candidates(B.start(), [], P.rules("", "auto", 3, "none")).slice(0, 2)
  .map((card) => S.favorite({ ...card, order: "AI", clue: "hint", original: {} }, "果酱早安"))
function memory() {
  const map = new Map()
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), map }
}
function backend(trip) {
  const key = trip ? "journeys/" + trip.id + "-v1.json" : "profile.json"
  const server = {
    version: 0, body: null, writes: 0,
    async fetchObject(bucket, path) {
      assert.equal(bucket, id)
      assert.equal(path, key)
      if (!this.body) throw Object.assign(Error("missing"), { code: "no_such_key" })
      return new Response(this.body, { headers: { "x-bucky-version": this.version } })
    },
    async putBytes(bucket, path, body, options) {
      assert.equal(bucket, id)
      assert.equal(path, key)
      if (this.before) await this.before()
      if (this.version ? options.if_version !== this.version : options.if_none_match !== "*") {
        throw Object.assign(Error("stale"), { code: "precondition_failed", status: 412 })
      }
      this.writes++
      this.body = body
      this.version++
      if (this.lost) throw Error("lost")
      return { bucket_id: id, key, obj_id: "obj-" + this.version, version: this.version }
    },
    get book() { return JSON.parse(this.body) },
  }
  const remote = S.bucket(server, id, async () => {}, trip)
  const open = (opts) => S.open({ user, zone, did, storage: memory(), remote, trip, ...opts })
  return { server, remote, open }
}
function change(device, fields) {
  assert.equal(device.write({ ...device.data, ...fields }), "")
}
const star = (n) => B.levels.map((_, i) => i === 0 ? n : 0)

test("空账号不会抢先建档，v5 只迁移当前身份，切换 Zone 或账号绝不串档", async () => {
  const { server, open } = backend()
  const storage = memory()
  const a = open({ storage })
  await a.sync()
  assert.equal(server.writes, 0)
  const old = JSON.stringify({ ...Save.fresh(), stars: star(2), sound: false, game: B.start(3), custom: recipes[0] })
  storage.setItem("moon-match.v5.account.alice", old)
  storage.setItem("moon-match.v5", JSON.stringify({ ...Save.fresh(), game: B.start(4) }))
  const upgraded = open({ storage })
  assert.equal(upgraded.offer(), undefined)
  await upgraded.sync()
  assert.equal(server.writes, 0)
  assert.equal(upgraded.offer().label, "旧版账号")
  assert.equal(upgraded.claim(upgraded.offer()), true)
  await upgraded.sync()
  assert.equal(server.book.scope, scope)
  assert.equal(server.book.runs[0].game.level, 3)
  assert.equal(server.book.stars[0], 2)
  assert.equal(server.book.sound.value, true)
  assert.deepEqual(server.book.recipes, [recipes[0]])
  assert.equal(storage.getItem("moon-match.v5.account.alice"), old)
  assert.equal(S.open({ storage }).data.game.level, 4)
  assert.equal(S.open({ storage, zone, did: "did:example:bob", user: "bob" }).data.game.level, 0)
  assert.equal(S.open({ storage, zone: "other.test", did, user }).data.game.level, 0)
  const reload = open({ storage })
  await reload.sync()
  assert.deepEqual(reload.data, upgraded.data)
  assert.equal(server.writes, 1)
})

test("三方合并满足交换律、结合律和幂等，星级、教学、同名创作和单项设置独立合并", async () => {
  const changes = [
    { stars: star(3), seen: ["6"], lessons: false, recipes: [recipes[0]], cards: [cards[0]], game: B.start(1) },
    { stars: star(2), seen: ["7", "6"], sound: false, recipes: [recipes[1]], cards: [cards[1]], game: B.start(2) },
    { stars: star(1), seen: ["moon"], recipes: [recipes[1]], cards: [cards[0]], game: B.start(3) },
  ]
  const books = await Promise.all(changes.map(async (fields) => {
    const { server, open } = backend()
    const device = open()
    change(device, fields)
    await device.sync()
    return server.book
  }))
  const [a, b, c] = books
  const all = S.merge(S.merge(a, b), c)
  assert.deepEqual(all, S.merge(c, S.merge(b, a)))
  assert.deepEqual(all, S.merge(all, all))
  assert.deepEqual(all.stars, star(3))
  assert.deepEqual(all.seen, ["6", "7", "moon"])
  assert.equal(all.lessons.value || all.sound.value, false)
  assert.equal(all.recipes.length, 2)
  assert.equal(all.cards.length, 2)
  assert.equal(all.runs.length, 3)
  for (const card of all.cards) {
    assert.ok(P.verified(card, card))
    assert.deepEqual(Object.keys(card).sort(), ["ban", "goal", "limit", "paths", "start", "title"])
  }
  assert.throws(() => S.merge(a, { ...b, scope: "guest" }))
})

test("顺序续玩无冲突，离线分叉保留整盘，选盘能覆盖旧分支，第三台的独立新操作不会消失", async () => {
  const { server, open } = backend()
  const a = open(), b = open(), c = open()
  const first = B.play(B.start(), { a: 31, b: 24 }).g
  change(a, { game: first })
  await a.sync()
  await b.sync()
  const next = B.play(b.data.game, { a: 25, b: 24 }).g
  change(b, { game: next })
  await b.sync()
  await a.sync()
  await c.sync()
  assert.deepEqual(a.data.game, next)
  assert.equal(a.data.choices.length, 1)
  change(a, { game: B.start(2) })
  change(b, { game: B.start(3) })
  change(c, { game: B.start(4) })
  await a.sync()
  const stale = server.book
  await b.sync()
  assert.deepEqual(b.data.choices.map((g) => g.level).sort(), [2, 3])
  assert.match(b.write(b.data), /请先选择/)
  assert.ok(b.choose(b.data.choices.findIndex((g) => g.level === 3)))
  await b.sync()
  assert.deepEqual(S.merge(stale, server.book), server.book)
  await a.sync()
  assert.deepEqual(a.data.game, B.start(3))
  await c.sync()
  assert.deepEqual(c.data.choices.map((g) => g.level).sort(), [3, 4])
})

test("两个设备走到完全相同的结果无需选盘，继续玩时可以一并推进", async () => {
  const { open, server } = backend()
  const a = open(), b = open()
  for (const device of [a, b]) {
    change(device, { game: B.start(7) })
    await device.sync()
  }
  assert.equal(b.data.choices.length, 1)
  change(b, { game: B.start(8) })
  await b.sync()
  await a.sync()
  assert.equal(a.data.game.level, 8)
  assert.equal(server.book.runs.length, 1)
})

test("同时首写和旧版本更新自动重读，写成功后丢回执也不重复写", async () => {
  const { server, open } = backend()
  const a = open(), b = open()
  change(a, { cards: [cards[0]] })
  change(b, { stars: star(2) })
  server.before = async () => {
    server.before = null
    await b.sync()
  }
  await a.sync()
  assert.equal(server.writes, 2)
  assert.equal(a.data.stars[0], 2)
  change(a, { lessons: false })
  change(b, { sound: false })
  server.before = async () => {
    server.before = null
    await b.sync()
  }
  await a.sync()
  assert.equal(server.writes, 4)
  assert.equal(a.data.sound || a.data.lessons, false)
  server.lost = true
  change(a, { recipes: [recipes[1]] })
  await a.sync()
  assert.match(a.status, /待核实/)
  assert.deepEqual(server.book.recipes, [recipes[1]])
  server.lost = false
  await a.sync()
  assert.match(a.status, /已同步/)
  assert.equal(server.writes, 5)
  assert.deepEqual(server.book.cards, [cards[0]])
})

test("写入飞行期间继续走子，下一次同步不会回退到旧快照", async () => {
  const { server, open } = backend()
  const a = open()
  change(a, { game: B.start(2) })
  server.before = async () => {
    server.before = null
    change(a, { game: B.start(5) })
  }
  await a.sync()
  assert.equal(a.data.game.level, 5)
  await a.sync()
  assert.equal(server.book.runs.length, 1)
  assert.equal(server.book.runs[0].game.level, 5)
})

test("动画和练习时暂缓载入，断网重开仍能合并，账号变化后拒绝提交", async () => {
  const { server, open } = backend()
  const storage = memory()
  let safe = false
  const a = open(), b = open({ storage, safe: () => safe })
  change(a, { game: B.start(6) })
  await a.sync()
  await b.sync()
  assert.match(b.status, /返回烤盘/)
  assert.equal(b.data.game.level, 0)
  safe = true
  await b.sync()
  assert.equal(b.data.game.level, 6)
  const offline = open({ storage, remote: { read: async () => { throw Error("offline") } } })
  change(offline, { game: B.start(9) })
  await offline.sync()
  const online = open({ storage })
  assert.equal(online.data.game.level, 9)
  await online.sync()
  assert.equal(server.book.runs[0].game.level, 9)
  let checks = 0
  const switched = open({ remote: S.bucket(server, id, async () => {
    if (++checks === 3) throw Error("changed")
  }) })
  change(switched, { sound: false })
  await switched.sync()
  assert.match(switched.warning, /账号/)
  assert.equal(server.book.sound.value, true)
})

test("远端错区、未知版本、不可回放的题、错误棋盘及缺版本的响应均禁止覆盖", async () => {
  const { server, open } = backend()
  const a = open()
  change(a, { cards: [cards[0]], game: B.start(4) })
  await a.sync()
  const good = server.book
  for (const damage of [
    (d) => d.version++, (d) => d.scope = S.scopeOf(zone, "bob"), (d) => d.runs[0].game.tiles.pop(),
    (d) => d.cards[0].paths[0] = [{ a: 2, b: 12 }], (d) => d.cards[0].start.secret = "test",
    (d) => d.runs[0].clock = {}, (d) => d.stars[2] = 4, (d) => d.seen = [5], (d) => d.cards[0].title = "",
  ]) {
    const broken = structuredClone(good)
    damage(broken)
    server.body = JSON.stringify(broken)
    await a.sync()
    assert.match(a.status, /不兼容/)
    assert.deepEqual(server.book, broken)
  }
  server.fetchObject = async () => new Response(JSON.stringify(good))
  await a.sync()
  assert.match(a.status, /不兼容/)
  server.fetchObject = async () => { throw Object.assign(Error(), { status: 404, code: "no_such_bucket" }) }
  await a.sync()
  assert.match(a.status, /暂不可用/)
  assert.equal(server.writes, 1)
  assert.equal(a.data.game.level, 4)
})

test("本机损坏、存储写满或另一标签页已更新时停止同步，不把空档写回", async () => {
  const { server, open } = backend()
  const storage = memory()
  const a = open({ storage }), b = open({ storage })
  change(a, { game: B.start(2) })
  await a.sync()
  assert.match(b.write(b.data), /另一页/)
  await b.sync()
  const [key] = storage.map.keys()
  storage.setItem(key, "unreadable")
  const c = open({ storage })
  await c.sync()
  assert.match(c.warning, /保留/)
  assert.equal(storage.getItem(key), "unreadable")
  const full = memory()
  full.setItem = () => { throw Error("full") }
  const d = open({ storage: full })
  await d.sync()
  assert.match(d.warning, /存储空间/)
  assert.equal(server.writes, 1)
})

test("v6 缓存和用户桶在同一身份下升级，保留写入者、分支、星级与旧题，再同步大烤盘", async () => {
  const storage = memory()
  const { server, open } = backend()
  const device = open({ storage })
  change(device, { game: B.start(19), stars: star(3), cards: [cards[0]], recipes })
  await device.sync()
  const suffix = ".account." + encodeURIComponent(scope)
  const cached = JSON.parse(storage.getItem(localKey))
  const previous = { ...cached.book, version: 6, stars: cached.book.stars.slice(0, 20) }
  server.body = JSON.stringify(previous)
  const original = JSON.stringify({ writer: cached.writer, book: previous })
  const old = memory()
  old.setItem("moon-match.v6" + suffix, original)
  const migrated = open({ storage: old })
  assert.equal(migrated.warning, "")
  assert.deepEqual(migrated.data, device.data)
  assert.equal(old.getItem("moon-match.v6" + suffix), original)
  assert.equal(JSON.parse(old.getItem(localKey)).writer, cached.writer)
  assert.deepEqual(JSON.parse(old.getItem(localKey)).book, cached.book)
  const before = server.writes
  await migrated.sync()
  assert.equal(server.writes, before + 1)
  assert.deepEqual(server.book, cached.book)
  await migrated.sync()
  assert.equal(server.writes, before + 1)
  let game = B.start(25)
  for (let i = 0; i < 4; i++) game = B.play(game, B.hint(game)).g
  const card = S.favorite(P.candidates(game, [], P.rules("", "egg", 3, "none", 9), 0)[0], "接住晨光")
  change(migrated, { game, cards: [card] })
  await migrated.sync()
  const other = open()
  await other.sync()
  assert.deepEqual(other.data.game, game)
  assert.equal(other.data.cards.length, 2)
  assert.deepEqual(other.data.stars, star(3))
  assert.throws(() => S.validate({ ...previous, stars: star(3) }, scope))
  assert.throws(() => S.validate({ ...previous, runs: server.book.runs }, scope))
  assert.throws(() => S.validate({ ...previous, cards: [card] }, scope))
})

test("只有 v6 用户桶时合并 v7 本机进度，新格式损坏时保留两端原件", async () => {
  const { server, open } = backend()
  const first = open()
  change(first, { stars: star(2), game: B.start(11) })
  await first.sync()
  server.body = JSON.stringify({ ...server.book, version: 6, stars: star(2).slice(0, 20) })
  const second = open()
  change(second, { game: B.start(23) })
  await second.sync()
  assert.deepEqual(second.data.choices.map((g) => g.level).sort(), [11, 23])
  assert.equal(server.book.version, 7)
  assert.deepEqual(server.book.stars, star(2))
  server.body = JSON.stringify({ ...server.book, stars: server.book.stars.slice(0, 20) })
  const original = server.body
  await second.sync()
  assert.match(second.status, /不兼容/)
  assert.equal(server.body, original)
  assert.equal(second.data.choices.length, 2)
})

test("会话过期只重读存档一次，身份变化中止，写入、寄信和 AI 请求不重放", async () => {
  const expired = Object.assign(Error("expired"), { status: 401 })
  const refresh = []
  const check = async (force = false) => refresh.push(force)
  let calls = 0
  const load = async () => {
    calls++
    if (calls === 1) throw expired
    return 4
  }
  assert.equal(await S.authorized(check, load, true), 4)
  assert.equal(calls, 2)
  assert.deepEqual(refresh, [false, true, false])

  calls = 0
  const switched = async (force) => { if (force) throw Error("changed") }
  await assert.rejects(S.authorized(switched, load, true), /changed/)
  assert.equal(calls, 1)
  for (const error of [expired, Object.assign(Error("expired"), { code: "invalid_token" })]) {
    calls = 0
    refresh.length = 0
    await assert.rejects(S.authorized(check, async () => {
      calls++
      throw error
    }), /expired/)
    assert.equal(calls, 1)
    assert.deepEqual(refresh, [false, true])
  }
})

test("禁止访问和网络故障不会触发身份重试或再次提交", async () => {
  for (const status of [403, 503]) {
    const refresh = []
    let calls = 0
    const check = async (force = false) => refresh.push(force)
    await assert.rejects(S.authorized(check, async () => {
      calls++
      throw Object.assign(Error("refused"), { status })
    }, true), /refused/)
    assert.equal(calls, 1)
    assert.deepEqual(refresh, [false])
  }
})

test("已确认的远端消失时重开不补写，只有确认恢复并重查仍缺档才可首写", async () => {
  const { server, open } = backend()
  const storage = memory()
  const first = open({ storage })
  change(first, { stars: star(2) })
  await first.sync()
  assert.deepEqual(first.progress, { version: 1, revision: 1, confirmed: 1 })
  server.body = null
  server.version = 0
  const next = open({ storage })
  await next.sync()
  assert.match(next.status, /缺失/)
  assert.equal(next.missing, true)
  change(next, { game: B.start(2) })
  await next.sync()
  assert.equal(next.progress.confirmed, 1)
  assert.equal(server.writes, 1)
  assert.equal(server.body, null)
  await next.sync(true)
  assert.equal(server.writes, 2)
  assert.deepEqual(server.book.stars, star(2))
  assert.equal(server.book.runs[0].game.level, 2)
  assert.equal(next.progress.confirmed, 2)
  assert.equal(next.missing, false)
})

test("读到的版本也保留，延后合并、重开、版本回退和清档后重新出现均不能越过保护", async () => {
  const { server, open } = backend()
  const writer = open()
  change(writer, { game: B.start(4) })
  await writer.sync()
  server.version = 20
  const storage = memory()
  const first = open({ storage, safe: () => false })
  await first.sync()
  assert.equal(first.data.game.level, 0)
  assert.equal(first.progress.version, 20)
  const next = open({ storage })
  change(next, { stars: star(2) })
  const old = server.body
  server.body = null
  await next.sync()
  assert.equal(next.missing, true)
  server.version = 10
  server.body = old
  await next.sync(true)
  assert.match(next.status, /回退/)
  assert.equal(next.data.game.level, 0)
  assert.equal(next.progress.version, 20)
  assert.equal(server.writes, 1)
  server.body = null
  await next.sync()
  server.version = 21
  server.body = old
  await next.sync(true)
  assert.match(next.status, /重新出现/)
  assert.equal(server.writes, 1)
  assert.equal(next.progress.version, 21)
  await next.sync()
  assert.equal(next.progress.version, 22)
  assert.equal(next.data.game.level, 4)
  assert.equal(server.writes, 2)
})

test("首写已冲突再读却缺失时跨刷新暂停，写入期间的新修改不被旧回执确认", async () => {
  const { server, open } = backend()
  const storage = memory()
  const first = open({ storage })
  change(first, { stars: star(2) })
  server.before = async () => { server.version = 3 }
  await first.sync()
  server.version = 0
  const next = open({ storage })
  await next.sync()
  assert.equal(next.missing, true)
  assert.equal(server.writes, 0)
  server.before = async () => { change(next, { stars: star(3) }) }
  await next.sync(true)
  assert.equal(server.book.stars[0], 2)
  assert.deepEqual(next.progress, { version: 1, revision: 2, confirmed: 1 })
  next.dispose()
  server.before = null
  const last = open({ storage })
  await last.sync()
  assert.deepEqual(last.progress, { version: 2, revision: 2, confirmed: 2 })
  assert.equal(server.book.stars[0], 3)
})

test("v7 旧缓存升级时保留原件，缺档先暂停，换 DID 不复用旧缓存", async () => {
  const { server, open } = backend()
  const storage = memory()
  const device = open()
  change(device, { stars: star(3), game: B.start(12) })
  await device.sync()
  const key = "moon-match.v7.account." + encodeURIComponent(scope)
  const original = JSON.stringify({ writer: device.writer, book: server.book })
  storage.setItem(key, original)
  server.body = null
  server.version = 0
  const upgrade = open({ storage })
  assert.equal(upgrade.data.game.level, 12)
  assert.equal(storage.getItem(key), original)
  const other = open({ storage, did: "did:example:different" })
  assert.equal(other.data.game.level, 0)
  await upgrade.sync()
  assert.equal(upgrade.missing, true)
  assert.equal(server.writes, 1)
  assert.equal(server.body, null)
})

test("登录先读账号，明示认领访客档，来源变化、认领后换号及断网重开都不重复带入", async () => {
  const { server, open } = backend()
  const storage = memory()
  const guest = S.open({ storage })
  change(guest, { game: B.start(5), stars: star(2), sound: false, cards: [cards[1]], recipes })
  const peer = open()
  change(peer, { game: B.start(4), stars: star(1), cards: [cards[0]] })
  await peer.sync()
  const login = open({ storage })
  assert.equal(login.offer(), undefined)
  await login.sync()
  assert.equal(login.data.game.level, 4)
  assert.equal(server.writes, 1)
  const candidate = login.offer()
  assert.equal(candidate.label, "本机访客")
  change(guest, { game: B.start(6) })
  assert.equal(login.claim(candidate), false)
  const original = storage.getItem("moon-match.v7")
  assert.equal(login.claim(login.offer()), true)
  assert.equal(login.offer(), undefined)
  login.dispose()
  const reload = open({ storage })
  assert.deepEqual(reload.data.choices.map((g) => g.level).sort(), [4, 6])
  assert.equal(reload.data.sound, true)
  assert.equal(reload.data.recipes.length, 2)
  assert.ok(reload.choose(0))
  await reload.sync()
  assert.equal(reload.offer(), undefined)
  assert.equal(server.book.cards.length, 2)
  assert.equal(server.book.stars[0], 2)
  assert.equal(storage.getItem("moon-match.v7"), original)
  const other = backend().open({ storage, did: "did:example:other" })
  await other.sync()
  assert.equal(other.offer(), undefined)
  assert.equal(other.data.game.level, 0)
  assert.equal(server.writes, 2)
  change(guest, { game: B.start(8) })
  assert.equal(other.offer(), undefined)
  const updated = reload.offer()
  assert.equal(updated.data.game.level, 8)
  assert.equal(reload.claim(updated), true)
  assert.equal(reload.offer(), undefined)
  await reload.sync()
  assert.ok(reload.data.choices.some((g) => g.level === 8))
})

test("无效响应、受限与配额失败不冒充新档，异常写回执重读核实不重复写", async () => {
  const { server, open } = backend()
  const device = open()
  change(device, { stars: star(1) })
  const original = server.fetchObject
  for (const [status, version] of [[206, "1"], [200, "1e2"], [200, "0"], [200, "1.5"]]) {
    server.fetchObject = async () => new Response("{}", { status, headers: { "x-bucky-version": version } })
    await device.sync()
    assert.match(device.status, /不兼容/)
  }
  server.fetchObject = async () => new Response("x".repeat(2097153), { headers: { "x-bucky-version": "3" } })
  await device.sync()
  assert.match(device.status, /过大/)
  server.fetchObject = async () => { throw Object.assign(Error(), { status: 403, code: "no_such_key" }) }
  await device.sync()
  assert.match(device.status, /未获授权/)
  assert.equal(server.writes, 0)
  server.fetchObject = original
  server.before = async () => { throw Object.assign(Error(), { status: 507, code: "quota_exceeded" }) }
  await device.sync()
  assert.match(device.status, /空间不足/)
  server.before = null
  const put = server.putBytes.bind(server)
  server.putBytes = async (...args) => ({ ...await put(...args), obj_id: "" })
  await device.sync()
  assert.match(device.status, /待核实/)
  assert.equal(device.progress.confirmed, 0)
  await device.sync()
  assert.equal(device.progress.confirmed, 1)
  assert.equal(server.writes, 1)
})

test("切换账号停用旧会话后，迟到的读结果不能改动缓存或刷新页面", async () => {
  const { open, remote } = backend()
  const a = open()
  change(a, { game: B.start(8) })
  await a.sync()
  const storage = memory()
  let updates = 0, done
  const response = await remote.read(scope)
  const old = open({ storage, changed: () => updates++, remote: {
    read: () => new Promise((resolve) => { done = resolve }),
  } })
  const task = old.sync()
  old.dispose()
  const before = updates
  done(response)
  await task
  assert.equal(updates, before)
  assert.equal(storage.getItem(localKey), null)
  assert.equal(old.data.game.level, 0)
})

test("圣诞旅程跨端合并每站最佳星数，并发棋局供选择，不接受主线或异版本数据", async () => {
  const trip = B.festivals.find("christmas")
  const { server, open } = backend(trip)
  const a = open(), b = open()
  await Promise.all([a.sync(), b.sync()])
  assert.equal(server.writes, 0)
  change(a, { game: B.start(trip.main[1]), stars: [3, 0, 0, 0, 0, 0] })
  change(b, { game: B.start(trip.main[2]), stars: [1, 2, 0, 0, 0, 0] })
  await a.sync()
  await b.sync()
  await a.sync()
  const book = server.book
  assert.equal(book.scope, scope + "/christmas")
  assert.equal(book.version, 1)
  assert.deepEqual(book.stars, [3, 2, 0, 0, 0, 0])
  assert.equal(a.data.choices.length, 2)
  assert.deepEqual(a.data, b.data)
  assert.throws(() => S.validate(book, scope, trip))
  assert.throws(() => S.validate({ ...book, version: 2 }, book.scope, trip))
  assert.throws(() => S.validate({ ...book, stars: star(3) }, book.scope, trip))
  book.runs[0].game = B.start(1)
  assert.throws(() => S.validate(book, book.scope, trip))
  assert.ok(b.choose(1))
  await b.sync()
  await a.sync()
  assert.equal(server.book.runs.length, 1)
  assert.deepEqual(a.data, b.data)
  a.dispose()
  b.dispose()
})

test("节日访客进度单独认领，不更改主线、其他 Zone、用户或 DID 的本机数据", async () => {
  const trip = B.festivals.find("christmas")
  const storage = memory()
  change(S.open({ storage }), { game: B.start(3) })
  const before = storage.getItem("moon-match.v7")
  change(S.open({ storage, trip }), { game: B.start(trip.main[1]), stars: [2, 0, 0, 0, 0, 0] })
  const { open, server } = backend(trip)
  const a = open({ storage })
  await a.sync()
  assert.equal(server.writes, 0)
  assert.equal(a.offer().data.game.level, trip.main[1])
  assert.ok(a.claim(a.offer()))
  await a.sync()
  assert.equal(a.offer(), undefined)
  assert.equal(server.book.runs[0].game.level, trip.main[1])
  assert.deepEqual(open({ storage }).data, a.data)
  for (const other of [{ user: "bob" }, { zone: "other.test" }, { did: "did:example:new" }]) {
    assert.equal(open({ storage, ...other }).data.game.level, trip.main[0])
  }
  assert.equal(storage.getItem("moon-match.v7"), before)
  storage.setItem("moon-match.journey.christmas.v1.guest", "{")
  assert.ok(S.open({ storage, trip }).warning)
  assert.equal(S.open({ storage }).data.game.level, 3)
  a.dispose()
})
