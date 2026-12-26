"use strict"

const MoonFestivals = (() => {
  const all = [{
    id: "christmas", theme: "christmas", art: "yule", name: "圣诞旅程", title: "星铃雪夜",
    reward: "星铃雪橇", letter: "最后一颗铃铛响起来了。雪橇在冰湖上转了个弯，六扇小窗同时亮起暖黄色的光。圣诞快乐，小烘焙师！",
    stops: [[31, 77], [57, 73], [77, 53], [49, 50], [23, 39], [52, 25]],
    bends: [[44, 64], [75, 78], [63, 41], [27, 60], [38, 32]],
    boards: [
      {
        key: "pine", name: "点亮第一棵树", guest: 0, shape: "圣诞树", trim: "pine", widths: [1, 3, 5, 3, 5, 7, 3],
        steps: 18, hue: 3, goals: { 4: 9, 2: 6, 10: 1 }, seed: 126,
        line: "想把第一炉面包挂在最亮的枝头！",
        help: ["10", "先在下层宽树枝铺果酱，再消到粉色格子，烤出一只夹心包。"],
        end: "草莓兔把小面包挂上树梢。咦，树下有一条冻住的围巾。",
      },
      {
        key: "scarf", name: "雪人的围巾", guest: 2, shape: "雪人", trim: "snow", widths: [3, 5, 3, 5, 7, 7, 5],
        steps: 20, hue: 1, goals: { 1: 10, 10: 1 }, seed: 143, ice: [16, 17, 18, 31, 38],
        line: "我的朋友冻得动不了，帮它松松围巾吧。",
        help: ["ice", "雪人的细脖子和两颗纽扣都结了冰。在冰边消除，让上下两团雪连起来。"],
        end: "雪人抖了抖围巾，一封系着红丝带的来信掉在雪地上。",
      },
      {
        key: "stocking", name: "袜尖的秘密", guest: 1, shape: "圣诞袜", trim: "sock",
        mask: ["#####..", "#####..", ".###...", ".###...", ".#####.", ".######", "..####."],
        steps: 22, hue: 2, goals: { 0: 10, 10: 2 }, seed: 129, tin: [32, 33, 39, 40], knocks: 3,
        line: "信上说，袜子里藏着一盒叮当响的礼物。",
        help: ["tin", "沿袜尖的曲奇盒边消三轮。先从左侧敲，连消也能敲开礼盒。"],
        end: "盒盖弹开，六颗小铃铛滚出来。其中三颗还少了一点月光。",
      },
      {
        key: "lights", name: "月光挂饰", guest: 5, shape: "圣诞树", trim: "pine", widths: [1, 3, 5, 3, 7, 5, 9, 3, 3],
        steps: 24, hue: 0, goals: { 3: 12, 10: 2 }, seed: 137, moons: [22, 38, 42],
        line: "让枝头的三颗月亮一起发光吧！",
        help: ["moon", "给两边的树枝铺上果酱，试试左右对折。树顶的月印可以单独点亮。"],
        end: "两只蓝莓冻踮起脚，把三颗发光的铃铛系在了雪橇上。",
      },
      {
        key: "ribbon", name: "解开红丝带", guest: 3, shape: "雪人", trim: "snow", widths: [3, 5, 5, 3, 7, 9, 9, 7, 5],
        steps: 25, hue: 1, goals: { 5: 17 }, seed: 126,
        rope: [30, 31, 32, 40, 49], ice: [12, 14, 56, 58, 60, 67],
        line: "雪橇的绳子缠住雪人啦，快帮它解开！",
        help: ["rope", "先沿脖子解绳结，孤零零的绳结会自己松开。再清理肚子上的冰。"],
        end: "滑轮鼠拉起雪橇，铃声穿过冰湖。还差最后一份早餐！",
      },
      {
        key: "delivery", name: "满载的圣诞袜", guest: 4, shape: "圣诞袜", trim: "sock",
        mask: ["...######", "...######", "....####.", "....####.", "....####.", "..######.", ".#######.", "########.", ".######.."],
        steps: 27, hue: 2, goals: { 31: 3, 10: 2 }, seed: 155, lanes: [4, 5, 6, 7],
        cream: [31, 32, 42, 43, 49, 50, 57, 58, 59, 65, 66],
        line: "请用大袜子接住三颗月亮蛋，赶上雪橇！",
        help: ["eggs", "先擦掉袜筒里的奶油，消掉鸡蛋正下方的点心，让它们落进篮子。"],
        end: "背篓熊把早餐放进雪橇，为每扇窗前的小袜子都装上了一份惊喜。",
      },
    ],
  }, {
    id: "spring", theme: "spring", art: "fair", name: "春节旅程", title: "灯火团圆夜",
    reward: "玉兔花灯", letter: "巷口的灯一盏盏亮到家门。背篓熊掀开锅盖，每只碗里都有一颗笑眯眯的汤圆。你的那碗，还热着呢！",
    stops: [[31, 76], [61, 75], [74, 51], [46, 55], [24, 39], [54, 25]],
    bends: [[45, 63], [81, 74], [62, 41], [25, 61], [38, 26]],
    boards: [
      {
        key: "gate", name: "巷口第一盏", guest: 0, shape: "红灯笼", trim: "lantern", widths: [3, 5, 7, 7, 7, 5, 3],
        steps: 17, hue: 0, goals: { 0: 10, 1: 8 }, seed: 287, lanterns: [[22, 26]],
        line: "门口黑漆漆的，先帮我把两边的灯都点亮吧！",
        help: ["lantern", "消到挂灯的格子，火光就会飞到另一盏灯，在那边炸开十字。"],
        end: "灯下有一张小纸条，画着三只金灿灿的元宝。",
      },
      {
        key: "gold", name: "元宝开口笑", guest: 1, shape: "金元宝", trim: "ingot",
        mask: ["..###..", "#.###.#", "#######", "#######", ".#####.", ".#####.", "..###.."],
        steps: 19, hue: 2, goals: { 2: 12, 10: 2 }, seed: 423, lanterns: [[15, 19], [30, 32]],
        line: "这两对花灯，能不能像我的元宝酥一样，一起开口笑？",
        help: ["together", "一轮同时消到同排两盏灯，会扫过整行。试试左右折叠，或用擀面杖。"],
        end: "元宝酥出炉了，狐狸在点心盒上贴了一朵红窗花。",
      },
      {
        key: "paper", name: "梅花映窗", guest: 5, shape: "剪纸窗花", trim: "paper",
        widths: [3, 5, 3, 7, 3, 5, 3], steps: 21, hue: 1, goals: { 3: 12, 10: 2 }, seed: 271,
        lanterns: [[9, 11], [22, 26], [37, 39]], ice: [10, 17, 24, 31, 38],
        line: "我剪左半朵，你剪右半朵。窗上的霜要怎么化呢？",
        help: ["ice", "薄冰把窗花分成两边。从冰旁消除，或让另一端的花灯帮你破冰。"],
        end: "冰花融化，两只蓝莓冻隔着窗，看见了桥边冒着热气的摊子。",
      },
      {
        key: "bowl", name: "汤圆过桥", guest: 2, shape: "金元宝", trim: "ingot",
        mask: ["...###...", "..#####..", "#.#####.#", "#########", "#########", ".#######.", ".#######.", "..#####..", "...###..."],
        steps: 23, hue: 2, goals: { 31: 3, 2: 12 }, seed: 489, lanes: [3, 4, 5],
        cream: [30, 31, 39, 41, 42, 49, 50, 58], lanterns: [[29, 33], [56, 60]],
        line: "汤圆要一颗颗过桥。帮我在桥底摆好青花碗！",
        help: ["tangyuan", "汤圆不能交换。清掉正下方的奶油和点心，让它落进青花碗。"],
        end: "最后一颗汤圆咕咚入碗。河对岸的舞狮队敲响了锣鼓。",
      },
      {
        key: "lion", name: "醒狮踏花", guest: 3, shape: "剪纸窗花", trim: "paper",
        widths: [3, 7, 5, 9, 7, 9, 5, 7, 3], steps: 25, hue: 3, goals: { 5: 18, 4: 12 }, seed: 406,
        lanterns: [[11, 15], [28, 34], [46, 52], [65, 69]], rope: [22, 31, 38, 39, 40, 41, 42, 49, 58],
        line: "小狮子踩到彩绳啦！舞到对街之前，得先解开这朵花。",
        help: ["rope", "先从两翼点灯，借十字火花剪短彩绳。落单的绳结会自己松开。"],
        end: "小狮子衔来一盏兔子灯，灯里藏着全家人的团圆请帖。",
      },
      {
        key: "home", name: "万家灯火", guest: 4, shape: "红灯笼", trim: "lantern", widths: [3, 5, 7, 9, 9, 9, 7, 5, 3],
        steps: 27, hue: 0, goals: { 31: 4, 10: 3 }, seed: 296, lanes: [3, 4, 5],
        lanterns: [[20, 24], [37, 43], [56, 60]], cream: [21, 23, 29, 33, 39, 41, 48, 50, 57, 59, 67],
        line: "桌子摆好了，只等最后四颗汤圆。大家一起吃才叫团圆！",
        help: ["lantern", "想一口气送下几颗汤圆？等它们落到同一排花灯上方，再把两盏一起点亮。"],
        end: "灯火连成一条回家的路。门开了，热气、笑声和一只蹦蹦跳跳的玉兔一起涌了出来。",
      },
    ],
  }]
  const catalog = {}
  for (const trip of all) {
    trip.side = []
    trip.main = trip.boards.map((board, index) => {
      const id = trip.id + "/" + board.key
      catalog[id] = { ...board, index, festival: trip.id }
      return id
    })
    trip.stations = Object.fromEntries(trip.main.map((id, order) => [id, {
      region: 0, order, point: trip.stops[order], parent: trip.main[order - 1], bend: trip.bends[order - 1],
    }]))
  }
  function plan(trip, stars) {
    const next = trip.main.findIndex((_, i) => !stars[i])
    const completed = stars.filter(Boolean).length
    return {
      next: trip.main[next], target: trip.main[next] ?? trip.main.at(-1), completed,
      stars: stars.reduce((a, b) => a + b, 0), earned: next < 0,
      opened: (id) => trip.main.includes(id) && (next < 0 || catalog[id].index <= next || stars[catalog[id].index] > 0),
    }
  }
  return { all, catalog, plan, find: (key) => all.find((trip) => trip.id === key) }
})()

if (typeof module !== "undefined") module.exports = MoonFestivals
