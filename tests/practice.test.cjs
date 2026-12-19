const { test } = require("node:test")
const assert = require("node:assert/strict")
const B = require("../web/engine.js")
const P = require("../web/practice.js")

const base = { goal: "auto", ban: "none", limit: 3 }
const lay = { a: 26, b: 25 }
const missed = { a: 22, b: 29 }
const fold = { tool: "x" }
function memory() {
  const start = B.start(14), jam = B.play(start, lay).g
  const history = [{ g: start, move: lay }, { g: jam, move: missed }]
  return { g: B.play(jam, missed).g, history }
}

test("中文灵感解析步数、双印、工具与禁用条件", () => {
  assert.deepEqual(P.rules("不用炸弹，三步内让双胞胎一起吃到面包", "auto", 4, "none"),
    { goal: "pair", limit: 3, ban: "bomb" })
  assert.deepEqual(P.rules("两手内对折，不用设备", "auto", 3, "none"),
    { goal: "fold", limit: 2, ban: "power" })
  assert.deepEqual(P.rules("擀一行", "auto", 4, "bomb"), { goal: "pin", limit: 4, ban: "bomb" })
  assert.equal(P.rules("烤两只面包", "auto", 3, "none").goal, "two")
  assert.equal(P.rules("试试月印", "auto", 3, "none").goal, "moon")
})

test("本局错过复烤时保留当时的第一手，交换和折叠都能过关，原局和掉落不变", () => {
  const { g, history } = memory()
  const before = structuredClone({ g, history })
  const [c] = P.candidates(g, history, base, 600)
  assert.equal(c.goal, "pair")
  assert.deepEqual(c.original, [lay, missed])
  assert.equal(P.replay(c, c.original).solved, false)
  assert.equal(c.paths.length, 2)
  assert.deepEqual(c.paths.map(([first]) => first), [lay, lay])
  const a = P.replay(c, c.paths[0]), b = P.replay(c, c.paths[1])
  assert.ok(a.made.includes("竖擀面杖"))
  assert.deepEqual([a.stamps, b.stamps, a.buns, b.buns], [2, 2, 1, 1])
  assert.deepEqual([a.cost, a.fold, b.cost, b.fold], [2, 1, 1, 0])
  assert.deepEqual({ g, history }, before)
  assert.deepEqual(B.play(g, B.hint(g)).g, B.play(before.g, B.hint(before.g)).g)
})

test("限时搜题结束后每一种条件都有本地题，含两手双份和三手连烤，解答都能重放", () => {
  for (const limit of [2, 3, 4]) for (const ban of Object.keys(P.bans)) {
    for (const goal of Object.keys(P.goals)) {
      const filter = { goal, limit, ban }
      const pool = P.candidates(B.start(), [], filter, 0)
      assert.ok(pool.length, goal)
      for (const card of pool) {
        assert.equal(card.source, "店长私藏")
        assert.ok(P.verified(card, filter))
        for (const path of card.paths) {
          assert.ok(path.length <= limit)
          assert.equal(P.replay(card, path).solved, true)
        }
      }
    }
  }
  const two = P.candidates(B.start(), [], { ...base, limit: 4, goal: "two" }, 0)
  assert.deepEqual([...new Set(two.map((c) => c.paths[0].length))].sort(), [2, 3, 4])
})

test("所有烤盘都能选题，选过的配方、用掉的工具和月印随棋局保留", () => {
  for (const [level, lv] of B.levels.entries()) {
    const g = B.start(level, false, B.recipes[0])
    const before = structuredClone(g)
    const cards = P.candidates(g, [], base, 45)
    assert.ok(cards.length && cards.length <= 5, lv.name)
    for (const card of cards) {
      assert.ok(P.verified(card, base), lv.name)
      if (card.source === "此刻的烤盘") assert.deepEqual(card.start, g)
    }
    assert.deepEqual(g, before)
  }
  const g = B.play(B.play(B.start(14), lay).g, fold).g
  const cards = P.candidates(g, [], { ...base, goal: "fold" })
  assert.ok(cards.every((c) => c.source === "店长私藏"))
  const other = P.candidates(g, [], base, 300).find((c) => c.source === "此刻的烤盘")
  assert.equal(other.start.fold, 0)
  assert.deepEqual(other.start.lit, [23, 25])
})

test("禁用设备覆盖直接发动、行扫、连锁爆米花和配方爆破，不消耗工具", () => {
  const g = B.start(0)
  g.tiles[0] = 6
  const card = { start: g, ...base, goal: "bun", ban: "power" }
  const tap = { a: 0, b: 0 }
  assert.equal(P.step(card, g, tap), null)
  assert.ok(P.step({ ...card, ban: "bomb" }, g, tap))
  g.tiles[2] = 26
  for (const action of [tap, { tool: "pin", a: 1 }, { a: 2, b: 2 }]) {
    assert.equal(P.step({ ...card, ban: "bomb" }, g, action), null)
  }
  assert.equal(g.pin, 1)
  const s = B.start(14, false, { name: "蓝莓泡芙", flavor: 3, effect: "puff" })
  const jam = B.play(s, lay).g
  assert.equal(P.step({ ...card, start: s, ban: "bomb" }, jam, fold), null)
  assert.equal(jam.fold, 1)
})

test("提示能跟随已验解的路线，走偏后只提供可行提示，原订单步数耗尽时练习可继续", () => {
  const start = B.start(14)
  start.steps = 1
  const [card] = P.candidates(start, [], { ...base, goal: "pair" }, 400)
  assert.equal(card.start.steps, 1)
  const first = P.findNext(card, start, [])
  const { g } = P.step(card, start, first)
  assert.equal(P.step(card, g, P.findNext(card, g, [first])).solved, true)
  const jam = B.play(start, lay).g
  jam.status = "playing"
  assert.ok(P.step(card, jam, P.findNext(card, jam, [lay])).solved)
  assert.equal(P.findNext(card, jam, [missed, missed, missed]), undefined)
  assert.equal(start.steps, 1)
})

test("只发必要摘要，拒绝非法题号、额外字段、泄底提示、超出限制或失效的走法", () => {
  const filter = { ...base, goal: "pair", ban: "bomb" }
  const pool = P.candidates(B.start(14), [], filter)
  const card = pool[0]
  const info = JSON.stringify(pool.map(P.summary))
  assert.doesNotMatch(info, /seed|tiles|game|steps|got|history|start|original|moves|paths|stars|user_id/)
  const reply = { id: card.id, order: "我想和你分一只蓝莓包。", hint: "月牙会记住果酱的味道。" }
  assert.equal(P.accept(reply, pool, filter).clue, reply.hint)
  for (const wrong of [{ id: "P8" }, { id: 0 }, { order: "<img>" }, { hint: "第 3 行走" },
    { hint: "点燃炸弹吧" }, { a: 5 }, { hint: "↔".repeat(59) }, { hint: null }]) {
    assert.equal(P.accept({ ...reply, ...wrong }, pool, filter), null)
  }
  assert.equal(P.accept(reply, pool, { ...filter, limit: 4 }), null)
  assert.equal(P.accept(reply, pool, { ...filter, ban: "none" }), null)
  card.paths[0][0] = { a: -1, b: 500 }
  assert.equal(P.accept(reply, pool, filter), null)
})
