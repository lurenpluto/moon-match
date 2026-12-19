const { test } = require("node:test")
const assert = require("node:assert/strict")
const B = require("../web/engine.js")

const first = { a: 31, b: 24 }, second = { a: 25, b: 24 }
function stable(g) {
  assert.equal(g.tiles.length, B.board(g).cells.length)
  for (const i of B.board(g).cells) {
    if (B.levels[g.level].live[i]) assert.ok(B.food(g.tiles[i]) || B.power(g.tiles[i]) || g.tiles[i] === B.EGG)
    else assert.equal(g.tiles[i], -1)
  }
  assert.deepEqual(B.matches(g.tiles, g.cover), [])
  assert.ok(B.turns(g).length)
  assert.ok(g.jam.every((i) => B.levels[g.level].live[i]))
}
test("夹心按烤盘位置复烤，只有主动消除留下新痕", () => {
  const g = B.start()
  const one = B.play(g, first)
  assert.deepEqual(one.g.jam, [23, 24, 25])
  assert.equal(one.g.got[0], 3)
  const two = B.play(one.g, second)
  assert.equal(two.frames[0].bun, 24)
  assert.equal(two.frames[0].hit.length, 5)
  assert.equal(two.g.got[10], 1)
  assert.deepEqual(two.g.jam, [24, 31, 38])
  assert.equal(two.g.steps, g.steps - 2)
  assert.deepEqual(g, B.start())
  assert.deepEqual(one, B.play(g, { a: 24, b: 31 }))
})
test("配方真的改变同一局，效果限于指定食材", () => {
  function bake(flavor, effect) {
    const one = B.play(B.start(0, false, { name: "试烤", flavor, effect }), first)
    return B.play(one.g, second)
  }
  assert.equal(bake(0, "twins").g.got[10], 2)
  assert.equal(bake(1, "twins").g.got[10], 1)
  assert.equal(bake(0, "puff").frames[0].hit.length, 10)
  const g = B.start(0, false, { name: "试烤", flavor: 1, effect: "mirror" })
  const a = B.play(g, { a: 16, b: 17 }).g
  assert.ok(a.jam.includes(16) && a.jam.includes(18))
})
test("拒绝不相邻、空位、无效交换，不动种子与步数", () => {
  const g = B.start(2), before = structuredClone(g)
  for (const pair of [[1, 5], [6, 7], [0, 1], [10, 10]]) {
    assert.equal(B.play(g, { a: pair[0], b: pair[1] }), null)
  }
  assert.equal(B.play(B.start(), { a: 0, b: 1 }), null)
  assert.deepEqual(g, before)
})
test("横、竖、方、拐角、长线都能组合出设备", () => {
  for (
    const [ids, value] of [[[1, 2, 3, 4], 6], [[0, 7, 14, 21], 11], [[3, 4, 10, 11], 9], [
      [0, 1, 2, 9, 16],
      7,
    ], [[0, 1, 2, 3, 4], 8]]
  ) {
    const t = Array(49).fill(-1)
    for (const i of ids) t[i] = 0
    assert.equal(B.special(B.matches(t)[0]), value)
  }
})
test("设备支持点击、交换、连锁和组合，洞外不结算", () => {
  const g = B.start(5)
  g.tiles[23] = 6
  g.tiles[24] = 11
  const single = B.play(g, { a: 23 })
  assert.ok(single.frames[0].hit.includes(3))
  assert.ok(!single.frames[0].hit.includes(1))
  g.tiles[23] = 8
  const result = B.play(g, { a: 23, b: 24 })
  assert.equal(result.frames[0].hit.length, B.levels[5].live.filter(Boolean).length)
  stable(result.g)
  const normal = B.start()
  normal.tiles[0] = 8
  assert.ok(B.play(normal, { a: 0, b: 1 }).frames[0].hit.includes(6))
  normal.tiles[0] = 9
  assert.equal(B.play(normal, { a: 0 }).frames[0].hit.length, 4)
})
test("两件免费工具不能绕过首单夹心教学", () => {
  const folded = B.play(B.start(), { tool: "x" }).g
  const rolled = B.play(folded, { a: 9, tool: "pin" }).g
  assert.equal(rolled.status, "playing")
  assert.equal(rolled.got[10], 0)
})
test("折叠只取对称同类，工具不耗步且各限一次", () => {
  for (const tool of ["x", "y"]) {
    const g = B.start(), ids = B.fold(g, tool)
    assert.ok(ids.length >= 2)
    for (const id of ids) assert.ok(ids.includes(B.reflect(id, tool)))
    const x = B.play(g, { tool })
    assert.deepEqual(x.frames[0].hit, ids)
    assert.equal(x.g.steps, g.steps)
    assert.equal(B.play(x.g, { tool }), null)
    const y = B.play(x.g, { a: 12, tool: "pin" })
    assert.ok(y.frames[0].hit.length >= 7)
    assert.equal(y.g.steps, g.steps)
    assert.equal(B.play(y.g, { a: 12, tool: "pin" }), null)
  }
})
test("最后一步优先交单，失败不能偷走下一步，慢慢烤不限步", () => {
  const g = B.start()
  g.steps = 1
  const lost = B.play(g, first).g
  assert.equal(lost.status, "lost")
  assert.equal(B.play(lost, second), null)
  assert.equal(B.play({ ...g, slow: true }, first).g.status, "playing")
  g.got[1] = 9
  g.got[10] = 1
  g.got[0] = 6
  assert.equal(B.play(g, first).g.status, "won")
})
test("全部固定开局逐手复跑均能完成订单", () => {
  for (const [index, level] of B.levels.entries()) {
    let g = B.start(index)
    while (g.status === "playing") {
      stable(g)
      const a = index === 0 && g.used === 0 ? first : index === 0 && g.used === 1 ? second : level.cream ? B.hint(g) : B.turns(g)[0]
      g = B.play(g, a).g
    }
    assert.equal(g.status, "won", level.name)
    assert.ok(B.stars(g) > 0)
  }
})
test("变化种子和配方的连续模拟，消除后棋盘始终完整且可操作", () => {
  for (let level = 0; level < B.levels.length; level++) {
    for (let seed = 1; seed <= 20; seed++) {
      let g = B.start(level, false, B.recipes[seed % 3], seed)
      stable(g)
      while (g.status === "playing") {
        const all = B.turns(g)
        const move = all[(seed * 3 + g.used) % all.length]
        const result = B.play(g, move)
        assert.ok(result)
        assert.ok(result.g.score > g.score)
        assert.ok(result.frames.length < 60)
        g = result.g
        stable(g)
      }
    }
  }
})
