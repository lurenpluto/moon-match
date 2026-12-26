"use strict"

const Lessons = ((B) => {
  const book = {
    6: ["横擀面杖", [6], "四个横着排成一行，做出横擀面杖。连点它两次，擀掉整行。"],
    11: ["竖擀面杖", [11], "四个竖着排成一列，做出竖擀面杖。连点它两次，擀掉整列。"],
    7: ["泡芙炸弹", [7], "食材连成 T 或 L 形，烤出一只大泡芙。连点两次，炸开周围九格。"],
    9: ["滑轮鼠", [9], "四枚凑成田字，滑轮鼠就来啦！连点两次，它会优先取走三份订单食材。"],
    8: ["月光可颂", [8], "五枚连成直线。把可颂和一种食材交换，就能收走这种食材。"],
    10: ["果酱复烤", [18, 10], "先消除铺酱，下一手消到一格粉色果酱，整层复烤成夹心包。"],
    cross: ["十字擀开", [6, 11], "相邻的擀面杖、滚刀或滑轮鼠互换，横竖两路一起扫过。"],
    wide: ["三道酥皮", [7, 6], "用泡芙或爆米花交换擀面杖、滚刀或滑轮鼠，可扫过三行三列。"],
    burst: ["双倍泡芙", [7, 7], "两枚泡芙或爆米花互换，爆开最多 7 × 7 格。越靠近中央，覆盖的范围越大。"],
    all: ["月光满盘", [8, 9], "月光可颂或糖晶球与其他设备交换，扫过整盘。覆盖的食材先拆一层。"],
    25: ["月光糖晶球", [25], "深夜特训的幸运掉落。和食材交换，月光会收走全盘同类。与设备交换则扫过全盘！"],
    26: ["爆米花炸弹", [26], "深夜特训的幸运掉落。点一下，嘭！周围九格一起炸开。拖向相邻设备可以连携。"],
    27: ["横披萨滚刀", [27], "深夜特训的幸运掉落。连点两次，刀轮沿箭头切过一整行。也能与邻格交换。"],
    28: ["竖披萨滚刀", [28], "深夜特训的幸运掉落。连点两次，刀轮沿箭头切过一整列。也能与邻格交换。"],
    rope: ["烘焙麻绳", [21], "沿绳边消除，逐段剪断十字麻绳。失去所有相邻绳段的孤结，会自己松开。"],
    ice: ["糖霜薄冰", [22], "从边缘一块块敲碎薄冰。相邻消除和设备直击都能破冰，解冻后才能收集食材。"],
    tin: ["曲奇盒", [23], "在盒子任一边消除或用设备敲它，每轮记一次。第三次就能打开，连消也算！"],
    dough: ["生面团", [24], "碰到任意一团就能阻止发酵。整手没碰到，面团会多粘一格，最多八格。免费工具不会催发。"],
    moon: ["点亮月印", [29], "先在紫色月牙上铺果酱，下一手消到这层酱的任意一格，整层酱下的月印都会点亮。左右折叠也能复烤！"],
    cream: ["奶油云朵", [30], "露出半边也算盖住了一整格。在旁边消除一次，或用设备扫过，就能把奶油抹开。"],
    belt: ["回转烤盘", [33, 30], "每走一步，金属轨道上的点心、奶油和果酱顺时针转一格。转出的组合也能消！免费工具不会转动烤盘。"],
    lantern: ["对灯传火", [34], "同一排的两盏灯是一对。消到任一盏，另一盏就炸开十字。每对只传一次火，亮起金光就算完成。"],
    together: ["双灯齐亮", [34, 34], "一轮消到一对灯，就会扫过整行！对称的点心相同时用左右折叠，或直接擀这一行。"],
    tangyuan: ["汤圆入碗", [31, 32], "汤圆不能交换或炸掉。消除下方的点心，借对灯的火花化开奶油，让汤圆滚进青花碗。"],
    eggs: ["鸡蛋入篮", [31, 32], "鸡蛋不能交换，也不会被炸碎。消除它下面的点心，化开挡路的奶油，落到底就会自动收进篮子。"],
    oven: ["八步出炉", [33], "牛角包还剩八步！看它背后的食材，凑同色消除或用设备救它。免费工具不倒计时，烤糊整关最多少一星。"],
    sugar: ["糖丝小径", [19], "金色糖丝固定住食材。在它的上下左右消除一次，震断糖丝。再消食材才能收集。"],
    flour: ["面粉初雪", [20], "白色面粉霜会冻住食材。紧挨它消除，或用设备扫过，就能抖掉面粉霜。斜角不算。"],
    layers: ["千层糖霜", [20, 19], "白霜盖着金线，一轮只能震掉一层。先抖掉面粉霜，再震断糖丝，连消也能帮忙！"],
  }
  function discover(result, action) {
    const found = new Set()
    const { a, b } = action
    const first = result.frames[0]
    if (a !== b && B.power(first.before[a]) && B.power(first.before[b])) {
      const pair = [first.before[a], first.before[b]].map(B.kind)
      found.add(pair.includes(8) ? "all" : pair.every((v) => v === 7) ? "burst" : pair.includes(7) ? "wide" : "cross")
    }
    for (const frame of result.frames) {
      if (frame.relays?.some((r) => r.both)) found.add("together")
      if (frame.count) found.add("10")
      for (const [, id] of frame.gifts) found.add(String(id))
    }
    return [...found]
  }
  function intro(lv) {
    if (lv.lesson) return lv.lesson
    if (lv.moons) return "moon"
    if (lv.midnight) return lv.rope ? "rope" : lv.ice ? "ice" : lv.tin ? "tin" : "dough"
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
      clips.push({ game, move, frame: frames[0], after: g })
      game = g
    }
    const [x, y] = book[key][1]
    const workshop = B.levels.findIndex((lv) => lv.lesson === key)
    if (key === "lantern") {
      game = B.start("spring/gate")
      step(B.hint(game))
    } else if (key === "together") {
      game = B.start("spring/gold")
      step({ tool: "x" })
    } else if (key === "tangyuan") {
      game = B.start("spring/bowl")
      for (let i = 0; i < 3; i++) game = B.play(game, B.hint(game)).g
      step(B.hint(game))
    } else if (workshop >= 0) {
      game = B.start(workshop)
      if (key === "eggs") {
        step({ a: 35, b: 36 })
        step({ a: 45, b: 46 })
      } else if (key === "oven") {
        step({ a: 67, b: 68 })
        step({ a: 51, b: 52 })
      } else step(B.hint(game))
    } else if (key === "moon") {
      game = B.start(B.levels.findIndex((lv) => lv.moons))
      step({ a: 26, b: 25 })
      step({ a: 22, b: 23 })
    } else if (openings[key]) {
      step({ a, b: 24 })
      if (key === "10") step({ a: 25, b: 24 })
      else {
        game = { ...B.start(), tiles: game.tiles }
        const at = game.tiles.indexOf(x)
        step(x === 8 ? { a: at, b: at - 1 } : { a: at })
      }
    } else if (B.prizes.includes(x)) {
      game.tiles[24] = x
      step(x === 25 ? { a: 24, b: 23 } : { a: 24 })
    } else if (x >= 21) {
      game = B.start(B.levels.findIndex((lv) => lv[key]))
      if (key === "dough") step({ a: 1, b: 2 })
      if (key === "tin") game.got[23] = B.levels[game.level].knocks - 1
      step(B.hint(game))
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
