const { test } = require("node:test")
const assert = require("node:assert/strict")
const B = require("../web/engine.js")
const Tips = require("../web/advice.js")
const Lessons = require("../web/lessons.js")
const Save = require("../web/save.js")
const runs = require("./breakfast-runs.json")

const lay = { a: 26, b: 25 }, swap = { a: 22, b: 23 }, fold = { tool: "x" }
function finish(g) {
  while (g.status === "playing") g = B.play(g, B.hint(g)).g
  assert.equal(g.status, "won", B.levels[g.level].name)
}

test("月印均在盘内且左右成对，教学与第七关走法一致", () => {
  const breakfast = B.levels.filter((lv) => lv.moons)
  assert.equal(breakfast.length, 6)
  for (const lv of breakfast) {
    assert.equal(new Set(lv.moons).size, lv.goals[B.MOON])
    for (const i of lv.moons) {
      assert.ok(lv.live[i] && B.col(i) !== 3 && lv.moons.includes(B.reflect(i, "x")))
    }
    assert.equal(Lessons.intro(lv), "moon")
  }
  const [start, end] = Lessons.example("moon")
  assert.deepEqual(start.move, lay)
  assert.deepEqual(end.move, swap)
  assert.deepEqual(end.frame.stamps, [23, 25])
})

test("第七关折叠省一步，横向交换能竖四连并保留折叠，两条路线都能交单", () => {
  const initial = B.start(14)
  assert.deepEqual(initial.tiles, B.start(2, false, null, 32).tiles)
  const jam = B.play(initial, lay).g
  assert.deepEqual(jam.jam, [23, 24, 25])
  assert.deepEqual(jam.lit, [])
  assert.deepEqual(B.pending(jam), [23, 25])
  assert.deepEqual(B.fold(jam, "x"), [23, 25])
  assert.ok(B.fold(jam, "x").every((i) => jam.tiles[i] === 2))
  const folded = B.play(jam, fold), exchanged = B.play(jam, swap)
  assert.equal(folded.g.steps, 20)
  assert.equal(folded.g.fold, 0)
  assert.equal(folded.frames.length, 3)
  assert.ok(folded.frames.slice(1).every((f) => !f.stamps.length))
  assert.equal(exchanged.g.steps, 19)
  assert.equal(exchanged.g.fold, 1)
  assert.deepEqual(exchanged.frames[0].gifts, [[23, 11]])
  assert.equal(exchanged.g.tiles[exchanged.frames[0].from.indexOf(23)], 11)
  assert.deepEqual(exchanged.g.jam, [16, 23, 30, 37])
  for (const { g, frames } of [folded, exchanged]) {
    assert.deepEqual(g.lit, [23, 25])
    assert.deepEqual(frames[0].stamps, g.lit)
    assert.equal(g.got[B.MOON], 2)
    assert.equal(g.got[10], 1)
    finish(g)
  }
})

test("普通扫过、错过旧酱不会亮印，双份配方和重复复烤不加印", () => {
  const g = B.start(14, false, { name: "双份蓝莓", flavor: 3, effect: "twins" })
  assert.deepEqual(B.play(g, { a: 23, tool: "pin" }).g.lit, [])
  const jam = B.play(g, lay).g
  const miss = B.play(jam, { a: 22, b: 29 }).g
  assert.deepEqual(miss.lit, [])
  assert.deepEqual(B.play(miss, { a: 23, tool: "pin" }).g.lit, [])
  const both = B.play(jam, swap).g
  assert.equal(both.got[10], 2)
  assert.deepEqual(both.lit, [23, 25])
  const again = B.play(both, { a: 23, tool: "pin" })
  assert.ok(again.frames[0].count)
  assert.deepEqual(again.frames[0].stamps, [])
  assert.equal(again.g.got[B.MOON], 2)
})

test("镜像配方铺到对面月印，任意交点复烤整层", () => {
  const recipe = { name: "镜面糖霜", flavor: 5, effect: "mirror" }
  const move = { a: 11, b: 12 }
  const plain = B.play(B.start(16), move).g
  const mirror = B.play(B.start(16, false, recipe), move).g
  assert.deepEqual(B.pending(plain), [19])
  assert.deepEqual(B.pending(mirror), [15, 19])
  assert.deepEqual(mirror.lit, [])
  const lit = B.play(mirror, { a: 5, tool: "pin" })
  assert.deepEqual(lit.frames[0].stamps, [15, 19])
  assert.ok(Save.validGame(lit.g))
})

test("小抄和提示区分铺酱与点亮，预览不推进棋局", () => {
  const g = B.start(14), h = B.hint(g)
  assert.deepEqual([h.a, h.b], [26, 25])
  assert.deepEqual(h.ready, [23, 25])
  assert.match(Tips.explain(g, 23, { stage: "guide", hint: h }).badge, /铺酱/)
  const jam = B.play(g, lay).g, before = structuredClone(jam)
  assert.deepEqual(B.hint(jam).stamps, [23, 25])
  const preview = Tips.explain(jam, 23, { selected: 22 })
  assert.match(preview.value, /点亮 2 枚/)
  assert.match(preview.text, /左右折叠/)
  assert.match(Tips.explain(jam, 25, { tool: "fold", axis: "x" }).value, /点亮 2 枚/)
  assert.deepEqual(jam, before)
})

test("交换错过旧酱时能推荐擀一行、左右或上下折叠，已用掉的工具不再提示", () => {
  for (const [level, used, axis] of [[16, 1, "pin"], [16, 4, "x"], [18, 5, "y"]]) {
    let g = B.start(level)
    while (g.used < used) g = B.play(g, B.hint(g)).g
    const hint = B.hint(g), before = structuredClone(g)
    assert.equal(hint.stamps.length, 0)
    const option = Tips.stampTool(g)
    assert.equal(option.axis ?? option.tool, axis)
    for (const i of option.area) {
      const info = Tips.explain(g, i, { stage: "guide", hint: { ...hint, guideTool: option } })
      assert.match(info.text, /再点提示看交换/)
      assert.deepEqual(B.play(g, info.action).frames[0].stamps, B.pending(g))
    }
    assert.deepEqual(g, before)
    assert.equal(Tips.stampTool({ ...g, fold: 0, pin: 0 }), undefined)
  }
})

test("六关经典配方逐手回放，分次点亮、连消、重洗与续玩保留原月印，预设配方也能交单", () => {
  let shuffled = 0
  assert.equal(Object.keys(runs).length, 6)
  for (const [level, lv] of B.levels.entries()) {
    if (!lv.moons) continue
    const run = runs[lv.name]
    assert.equal(lv.seed, run.seed)
    let g = B.start(level)
    const marks = new Set()
    for (const [a, b] of run.swaps) {
      const result = B.play(g, { a, b })
      assert.ok(result, lv.name)
      for (const f of result.frames) {
        for (const i of f.stamps) {
          assert.ok(g.jam.includes(i) && !marks.has(i))
          marks.add(i)
        }
        if (f.reshuffled && marks.size) shuffled++
      }
      g = JSON.parse(JSON.stringify(result.g))
      assert.ok(Save.validGame(g))
      assert.deepEqual(g.lit, [...marks])
      assert.equal(g.got[B.MOON], marks.size)
    }
    assert.equal(g.status, "won", lv.name)
    assert.equal(g.score, run.score)
    assert.ok(g.steps >= 0 && g.used === run.swaps.length)
    assert.deepEqual(marks, new Set(lv.moons))
    for (const r of B.recipes) finish(B.start(level, false, r))
  }
  assert.ok(shuffled > 0)
})

test("0.1.4 按身份升级保留十四关星级与进度，拒绝越界、重复、数量不符的月印", () => {
  const old = { version: 4, stars: Array(14).fill(2), game: B.start(12), sound: true, lessons: false,
    custom: B.recipes[2], seen: ["sugar", "dough", "26"] }
  const raw = JSON.stringify(old)
  const rows = new Map([["moon-match.v4.account.baker", raw]])
  const storage = { getItem: (k) => rows.get(k) ?? null, setItem: (k, v) => rows.set(k, v) }
  const s = Save.open("baker", storage)
  assert.equal(s.warning, "")
  assert.deepEqual(s.data, { ...old, stars: [...old.stars, ...Array(B.levels.length - old.stars.length).fill(0)], version: 5 })
  const game = B.play(B.play(B.start(14), lay).g, fold).g
  assert.equal(s.write({ ...s.data, game }), "")
  assert.deepEqual(Save.open("baker", storage).data.game, game)
  assert.equal(rows.get("moon-match.v4.account.baker"), raw)
  assert.deepEqual(Save.open(null, storage).data.seen, [])
  for (const lit of [null, [], [23], [25, 25], [23, 24], [23, 48]]) assert.ok(!Save.validGame({ ...game, lit }))
  assert.ok(!Save.validGame({ ...B.start(12), lit: [23] }))
})
