"use strict"

const Bakery = (() => {
  function geometry(n) {
    const cells = Array.from({ length: n * n }, (_, i) => i)
    const row = (i) => Math.floor(i / n)
    const col = (i) => i % n
    const adjacent = (i, j) => Math.abs(col(i) - col(j)) + Math.abs(row(i) - row(j)) === 1
    const reflect = (i, axis) => axis === "x" ? i + n - 1 - 2 * col(i) : i + (n - 1 - 2 * row(i)) * n
    const square = (i, r = 1) =>
      cells.filter((j) => Math.abs(row(i) - row(j)) <= r && Math.abs(col(i) - col(j)) <= r)
    function special(ids) {
      if (ids.length < 4) return null
      const sameRow = ids.every((i) => row(i) === row(ids[0]))
      const sameCol = ids.every((i) => col(i) === col(ids[0]))
      if (sameRow || sameCol) return ids.length > 4 ? 8 : sameRow ? 6 : 11
      return ids.length === 4 ? 9 : 7
    }
    const shapes = []
    for (const i of cells) {
      if (col(i) < n - 2) shapes.push([i, i + 1, i + 2])
      if (row(i) < n - 2) shapes.push([i, i + n, i + 2 * n])
      if (row(i) < n - 1 && col(i) < n - 1) shapes.push([i, i + 1, i + n, i + n + 1])
    }
    const local = cells.map((i) => shapes.filter((s) => s.includes(i)))
    const neighbors = cells.flatMap((i) =>
      [i + 1, i + n].filter((j) => j < cells.length && adjacent(i, j)).map((j) => [i, j])
    )
    return { n, cells, row, col, adjacent, reflect, square, special, shapes, local, neighbors }
  }
  const layouts = { 7: geometry(7), 9: geometry(9) }
  const { cells, row, col } = layouts[7]
  const board = (g) => layouts[levels[g.level].size]
  function circuit(n, [left, top, right, bottom]) {
    const loop = []
    for (let x = left; x < right; x++) loop.push(top * n + x)
    for (let y = top; y < bottom; y++) loop.push(y * n + right)
    for (let x = right; x > left; x--) loop.push(bottom * n + x)
    for (let y = bottom; y > top; y--) loop.push(y * n + left)
    return loop
  }
  const food = (x) => Number.isInteger(x) && x >= 0 && x < 6
  const prizes = [25, 26, 27, 28]
  const effectsByPrize = { 25: 8, 26: 7, 27: 6, 28: 11 }
  const kind = (id) => effectsByPrize[id] ?? id
  const power = (x) => Number.isInteger(x) && [6, 7, 8, 9, 11].includes(kind(x))
  const ROPE = 4, ICE = 5, TIN = 6, DOUGH = 7, MOON = 29
  const CREAM = 8, CLOUD = 30, EGG = 31, BASKET = 32, CROISSANT = 33, LANTERN = 34
  const coating = (layer) => layer === CREAM ? CLOUD : layer <= 3 ? layer === 1 ? 19 : 20 : 17 + layer
  const names = [
    "草莓",
    "牛奶",
    "星星黄油",
    "蓝莓",
    "薄荷马卡龙",
    "面粉",
    "横擀面杖",
    "泡芙炸弹",
    "月光可颂",
    "滑轮鼠",
    "夹心包",
    "竖擀面杖",
  ]
  names[19] = "糖丝"
  names[20] = "面粉霜"
  names.push("烘焙麻绳", "糖霜薄冰", "曲奇盒", "生面团", "月光糖晶球", "爆米花炸弹", "横披萨滚刀", "竖披萨滚刀", "月印", "云朵奶油", "月亮蛋", "收蛋篮", "牛角包", "对灯")
  const story = [
    {
      name: "初雪开炉",
      guest: 0,
      shape: "方糖",
      widths: [7, 7, 7, 7, 7, 7, 7],
      hue: 0,
      steps: 18,
      goals: { 0: 9, 1: 9, 10: 1 },
      seed: 2097995396,
      line: "窗外下雪啦，来烤一炉草莓牛奶包吧！",
      end: "草莓兔把刚出炉的第一只面包放在窗台，给晚归的朋友。",
    },
    {
      name: "星灯小径",
      guest: 3,
      shape: "花窗",
      widths: [3, 5, 7, 7, 7, 5, 3],
      hue: 1,
      steps: 19,
      goals: { 2: 12, 3: 9 },
      seed: 2481,
      line: "给我星星和蓝莓，路上我来点灯！",
      end: "滑轮鼠一路点亮了林间小灯。远处的树洞里，有两点蓝光闪了一下。",
    },
    {
      name: "雨天的拥抱",
      guest: 2,
      shape: "爱心",
      mask: [".##.##.", "#######", "#######", "#######", ".#####.", "..###..", "...#..."],
      hue: 2,
      steps: 21,
      goals: { 4: 10, 1: 10, 10: 1 },
      seed: 903,
      line: "想吃热乎乎的夹心包，带一份上路。",
      end: "小鸭收起伞，指指屋檐下的一串脚印。是谁冒着雨来敲门呢？",
    },
    {
      name: "背篓里的麦香",
      guest: 4,
      shape: "蜂蜜罐",
      widths: [5, 3, 5, 7, 7, 7, 5],
      hue: 3,
      steps: 22,
      goals: { 5: 13, 2: 10, 10: 2 },
      seed: 4134,
      line: "把多的面粉装好，明天也能吃上面包。",
      end: "背篓熊捡到了三张湿漉漉的饭票。每一张都盖着小小的皇冠印。",
    },
    {
      name: "月光蝴蝶结",
      guest: 0,
      shape: "蝴蝶结",
      mask: ["##...##", "###.###", "#######", ".#####.", "#######", "###.###", "##...##"],
      hue: 1,
      steps: 23,
      goals: { 0: 12, 4: 12, 3: 12 },
      seed: 581,
      line: "这一炉要分成两篮，试试把烤盘对折！",
      end: "草莓兔系好了蝴蝶结。炉火渐暗，后门传来三声轻轻的敲门声。",
    },
    {
      name: "雪夜最后一单",
      guest: 1,
      shape: "小皇冠",
      mask: ["#..#..#", "##.#.##", "#######", "#######", "#######", ".#####.", ".#####."],
      hue: 0,
      steps: 23,
      goals: { 0: 12, 1: 12, 10: 3 },
      seed: 783,
      line: "一个大一点，另外两个……要一样大。",
      end: "树洞里的葡萄冻轻轻一跳，啵！变成了两只蓝莓冻。狐狸把两个一样大的面包递了过去。",
    },
    {
      name: "糖丝小径",
      guest: 3,
      shape: "糖纸",
      mask: ["##...##", "#######", "#######", ".#####.", "#######", "#######", "##...##"],
      hue: 1,
      steps: 19,
      goals: { 0: 9, 2: 9 },
      sugar: [10, 16, 18, 30, 32, 38],
      seed: 9,
      line: "在糖丝旁边消一消，帮我解开糖结吧！",
      end: "滑轮鼠把最后一缕糖丝绕成蝴蝶结，系在了纸袋上。",
    },
    {
      name: "面粉初雪",
      guest: 4,
      shape: "吐司",
      widths: [5, 7, 7, 5, 5, 5, 5],
      hue: 2,
      steps: 21,
      goals: { 5: 10, 10: 2 },
      flour: [9, 11, 22, 26, 31, 37, 39],
      seed: 5,
      line: "面粉落得像雪。紧挨着消除就能抖掉它。",
      end: "背篓熊抖了抖围裙，窗外的雪还在下，屋里的雪已经化啦。",
    },
    {
      name: "千层糖霜",
      guest: 5,
      shape: "双耳杯",
      widths: [5, 5, 7, 7, 7, 5, 3],
      hue: 0,
      steps: 24,
      goals: { 10: 2 },
      sugar: [9, 11, 23, 25, 37, 39],
      flour: [9, 11, 21, 27, 37, 39],
      seed: 129,
      line: "先抖落白霜，再解开金线。试试连消吧！",
      end: "双胞胎一人托着半只千层酥，奶油店长在中间挤了一颗爱心。",
    },
    {
      name: "十字面包结", guest: 3, shape: "方糖", widths: [7, 7, 7, 7, 7, 7, 7],
      steps: 20, hue: 1, goals: { 2: 10, 10: 1 }, seed: 193,
      rope: [10, 17, 22, 23, 24, 25, 26, 31, 38],
      line: "剪开十字绳，单独的小结会自己松开！",
      end: "滑轮鼠把剪下的绳子系成了小小的秋千。",
    },
    {
      name: "冰糖花窗", guest: 2, shape: "花窗", widths: [5, 7, 7, 7, 7, 7, 5],
      steps: 22, hue: 1, goals: { 3: 9, 10: 2 }, seed: 617,
      ice: [3, 9, 10, 11, 15, 16, 17, 18, 19, 22, 23, 25, 26, 29, 30, 31, 32, 33, 37, 38, 39, 45],
      line: "从冰花的边缘开始，听听碎冰的声音。",
      end: "雨衣鸭推开冰窗，看见了藏在窗台下的小红盒。",
    },
    {
      name: "曲奇小秘密", guest: 1, shape: "礼盒", widths: [5, 7, 7, 7, 7, 7, 5],
      steps: 21, hue: 2, goals: { 0: 11, 10: 2 }, seed: 96,
      tin: [16, 17, 18, 23, 24, 25], knocks: 3,
      line: "在礼盒边上敲三次，猜猜藏了什么？",
      end: "狐狸笑着把空盒子收好。盖子上还留着小熊的爪印。",
    },
    {
      name: "面团逃跑啦", guest: 4, shape: "吐司", widths: [5, 7, 7, 7, 7, 7, 5],
      steps: 23, hue: 0, goals: { 5: 12, 10: 2 }, seed: 1025,
      dough: [15, 19, 29, 33], cap: 8,
      line: "每手碰到一团，它们就没空长大啦。",
      end: "小熊把最后一团面轻轻按回了烤模，盖好小毯子。",
    },
    {
      name: "极夜冰窖", guest: 5, shape: "冰窖", widths: [7, 7, 7, 7, 7, 7, 7],
      steps: 26, hue: 1, goals: { 1: 12, 10: 2 }, seed: 20,
      ice: cells.filter((i) => Math.abs(row(i) - 3) + Math.abs(col(i) - 3) > 2),
      line: "只剩中央一小片，借道具开出一条路！",
      end: "冰窖深处，双胞胎找到了一整桶月光牛奶。明早见！",
    },
    {
      name: "同一个月亮", guest: 5, shape: "爱心",
      mask: [".##.##.", "#######", "#######", "#######", ".#####.", "..###..", "...#..."],
      steps: 21, hue: 1, goals: { 3: 12, 10: 2 }, seed: 32, moons: [23, 25], opening: [26, 25],
      line: "想要两只盖着同一个月亮的面包！",
      end: "双胞胎把面包并排放好，两个小月牙刚好拼成一个笑脸。",
    },
    {
      name: "两扇晨窗", guest: 2, shape: "花窗", widths: [3, 5, 7, 7, 7, 5, 3],
      steps: 22, hue: 0, goals: { 1: 12, 10: 2 }, seed: 1, moons: [15, 19],
      line: "隔得远也没关系，月印可以分开烤。",
      end: "小鸭推开两扇花窗。一边是月亮，一边是刚刚醒来的太阳。",
    },
    {
      name: "两只小耳朵", guest: 0, shape: "兔耳",
      mask: [".##.##.", ".##.##.", ".##.##.", "#######", "#######", ".#####.", "..###.."],
      steps: 23, hue: 2, goals: { 0: 12, 10: 2 }, seed: 6, moons: [15, 19],
      line: "请把月亮烤在我的两只耳朵上！",
      end: "草莓兔动了动耳朵。藏在炉子后面的小老鼠也跟着动了动。",
    },
    {
      name: "系个蝴蝶结", guest: 3, shape: "蝴蝶结",
      mask: ["##...##", "###.###", "#######", ".#####.", "#######", "###.###", "##...##"],
      steps: 24, hue: 3, goals: { 2: 12, 10: 3 }, seed: 18, moons: [9, 11],
      line: "要是能折到果酱，就能省下一步哦。",
      end: "滑轮鼠把丝带对折，给两个小篮子各系了一枚金色蝴蝶结。",
    },
    {
      name: "一人一杯", guest: 4, shape: "双杯",
      mask: ["###.###", "###.###", "###.###", ".##.##.", "#######", ".#####.", "..###.."],
      steps: 26, hue: 0, goals: { 5: 10, 10: 3 }, seed: 8, moons: [15, 19, 30, 32],
      line: "两杯热牛奶，杯身杯碟都要盖月印。",
      end: "小熊端起托盘，四枚小月亮在牛奶的热气里忽隐忽现。",
    },
    {
      name: "一人一半", guest: 5, shape: "朝阳", widths: [3, 5, 7, 7, 7, 5, 3],
      steps: 27, hue: 3, goals: { 0: 14, 3: 14 }, seed: 42, moons: [9, 11, 29, 33],
      line: "草莓和蓝莓各一半，月光也要平分！",
      end: "双胞胎把最后一只面包掰成两半，一半给你，一半留给今晚第一个推门的客人。",
    },
    {
      name: "奶油云朵", guest: 0, shape: "云朵", widths: [5, 7, 7, 7, 7, 7, 5],
      steps: 19, hue: 2, goals: { 0: 12, 10: 1 }, seed: 507, lesson: "cream",
      cream: [9, 10, 15, 16, 17, 18, 23, 24, 25, 26, 31, 32, 39],
      line: "只露出一半的草莓也被粘住啦，帮我擦擦奶油吧。",
      end: "草莓兔抹平最后一朵奶油，窗台上多了一排雪白的小脚印。",
    },
    {
      name: "回转小街", guest: 3, shape: "回廊", widths: [7, 7, 7, 7, 7, 7, 7],
      steps: 20, hue: 0, goals: { 3: 14, 10: 2 }, seed: 9, lesson: "belt",
      loop: [1, 1, 5, 5], cream: [8, 9, 10, 19, 26, 37, 38, 39],
      line: "听，咔嚓一声！奶油和点心一起顺着箭头走。",
      end: "滑轮鼠跟着传送带转了一圈，正好接住一颗蓝莓。",
    },
    {
      name: "接住小月亮", guest: 2, shape: "竹篮", widths: [7, 7, 7, 7, 7, 7, 5],
      steps: 23, hue: 3, goals: { 31: 3, 5: 10 }, seed: 13, lesson: "eggs",
      lanes: [1, 2, 3, 4, 5], cream: [22, 23, 31, 32, 33],
      line: "别敲碎蛋壳！把下面的点心挪走，让鸡蛋落进篮子。",
      end: "小鸭数了又数。三颗月亮，一颗也没摔碎。",
    },
    {
      name: "晨市花窗", guest: 4, shape: "大花窗", widths: [5, 7, 9, 9, 9, 9, 9, 7, 5],
      steps: 24, hue: 1, goals: { 1: 17, 10: 2 }, seed: 72, lesson: "belt",
      loop: [1, 1, 7, 7], cream: [11, 12, 13, 20, 21, 28, 29, 34, 43, 51, 52, 58, 59, 60, 61, 68, 69],
      line: "烤盘加宽啦！让转角的奶油自己来到你身边。",
      end: "背篓熊把花窗推得更开，整条小街都闻到了奶香。",
    },
    {
      name: "八步出炉", guest: 1, shape: "大吐司", widths: [7, 9, 9, 9, 9, 9, 9, 9, 7],
      steps: 23, hue: 2, goals: { 2: 16, 4: 16, 10: 2 }, seed: 13, lesson: "oven",
      oven: 8, cream: [21, 22, 23, 30, 32, 48, 49, 50, 58],
      line: "牛角包要出炉了！跟角标同色消，烤糊也能继续。",
      end: "狐狸把烤得最香的那一个裹进纸袋，留给早起的邮差。",
    },
    {
      name: "晨光流水线", guest: 5, shape: "大方糖", widths: [9, 9, 9, 9, 9, 9, 9, 9, 9],
      steps: 30, hue: 0, goals: { 31: 4, 10: 2 }, seed: 3,
      loop: [1, 1, 7, 7], lanes: [1, 2, 3, 4, 5, 6, 7], oven: 8,
      cream: [10, 11, 16, 25, 33, 34, 42, 48, 49, 50, 55, 64, 65],
      line: "接鸡蛋，顾炉火，别忘了会转弯的那盘奶油！",
      end: "最后一篮早餐赶上了第一班邮车，整片森林都醒了。",
    },
  ]
  const festivals = typeof module === "undefined" ? MoonFestivals : require("./festivals.js")
  const levels = { ...story, ...festivals.catalog }
  for (const level of Object.values(levels)) {
    level.size = (level.widths ?? level.mask).length
    const { n, cells, col, row } = layouts[level.size]
    if (level.loop) level.belt = circuit(n, level.loop)
    if (level.cream) {
      level.cover = cells.map((i) => level.cream.includes(i) ? CREAM : 0)
      level.goals[CLOUD] = level.cream.length
    }
    if (level.moons) level.goals[MOON] = level.moons.length
    level.midnight = !!(level.rope || level.ice || level.tin || level.dough)
    if (level.midnight) {
      level.cover = Array(cells.length).fill(0)
      for (const [layer, spots] of [[ROPE, level.rope], [ICE, level.ice], [TIN, level.tin], [DOUGH, level.dough]]) {
        if (!spots) continue
        for (const i of spots) level.cover[i] = layer
        level.goals[coating(layer)] = layer === TIN ? level.knocks : spots.length
      }
    }
    if (level.sugar || level.flour) {
      level.cover = cells.map((i) => (level.sugar?.includes(i) ? 1 : 0) + (level.flour?.includes(i) ? 2 : 0))
      if (level.sugar) level.goals[19] = level.sugar.length
      if (level.flour) level.goals[20] = level.flour.length
    }
    if (level.lanterns) level.goals[LANTERN] = level.lanterns.length
    level.counters = level.lanterns ? LANTERN + 1 : level.cream ? CROISSANT + 1 : level.moons ? MOON + 1 : level.midnight ? 25 : level.cover ? 21 : 12
    level.live = cells.map((i) =>
      level.mask ? level.mask[row(i)][col(i)] === "#" : Math.abs(col(i) - (n - 1) / 2) * 2 < level.widths[row(i)]
    )
  }
  function pending(g, jam = g.jam) {
    return levels[g.level].moons?.filter((i) => !g.lit.includes(i) && jam.includes(i)) ?? []
  }
  function remaining(lv, id, got, cover) {
    return +id === 24 ? cover.filter((d) => d === DOUGH).length : Math.max(0, lv.goals[id] - got[id])
  }
  function complete(g) {
    const lv = levels[g.level]
    return Object.keys(lv.goals).every((id) => !remaining(lv, id, g.got, g.cover))
  }
  const recipes = [
    { name: "雨天的拥抱", flavor: 1, effect: "mirror" },
    { name: "草莓双胞胎", flavor: 0, effect: "twins" },
    { name: "星光酥皮", flavor: 2, effect: "puff" },
  ]
  const effects = { mirror: "额外铺一层左右对称的酱", twins: "多烤一个夹心包", puff: "交点周围再炸一圈" }
  function validRecipe(r) {
    return !!r && Object.keys(r).length === 3 && typeof r.name === "string" && r.name.trim().length > 0 &&
      r.name.length <= 16 && !/[<>\r\n]/.test(r.name) && food(r.flavor) &&
      typeof r.effect === "string" && Object.hasOwn(effects, r.effect)
  }
  function describe(recipe) {
    if (!recipe) return "手动消除留下一层酱，下一手碰到就能烤出夹心包。"
    return recipe.effect === "mirror"
      ? "消除" + names[recipe.flavor] + "时" + effects.mirror + "。"
      : "用" + names[recipe.flavor] + "铺酱后，下一手复烤时" + effects[recipe.effect] + "。"
  }
  function random(g, max) {
    g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0
    return Math.floor(g.seed / 4294967296 * max)
  }
  function swap(t, a, b) {
    const x = t[a]
    t[a] = t[b]
    t[b] = x
  }
  function matches(t, cover) {
    const { shapes } = layouts[Math.sqrt(t.length)]
    const groups = []
    for (const s of shapes) {
      const v = t[s[0]]
      if (!food(v) || !s.every((i) => !cover?.[i] && t[i] === v)) continue
      const ids = new Set(s)
      for (let k = groups.length - 1; k >= 0; k--) {
        const group = groups[k]
        if (group.some((i) => ids.has(i))) {
          group.forEach((i) => ids.add(i))
          groups.splice(k, 1)
        }
      }
      groups.push([...ids].sort((a, b) => a - b))
    }
    return groups
  }
  function turns(g) {
    const { neighbors, local, cells, adjacent } = board(g)
    const t = g.tiles, order = levels[g.level].goals, choices = []
    for (const [a, b] of neighbors) {
      if (g.cover?.[a] || g.cover?.[b] || t[a] === EGG || t[b] === EGG || t[a] < 0 || t[b] < 0 || t[a] === t[b] && food(t[a])) continue
      if (power(t[a]) || power(t[b])) {
        choices.push({ a, b, value: power(t[a]) && power(t[b]) ? 20 : 6 })
        continue
      }
      swap(t, a, b)
      const hit = local[a].concat(local[b]).filter((s) => s.every((i) => !g.cover?.[i] && t[i] === t[s[0]]))
      if (hit.length) {
        const ids = [...new Set(hit.flat())]
        let value = ids.length
        for (const i of ids) if (order[t[i]] > g.got[t[i]]) value += 1.3
        if (ids.some((i) => g.jam.includes(i))) value += order[10] > g.got[10] ? 14 : 5
        if (ids.length >= 4) value += 4
        if (g.lit) {
          if (ids.some((i) => g.jam.includes(i))) value += pending(g).length * 80
          value += pending(g, ids).length * 30
        }
        if (g.cover) value += 10 * cells.filter((j) => g.cover[j] && ids.some((i) => adjacent(i, j))).length
        choices.push({ a, b, value })
      }
      swap(t, a, b)
    }
    return choices.sort((x, y) => y.value - x.value)
  }
  function fill(g) {
    const { cells, local } = board(g)
    const live = levels[g.level].live
    const kept = g.tiles
    do {
      g.tiles = cells.map((i) => kept && (g.cover?.[i] || kept[i] === EGG || g.oven?.at === i) ? kept[i] : -1)
      for (const i of cells) {
        if (live[i] && g.tiles[i] < 0) {
          do {
            g.tiles[i] = random(g, 6)
          } while (local[i].some((s) => s.every((j) => g.tiles[j] === g.tiles[i])))
        }
      }
    } while (!turns(g).length)
  }
  function start(level = 0, slow = false, recipe = null, seed = levels[level].seed) {
    const g = {
      level,
      slow,
      recipe,
      seed,
      steps: levels[level].steps,
      used: 0,
      score: 0,
      got: Array(levels[level].counters).fill(0),
      jam: [],
      flavors: [],
      pin: 1,
      fold: 1,
      status: "playing",
    }
    if (levels[level].moons || levels[level].lanterns) g.lit = []
    if (levels[level].cover) g.cover = levels[level].cover.slice()
    if (level === 0 && seed === levels[0].seed) {
      g.tiles = "1354253204043445141131201055502012134014125013134".split("").map(Number)
    } else fill(g)
    if (levels[level].lanes) {
      supplyEggs(g)
      if (!turns(g).length) fill(g)
    }
    if (levels[level].oven) {
      g.oven = { at: -1, left: 0, burnt: 0, next: levels[level].lanes ? 2 + random(g, 3) : 0 }
      heat(g, false)
    }
    return g
  }
  function fold(g, axis) {
    const { cells, reflect } = board(g)
    return cells.filter((i) =>
      !g.cover?.[i] && !g.cover?.[reflect(i, axis)] && food(g.tiles[i]) && reflect(i, axis) !== i && g.tiles[i] === g.tiles[reflect(i, axis)]
    )
  }
  function fall(g) {
    const { cells, col, n } = board(g)
    const from = cells.slice(), t = g.tiles
    for (let x = 0; x < n; x++) {
      const line = cells.filter((i) => col(i) === x && levels[g.level].live[i] && !g.cover?.[i])
      const keep = line.filter((i) => t[i] >= 0), drop = line.length - keep.length
      for (let k = line.length - 1; k >= 0; k--) {
        const i = line[k], j = keep.pop()
        from[i] = j ?? line[0] - (drop - k) * n
        t[i] = j === undefined ? random(g, 6) : t[j]
      }
    }
    return from
  }
  function supplyEggs(g) {
    const lv = levels[g.level], { col } = board(g)
    const columns = g.tiles.flatMap((v, i) => v === EGG ? [col(i)] : [])
    const choices = lv.lanes.filter((i) => !columns.includes(i) && food(g.tiles[i]) && !g.cover[i] && g.oven?.at !== i)
    const added = [], wanted = Math.min(2, lv.goals[EGG] - g.got[EGG])
    while (columns.length + added.length < wanted && choices.length) {
      const [i] = choices.splice(random(g, choices.length), 1)
      g.tiles[i] = EGG
      added.push(i)
    }
    return added
  }
  function dropToBaskets(g, caught) {
    const lv = levels[g.level], { n, cells } = board(g)
    const t = g.tiles, from = cells.slice()
    for (let x = 0; x < n; x++) {
      let stack = []
      for (let i = x; i < t.length; i += n) {
        if (lv.live[i] && !g.cover[i]) stack.push(i)
        if (!stack.length || lv.live[i + n] && !g.cover[i + n]) continue
        const keep = stack.filter((j) => t[j] >= 0)
        if (!lv.live[i + n]) {
          while (t[keep.at(-1)] === EGG) {
            caught.push({ from: keep.pop(), to: i })
            g.got[EGG]++
            g.score += 125
          }
        }
        for (const at of stack.reverse()) {
          const src = keep.pop()
          from[at] = src ?? x - n
          t[at] = src === undefined ? random(g, 6) : t[src]
        }
        stack = []
      }
    }
    return from
  }
  function rotate(g, belt) {
    const to = new Map(belt.map((i, k) => [i, belt[(k + 1) % belt.length]]))
    const carry = (i) => to.get(i) ?? i
    for (const values of [g.tiles, g.cover]) {
      const last = values[belt.at(-1)]
      for (let k = belt.length - 1; k > 0; k--) values[belt[k]] = values[belt[k - 1]]
      values[belt[0]] = last
    }
    g.jam = g.jam.map(carry)
    if (g.oven) g.oven.at = carry(g.oven.at)
    return { tiles: g.tiles.slice(), cover: g.cover.slice(), jam: g.jam.slice(), oven: g.oven?.at }
  }
  function cool(g) {
    g.oven.at = -1
    g.oven.left = 0
    g.oven.next = g.used + 4 + random(g, 3)
  }
  function heat(g, tick) {
    const oven = g.oven, lv = levels[g.level]
    if (oven.at >= 0) {
      if (tick && --oven.left === 0) {
        const burnt = oven.at
        oven.burnt++
        cool(g)
        return { burnt }
      }
    } else if (g.used >= oven.next && g.got[CROISSANT] + oven.burnt < 2) {
      const choices = board(g).cells.filter((i) =>
        i < lv.size && food(g.tiles[i]) && !g.cover[i])
      if (choices.length) {
        oven.at = choices[random(g, choices.length)]
        oven.left = lv.oven
        return { fresh: oven.at }
      }
    }
  }
  function blast(g, hit, a, b, visited, beams) {
    const { cells, row, col, square } = board(g)
    const t = g.tiles, goals = levels[g.level].goals
    const add = (i) => {
      if (t[i] >= 0) hit.add(i)
    }
    const twice = a !== b && power(t[a]) && power(t[b])
    if (twice) {
      if (kind(t[a]) === 8 || kind(t[b]) === 8) cells.forEach(add)
      else if (kind(t[a]) === 7 && kind(t[b]) === 7) square(b, 3).forEach(add)
      else {
        const r = kind(t[a]) === 7 || kind(t[b]) === 7 ? 1 : 0
        cells.filter((i) => Math.abs(row(i) - row(b)) <= r || Math.abs(col(i) - col(b)) <= r).forEach(add)
      }
    }
    for (const i of hit) {
      if (!power(t[i]) || visited.has(i)) continue
      visited.add(i)
      const type = kind(t[i])
      if (type === 6) cells.filter((j) => row(i) === row(j)).forEach(add)
      if (type === 11) cells.filter((j) => col(i) === col(j)).forEach(add)
      if (type === 7) square(i).forEach(add)
      if (type === 9) {
        const targets = cells.filter((j) => !g.cover?.[j] && food(t[j]) && !hit.has(j))
        const need = targets.filter((j) => goals[t[j]] > g.got[t[j]])
        ;[...need, ...targets].filter((v, k, s) => s.indexOf(v) === k).slice(0, 3).forEach(add)
      }
      if (type === 8) {
        const other = i === a ? t[b] : i === b ? t[a] : null
        const colors = cells.filter((j) => food(t[j]) && g.cover?.[j] !== TIN)
        const count = (x) => colors.filter((j) => t[j] === x).length
        const color = food(other) ? other : [0, 1, 2, 3, 4, 5].sort((u, v) => count(v) - count(u))[0]
        const targets = colors.filter((j) => t[j] === color)
        targets.forEach(add)
        if (t[i] === 25) beams.push({ i, targets: twice && (i === a || i === b) ? [...hit] : targets })
      }
    }
  }
  function lightLanterns(g, hit, visited, beams) {
    const { cells, adjacent, row } = board(g)
    const { lanterns, live } = levels[g.level]
    const relays = []
    const struck = (i) => hit.has(i) && g.tiles[i] !== EGG
    while (true) {
      const wave = lanterns.filter(([left, right]) => !g.lit.includes(left) && (struck(left) || struck(right)))
        .map(([left, right]) => {
          g.lit.push(left)
          return struck(left) ? { from: left, to: right, both: struck(right) } : { from: right, to: left, both: false }
        })
      if (!wave.length) break
      relays.push(...wave)
      for (const { to, both } of wave) {
        for (const i of cells) {
          if (live[i] && (both ? row(i) === row(to) : i === to || adjacent(i, to))) hit.add(i)
        }
      }
      blast(g, hit, -1, -1, visited, beams)
    }
    g.got[LANTERN] = g.lit.length
    return relays
  }
  function shock(g, hit) {
    const { cells, n, adjacent } = board(g)
    const cracks = []
    if (!g.cover) return cracks
    const lv = levels[g.level]
    let knocked = false
    for (const i of cells) {
      if (!g.cover[i]) continue
      const direct = hit.delete(i)
      const source = direct ? i : [i - n, i + n, i - 1, i + 1].find((j) =>
        adjacent(i, j) && !g.cover[j] && hit.has(j))
      if (source === undefined) continue
      const layer = g.cover[i] === 3 ? 2 : g.cover[i]
      if (layer === TIN) {
        if (knocked) continue
        knocked = true
      }
      cracks.push({ i, source, layer })
    }
    if (lv.rope) {
      const left = lv.rope.filter((i) => g.cover[i] && !cracks.some((c) => c.i === i))
      for (const i of left) {
        if (left.some((j) => adjacent(i, j))) continue
        const source = cracks.find((c) => adjacent(i, c.i))
        if (source) cracks.push({ i, source: source.i, layer: ROPE })
      }
    }
    for (const { layer } of cracks) g.got[coating(layer)]++
    return cracks
  }
  function grow(g) {
    const { cells, adjacent } = board(g)
    const lv = levels[g.level]
    const active = cells.filter((i) => g.cover[i] === DOUGH)
    if (!active.length || active.length >= lv.cap) return
    const space = cells.filter((i) => !g.cover[i] && food(g.tiles[i]) && !g.jam.includes(i) &&
      active.some((j) => adjacent(i, j)))
    while (space.length) {
      const [i] = space.splice(random(g, space.length), 1)
      g.cover[i] = DOUGH
      if (turns(g).length) return { i, source: active.find((j) => adjacent(i, j)) }
      g.cover[i] = 0
    }
  }
  function play(input, action) {
    const { cells, row, adjacent, reflect, special, square } = board(input)
    if (input.status !== "playing") return null
    const g = structuredClone(input), lv = levels[g.level], t = g.tiles
    const { a, b = a, tool } = action, active = power(t[a]) || power(t[b])
    if (g.cover?.[a] || g.cover?.[b] || !tool && (t[a] === EGG || t[b] === EGG)) return null
    const frames = []
    let groups = [], manual = [], moved = false
    if (tool === "pin" && g.pin && lv.live[a]) {
      manual = cells.filter((i) => row(i) === row(a) && lv.live[i])
      g.pin--
    } else if ((tool === "x" || tool === "y") && g.fold) {
      manual = fold(g, tool)
      if (!manual.length) return null
      g.fold--
    } else if (!tool && lv.live[a] && lv.live[b] && (adjacent(a, b) || a === b && active)) {
      swap(t, a, b)
      if (g.oven?.at === a) g.oven.at = b
      else if (g.oven?.at === b) g.oven.at = a
      if (active) manual = [a, b].filter((i) => power(t[i]))
      groups = matches(t, g.cover)
      if (!manual.length && !groups.length) return null
      if (!g.slow) g.steps--
      g.used++
    } else return null
    do {
      const hit = new Set([...manual, ...groups.flat()])
      const first = frames.length === 0
      const gifts = []
      for (const ids of groups) {
        const value = special(ids)
        if (value !== null) {
          const at = first && ids.includes(b)
            ? b
            : first && ids.includes(a)
            ? a
            : ids[Math.floor(ids.length / 2)]
          gifts.push([at, value])
        }
      }
      if (lv.midnight && first && !tool && !gifts.length && groups.length && random(g, 5) === 0) {
        gifts.push([groups.some((ids) => ids.includes(b)) ? b : a, prizes[random(g, prizes.length)]])
      }
      const before = t.slice(), visited = new Set(), beams = []
      blast(g, hit, first && !tool ? a : -1, first && !tool ? b : -1, visited, beams)
      if (lv.lanes) for (const i of hit) if (t[i] === EGG) hit.delete(i)
      let bun = -1, count = 0, bonus = false, stamps = []
      if (first) {
        const old = g.jam, recipe = g.recipe
        bun = old.find((i) => hit.has(i)) ?? -1
        if (bun >= 0) {
          if (lv.moons) {
            stamps = pending(g)
            g.lit.push(...stamps)
            g.got[MOON] = g.lit.length
          }
          old.forEach((i) => hit.add(i))
          bonus = recipe && g.flavors.includes(recipe.flavor)
          count = bonus && recipe.effect === "twins" ? 2 : 1
          if (bonus && recipe.effect === "puff") {
            square(bun).filter((i) => lv.live[i]).forEach((i) => hit.add(i))
          }
          g.got[10] += count
          blast(g, hit, tool ? -1 : a, tool ? -1 : b, visited, beams)
        }
        g.jam = groups.flat()
        g.flavors = groups.map((s) => t[s[0]])
        if (recipe?.effect === "mirror") {
          const copy = groups.filter((s) => t[s[0]] === recipe.flavor).flat().map((i) => reflect(i, "x"))
          g.jam = [...new Set(g.jam.concat(copy.filter((i) => lv.live[i] && !g.cover?.[i])))]
        }
      }
      const relays = lv.lanterns && lightLanterns(g, hit, visited, beams)
      if (lv.lanes) for (const i of hit) if (t[i] === EGG) hit.delete(i)
      const cracks = shock(g, hit)
      for (const i of hit) {
        if (food(t[i])) g.got[t[i]]++
        t[i] = -1
      }
      for (const [i, v] of gifts) t[i] = v
      g.score += hit.size * 10 * (frames.length + 1) + count * 100 + gifts.length * 25
      const caught = [], ovenBefore = g.oven?.at
      if (g.oven && hit.has(ovenBefore)) {
        g.got[CROISSANT]++
        cool(g)
      }
      if (lv.cream) for (const c of cracks) g.cover[c.i] = 0
      const from = lv.lanes ? dropToBaskets(g, caught) : fall(g)
      if (g.oven?.at >= 0) g.oven.at = from.indexOf(g.oven.at)
      for (const { i, layer } of cracks) {
        if (layer === TIN) {
          if (g.got[23] === lv.knocks) lv.tin.forEach((j) => g.cover[j] = 0)
        } else if (layer !== CREAM) g.cover[i] -= layer
      }
      frames.push({
        ...(lv.cream && { caught, ovenBefore, ovenAfter: g.oven?.at, jam: g.jam.slice() }),
        ...(relays && { relays, lit: g.lit.slice() }),
        cracks,
        beams,
        stamps,
        puff: !!bonus && g.recipe.effect === "puff",
        cover: g.cover?.slice(),
        before,
        hit: [...hit],
        gifts,
        bun,
        count,
        from,
        after: t.slice(),
        got: g.got.slice(),
        score: g.score,
      })
      manual = []
      groups = matches(t, g.cover)
      if (lv.belt && !tool && !moved && (!groups.length || frames.length === 60)) {
        moved = true
        frames.at(-1).shift = rotate(g, lv.belt)
        groups = matches(t, g.cover)
      }
    } while (groups.length && frames.length < 60)
    if (lv.lanes) frames.at(-1).arrivals = supplyEggs(g)
    if (g.oven) frames.at(-1).heat = heat(g, !tool)
    if (groups.length || !turns(g).length) {
      fill(g)
      frames.at(-1).reshuffled = true
    }
    if (!tool && lv.dough && !frames.some((f) => f.cracks.some((c) => c.layer === DOUGH))) {
      const last = frames.at(-1)
      last.rise = grow(g)
      last.cover = g.cover.slice()
    }
    if (complete(g)) g.status = "won"
    else if (!g.slow && g.steps === 0) g.status = "lost"
    return { g, frames }
  }
  function hint(g) {
    if (g.status !== "playing") return null
    const options = turns(g)
    const opening = levels[g.level].opening
    if (opening && !g.used && g.pin && g.fold) {
      const [a, b] = opening
      const intro = options.find((m) => m.a === b && m.b === a)
      if (intro) Object.assign(intro, { a, b })
    }
    if (g.level === 0 && g.pin && g.fold) {
      const first = g.used === 0 ? { a: 31, b: 24 } : { a: 25, b: 24 }
      if (g.used === 0 || g.used === 1 && g.jam.includes(24)) options.unshift(first)
    }
    let fallback, priority = -Infinity
    const clearing = g.cover?.some(Boolean)
    for (const { a, b, value } of options) {
      const result = play(g, { a, b })
      if (!result) continue
      const frame = result.frames[0]
      if (levels[g.level].cream || levels[g.level].lanterns) {
        const next = result.g, lv = levels[g.level]
        let score = 0
        for (const [id, goal] of Object.entries(lv.goals)) {
          const diff = Math.min(goal, next.got[id]) - Math.min(goal, g.got[id])
          score += diff * (+id === EGG ? 400 : +id === LANTERN ? 165 : +id >= 19 ? 45 : +id === 10 ? 50 : 6)
        }
        if (lv.lanes) {
          const depth = (game) => game.tiles.reduce((sum, v, i) => sum + (v === EGG ? board(g).row(i) : 0), 0)
          score += 17 * (depth(next) - depth(g))
        }
        if (g.oven?.at >= 0 && next.got[CROISSANT] > g.got[CROISSANT]) score += 90 + 400 / g.oven.left
        score += value + (next.status === "won" ? 10000 : 0)
        if (score > priority) {
          priority = score
          fallback = { a, b, area: frame.hit.slice(0, 6), rebake: !!frame.count, cracks: frame.cracks.length,
            ...(lv.lanterns && { relays: result.frames.flatMap((f) => f.relays) }),
            eggs: next.got[EGG] - g.got[EGG], rescue: next.got[CROISSANT] > g.got[CROISSANT] }
        }
        continue
      }
      if (g.lit) {
        const ready = pending(result.g)
        const score = frame.stamps.length * 200 + ready.length * 60 + value + (frame.count ? 6 : 0)
        if (score > priority) {
          priority = score
          const target = ready.filter((i) => frame.hit.includes(i))
          const area = target.length && !frame.stamps.length ? target : frame.bun >= 0 ? [frame.bun] : frame.hit.slice(0, 6)
          fallback = { a, b, area, rebake: frame.count > 0, stamps: frame.stamps, ready }
        }
        continue
      }
      if (clearing) {
        const score = frame.cracks.length * 50 + (frame.count && g.got[10] < levels[g.level].goals[10] ? 18 : 0) + value
        if (score > priority) {
          priority = score
          const sources = frame.cracks.map((c) => c.source).filter((i) => frame.hit.includes(i))
          const area = sources.length ? [...new Set(sources)] : frame.bun >= 0 ? [frame.bun] : frame.hit.slice(0, 5)
          fallback = { a, b, area, rebake: frame.count > 0, cracks: frame.cracks.length }
        }
        continue
      }
      if (frame.bun >= 0) return { a, b, area: [frame.bun], rebake: true }
      fallback ??= { a, b, area: frame.hit.slice(0, 6), rebake: false }
      if (!g.jam.length) break
    }
    return fallback
  }
  function stars(g) {
    if (g.status !== "won") return 0
    const saved = levels[g.level].steps - g.used
    const earned = saved >= 5 ? 3 : saved >= 2 ? 2 : 1
    return g.oven?.burnt ? Math.max(1, earned - 1) : earned
  }
  return {
    ...layouts[7], board, layouts, CREAM, CLOUD, EGG, BASKET, CROISSANT, LANTERN,
    names,
    ROPE, ICE, TIN, DOUGH, MOON, pending, coating, remaining, complete, kind, prizes,
    food,
    power,
    levels: story, catalog: levels, festivals,
    recipes,
    effects,
    validRecipe,
    hint,
    describe,
    matches,
    turns,
    fold,
    start,
    play,
    stars,
  }
})()
if (typeof module !== "undefined") module.exports = Bakery
