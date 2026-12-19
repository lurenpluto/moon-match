"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const B = require("../web/engine.js")
const P = require("../web/practice.js")
const Save = require("../web/save.js")
const Tips = require("../web/advice.js")

test("第三章的 7×7 和 9×9 开局可逐手重放，提示、教学和存档校验不会改变掉落", () => {
  for (let index = 20; index < 26; index++) {
    const lv = B.levels[index]
    let g = B.start(index)
    assert.equal(B.board(g).n, index < 23 ? 7 : 9)
    const start = structuredClone(g)
    for (const i of B.board(g).cells) if (lv.live[i]) assert.ok(Tips.explain(g, i))
    assert.deepEqual(g, start)
    while (g.status === "playing") {
      const previous = structuredClone(g)
      const h = B.hint(g)
      const r = B.play(g, h)
      assert.deepEqual(g, previous)
      assert.deepEqual(r, B.play(JSON.parse(JSON.stringify(previous)), { a: h.a, b: h.b }))
      assert.ok(Save.validGame(r.g), lv.name + " " + r.g.used)
      assert.equal(r.frames.filter((f) => f.shift).length, Number(!!lv.belt))
      g = r.g
    }
    assert.equal(g.status, "won")
    assert.equal(g.got[B.CLOUD], lv.cream.length)
    assert.equal(g.got[B.EGG], lv.goals[B.EGG] ?? 0)
    if (lv.oven) {
      assert.equal(g.oven.burnt, 0)
      assert.equal(g.got[B.CROISSANT], 2)
    }
  }
})

test("九列棋盘的四连、田字格、列消与折叠按实际宽度计算，不跨行", () => {
  const g = B.start(24), b = B.board(g)
  assert.equal(b.reflect(62, "x"), 54)
  assert.equal(b.reflect(62, "y"), 26)
  assert.ok(!b.adjacent(53, 54))
  assert.ok(b.adjacent(53, 62))
  for (const [cells, gift] of [[[44, 53, 62, 71], 11], [[60, 61, 69, 70], 9], [[73, 74, 75, 76], 6]]) {
    const t = Array(81).fill(-1)
    cells.forEach((i) => t[i] = 4)
    assert.deepEqual(B.matches(t), [cells])
    assert.equal(b.special(cells), gift)
  }
  g.tiles[71] = 11
  const f = B.play(g, { a: 71 }).frames[0]
  assert.deepEqual(f.hit.sort((a, b) => a - b), [17, 26, 35, 44, 53, 62, 71])
  assert.match(P.describeMove(g, { a: 62, b: 71 }), /7行第9列.*↓/)
})

test("奶油整格锁住，一次邻消揭开。整圈连同果酱与覆盖一起转，转出的连消不再转圈", () => {
  const start = B.start(20)
  assert.equal(B.play(start, { a: 9, b: 8 }), null)
  assert.match(Tips.explain(start, 9).text, /半边/)
  const first = B.play(start, B.hint(start)).frames[0]
  assert.ok(first.cracks.length)
  for (const { i, layer, source } of first.cracks) {
    assert.equal(layer, B.CREAM)
    assert.equal(first.cover[i], 0)
    assert.ok(B.board(start).adjacent(source, i))
    assert.ok(!first.hit.includes(i))
  }
  const { belt } = B.levels[21]
  let g = B.start(21), cascaded = false
  assert.deepEqual(belt.slice(0, 6), [8, 9, 10, 11, 12, 19])
  assert.equal(B.play(g, { a: 8, b: 9 }), null)
  const free = B.play(g, { tool: "pin", a: 0 })
  assert.ok(free.frames.every((f) => !f.shift))
  assert.equal(free.g.used, 0)
  while (g.status === "playing") {
    const { frames, g: next } = B.play(g, B.hint(g))
    const f = frames.find((v) => v.shift)
    assert.equal(frames.filter((v) => v.shift).length, 1)
    for (const [k, i] of belt.entries()) {
      const to = belt[(k + 1) % belt.length]
      assert.equal(f.shift.tiles[to], f.after[i])
      assert.equal(f.shift.cover[to], f.cover[i])
      assert.equal(f.shift.jam.includes(to), f.jam.includes(i))
    }
    if (frames.at(-1) !== f) {
      cascaded = true
      assert.deepEqual(frames[frames.indexOf(f) + 1].before, f.shift.tiles)
      assert.ok(B.matches(f.shift.tiles, f.shift.cover).length)
    }
    g = next
  }
  assert.ok(cascaded)
})

test("鸡蛋不能换或炸，奶油托住蛋，底行消除后入篮，再从上沿补货", () => {
  const g = B.start(22)
  const eggs = g.tiles.flatMap((id, i) => id === B.EGG ? [i] : [])
  assert.equal(eggs.length, 2)
  assert.ok(eggs.every((i) => B.levels[22].lanes.includes(i)))
  assert.equal(B.play(g, { a: eggs[0], b: eggs[0] + 7 }), null)
  assert.ok(!B.turns(g).some((m) => eggs.includes(m.a) || eggs.includes(m.b)))
  const blast = B.play(g, { tool: "pin", a: eggs[0] })
  assert.ok(eggs.every((i) => !blast.frames[0].hit.includes(i)))
  const test = B.start(22)
  const egg = test.tiles.indexOf(B.EGG)
  test.tiles[egg] = 1
  test.tiles[15] = B.EGG
  const below = B.play(test, { tool: "pin", a: 43 }).frames[0]
  assert.equal(below.after[15], B.EGG)
  const r = B.play(B.play(g, { a: 35, b: 36 }).g, { a: 45, b: 46 })
  assert.equal(r.g.got[B.EGG], 1)
  assert.equal(r.frames.flatMap((f) => f.caught).length, 1)
  assert.equal(r.frames.at(-1).arrivals.length, 1)
  assert.ok(r.frames.at(-1).arrivals[0] < 7)
  assert.equal(r.g.tiles.filter((t) => t === B.EGG).length, 2)
})

test("倒计时按有效步数推进，最后一手可救，烤糊后保留通关星且整关只扣一次", () => {
  const g = B.start(24)
  assert.equal(g.oven.left, 8)
  assert.equal(B.play(g, { a: g.oven.at, b: g.oven.at }), null)
  const prep = B.play(g, { a: 67, b: 68 }).g
  assert.equal(prep.oven.left, 7)
  prep.oven.left = 1
  const saved = B.play(prep, { a: 51, b: 52 }).g
  assert.equal(saved.got[B.CROISSANT], 1)
  assert.equal(saved.oven.at, -1)
  assert.equal(saved.oven.burnt, 0)
  const pin = B.play(prep, { tool: "pin", a: prep.oven.at }).g
  assert.equal(pin.used, prep.used)
  assert.equal(pin.got[B.CROISSANT], 1)
  const cold = B.play(g, { tool: "pin", a: 73 }).g
  assert.equal(cold.oven.left, 8)
  const expired = B.play({ ...g, oven: { ...g.oven, left: 1 } }, { a: 67, b: 68 })
  assert.equal(expired.g.status, "playing")
  assert.equal(expired.g.oven.burnt, 1)
  assert.ok(expired.frames.at(-1).heat.burnt >= 0)
  assert.ok(Save.validGame(expired.g))
  const won = { ...expired.g, status: "won" }
  assert.equal(B.stars(won), 2)
  won.oven.burnt++
  assert.equal(B.stars(won), 2)
  won.used = B.levels[24].steps
  assert.equal(B.stars(won), 1)
})

test("尺寸、奶油、蛋和烤箱异常的棋盘不能进入档案或练习单", () => {
  for (const change of [
    (g) => g.tiles.pop(), (g) => g.cover.pop(), (g) => g.cover[0] = B.CREAM,
    (g) => g.cover[10] = 0, (g) => g.tiles[72] = B.EGG, (g) => g.got[B.EGG] = 5,
    (g) => g.oven.left = 9, (g) => g.oven.at = 10, (g) => g.oven.other = 1,
    (g) => g.oven.burnt = 3, (g) => delete g.oven,
  ]) {
    const bad = B.start(25)
    change(bad)
    assert.equal(Save.validGame(bad), false, String(change))
  }
  const old = B.start()
  old.tiles[2] = B.EGG
  assert.equal(Save.validGame(old), false)
})

test("练习单识别大棋盘、接蛋和救牛角包，所有候选先验解，不偷偷更换尺寸", () => {
  assert.deepEqual(P.rules("大棋盘，两手接鸡蛋", "auto", 3, "none"), { goal: "egg", limit: 2, ban: "none", size: 9 })
  assert.equal(P.rules("9×9 牛角包", "auto", 3, "none", 7).size, 7)
  for (const goal of ["egg", "oven", "two", "bun", "pin", "fold"]) {
    const filter = P.rules("", goal, 2, "power", 9)
    const pool = P.candidates(B.start(14), [], filter, 0)
    assert.ok(pool.length, goal)
    for (const card of pool) {
      assert.equal(P.summary(card).size, 9)
      assert.equal(P.verified(card, { ...filter, size: 7 }), false)
      assert.ok(P.verified(card, filter))
      for (const path of card.paths) assert.ok(P.replay(card, path).solved)
    }
  }
  assert.deepEqual(P.candidates(B.start(14), [], P.rules("", "moon", 3, "none", 9)), [])
})
