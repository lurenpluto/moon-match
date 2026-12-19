const { test } = require("node:test")
const assert = require("node:assert/strict")
const B = require("../web/engine.js")
const Tips = require("../web/advice.js")
const Lessons = require("../web/lessons.js")
const Save = require("../web/save.js")

test("手册的合成、复烤与设备连携来自真实走法，示范不改动关卡", () => {
  const first = B.start()
  for (const [key, [name, [power]]] of Object.entries(Lessons.book)) {
    const clips = Lessons.example(key)
    const found = []
    for (const { game, move, frame } of clips) {
      const action = B.play(game, move)
      assert.deepEqual(frame, action.frames[0], name)
      found.push(...Lessons.discover(action, move))
    }
    if (power >= 19) continue
    assert.ok(found.includes(key), name)
    if (B.power(+key)) {
      assert.equal(clips[0].frame.gifts[0][1], power)
      assert.equal(clips[1].game.tiles[clips[1].move.a], power)
    }
  }
  assert.deepEqual(Lessons.example("layers").map(({ frame }) => frame.cracks[0].layer), [2, 1])
  assert.deepEqual(B.start(), first)
})

test("设备组合、连消合成与复烤分别识别，同一手同种发现只记一次", () => {
  const game = B.start()
  const action = { a: 23, b: 24 }
  for (const [x, y, key] of [[6, 9, "cross"], [9, 7, "wide"], [7, 7, "burst"], [7, 8, "all"]]) {
    game.tiles[23] = x
    game.tiles[24] = y
    const result = B.play(game, action)
    assert.equal(Lessons.discover(result, action)[0], key)
    assert.ok(!Lessons.discover(B.play(game, { a: 23 }), { a: 23 }).includes(key))
  }
  const base = B.play(B.start(), { a: 31, b: 24 })
  assert.deepEqual(Lessons.discover(base, { a: 31, b: 24 }), [])
  const extra = { gifts: [[1, 6], [2, 9]], count: 0 }
  assert.deepEqual(Lessons.discover({ frames: [...base.frames, extra, extra] }, action), ["6", "9"])
})

test("覆盖格不能点、交换、被工具选中、参与配对或自动匹配", () => {
  const g = B.start(8)
  const original = structuredClone(g)
  for (const action of [{ a: 9 }, { a: 9, b: 10 }, { a: 10, b: 9 }, { a: 9, tool: "pin" }]) {
    assert.equal(B.play(g, action), null)
  }
  assert.ok(B.turns(g).every(({ a, b }) => !g.cover[a] && !g.cover[b]))
  assert.deepEqual(g, original)
  g.tiles[8] = g.tiles[9] = g.tiles[10] = g.tiles[11] = 0
  assert.ok(B.matches(g.tiles).some((group) => group.includes(9)))
  assert.ok(B.matches(g.tiles, g.cover).every((group) => !group.includes(9)))
  assert.ok(!B.fold(g, "x").includes(9))
  g.cover[11] = 0
  assert.ok(!B.fold(g, "x").includes(11))
})

function coated() {
  const g = B.start()
  g.cover = Array(49).fill(0)
  g.got = Array(21).fill(0)
  g.cover[15] = 1
  g.cover[17] = 3
  g.cover[10] = g.cover[26] = 2
  return g
}

test("正交冲击不穿透、不传递到斜角，拆层后食材留在原位", () => {
  const g = coated()
  const { frames: [f], g: next } = B.play(g, { a: 31, b: 24 })
  assert.deepEqual(f.hit, [23, 24, 25])
  assert.deepEqual(f.cracks, [{ i: 17, source: 24, layer: 2 }, { i: 26, source: 25, layer: 2 }])
  assert.equal(next.cover[17], 1)
  assert.equal(next.cover[26], 0)
  assert.equal(next.cover[10], 2)
  assert.equal(next.cover[15], 1)
  assert.equal(f.got[20], 2)
  assert.equal(f.got.slice(0, 6).reduce((a, b) => a + b), 3)
  for (const i of [10, 15, 17, 26]) {
    assert.equal(f.from[i], i)
    assert.equal(next.tiles[i], g.tiles[i])
    assert.ok(!next.jam.includes(i))
  }
})

test("直击和多侧冲击同轮只拆一次，下一轮连消可拆第二层", () => {
  const g = coated()
  g.tiles[24] = 7
  const f = B.play(g, { a: 24 }).frames[0]
  assert.ok([16, 18, 24].every((i) => f.hit.includes(i)))
  assert.ok(!f.hit.includes(17))
  assert.deepEqual(f.cracks.filter((c) => c.i === 17), [{ i: 17, layer: 2, source: 17 }])
  const roll = B.play(g, { a: 24, tool: "pin" })
  assert.equal(roll.g.used, 0)
  assert.ok(roll.frames[0].cracks.some((c) => c.i === 26 && c.source === 26))
  const cascade = B.play(B.start(8, false, null, 2), { a: 29, b: 30 })
  assert.deepEqual(cascade.frames.flatMap((r) => r.cracks.filter((c) => c.i === 39).map((c) => c.layer)), [2, 1])
  assert.equal(cascade.g.cover[39], 0)
  assert.equal(cascade.g.used, 1)
  assert.ok(Save.validGame(cascade.g))
})

test("三份试烤的小抄标邻格、提示预告与第一轮一致，经典和预设配方均可交单", () => {
  for (const idx of [6, 7, 8]) {
    assert.equal(Lessons.intro(B.levels[idx]), ["sugar", "flour", "layers"][idx - 6])
    const g = B.start(idx)
    const at = g.cover.findIndex(Boolean)
    const info = Tips.explain(g, at)
    assert.equal(info.action, undefined)
    assert.deepEqual(info.area, B.cells.filter((i) => B.adjacent(i, at) && g.tiles[i] !== -1 && !g.cover[i]))
    const hint = B.hint(g)
    const { frames } = B.play(g, hint)
    assert.equal(frames.length, 1)
    assert.ok(hint.cracks)
    const step = Tips.explain(g, hint.area[0], { stage: "guide", hint })
    assert.deepEqual(step.breaks, frames[0].cracks.map((c) => c.i))
    for (const recipe of [null, ...B.recipes]) {
      let game = B.start(idx, false, recipe)
      while (game.status === "playing") {
        const move = B.hint(game)
        assert.ok(!game.cover[move.a] && !game.cover[move.b])
        game = B.play(game, move).g
        assert.ok(Save.validGame(game))
      }
      assert.equal(game.status, "won")
      assert.ok(game.cover.every((c) => !c))
    }
  }
})
