"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const B = require("../web/engine.js")
const Save = require("../web/save.js")
const Lessons = require("../web/lessons.js")

const trip = B.festivals.find("christmas")
const ids = trip.main

test("圣诞旅程有自己的六站、十八星和纪念章，保留原有 26 份订单", () => {
  assert.equal(B.levels.length, 26)
  assert.deepEqual(ids, ["pine", "scarf", "stocking", "lights", "ribbon", "delivery"].map((k) => "christmas/" + k))
  assert.deepEqual(ids.map((id) => B.catalog[id].live.filter(Boolean).length), [27, 35, 31, 39, 53, 51])
  const stars = ids.map(() => 0)
  for (const [i, id] of ids.entries()) {
    const route = B.festivals.plan(trip, stars)
    assert.equal(route.next, id)
    assert.equal(route.completed, i)
    assert.equal(route.earned, false)
    assert.equal(route.opened(0), false)
    assert.deepEqual(ids.filter(route.opened), ids.slice(0, i + 1))
    assert.deepEqual(trip.stations[id].point, trip.stops[i])
    assert.ok(Lessons.book[B.catalog[id].help[0]])
    stars[i] = 3
  }
  const finished = B.festivals.plan(trip, stars)
  assert.equal(finished.stars, 18)
  assert.equal(finished.earned, true)
  assert.equal(finished.next, undefined)
  assert.ok(ids.every(finished.opened))
})

for (const id of ids) test(id + " · 棋盘遮挡、四种配方全程续局和通关", () => {
  const lv = B.catalog[id]
  for (const i of [...(lv.moons ?? []), ...(lv.cover ?? []).flatMap((c, i) => c ? [i] : [])]) {
    assert.ok(lv.live[i])
  }
  assert.equal(Save.validGame(B.start(), trip), false)
  for (const recipe of [null, ...B.recipes]) {
    let g = B.start(id, false, recipe)
    assert.equal(Save.validGame(g), false)
    while (g.status === "playing") {
      assert.ok(Save.validGame(g, trip))
      const move = B.hint(g)
      assert.ok(move)
      g = B.play(g, move).g
      assert.ok(g.used <= lv.steps)
    }
    assert.ok(Save.validGame(g, trip))
    assert.equal(g.status, "won", recipe?.name ?? "经典")
  }
})
