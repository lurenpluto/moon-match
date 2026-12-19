const { test } = require("node:test")
const assert = require("node:assert/strict")
const B = require("../web/engine.js")
const Save = require("../web/save.js")
const Lessons = require("../web/lessons.js")
const Tips = require("../web/advice.js")

test("十字绳按邻接断开，孤结自行脱落，其他绳结仍锁住原食材", () => {
  const g = B.start(9)
  const f = B.play(g, B.hint(g)).frames[0]
  assert.ok(f.cracks.some((c) => g.cover[c.source] === B.ROPE))
  assert.equal(f.got[21] + f.cover.filter(Boolean).length, 9)
  assert.ok(f.cover.some(Boolean))
  for (const i of B.levels[9].rope) {
    assert.equal(f.after[i], g.tiles[i])
    if (f.cover[i]) assert.ok(B.cells.some((j) => f.cover[j] && B.adjacent(i, j)))
  }
})

test("冰窖留出十三格，连消逐块碎冰且不能直接操作冰块", () => {
  const g = B.start(13)
  assert.equal(g.cover.filter(Boolean).length, 36)
  assert.equal(B.play(g, { a: 16, b: 15 }), null)
  const f = B.play(g, B.hint(g)).frames[0]
  assert.ok(f.cracks.length > 0 && f.cracks.length < 36)
  for (const { i, source, layer } of f.cracks) {
    assert.equal(layer, B.ICE)
    assert.ok(B.adjacent(i, source))
    assert.ok(!f.hit.includes(i))
    assert.equal(f.after[i], g.tiles[i])
  }
})

test("曲奇盒六格共用三次冲击，直击只记一次，开盖保留食材", () => {
  const g = B.start(11), tin = B.levels[11].tin
  const tip = Tips.explain(g, tin[0])
  for (const i of tin) {
    assert.deepEqual(Tips.explain(g, i), tip)
    assert.equal(B.play(g, { a: i, tool: "pin" }), null)
  }
  for (let hits = 0; hits < 3; hits++) {
    g.got[23] = hits
    const f = B.play(g, { a: 14, tool: "pin" }).frames[0]
    assert.equal(f.cracks.length, 1)
    assert.equal(f.got[23], hits + 1)
    for (const i of tin) {
      assert.ok(!f.hit.includes(i))
      assert.equal(f.after[i], g.tiles[i])
      assert.equal(f.cover[i], hits === 2 ? 0 : B.TIN)
    }
  }
  const broken = B.start(11)
  broken.cover[tin[0]] = 0
  assert.ok(!Save.validGame(broken))
})

test("月光射线与自动选色不通过盒内食材泄露信息", () => {
  const g = B.start(11)
  g.tiles[4] = 25
  for (const a of [{ a: 4 }, { a: 4, b: 5 }]) {
    const first = B.play(g, a).frames[0]
    const other = structuredClone(g)
    B.levels[11].tin.forEach((i) => other.tiles[i] = g.tiles[5])
    const second = B.play(other, a).frames[0]
    assert.deepEqual(first.beams, second.beams)
    assert.deepEqual(first.cracks, second.cracks)
    assert.ok(first.beams[0].targets.every((j) => !g.cover[j]))
  }
})

test("面团错过才长，连消最多长一格，不覆盖设备、果酱，也不因使用工具而长", () => {
  const g = B.start(12)
  const first = B.play(g, { a: 1, b: 2 }), next = first.g
  const { i, source } = first.frames.at(-1).rise
  assert.ok(B.adjacent(i, source))
  assert.ok(!next.jam.includes(i) && B.food(next.tiles[i]))
  assert.equal(next.cover[i], B.DOUGH)
  assert.equal(B.remaining(B.levels[12], 24, next.got, next.cover), 5)
  assert.equal(next.used, 1)
  const second = B.play(next, { a: 46, b: 47 })
  assert.ok(second.frames.length > 1)
  assert.equal(second.g.cover.filter(Boolean).length, 6)
  assert.ok(second.frames.at(-1).rise)
  const hit = B.play(g, B.hint(g))
  assert.ok(hit.frames[0].cracks.length)
  assert.ok(hit.frames.every((f) => !f.rise))
  assert.ok(B.play(g, { tool: "pin", a: 2 }).frames.every((f) => !f.rise))
  assert.match(Tips.explain(g, 2, { selected: 1 }).text, /面团会多一格/)
  assert.ok(Save.validGame(next))
  next.got[24]++
  assert.ok(!Save.validGame(next))
})

test("面团有上限，收齐食材后必须清空所有新面团", () => {
  const g = B.start(12)
  for (const i of [22, 26, 30, 32]) g.cover[i] = B.DOUGH
  g.got[10] = 2
  g.got[5] = 12
  g.got[24] = 4
  const r = B.play(g, { a: 1, b: 2 })
  assert.ok(!r.frames.at(-1).rise)
  assert.equal(r.g.cover.filter(Boolean).length, B.levels[12].cap)
  assert.equal(r.g.status, "playing")
  r.g.cover.fill(0)
  assert.ok(B.complete(r.g))
})

test("普通三消有机会触发四种幸运掉落，预览和续玩不会重掷", () => {
  for (const [idx, id] of [[9, 27], [10, 26], [11, 25], [12, 28]]) {
    const g = B.start(idx), before = structuredClone(g)
    const h = B.hint(g)
    Tips.explain(g, h.a, { stage: "marked", hint: h })
    assert.deepEqual(g, before)
    const r = B.play(g, h)
    assert.deepEqual(B.play(JSON.parse(JSON.stringify(g)), h), r)
    assert.ok(r.g.tiles.includes(id))
    assert.ok(Lessons.discover(r, h).includes(String(id)))
    assert.ok(Save.validGame(r.g))
    assert.equal(B.play(g, { a: h.a, tool: "pin" }).frames[0].gifts.length, 0)
  }
  const plain = B.start(13)
  assert.deepEqual(B.play(plain, B.hint(plain)).frames[0].gifts, [])
})

test("糖晶球指定种类，爆米花炸九格，滚刀按方向切整行整列，支持新旧连携", () => {
  const g = B.start()
  for (const id of B.prizes) {
    g.tiles[24] = id
    const f = B.play(g, id === 25 ? { a: 24, b: 23 } : { a: 24 }).frames[0]
    if (id === 25) {
      assert.deepEqual(f.beams[0].targets, B.cells.filter((j) => f.before[j] === g.tiles[23]))
      assert.ok(f.beams[0].targets.length)
    } else if (id === 26) assert.deepEqual([...f.hit].sort(), [16, 17, 18, 23, 24, 25, 30, 31, 32])
    else {
      const axis = id === 27 ? B.row : B.col
      assert.equal(f.hit.length, 7)
      assert.ok(f.hit.every((i) => axis(i) === 3))
    }
    assert.ok(Tips.explain(g, 24).area.length)
  }
  for (const [x, y, combo] of [[25, 11, "all"], [26, 7, "burst"], [27, 26, "wide"], [6, 28, "cross"]]) {
    g.tiles[24] = x
    g.tiles[23] = y
    const move = { a: 23, b: 24 }
    const r = B.play(g, move)
    assert.equal(Lessons.discover(r, move)[0], combo)
    if (combo === "all") assert.equal(r.frames[0].hit.length, 49)
  }
})

test("0.1.3 按身份保留九关进度与教学设置，升级后可续玩半开礼盒", () => {
  const raw = JSON.stringify({ version: 3, stars: Array(9).fill(1), game: B.start(8), seen: ["6", "layers"],
    lessons: false, sound: false, custom: B.recipes[1] })
  const rows = new Map([["moon-match.v3.account.alice", raw]])
  const storage = { getItem: (k) => rows.get(k) ?? null, setItem: (k, v) => rows.set(k, v) }
  const s = Save.open("alice", storage)
  assert.equal(s.warning, "")
  assert.equal(s.data.version, 5)
  assert.deepEqual(s.data.seen, ["6", "layers"])
  assert.equal(s.data.lessons, false)
  assert.deepEqual(s.data.stars, [...Array(9).fill(1), ...Array(B.levels.length - 9).fill(0)])
  assert.ok(!Save.open(null, storage).data.seen.length)
  const start = B.start(11)
  const r = B.play(start, B.hint(start))
  assert.equal(r.g.got[23], 1)
  assert.equal(s.write({ ...s.data, game: r.g }), "")
  const saved = Save.open("alice", storage).data.game
  assert.deepEqual(B.play(saved, B.hint(saved)), B.play(r.g, B.hint(r.g)))
  assert.equal(rows.get("moon-match.v3.account.alice"), raw)
})
