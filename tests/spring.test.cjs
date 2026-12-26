"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const B = require("../web/engine.js")
const Save = require("../web/save.js")
const Lessons = require("../web/lessons.js")
const Advice = require("../web/advice.js")
const Themes = require("../web/themes.js")

const trip = B.festivals.find("spring")
const winter = B.festivals.find("christmas")

test("春节从除夕到元宵自动换装，自选烤坊和独立旅程不受节期限制", () => {
  const auto = (day) => Themes.choose("auto", new Date(2027, 1, day, 23, 59)).id
  assert.equal(auto(4), "classic")
  assert.equal(auto(5), "spring")
  assert.equal(auto(6), "spring")
  assert.equal(auto(20), "spring")
  assert.equal(auto(21), "classic")
  const spring = Themes.choose("spring", new Date(2026, 11, 24))
  assert.equal(spring.music, "music/spring.mp3")
  assert.equal(new Set(spring.names).size, 6)
  assert.equal(spring.clips.length, 6)
  assert.equal(Themes.choose("christmas", new Date(2027, 1, 5)).id, "christmas")
  assert.deepEqual(trip.main, ["gate", "gold", "paper", "bowl", "lion", "home"].map((k) => "spring/" + k))
  const stars = trip.main.map(() => 0)
  for (const [i, id] of trip.main.entries()) {
    const route = B.festivals.plan(trip, stars)
    assert.equal(route.next, id)
    assert.deepEqual(trip.main.filter(route.opened), trip.main.slice(0, i + 1))
    assert.ok(winter.main.every((k) => !route.opened(k)))
    stars[i] = 3
  }
  const finish = B.festivals.plan(trip, stars)
  assert.ok(finish.earned)
  assert.equal(finish.stars, 18)
})

test("消到右灯，另一侧炸开十字，提示与教学和实际范围一致，续局不能再传火", () => {
  const [{ game, move, frame, after }] = Lessons.example("lantern")
  assert.deepEqual(frame.relays, [{ from: 26, to: 22, both: false }])
  assert.deepEqual(move.relays, frame.relays)
  assert.ok([22, 21, 23, 15, 29].every((i) => frame.hit.includes(i)))
  assert.deepEqual(frame.lit, [22])
  assert.deepEqual(game.lit, [])
  const info = Advice.explain(game, move.a, { stage: "guide", hint: move })
  assert.equal(info.badge, "对灯传火")
  assert.deepEqual(info.breaks, [26, 22])
  const saved = JSON.parse(JSON.stringify(after))
  assert.ok(Save.validGame(saved, trip))
  const replay = B.play(saved, { tool: "pin", a: 22 })
  assert.deepEqual(replay.frames.flatMap((f) => f.relays), [])
  assert.equal(replay.g.got[B.LANTERN], 1)
  for (const lit of [[26], [22, 22], [], null]) assert.ok(!Save.validGame({ ...saved, lit }, trip))
  saved.got[B.LANTERN] = 0
  assert.ok(!Save.validGame(saved, trip))
})

test("折叠同时命中双灯会扫过整排，工具不耗步，滚刀能接力点亮下一对", () => {
  const [{ game, move, frame, after }] = Lessons.example("together")
  assert.equal(after.used, 0)
  assert.equal(after.fold, 0)
  assert.deepEqual(frame.relays, [{ from: 30, to: 32, both: true }])
  assert.ok([29, 30, 31, 32, 33].every((i) => frame.hit.includes(i)))
  assert.ok(Lessons.discover(B.play(game, move), move).includes("together"))
  game.tiles[15] = game.tiles[18] = 11
  const chain = B.play(game, { a: 15 })
  assert.deepEqual(chain.frames[0].relays, [{ from: 15, to: 19, both: false }, { from: 32, to: 30, both: false }])
  assert.deepEqual(chain.g.lit, [15, 30])
  assert.equal(chain.g.got[B.LANTERN], 2)
})

test("汤圆入碗演示来自实际落子，汤圆不能被当成普通点心", () => {
  const [{ game, frame, after }] = Lessons.example("tangyuan")
  assert.equal(frame.caught.length, 1)
  const [{ from, to }] = frame.caught
  assert.equal(game.tiles[from], B.EGG)
  assert.equal(B.catalog[game.level].live[to + B.board(game).n], undefined)
  assert.equal(after.got[B.EGG], game.got[B.EGG] + 1)
  assert.ok(!B.play(game, { a: from, b: from - 1 }))
})

for (const id of trip.main) {
  const lv = B.catalog[id]
  test(lv.name + " · 对灯在有效格内镜像成对，四种配方逐步存档并通关", () => {
    assert.equal(lv.goals[B.LANTERN], lv.lanterns.length)
    assert.equal(new Set(lv.lanterns.flat()).size, 2 * lv.lanterns.length)
    const { col, row, n } = B.board(B.start(id))
    for (const [a, b] of lv.lanterns) {
      assert.equal(row(a), row(b))
      assert.equal(col(a) + col(b), n - 1)
      assert.ok(a < b && lv.live[a] && lv.live[b] && !lv.cover?.[a] && !lv.cover?.[b])
    }
    for (const recipe of [null, ...B.recipes]) {
      let g = B.start(id, false, recipe)
      assert.ok(!Save.validGame(g) && !Save.validGame(g, winter))
      for (let i = 0; i < lv.steps && g.status === "playing"; i++) {
        assert.ok(Save.validGame(g, trip))
        const move = B.hint(g)
        assert.ok(move)
        const { frames, g: next } = B.play(g, move)
        const relays = frames.flatMap((f) => f.relays)
        assert.deepEqual(move.relays, relays)
        assert.equal(next.got[B.LANTERN] - g.got[B.LANTERN], relays.length)
        assert.ok(frames.every((f) => f.hit.every((k) => lv.live[k] && f.before[k] !== B.EGG)))
        g = next
      }
      assert.ok(Save.validGame(g, trip))
      assert.equal(g.status, "won")
      assert.equal(g.lit.length, lv.lanterns.length)
      if (!recipe) assert.equal(B.stars(g), 3)
    }
  })
}
