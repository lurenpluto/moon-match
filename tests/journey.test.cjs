"use strict"

const assert = require("node:assert/strict")
const test = require("node:test")
const Journey = require("../web/journey.js")
const Bakery = require("../web/engine.js")
const Lessons = require("../web/lessons.js")

const blank = () => Bakery.levels.map(() => 0)

test("三章地图覆盖每个烤盘一次，支线挂在本章主线上，逐站有可回放的教学", () => {
  const { routes, main, sides, stations, chapterOf } = Journey
  assert.deepEqual([...main, ...sides].sort((a, b) => a - b), Bakery.levels.map((_, i) => i))
  assert.deepEqual(main, [0, 1, 2, 3, 4, 5, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25])
  for (const [id, stop] of stations.entries()) {
    const route = routes[stop.region]
    assert.ok(chapterOf(id))
    assert.ok(stop.point.every((n) => n > 5 && n < 95))
    if (stop.side) assert.ok(route.main.includes(stop.parent))
    else assert.equal(stop.parent, main[stop.order - 1])
    const [key, copy] = Journey.lessons[id]
    assert.ok(copy && Lessons.book[key])
    assert.ok(Lessons.example(key).length)
  }
})

test("每章一星也能前进，不要求支线或三星。18 关后推荐未完成的支线，再集齐六枚章", () => {
  const stars = blank()
  const { main, sides, stations } = Journey
  for (const [index, id] of main.entries()) {
    const state = Journey.plan(stars)
    assert.equal(state.target, id)
    assert.equal(state.completed, index)
    assert.equal(state.stars, index)
    assert.equal(state.seals.filter((s) => s.earned).length, Math.floor(index / 6))
    for (const [i, step] of main.entries()) assert.equal(state.opened(step), i <= index)
    for (const side of sides) assert.equal(state.opened(side), !!stars[stations[side].parent])
    stars[id] = 1
  }
  assert.equal(Journey.plan(stars).rank, "晨光店长")
  for (const id of sides) {
    const state = Journey.plan(stars)
    assert.equal(state.target, id)
    assert.ok(state.opened(id))
    stars[id] = 3
  }
  const result = Journey.plan(stars)
  assert.equal(result.stars, 42)
  assert.equal(result.seals.filter((s) => s.earned).length, 6)
  assert.equal(result.target, 25)
  assert.equal(Journey.plan(stars.fill(3)).stars, 78)
})

test("旧档或自由选关跳关的星级可重玩，缺的主线仍按顺序推荐，地图不改记录", () => {
  const stars = blank()
  stars[11] = 3
  stars[14] = 2
  stars[25] = 1
  const plan = Journey.plan(Object.freeze(stars))
  assert.equal(plan.stars, 6)
  assert.equal(plan.target, 0)
  assert.ok(plan.opened(11) && plan.opened(14) && plan.opened(25))
  assert.ok(!plan.opened(15) && !plan.opened(6))
  assert.equal(plan.seals.some((s) => s.earned), false)
})

test("两步教学的棋盘建议可以实走，跟随现有配方也能复烤、亮双印和接蛋", () => {
  for (const recipe of [null, ...Bakery.recipes]) {
    for (const id of [0, 14, 22]) {
      let game = Bakery.start(id, false, recipe)
      for (let i = 0; i < 2; i++) {
        const move = Bakery.hint(game)
        game = Bakery.play(game, move).g
      }
      if (id === 0) assert.ok(game.got[10])
      if (id === 14) assert.equal(game.lit.length, 2)
      if (id === 22) assert.ok(game.got[Bakery.EGG])
    }
  }
})
