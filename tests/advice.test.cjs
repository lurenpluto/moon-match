const { test } = require("node:test")
const assert = require("node:assert/strict")
const B = require("../web/engine.js")
const T = require("../web/advice.js")

test("第一次只解释高亮原因，第二次按箭头解释两端，保留配方的双份效果", () => {
  const start = B.start(0, false, B.recipes[1])
  const first = B.hint(start)
  const area = T.explain(start, 24, { stage: "guide", hint: first })
  assert.match(area.text, /草莓/)
  assert.deepEqual(area.pattern, [23, 24, 25])
  const g = B.play(start, first).g
  const hint = B.hint(g)
  const peek = (i, stage) => T.explain(g, i, { hint, stage })
  assert.equal(peek(24, "guide").badge, "复烤交点")
  assert.doesNotMatch(peek(24, "guide").text, /向左|向右|移到|滑/)
  assert.match(peek(24, "marked").text, /右边的牛奶/)
  assert.match(peek(25, "marked").text, /向左滑/)
  assert.equal(peek(25, "marked").value, "夹心包 × 2")
  assert.deepEqual(peek(24, "marked").pattern, [24, 31, 38])
  g.recipe = { name: "草莓酥", flavor: 0, effect: "puff" }
  assert.match(peek(24, "marked").value, /爆开一圈/)
})

test("选定后只看实际相邻交换，无效交换、镜像、新酱和折叠搭档各有说明", () => {
  const g = B.start(0, false, { name: "草莓镜子", flavor: 0, effect: "mirror" })
  assert.equal(T.explain(g, 1, { selected: 0 }).value, "不扣步")
  assert.equal(T.explain(g, 24, { selected: 31 }).value, "镜像铺酱")
  const after = B.play(g, { a: 31, b: 24 }).g
  const fold = T.explain(after, 23, { tool: "fold", axis: "x" })
  assert.deepEqual(fold.area, [23, 25])
  assert.match(fold.text, /第 5 列/)
  assert.match(fold.value, /夹心包/)
  assert.equal(T.explain(after, 24, { tool: "fold", axis: "x" }).badge, "未配对")
  assert.equal(T.explain(after, 24, { tool: "pin" }).value, "夹心包 × 1")
})

test("不动的蓝莓可以等另一颗来三消，也会指出直接四连会做出什么", () => {
  const start = B.start()
  const passive = T.explain(start, 6)
  assert.equal(passive.badge, "留在原位")
  assert.deepEqual(passive.pattern, [6, 13, 20])
  assert.deepEqual(passive.action, { a: 12, b: 13 })
  const four = T.explain(start, 17)
  assert.equal(four.value, "横擀面杖")
  assert.equal(four.symbol, B.special(four.pattern))
})

test("设备图示与游戏合成规则一致，激活范围按异形烤盘试算", () => {
  for (const [id, [, , cells]] of Object.entries(T.equipment)) {
    assert.equal(B.special(cells), +id)
    const g = B.start(5)
    g.tiles[24] = +id
    const tip = T.explain(g, 24, { selected: 24 })
    assert.equal(tip.symbol, +id)
    assert.match(tip.text, /再点一次/)
    assert.deepEqual(tip.area, B.play(g, { a: 24 }).frames[0].hit)
  }
})

test("两件设备交换，或用可颂选定食材，说明与第一轮结果一致", () => {
  for (const [x, y, words] of [
    [6, 11, /十字/], [7, 7, /7×7/], [7, 9, /三行三列/], [8, 6, /清空整盘/], [8, 3, /所有蓝莓/],
  ]) {
    const g = B.start()
    g.tiles[24] = x
    g.tiles[25] = y
    const preview = T.explain(g, 25, { selected: 24 })
    assert.match(preview.text, words)
    assert.deepEqual(preview.area, B.play(g, { a: 24, b: 25 }).frames[0].hit)
    if (B.power(y)) assert.equal(T.explain(g, 24).badge, "设备连携")
  }
})

test("六关逐格查看不改棋局，无空格建议，推荐的走法可重放", () => {
  for (let level = 0; level < 6; level++) {
    let g = B.start(level)
    for (let turn = 0; turn < 4; turn++) {
      const before = structuredClone(g)
      for (const i of B.cells) {
        const info = T.explain(g, i)
        if (!B.levels[level].live[i]) {
          assert.equal(info, null)
          continue
        }
        assert.ok(info.text && info.badge && info.label && info.value)
        assert.doesNotMatch(JSON.stringify(info), /undefined|NaN/)
        if (info.action) assert.deepEqual(info.area, B.play(g, info.action).frames[0].hit)
      }
      assert.deepEqual(g, before)
      g = B.play(g, B.hint(g)).g
    }
  }
})
