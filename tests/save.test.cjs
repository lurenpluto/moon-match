const { test } = require("node:test")
const assert = require("node:assert/strict")
const B = require("../web/engine.js")
const Save = require("../web/save.js")

function memory() {
  const rows = new Map()
  return {
    getItem: (k) => rows.get(k) ?? null,
    setItem: (k, v) => rows.set(k, v),
  }
}

test("每关每步从存档恢复，提示不消耗步数，下一手掉落、连消和订单一致", () => {
  const storage = memory()
  const store = Save.open(null, storage)
  for (let i = 0; i < B.levels.length; i++) {
    let g = B.start(i)
    while (g.status === "playing") {
      const before = structuredClone(g)
      assert.equal(store.write({ ...store.data, game: g }), "")
      const loaded = Save.open(null, storage)
      assert.equal(loaded.warning, "")
      assert.deepEqual(loaded.data.game, before)
      const h = B.hint(g)
      assert.deepEqual(g, before)
      const turn = B.play(g, h)
      assert.deepEqual(B.play(loaded.data.game, h), turn)
      assert.ok(h.area.length && h.area.every((j) => turn.frames[0].hit.includes(j)))
      assert.equal(h.rebake, turn.frames[0].bun >= 0)
      g = turn.g
    }
    assert.equal(g.status, "won")
    assert.equal(B.hint(g), null)
  }
})

test("开炉先看横排，复烤指向实际交点，配方与口味跨刷新仍能出双份", () => {
  const storage = memory()
  const s = Save.open(null, storage)
  const g = B.start(0, false, B.recipes[1])
  assert.deepEqual(B.hint(g), { a: 31, b: 24, area: [23, 24, 25], rebake: false })
  const jam = B.play(g, B.hint(g)).g
  s.write({ ...s.data, game: jam })
  const restored = Save.open(null, storage).data.game
  assert.deepEqual(B.hint(restored), { a: 25, b: 24, area: [24], rebake: true })
  assert.equal(B.play(restored, B.hint(restored)).g.got[10], 2)
})

test("异形烤盘、配方、免费工具和慢慢烤可在每手后恢复", () => {
  const storage = memory()
  const s = Save.open(null, storage)
  for (let i = 0; i < 6; ++i) {
    for (const r of B.recipes) {
      let g = B.start(i, true, r)
      for (const action of [{ tool: "x" }, { tool: "pin", a: 24 }, null]) {
        g = B.play(g, action ?? B.hint(g)).g
        assert.equal(s.write({ ...s.data, game: g }), "")
        assert.deepEqual(Save.open(null, storage).data.game, g)
      }
    }
  }
})

test("首版记录保留，访客迁移一次，账号可选择是否带回，互不合并", () => {
  const storage = memory()
  const old = JSON.stringify({
    stars: [2, 3, 0, 0, 1, 0], custom: B.recipes[2], recipe: B.recipes[2], level: 4, slow: true, sound: false,
  })
  storage.setItem("moon-match.v1", old)
  const guest = Save.open(null, storage)
  const alice = Save.open("alice", storage), bob = Save.open("bob", storage)
  assert.deepEqual(guest.data.game, B.start(4, true, B.recipes[2]))
  assert.deepEqual(guest.data.stars, [...JSON.parse(old).stars, ...Array(B.levels.length - 6).fill(0)])
  assert.equal(guest.data.sound, false)
  assert.deepEqual(alice.legacy, guest.data)
  assert.equal(alice.data.custom, null)
  alice.write(alice.legacy)
  bob.write(bob.data)
  guest.write({ ...guest.data, game: B.start(2) })
  assert.equal(Save.open("bob", storage).legacy, undefined)
  assert.equal(Save.open("bob", storage).data.game.level, 0)
  assert.equal(Save.open("alice", storage).data.game.level, 4)
  assert.equal(Save.open(null, storage).data.game.level, 2)
  assert.equal(storage.getItem("moon-match.v1"), old)
})

test("0.1.2 存档按原身份接续，星级、订单和下一手保留，教学偏好隔离", () => {
  const storage = memory()
  const g = B.play(B.start(), { a: 31, b: 24 }).g
  const profile = { version: 2, stars: [2, 1, 3, 0, 0, 0], sound: false, game: g, custom: B.recipes[2] }
  const old = JSON.stringify(profile)
  storage.setItem("moon-match.v2.account.alice", old)
  const start = Save.open("alice", storage)
  assert.equal(start.warning, "")
  assert.deepEqual(start.data, {
    ...profile, version: 5, stars: [...profile.stars, ...Array(B.levels.length - 6).fill(0)], seen: [], lessons: true,
  })
  assert.equal(start.write({ ...start.data, seen: ["6"], lessons: false }), "")
  const loaded = Save.open("alice", storage).data
  assert.deepEqual(loaded.seen, ["6"])
  assert.equal(loaded.lessons, false)
  assert.deepEqual(B.play(loaded.game, B.hint(g)), B.play(g, B.hint(g)))
  assert.equal(storage.getItem("moon-match.v2.account.alice"), old)
  assert.equal(Save.open(null, storage).data.game.used, 0)
  assert.deepEqual(Save.open("bob", storage).data.seen, [])
  storage.setItem("moon-match.v2", old)
  assert.deepEqual(Save.open(null, storage).data, start.data)
})

test("双层存档允许只剩内层，拒绝层数、内容或目标进度不符", () => {
  const game = B.start(8)
  const next = B.play(game, B.hint(game)).g
  assert.equal(next.cover[11], 1)
  assert.ok(Save.validGame(next))
  for (const change of [
    (g) => g.cover[11] = 2,
    (g) => g.cover[10] = 1,
    (g) => g.got[20]++,
    (g) => g.tiles[11] = 7,
    (g) => g.jam.push(11),
  ]) {
    const bad = structuredClone(next)
    change(bad)
    assert.ok(!Save.validGame(bad))
  }
})

test("坏档、未知版本与不稳定的棋盘只提示不覆盖", () => {
  const storage = memory()
  const base = Save.open(null, storage).data
  const raw = (extra) => JSON.stringify({ ...base, game: { ...base.game, ...extra } })
  for (const bad of [
    "{", "null", JSON.stringify({ ...base, version: 6 }), raw({ tiles: Array(49).fill(0) }),
    raw({ tiles: B.start(2).tiles }), raw({ level: 8 }), raw({ seed: -7 }), raw({ used: 12 }),
    raw({ got: [3] }), raw({ status: "won" }), raw({ jam: [7, 7, 7], flavors: [1] }),
    raw({ pin: 5 }), raw({ recipe: { ...B.recipes[1], effect: "free" } }),
  ]) {
    storage.setItem("moon-match.v5", bad)
    const s = Save.open(null, storage)
    assert.ok(s.warning)
    assert.ok(s.write(base))
    assert.equal(storage.getItem("moon-match.v5"), bad)
  }
  const old = memory()
  old.setItem("moon-match.v1", "{")
  assert.ok(Save.open(null, old).write(base))
  assert.equal(old.getItem("moon-match.v1"), "{")
  assert.equal(old.getItem("moon-match.v5"), null)
})

test("存储不可用、写满和多标签页冲突都保留上次存档", () => {
  const storage = memory()
  const a = Save.open(null, storage), b = Save.open(null, storage)
  assert.ok(Save.open(null, undefined).warning)
  a.write(a.data)
  assert.match(b.write({ ...b.data, sound: false }), /另一页/)
  storage.setItem = () => { throw Error("full") }
  assert.match(a.write({ ...a.data, sound: false }), /空间/)
  assert.deepEqual(Save.open(null, storage).data, a.data)
})
