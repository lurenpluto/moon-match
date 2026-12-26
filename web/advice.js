"use strict"

const BakerTips = ((B) => {
  const equipment = {
    6: ["横排四连", "擀掉所在的整行", [0, 1, 2, 3]],
    11: ["竖排四连", "擀掉所在的整列", [0, 7, 14, 21]],
    7: ["拐角相连", "炸开周围的九宫格", [0, 7, 14, 15, 16]],
    8: ["直线五连", "收走数量最多的一种食材", [0, 1, 2, 3, 4]],
    9: ["田字四消", "优先取走最多三份订单食材", [0, 1, 7, 8]],
  }
  const effectOf = (id) => id === 27 ? "切开一整行" : id === 28 ? "切开一整列" : equipment[B.kind(id)][1]
  function direction(a, b) {
    return Math.abs(a - b) === 1 ? a < b ? "右" : "左" : a < b ? "下" : "上"
  }
  function combination(x, y) {
    if (x === 8 || y === 8) return "清空整盘"
    if (x === 7 && y === 7) return "炸开最多 7×7 格"
    if (x === 7 || y === 7) return "扫过三行三列"
    return "十字消除"
  }
  function bake(g, frame) {
    if (!frame.count) return ""
    if (g.recipe?.effect === "puff" && g.flavors.includes(g.recipe.flavor)) return "夹心包 + 爆开一圈"
    return "夹心包 × " + frame.count
  }
  function describe(g, i, action, frame, stage, selected) {
    const board = B.board(g)
    const { a, b } = action, x = g.tiles[a], y = g.tiles[b]
    const combo = B.power(x) && B.power(y)
    const move = a === i ? "向" + direction(a, b) + "滑" : "把" + direction(b, a) + "边的" + B.names[x] + "移到这里"
    const step = selected ? "点这格交换" : move
    const mark = stage === "guide" ? "提示区域" : stage === "marked" ? "箭头提示" : selected ? "交换预览" : ""
    const bun = bake(g, frame)
    const groups = B.matches(frame.before, g.cover).sort((p, q) => q.length - p.length)
    const group = (stage === "assist" && groups.find((ids) => ids.includes(i))) ||
      groups.find((ids) => ids.includes(frame.bun)) || groups[0]
    const gift = group && board.special(group)
    const shape = gift != null ? equipment[gift][0] :
      group && board.row(group[0]) === board.row(group[1]) ? "横排三消" : "竖排三消"
    const goals = B.catalog[g.level].goals
    const food = group && frame.before[group[0]]
    const left = (goals[food] || 0) - g.got[food]
    const result = { action, area: frame.hit }
    if (B.power(x) || B.power(y)) {
      const id = B.power(x) ? x : y
      const other = id === x ? y : x
      const what = combo ? combination(B.kind(x), B.kind(y)) :
        B.kind(id) === 8 ? "收走所有" + B.names[other] : effectOf(id)
      const otherName = B.names[i === a ? y : x]
      const text = stage === "guide" ? "高亮格会被设备扫到。" :
        selected ? "点这格交换，" : "和" + direction(i, i === a ? b : a) + "边的" + otherName + "交换，"
      return { ...result, badge: combo ? "设备连携" : mark || "相邻设备",
        text: text + what + (bun ? "，还能复烤。" : "。"),
        label: combo ? "组合发动" : B.names[id], value: bun || "首轮 " + frame.hit.length + " 格",
        symbol: bun ? 10 : id }
    }
    const about = B.names[food] + shape
    let text = step + "，让" + B.names[food] + "连起来。"
    let badge = mark || (food === g.tiles[i] && left > 0 ? "订单还差 " + left : "试试这步")
    if (stage === "guide") {
      text = frame.before[i] !== g.tiles[i]
        ? "让这个位置换成" + B.names[frame.before[i]] + "，就能连起来。"
        : "这里能连成" + about + "。再点提示看方向。"
    }
    if (bun) {
      badge = frame.bun === i ? "复烤交点" : "可以复烤"
      text = (stage === "guide" ? "让" + B.names[food] + "在这格连起来" : step) + "。消到一格果酱，整层一起复烤。"
    } else if (g.jam.includes(i)) {
      badge = "只留一手"
      text = step + "能消除，但会错过旧果酱。"
    } else if (gift != null) {
      badge = mark || "能做出设备"
      if (stage !== "guide") text = step + "做出" + B.names[gift] + "，能" + equipment[gift][1] + "。"
    } else if (stage !== "guide" && frame.got[food] > g.got[food] && left > 0) {
      text = step + "，这次能交 " + Math.min(left, frame.got[food] - g.got[food]) + " 份" + B.names[food] + "。"
    }
    if (stage === "assist") {
      badge = "留在原位"
      text = "不用动这枚。第 " + (board.row(a) + 1) + " 行第 " + (board.col(a) + 1) + " 列的" +
        B.names[x] + "向" + direction(a, b) + "滑，就能和它一起消。"
    }
    if (gift != null && bun && stage !== "guide") text += "还能做出" + B.names[gift] + "。"
    const mirror = g.recipe?.effect === "mirror" && g.recipe.flavor === food
    return { ...result, badge, text, pattern: group, label: shape,
      value: bun || (gift != null ? B.names[gift] : mirror ? "镜像铺酱" : "铺果酱"),
      symbol: bun ? 10 : gift ?? 18 }
  }
  function advice(g, i, { stage, hint, tool, axis, selected = -1 } = {}) {
    if (g.status !== "playing" || !B.catalog[g.level].live[i]) return null
    const id = g.tiles[i], board = B.board(g)
    if (id === B.EGG && tool !== "pin") {
      const below = board.cells.filter((j) => j > i && board.col(i) === board.col(j) && B.catalog[g.level].live[j])
      return { badge: "送进篮子", symbol: B.BASKET, breaks: below, label: "下方还有", value: below.length + " 格",
        text: "鸡蛋不能交换，也不会被炸碎。消掉正下方的点心和奶油，落到篮子就收好啦！" }
    }
    if (g.cover?.[i]) {
      const layer = g.cover[i]
      const level = B.catalog[g.level]
      const border = layer === B.TIN ? level.tin : [i]
      const area = board.cells.filter((j) => level.live[j] && !g.cover[j] && border.some((k) => board.adjacent(k, j)))
      if (layer >= B.ROPE) {
        const symbol = B.coating(layer), badge = B.names[symbol]
        if (layer === B.CREAM) return { area, symbol, badge, label: "相邻消除一次", value: "化开奶油",
          text: "露出半边的食材也被奶油粘住了。在上下左右消除一次，或用设备扫过就能解开。" }
        if (layer === B.TIN) return { area, symbol, badge: "神秘礼盒", label: "整盒共享进度", value: "还差 " + (level.knocks - g.got[23]) + " 次",
          text: "沿任一边消除或用设备直击。每轮算一次，连消还能再敲一次。" }
        if (layer === B.DOUGH) return { area, symbol, badge, label: "发酵上限", value: B.remaining(level, 24, g.got, g.cover) + " / " + level.cap,
          text: "在旁边消除就能赶走它。整手没碰到任何面团，它们会多粘一格。" }
        return { area, symbol, badge, label: layer === B.ROPE ? "剪断绳结" : "敲碎薄冰", value: "解开食材",
          text: layer === B.ROPE ? "在绳结旁消除或用设备剪断。失去所有连接的小结会自己松开。" :
            "在薄冰边缘紧挨着消除，或让设备扫过。冰碎后再消除这枚食材。" }
      }
      return { badge: layer === 3 ? "双层覆盖" : B.names[18 + layer], area,
        text: layer === 3 ? "先震落面粉霜，再震断糖丝。上下左右消除或用设备扫过，每轮拆一层。" :
          "这枚暂时不能移动。在它上下左右消除一次，或让设备扫过，就能解开。",
        label: layer === 1 ? "震断糖丝" : "抖落面粉霜",
        value: layer === 3 ? "还剩糖丝" : "解开食材", symbol: layer === 1 ? 19 : 20 }
    }
    if (tool === "fold" && g.fold) {
      const pairs = B.fold(g, axis), partner = board.reflect(i, axis)
      const way = axis === "x" ? "左右" : "上下"
      if (!pairs.includes(i)) return { badge: "未配对", text: "只消除对折后重合的相同食材。这格不会直接配对。", label: way + "折叠", value: pairs.length / 2 + " 对" }
      const action = { tool: axis }, frame = B.play(g, action).frames[0]
      const where = axis === "x" ? (board.col(partner) + 1) + " 列" : (board.row(partner) + 1) + " 行"
      return { action, badge: "对折搭档", area: [i, partner],
        text: way + "对折后，和第 " + where + " 的" + B.names[id] + "重合，不扣步。",
        label: way + "消 " + pairs.length / 2 + " 对", value: bake(g, frame) || "免费折叠", symbol: frame.count ? 10 : 8 }
    }
    if (tool === "pin" && g.pin) {
      const action = { tool, a: i }, frame = B.play(g, action).frames[0]
      return { action, area: frame.hit, badge: "擀一行", text: "点这里擀掉第 " + (board.row(i) + 1) + " 行。每关免费一次，不扣步。",
        label: "首轮 " + frame.hit.length + " 格", value: bake(g, frame) || "整行消除", symbol: frame.count ? 10 : 6 }
    }
    if (selected >= 0 && board.adjacent(selected, i)) {
      const action = { a: selected, b: i }, frame = B.play(g, action)?.frames[0]
      if (frame) return describe(g, i, action, frame, "", true)
      return { badge: "换个方向", text: "这两格交换后连不起来。试试凑成一排三个，或一个田字。", label: "无效交换", value: "不扣步" }
    }
    if (stage && hint) {
      const frame = B.play(g, hint)?.frames[0]
      if (frame) return describe(g, i, hint, frame, stage, false)
    }
    const options = B.turns(g)
    const actions = options.filter(({ a, b }) => a === i || b === i)
      .map(({ a, b }) => ({ a: i, b: a === i ? b : a }))
    if (B.power(id)) {
      const combo = actions.find(({ b }) => B.power(g.tiles[b]))
      if (combo) return describe(g, i, combo, B.play(g, combo).frames[0], "", false)
      const action = { a: i }, frame = B.play(g, action).frames[0]
      const effect = effectOf(id)
      const [label, , pattern] = equipment[id] || ["幸运掉落"]
      return { action, badge: "特殊棋", area: frame.hit, pattern, label,
        text: (id === 26 ? "点一下，" : selected === i ? "再点一次，" : "连点两次，") + effect + "。" +
          (B.kind(id) === 8 ? "和食材交换就能选种类。" : "也能与邻格交换。"),
        value: bake(g, frame) || "首轮 " + frame.hit.length + " 格", symbol: frame.count ? 10 : id }
    }
    const tries = actions.map((action) => ({ action, frame: B.play(g, action).frames[0] }))
    const best = tries.find((t) => t.frame.count) || tries.find((t) => t.frame.gifts.length) ||
      tries.find((t) => t.frame.hit.includes(t.action.b)) || tries[0]
    if (g.jam.includes(i) && !best?.frame.count) {
      const alt = B.hint(g)
      if (alt?.rebake) return { badge: "只留一手", text: "不用移动这枚。下一手消到任一格果酱，整层都会复烤。",
        label: "点提示找交点", value: bake(g, B.play(g, alt).frames[0]), symbol: 10 }
      if (g.pin) return { badge: "只留一手", text: "选「擀一行」再点这里，直接消到果酱也能复烤。",
        label: "免费工具", value: bake(g, B.play(g, { tool: "pin", a: i }).frames[0]), symbol: 10 }
      const fold = g.fold && ["x", "y"].find((tool) => B.play(g, { tool })?.frames[0].count)
      if (fold) return { badge: "只留一手", text: "把烤盘对折，让相同食材重合，也能消到这层果酱。",
        label: fold === "x" ? "左右折叠" : "上下折叠", value: "复烤", symbol: 8 }
    }
    if (best) return describe(g, i, best.action, best.frame, "", false)
    for (const pair of options) {
      const a = g.tiles[pair.a] === id ? pair.a : pair.b
      const b = a === pair.a ? pair.b : pair.a
      if (g.tiles[a] !== id || B.power(g.tiles[b])) continue
      const frame = B.play(g, { a, b }).frames[0]
      if (B.matches(frame.before, g.cover).some((cells) => cells.includes(i) && cells.includes(b))) {
        return describe(g, i, { a, b }, frame, "assist", false)
      }
    }
    const left = (B.catalog[g.level].goals[id] || 0) - g.got[id]
    return { badge: left > 0 ? "订单还差 " + left : "先留着",
      text: g.jam.includes(i) ? "这层果酱只留一手。先在别处铺新酱吧。" :
        "这枚暂时换不动。先在别处消除，等新食材落下来。",
      label: "同类食材", value: "三个连成线", pattern: [0, 1, 2] }
  }
  function stampTool(g) {
    const board = B.board(g)
    const [i] = B.pending(g)
    if (i == null) return
    if (g.fold) {
      for (const axis of ["x", "y"]) {
        const area = B.fold(g, axis).filter((k) => g.jam.includes(k))
        if (area.length) return { tool: "fold", axis, area, label: axis === "x" ? "左右折叠" : "上下折叠" }
      }
    }
    if (g.pin) return { tool: "pin", area: [i], label: "擀第 " + (board.row(i) + 1) + " 行" }
  }
  function explain(g, i, context) {
    const plan = context?.stage === "guide" && context.hint?.guideTool
    const info = advice(g, i, plan || context)
    if (info && g.oven?.at === i) {
      info.badge = "出炉还剩 " + g.oven.left + " 步"
      info.text = "和" + B.names[g.tiles[i]] + "一起消，或用设备救出牛角包。" + (info.action ? info.text : "烤糊全关最多少一星。")
      info.symbol = B.CROISSANT
    } else if (info && B.catalog[g.level].belt?.includes(i)) {
      info.text += " 走一步，沿箭头转一格。"
    }
    const lv = B.catalog[g.level]
    if (lv.lanterns && info) {
      const pair = lv.lanterns.find((p) => p.includes(i))
      const relays = info.action && B.play(g, info.action)?.frames.flatMap((f) => f.relays)
      if (relays?.length) {
        const wide = relays.some((r) => r.both)
        info.badge = wide ? "双灯齐亮" : "对灯传火"
        info.symbol = B.LANTERN
        info.value = "点亮 " + relays.length + " 对"
        info.text += wide ? " 这一手能让双灯一起亮，扫过整排！" : " 火花会飞到另一盏灯，炸开十字。"
        info.breaks = relays.flatMap(({ from, to }) => [from, to])
      } else if (pair && !g.lit.includes(pair[0])) {
        const other = pair.find((j) => j !== i)
        info.badge = "对灯待点"
        info.breaks = [other]
        info.text = "第 " + (B.board(g).col(other) + 1) + " 列是另一盏。消到任意一端就能传火，同时消到两端能扫整行。"
      }
    }
    if (lv.moons && info) {
      const result = info.action && B.play(g, info.action)
      const stamps = result?.frames[0].stamps
      const ready = result ? B.pending(result.g) : []
      const moon = B.catalog[g.level].moons.includes(i)
      if (stamps?.length) {
        info.badge = "复烤亮印"
        info.symbol = B.MOON
        info.value = "点亮 " + stamps.length + " 枚"
        if (plan) {
          info.text = (plan.tool === "pin" ? "先点「擀一行」，再点这格" : "点「折叠」，选「" + plan.label.slice(0, 2) + "」") +
            "，就能复烤这层果酱。想留住工具，再点提示看交换。"
        } else if (!info.action.tool) {
          const option = stampTool(g)
          if (option?.tool === "fold") info.text += " 也可以" + option.label + "，省一步。"
        }
      } else if (ready.length) {
        info.badge = "给月印铺酱"
        info.text += " 下一手复烤可亮 " + ready.length + " 枚。"
      } else if (moon) {
        info.badge = g.lit.includes(i) ? "月印已亮" : g.jam.includes(i) ? "等你复烤" : "月印待铺酱"
        if (!info.action && !g.lit.includes(i)) {
          info.text += g.jam.includes(i) ? " 消到任一格果酱就能点亮。" : " 在这格铺酱后，下一手再复烤。"
        }
      }
    }
    if (g.cover && info?.action) {
      const result = B.play(g, info.action)
      const cracks = result?.frames[0].cracks
      if (result?.g.got[B.CROISSANT] > g.got[B.CROISSANT]) info.text += " 这步能救出牛角包。"
      if (result?.g.got[B.EGG] > g.got[B.EGG]) info.text += " 这步会有鸡蛋入篮。"
      if (result?.frames.at(-1).rise) info.text += " 这手结束后面团会多一格。"
      if (cracks?.length) {
        info.text += cracks[0].layer === B.TIN ? " 能敲盒子一次。" : " 能解开 " + cracks.length + " 处覆盖。"
        info.breaks = [...(info.breaks ?? []), ...cracks.map((c) => c.i)]
      }
    }
    return info
  }
  return { equipment, explain, direction, stampTool }
})(typeof module === "undefined" ? Bakery : require("./engine.js"))
if (typeof module !== "undefined") module.exports = BakerTips
