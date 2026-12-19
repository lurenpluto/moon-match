"use strict"

const Practice = ((B) => {
  const goals = {
    bun: ["烤出夹心包", 10, "先把果酱铺在容易再消的地方，下一手碰到一格就够了。"],
    egg: ["接住鸡蛋", B.EGG, "顺着鸡蛋往下找，先扫掉通向篮子路上的那一格。"],
    oven: ["救出牛角包", B.CROISSANT, "看看牛角包背后的食材，同色消除和设备都能让它及时出炉。"],
    moon: ["点亮月印", B.MOON, "月牙要先沾到果酱，再让同一层果酱受热。"],
    pair: ["一炉双印", B.MOON, "让同一层酱连起两枚月牙，再找一个交点。"],
    fold: ["折叠复烤", 8, "铺酱之后，看看镜子两边有没有一样的食材。"],
    pin: ["擀行复烤", 6, "让擀面杖经过有果酱的那一行。"],
    two: ["烤两个夹心包", 10, "烤完第一只，再看看有什么新酱留在盘里。"],
  }
  const bans = { none: "不限设备", bomb: "禁用炸弹", power: "禁用设备" }
  const guests = ["草莓兔", "花尾狐狸", "雨衣鸭", "滑轮鼠", "背篓熊", "蓝莓冻双胞胎"]
  function rules(text, goal, limit, ban, size) {
    if (![7, 9].includes(size)) {
      if (/9\s*[xX×*]\s*9|九乘九|大棋盘/.test(text)) size = 9
      else if (/7\s*[xX×*]\s*7|七乘七|小棋盘/.test(text)) size = 7
    }
    const match = text.match(/([二两三四234])\s*[步手]/)
    if (match) limit = ({ 二: 2, 两: 2, 三: 3, 四: 4 })[match[1]] || +match[1]
    if (/不用|禁用|不使用|不要|不靠|不能用/.test(text)) {
      if (/设备|特殊棋/.test(text)) ban = "power"
      else if (/炸弹|爆米花|泡芙/.test(text) && ban !== "power") ban = "bomb"
    }
    if (goal === "auto") {
      if (/牛角包|烤糊|出炉/.test(text)) goal = "oven"
      else if (/鸡蛋|接蛋|入篮/.test(text)) goal = "egg"
      else if (/双印|双月|两枚|两个.{0,2}月|双胞胎|一起.*月/.test(text)) goal = "pair"
      else if (/月印|月亮|月牙/.test(text)) goal = "moon"
      else if (/折叠|对折/.test(text)) goal = "fold"
      else if (/擀一行|擀行/.test(text)) goal = "pin"
      else if (/(两|2|二)(个|只|份)?.{0,3}(包|复烤)/.test(text)) goal = "two"
      else if (/复烤|夹心/.test(text)) goal = "bun"
    }
    return { goal, limit, ban, ...([7, 9].includes(size) && { size }) }
  }
  function forbidden(result, ban) {
    if (ban === "none") return false
    return result.frames.some((f) =>
      f.puff ||
      f.hit.some((i) => ban === "power" ? B.power(f.before[i]) : B.kind(f.before[i]) === 7)
    )
  }
  function met(start, goal, result, action) {
    const f = result.frames[0]
    if (goal === "egg") return result.g.got[B.EGG] > start.got[B.EGG]
    if (goal === "oven") return result.g.got[B.CROISSANT] > start.got[B.CROISSANT]
    if (goal === "two") return result.g.got[10] - start.got[10] >= 2
    if (goal === "pair" || goal === "moon") return f.stamps.length >= (goal === "pair" ? 2 : 1)
    if (goal === "fold") return !!f.count && (action.tool === "x" || action.tool === "y")
    if (goal === "pin") return !!f.count && action.tool === "pin"
    return goal === "bun" && !!f.count
  }
  function step(card, game, action) {
    const result = B.play({ ...game, slow: true }, action)
    if (!result || forbidden(result, card.ban)) return null
    result.g.status = "playing"
    return { ...result, solved: met(card.start, card.goal, result, action) }
  }
  function describeMove(g, move) {
    const { row, col, n } = B.board(g)
    const { a, b, tool } = move
    if (tool === "pin") return "擀第 " + (row(a) + 1) + " 行"
    if (tool) return tool === "x" ? "左右折叠" : "上下折叠"
    const name = "第" + (row(a) + 1) + "行第" + (col(a) + 1) + "列 " + B.names[g.tiles[a]]
    if (a === b) return "发动" + name
    return name + " " + ({ 1: "→", "-1": "←", [n]: "↓", [-n]: "↑" })[b - a]
  }
  function replay(card, path) {
    if (!path.length || path.length > card.limit) return null
    let game = card.start, solved = false
    const lines = [], made = new Set()
    for (const move of path) {
      if (solved) return null
      const result = step(card, game, move)
      if (!result) return null
      lines.push(describeMove(game, move))
      for (const frame of result.frames) for (const [, id] of frame.gifts) made.add(B.names[id])
      solved = result.solved
      game = result.g
    }
    return {
      solved, lines, cost: game.used - card.start.used, buns: game.got[10] - card.start.got[10],
      eggs: (game.got[B.EGG] ?? 0) - (card.start.got[B.EGG] ?? 0),
      rescued: (game.got[B.CROISSANT] ?? 0) - (card.start.got[B.CROISSANT] ?? 0),
      stamps: game.lit ? game.lit.length - card.start.lit.length : 0,
      pin: game.pin, fold: game.fold, made: [...made],
    }
  }
  function verified(card, filter) {
    return (!filter.size || B.levels[card.start.level].size === filter.size) &&
      Object.hasOwn(goals, card.goal) && (filter.goal === "auto" || filter.goal === card.goal) &&
      Object.hasOwn(bans, card.ban) && card.ban === filter.ban && card.limit === filter.limit &&
      [2, 3, 4].includes(card.limit) && card.paths.length > 0 &&
      card.paths.every((p) => p.length >= 2 && replay(card, p)?.solved)
  }
  function actions(g) {
    const { row, cells } = B.board(g)
    const moves = B.turns(g).slice(0, 10).map(({ a, b }) => ({ a, b }))
    if (g.jam.length && g.fold) {
      for (const tool of ["x", "y"]) if (B.fold(g, tool).length) moves.push({ tool })
    }
    if (g.jam.length && g.pin) {
      const rows = new Set()
      for (const a of g.jam) {
        if (!rows.has(row(a))) moves.push({ tool: "pin", a })
        rows.add(row(a))
      }
    }
    for (const a of cells) if (B.power(g.tiles[a]) && !g.cover?.[a]) moves.push({ a, b: a })
    return moves
  }
  function solve(card, game, remaining, deadline, minimum = 1, first) {
    const solutions = []
    let alternate
    let queue = [{ game, path: [] }]
    for (let depth = 1; depth <= remaining; depth++) {
      const next = []
      for (const node of queue) {
        for (const move of depth === 1 && first ? [first] : actions(node.game)) {
          if (performance.now() > deadline) return solutions
          const result = step(card, node.game, move)
          if (!result) continue
          const path = [...node.path, move]
          if (result.solved) {
            if (depth < minimum) continue
            if (!solutions.length) solutions.push(path)
            else if (solutions[0].at(-1).tool !== move.tool) return [...solutions, path]
            else if (path[0].a !== solutions[0][0].a || path[0].b !== solutions[0][0].b) alternate ??= path
            if (minimum === 1) return solutions
          } else if (depth < remaining && !move.tool) {
            const g = result.g
            const weight = B.pending(g).length * 10 + (g.got[10] - card.start.got[10]) * 6 + g.jam.length
            next.push({ game: g, path, weight })
          }
        }
      }
      if (solutions.length) break
      queue = next.sort((x, y) => y.weight - x.weight).slice(0, 5)
    }
    if (alternate) solutions.push(alternate)
    return solutions
  }
  function findNext(card, g, path) {
    for (const route of card.paths) {
      if (path.every(({ a, b, tool }, k) => route[k] && a === route[k].a && b === route[k].b &&
        tool === route[k].tool)) return route[path.length]
    }
    return solve(card, g, card.limit - path.length, performance.now() + 55)[0]?.[0]
  }
  function fixed(filter) {
    const first = { a: 26, b: 25 }, next = { a: 22, b: 23 }, fold = { tool: "x" }
    const jam = { a: 31, b: 24 }, bake = { a: 25, b: 24 }
    const wide = { a: 31, b: 40 }, mix = { a: 54, b: 55 }, second = { a: 28, b: 37 }
    const templates = [
      [14, "pair", [[first, next], [first, fold]]],
      [0, "bun", [[jam, bake], [jam, fold]]],
      [16, "moon", [[{ a: 11, b: 12 }, { tool: "pin", a: 19 }], [{ a: 29, b: 36 }, { a: 21, b: 22 }]]],
      [18, "fold", [[{ a: 29, b: 30 }, { tool: "y" }]]],
      [0, "pin", [[jam, { tool: "pin", a: 24 }], [{ a: 16, b: 17 }, { tool: "pin", a: 17 }]]],
      [0, "two", [[jam, bake, { a: 17, b: 24 }]]],
      [0, "two", [[jam, bake], [jam, fold]], B.recipes[1]],
      [14, "two", [[first, fold, { a: 8, b: 15 }, { a: 29, b: 30 }],
        [first, { tool: "pin", a: 23 }, { a: 10, b: 17 }, { a: 5, b: 12 }]]],
      [18, "pair", [[{ a: 29, b: 30 }, { tool: "y" }], [{ a: 29, b: 30 }, { a: 22, b: 29 }]]],
      [14, "moon", [[first, next], [first, fold]]],
      [14, "bun", [[first, next], [first, fold]]],
      [0, "fold", [[jam, fold], [{ a: 16, b: 17 }, { tool: "y" }]]],
      [14, "fold", [[first, fold]]],
      [14, "pin", [[first, { tool: "pin", a: 23 }]]],
      [22, "egg", [[{ a: 35, b: 36 }, { a: 45, b: 46 }], [{ a: 9, b: 10 }, { tool: "pin", a: 35 }]]],
      [25, "egg", [[{ a: 77, b: 78 }, { tool: "pin", a: 63 }]], null, 6],
      [25, "egg", [[{ a: 37, b: 46 }, { tool: "x" }]], null, 8],
      [24, "oven", [[{ a: 67, b: 68 }, { a: 51, b: 52 }], [{ a: 1, b: 2 }, { a: 51, b: 52 }]]],
      [23, "bun", [[wide, fold], [wide, { tool: "pin", a: 31 }]]],
      [24, "bun", [[{ a: 67, b: 68 }, { a: 58, b: 59 }], [{ a: 67, b: 68 }, { tool: "pin", a: 59 }]]],
      [25, "bun", [[{ a: 21, b: 30 }, { a: 30, b: 31 }], [{ a: 21, b: 30 }, { tool: "pin", a: 21 }]]],
      [23, "fold", [[wide, fold]]],
      [24, "fold", [[{ a: 1, b: 2 }, fold], [{ a: 16, b: 25 }, fold]]],
      [23, "pin", [[wide, { tool: "pin", a: 31 }], [mix, { tool: "pin", a: 28 }]]],
      [23, "two", [[{ a: 64, b: 65 }, { a: 46, b: 55 }], [{ a: 64, b: 65 }, { tool: "pin", a: 47 }]], B.recipes[1]],
      [23, "two", [[mix, second, { a: 10, b: 11 }], [mix, second, { tool: "pin", a: 11 }]]],
    ]
    return templates.filter(([level, goal]) => (!filter.size || B.levels[level].size === filter.size) &&
      (filter.goal === "auto" || filter.goal === goal))
      .map(([level, goal, paths, recipe, seed]) => ({
        ...filter, goal, paths, start: B.start(level, false, recipe, seed), source: "店长私藏",
      })).filter((card) => verified(card, filter))
  }
  function candidates(game, history, filter, budget = 110) {
    const pool = [], deadline = performance.now() + budget
    const sources = []
    for (let i = history.length - 1; i > 0; i--) {
      const { g, move } = history[i]
      if (g.jam.length && history[i - 1].g.recipe?.effect === g.recipe?.effect &&
          history[i - 1].g.recipe?.flavor === g.recipe?.flavor && !B.play(g, move)?.frames[0].count) {
        sources.push({ start: history[i - 1].g, index: i - 1, missed: true })
        if (sources.length === 2) break
      }
    }
    if (game.status === "playing") sources.push({ start: game })
    if (history.length >= 2) sources.push({ start: history.at(-2).g, index: history.length - 2 })
    for (const { start, index, missed } of sources) {
      if (performance.now() > deadline) break
      if (filter.size && B.levels[start.level].size !== filter.size) continue
      if (pool.some((p) => p.start.seed === start.seed && p.start.used === start.used)) continue
      const source = index == null ? "此刻的烤盘" : "本局第 " + (start.used + 3 - start.pin - start.fold) + " 手前"
      const ready = missed && B.pending(history[index + 1].g).length
      const goal = filter.goal !== "auto" ? filter.goal : ready >= 2 ? "pair" :
        (missed ? ready : start.lit && start.lit.length < B.levels[start.level].moons.length) ? "moon" : "bun"
      if (goal === "egg" && !start.tiles.includes(B.EGG) || goal === "oven" && !(start.oven?.at >= 0)) continue
      if ((goal === "moon" || goal === "pair") && (!start.lit ||
        B.levels[start.level].moons.length - start.lit.length < (goal === "pair" ? 2 : 1))) continue
      if (goal === "fold" && !start.fold || goal === "pin" && !start.pin) continue
      const card = { ...filter, goal, source, start: structuredClone(start) }
      const slice = missed ? history.slice(index, index + 2).map((h) => h.move) : []
      const paths = solve(card, start, filter.limit, Math.min(deadline, performance.now() + 36), 2, missed && slice[0])
      if (!paths.length) continue
      card.paths = paths
      if (missed && replay(card, slice)?.solved === false) {
        card.original = slice
        card.source += " · 再试一次"
      }
      if (verified(card, filter)) pool.push(card)
    }
    pool.sort((a, b) => (b.original ? 5 : 0) - (a.original ? 5 : 0) || b.paths.length - a.paths.length)
    for (const card of fixed(filter)) {
      if (pool.length >= 5) break
      if (!pool.some((p) => p.start.seed === card.start.seed && p.goal === card.goal && p.start.recipe?.effect === card.start.recipe?.effect)) pool.push(card)
    }
    return pool.slice(0, 5).map((card, index) => ({ ...card, id: "P" + (index + 1) }))
  }
  function summary(card) {
    const lv = B.levels[card.start.level]
    return {
      id: card.id, guest: guests[lv.guest], tray: lv.shape, size: lv.size, task: goals[card.goal][0], limit: card.limit,
      restriction: bans[card.ban], recipe: card.start.recipe ? B.effects[card.start.recipe.effect] : "经典",
      source: card.original ? "本局错过" : card.source === "店长私藏" ? "固定题" : "本局", routes: card.paths.length,
    }
  }
  function accept(reply, pool, filter) {
    const card = pool.find((p) => p.id === reply?.id)
    if (!card || !verified(card, filter) || Object.keys(reply).length !== 3) return null
    for (const key of ["order", "hint"]) {
      const text = reply[key]
      if (typeof text !== "string" || text.trim().length < 3 || text.length > 58 ||
          card.ban !== "none" && /(?<![不禁])(?:用|发动|引爆|触发|点燃|来个).{0,3}(?:爆米花|炸弹|泡芙)/.test(text) ||
          card.ban === "power" && /(?<![不禁])(?:用|发动|触发).{0,3}(?:设备|可颂|滚刀|滑轮鼠|糖晶球)/.test(text) ||
          /[<>\u0000-\u001f]|https?:|[↑↓→←]|[零一二两三四五六七八九\d]\s*[行列]|[向往][上下左右]滑/.test(text)) return null
    }
    return { ...card, order: reply.order.trim(), clue: reply.hint.trim() }
  }
  return { rules, goals, bans, candidates, verified, step, forbidden, findNext, describeMove, replay, summary, accept }
})(typeof module === "undefined" ? Bakery : require("./engine.js"))
if (typeof module !== "undefined") module.exports = Practice
