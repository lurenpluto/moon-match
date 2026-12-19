"use strict"

const Lessons = ((B) => {
  const book = {
    6: ["横擀面杖", [6], "四个横着排成一行，做出横擀面杖。连点它两次，擀掉整行。"],
    11: ["竖擀面杖", [11], "四个竖着排成一列，做出竖擀面杖。连点它两次，擀掉整列。"],
    7: ["泡芙炸弹", [7], "食材连成 T 或 L 形，烤出一只大泡芙。连点两次，炸开周围九格。"],
    9: ["滑轮鼠", [9], "四枚凑成田字，滑轮鼠就来啦！连点两次，它会优先取走三份订单食材。"],
    8: ["月光可颂", [8], "五枚连成直线。把可颂和一种食材交换，就能收走这种食材。"],
    10: ["果酱复烤", [18, 10], "先消除铺酱，下一手消到一格粉色果酱，整层复烤成夹心包。"],
    cross: ["十字擀开", [6, 11], "交换相邻设备，横竖两路一起扫过。设备本身的效果也会发动。"],
    wide: ["三道酥皮", [7, 6], "泡芙和擀面杖或滑轮鼠交换，横扫三行，纵扫三列。"],
    burst: ["双倍泡芙", [7, 7], "交换两只泡芙，爆开最多 7 × 7 格。越靠近中央，覆盖的范围越大。"],
    all: ["月光满盘", [8, 9], "月光可颂和任意其他设备交换，扫过整盘。覆盖的食材只会先被解开一层。"],
    sugar: ["糖丝小径", [19], "金色糖丝固定住食材。在它的上下左右消除一次，震断糖丝。再消食材才能收集。"],
    flour: ["面粉初雪", [20], "白色面粉霜会冻住食材。紧挨它消除，或用设备扫过，就能抖掉面粉霜。斜角不算。"],
    layers: ["千层糖霜", [20, 19], "白霜盖着金线，一轮只能震掉一层。先抖掉面粉霜，再震断糖丝，连消也能帮忙！"],
  }
  function discover(result, action) {
    const found = new Set()
    const { a, b } = action
    const first = result.frames[0]
    if (a !== b && B.power(first.before[a]) && B.power(first.before[b])) {
      const pair = [first.before[a], first.before[b]]
      found.add(pair.includes(8) ? "all" : pair.every((v) => v === 7) ? "burst" : pair.includes(7) ? "wide" : "cross")
    }
    for (const frame of result.frames) {
      if (frame.count) found.add("10")
      for (const [, id] of frame.gifts) found.add(String(id))
    }
    return [...found]
  }
  function intro(lv) {
    return lv.sugar && lv.flour ? "layers" : lv.sugar ? "sugar" : lv.flour ? "flour" : null
  }
  const openings = {
    6: [408, 17], 11: [196, 23], 7: [758, 31], 9: [35, 31], 8: [7087, 31], 10: [B.levels[0].seed, 31],
  }
  function example(key) {
    const clips = []
    const [seed, a] = openings[key] || []
    let game = B.start(0, false, null, seed)
    function step(move) {
      const { g, frames } = B.play(game, move)
      clips.push({ game, move, frame: frames[0] })
      game = g
    }
    const [x, y] = book[key][1]
    if (openings[key]) {
      step({ a, b: 24 })
      if (key === "10") step({ a: 25, b: 24 })
      else {
        game = { ...B.start(), tiles: game.tiles }
        const at = game.tiles.indexOf(x)
        step(x === 8 ? { a: at, b: at - 1 } : { a: at })
      }
    } else if (x >= 19) {
      game.cover = B.cells.map((i) => i === 17 ? key === "layers" ? 3 : x === 20 ? 2 : 1 : 0)
      game.got = Array(21).fill(0)
      step({ a: 31, b: 24 })
      if (key === "layers") step({ a: 10, b: 11 })
    } else {
      game.tiles[23] = x
      game.tiles[24] = y
      step({ a: 23, b: 24 })
    }
    return clips
  }
  return { book, discover, intro, example }
})(typeof module === "undefined" ? Bakery : require("./engine.js"))
if (typeof module !== "undefined") module.exports = Lessons
