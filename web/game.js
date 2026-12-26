"use strict"

const Game = (() => {
  const B = Bakery, $ = (s) => document.querySelector(s)
  const sheet = $("#sheet"), content = $("#content"), grid = $(".grid")
  const reduced = matchMedia("(prefers-reduced-motion:reduce)")
  const loginKey = "moon-match.return.v2"
  let g, board, busy = false, selected = -1, tool = "", pointer, hintTimer, tipTimer, aiRun, hint
  let store, best, customRecipes, cards, sound, audio, lastOrder, lessons, seen, queue = []
  let player, authState, refreshing, checkReturn = false
  const tripKey = "moon-match.journey.current.v1"
  let trip, library, holidaySkin
  try { trip = B.festivals.find(sessionStorage.getItem(tripKey)) } catch {}
  holidaySkin = trip?.theme
  const practiceKey = "moon-match.practice-return.v1"
  const history = []
  let drill, lastPractice
  const pieces = []
  const level = () => B.catalog[g.level]
  const starIndex = (id) => B.catalog[id].index ?? id
  const { chapters, chapterOf } = Journey
  let sheetBack, guided, firstWin
  const orderNumber = (i) => B.catalog[i].festival ? starIndex(i) + 1 :
    i - chapterOf(i).first + 1 + (B.levels[i].cream ? 12 : B.levels[i].moons ? 6 : 0)
  const orderName = (i) => {
    const n = orderNumber(i), lv = B.catalog[i]
    if (lv.festival) return "第 " + n + " 站"
    if (lv.cover && !lv.cream) return (lv.midnight ? "特训 " : "试烤 ") + n
    return "第 " + n + " 关"
  }
  const finished = () => g.status !== "playing"
  function warn(text) {
    const banner = $("#saveWarning")
    banner.textContent = text
    banner.hidden = !text
  }
  function save() {
    if (drill) return
    const shared = { sound, recipes: customRecipes, cards, lessons, seen: [...seen] }
    if (!trip) return warn(store.write({ stars: best, game: g, ...shared }))
    const profile = library.book()
    const issue = store.write({ stars: best, game: g })
    warn(issue || profile.write({ ...profile.data, ...shared }))
  }
  const ambience = MoonThemes.read()
  let costume, playMusic, interacted = false, lastVolume = ambience.volume || 40
  function updateMusic() {
    if (!interacted || !costume || !window.AudioContext || document.hidden) return
    try {
      const value = sound ? ambience.volume : 0
      if (value) {
        audio ??= new AudioContext()
        playMusic ??= BakeryMusic.player(audio)
        if (audio.state !== "running") audio.resume().catch(() => {})
      }
      playMusic?.(costume.id, value)
    } catch {}
  }
  function unlock(event) {
    if (!event.isTrusted || event.repeat || !g || event.target.closest("#sound")) return
    if (interacted && (!audio || audio.state === "running")) return
    interacted = true
    updateMusic()
  }
  document.addEventListener("click", unlock, true)
  document.addEventListener("pointerup", unlock, true)
  document.addEventListener("keydown", unlock, true)
  function pauseAudio() {
    playMusic?.pause()
    if (audio?.state === "running") audio.suspend().catch(() => {})
  }
  window.addEventListener("pagehide", pauseAudio)
  window.addEventListener("pageshow", updateMusic)
  document.addEventListener("visibilitychange", () => document.hidden ? pauseAudio() : updateMusic())
  function note(freq, time = .13, delay = 0, type = "sine", end = freq * 1.035, volume = .085) {
    if (!sound || document.hidden || !window.AudioContext) return
    try {
      audio ??= new AudioContext()
      if (audio.state === "suspended") audio.resume().catch(() => {})
      const osc = audio.createOscillator(), gain = audio.createGain()
      const start = audio.currentTime + delay
      osc.type = type
      osc.frequency.setValueAtTime(freq, start)
      osc.frequency.exponentialRampToValueAtTime(end, start + time)
      gain.gain.setValueAtTime(.001, start)
      gain.gain.exponentialRampToValueAtTime(volume, start + .01)
      gain.gain.exponentialRampToValueAtTime(.001, start + time)
      osc.connect(gain).connect(audio.destination)
      osc.start(start)
      osc.stop(start + time + .01)
    } catch {}
  }
  function el(tag, cls = "", text = "") {
    const node = document.createElement(tag)
    node.className = cls
    node.textContent = text
    return node
  }
  function btn(text, fn, cls = "alt") {
    const node = el("button", cls, text)
    node.onclick = fn
    return node
  }
  function group(...items) {
    const box = el("div", "buttons")
    box.append(...items)
    return box
  }
  const icon = (id, size) => Art.sprite(id, size)
  function place(node, i, board = B.board(g)) {
    node.style.left = board.col(i) * 100 / board.n + "%"
    node.style.top = board.row(i) * 100 / board.n + "%"
    return node
  }
  const delta = (i, j, board = B.board(g)) =>
    "translate(" + (board.col(j) - board.col(i)) * 100 + "%," + (board.row(j) - board.row(i)) * 100 + "%)"
  function tween(node, frames, time, delay = 0) {
    if (!node || reduced.matches) return
    const anim = node.animate(frames, { duration: time, delay, easing: "ease-out", fill: "backwards" })
    return anim.finished.catch(() => {})
  }
  function lift(node) {
    tween(node, [{ scale: ".85" }, { scale: "1.16" }, { scale: "1" }], 300)
  }
  function tip(msg) {
    clearTimeout(tipTimer)
    const text = tool === "pin"
      ? "点任意一行，擀掉整行食材"
      : tool === "fold"
      ? "选一个折法，同样的食材会一起消除"
      : drill
      ? Practice.goals[drill.card.goal][0] + " · " + Practice.bans[drill.card.ban] + " · 工具算一手"
      : !g.used && g.level === 0 && g.pin && g.fold
      ? "三消铺果酱 · " + (matchMedia("(hover:hover)").matches ? "悬停" : "长按") + "棋子看建议"
      : g.oven?.at >= 0
      ? "牛角包还剩 " + g.oven.left + " 步 · 和" + B.names[g.tiles[g.oven.at]] + "一起消"
      : level().lanterns && g.lit.length < level().lanterns.length && !g.used
      ? "消到挂灯格，给另一端传火 · 双灯齐亮扫整行"
      : level().lanes && g.tiles.includes(B.EGG)
      ? "消掉鸡蛋下方的点心 · 落到底就进篮"
      : level().lanterns && g.lit.length < level().lanterns.length
      ? "还有 " + (level().lanterns.length - g.lit.length) + " 对灯 · 消到红灯所在格"
      : level().belt
      ? "顺时针转一格 · 先消再转，免费工具不转"
      : level().moons
      ? stampHint()
      : level().tin && g.got[23] < level().knocks
      ? "沿盒边消除 · 还差 " + (level().knocks - g.got[23]) + " 次开盖"
      : level().dough && g.cover.some(Boolean)
      ? "面团 " + g.cover.filter((d) => d === B.DOUGH).length + "/" + level().cap + " · 这手碰到就不会长"
      : g.cover?.some(Boolean)
      ? g.cover.includes(3) ? "两层覆盖 · 连消可以再震一层" : "在覆盖格的上下左右消除，震开食材"
      : g.jam.length
      ? "下一手消到果酱，烤出夹心包！"
      : g.recipe
      ? B.describe(g.recipe)
      : "四连做擀面杖，五连做月光可颂"
    $("#tip").textContent = Art.words(msg || text)
    if (msg && !grid.querySelector(".direction,.guide")) tipTimer = setTimeout(() => tip(), 2400)
  }
  let illuminated
  function drawGoals(got, score, cover = g.cover) {
    if (drill) {
      const { card, solved } = drill
      const left = card.goal === "two" ? Math.max(0, 2 - got[10] + card.start.got[10]) : 1
      $("#goals b").textContent = solved ? "✓" : card.goal === "pair" ? "× 2" : "× " + left
      $("#score").textContent = score - card.start.score
      $("#bread").textContent = got[10] - card.start.got[10]
      return
    }
    const goals = Object.entries(level().goals)
    let delivered = 0
    for (const [k, goal] of goals) {
      const box = $("#goal" + k)
      const left = B.remaining(level(), k, got, cover)
      delivered += Math.max(0, 1 - left / goal)
      if (box.lastChild.textContent !== (left ? String(left) : "✓")) lift(box)
      box.lastChild.textContent = left || "✓"
      if (+k === B.MOON && !left && !box.classList.contains("done")) box.firstChild.replaceWith(Art.moon())
      box.classList.toggle("done", !left)
      box.setAttribute("aria-label", Art.name(k) + "还需" + left)
      box.title = +k === 24 ? "剩余面团 " + left : Art.name(k) + " " + Math.min(got[k], goal) + " / " + goal
    }
    if (costume.lights && illuminated !== delivered) {
      illuminated = delivered
      Art.frame($("#frame"), level(), delivered / goals.length)
    }
    $("#score").textContent = score
    $("#bread").textContent = got[10]
  }
  function drawPiece(i, id) {
    const node = pieces[i]
    if (node.dataset.type === String(id)) return
    node.dataset.type = id
    if (node.hasAttribute("data-oven")) {
      delete node.dataset.oven
      node.removeAttribute("aria-description")
    }
    node.classList.toggle("special", B.power(id))
    node.replaceChildren(icon(id))
    node.setAttribute("aria-label", (board.row(i) + 1) + "行" + (board.col(i) + 1) + "列 " + Art.name(id))
  }
  function coverTile(node, layers, cover, i) {
    node.querySelectorAll(".shell").forEach((c) => c.remove())
    if (!layers) {
      node.removeAttribute("data-cover")
      node.removeAttribute("aria-disabled")
      return
    }
    node.dataset.cover = layers
    node.setAttribute("aria-disabled", "true")
    const add = (part) => {
      part.className = "shell"
      node.append(part)
    }
    const board = B.layouts[Math.sqrt(cover.length)]
    if ([B.ROPE, B.ICE, B.CREAM].includes(layers)) {
      const links = [i + 1, i + board.n, i - 1, i - board.n].map((j) => board.adjacent(i, j) && cover[j] === layers)
      add(layers === B.CREAM ? Art.cloud(links, i) : Art.connected(B.coating(layers), links, 164, i))
    } else if (layers === B.DOUGH) add(Art.sprite(24, 164, true))
    else if (layers !== B.TIN) {
      for (const bit of [1, 2]) if (layers & bit) add(Art.sprite(18 + bit, 164, true))
    }
  }
  function cookieBox(tray, lv, hits) {
    tray.querySelector(".cookie-box")?.remove()
    if (!lv.tin || hits >= lv.knocks) return
    const board = B.layouts[lv.size]
    const box = place(el("div", "cookie-box"), lv.tin[0], board)
    box.style.width = new Set(lv.tin.map(board.col)).size * 100 / board.n + "%"
    box.style.height = new Set(lv.tin.map(board.row)).size * 100 / board.n + "%"
    const lid = el("div", "lid")
    lid.append(Art.sprite(23, 320, true), el("b", "", "还差 " + (lv.knocks - hits) + " 次"))
    box.append(lid)
    box.setAttribute("aria-hidden", "true")
    tray.append(box)
  }
  function bind(i, layers, cover) {
    const node = pieces[i]
    coverTile(node, layers, cover, i)
    const what = layers === 3 ? "面粉霜和糖丝" : B.names[B.coating(layers)]
    const text = layers === B.TIN ? "曲奇盒，消除盒子周围的食材开盖" :
      Art.name(+node.dataset.type) + (layers ? "，" + what + "覆盖，消除上下左右的食材解开" : "")
    node.setAttribute("aria-label", (board.row(i) + 1) + "行" + (board.col(i) + 1) + "列 " + text)
  }
  function drawCover(cover, got) {
    cover?.forEach((d, i) => {
      const node = pieces[i]
      if (!node) return
      if (d === B.CREAM || d === B.ROPE || d === B.ICE || +(node.dataset.cover || 0) !== d) bind(i, d, cover)
    })
    if (level().tin) cookieBox(grid, level(), got[23])
  }
  function blocked(i) {
    const egg = g.tiles[i] === B.EGG && tool !== "pin"
    if (!egg && !g.cover?.[i]) return false
    clearMark()
    const node = pieces[i]
    inspect(node)
    coach.classList.add("held")
    tip(egg ? "消除鸡蛋下方的食材，让它落进篮子" : g.cover[i] === B.TIN ? "沿着曲奇盒的四边消除" :
      g.cover[i] === 3 ? "先抖掉面粉霜，再震断糖丝" : "消除这格上下左右的食材来解开它")
    tween(g.cover[i] === B.TIN ? $(".cookie-box") : node, [{ rotate: "-4deg" }, { rotate: "4deg" }, { rotate: "0deg" }], 200)
    return true
  }
  async function release({ i, source, layer }, f) {
    if (reduced.matches) return
    const node = pieces[i]
    const wave = place(el("span", "shock"), i)
    $("#effects").append(wave)
    const arc = tween(wave, [{ transform: delta(i, source) + " scale(.36)" },
      { transform: "scale(1.1)", opacity: 1, offset: .56 },
      { transform: "scale(1.5)", opacity: 0 }], 300)
    let peel
    if (layer === B.TIN) {
      const opened = !f.cover[i]
      peel = tween(grid.querySelector(".cookie-box"), [{ rotate: "-4deg" }, { rotate: "5deg", scale: 1.08 },
        opened ? { rotate: "-14deg", scale: 1.45, opacity: 0 } : { rotate: "0deg" }], opened ? 380 : 250)
    } else {
      if (layer === B.ICE) scatter(i, "shard", 6)
      peel = tween(node.lastChild, [{ scale: 1 }, { scale: 1.18, offset: .52 },
        { scale: 1.55, opacity: 0, rotate: layer === 1 ? "32deg" : "-15deg" }], 230, 75)
    }
    await Promise.all([arc, peel])
    wave.remove()
    lift(node)
  }
  function drawTiles(tiles) {
    for (const i of board.cells) if (tiles[i] >= 0) drawPiece(i, tiles[i])
  }
  function sauce(jam) {
    for (const node of grid.querySelectorAll(".sauce")) node.remove()
    for (const node of pieces) node?.removeAttribute("aria-description")
    for (const i of jam) {
      const layer = place(el("div", "sauce"), i)
      layer.dataset.jam = i
      pieces[i].setAttribute("aria-description", "有果酱，下一手消到可复烤")
      grid.prepend(layer)
      tween(layer, [{ scale: ".48", opacity: .5 }, { scale: "1.05" }, { scale: ".99" }], 260)
    }
  }
  function workshop(tray, lv) {
    const board = B.layouts[lv.size]
    tray.style.setProperty("--n", board.n)
    if (lv.belt) tray.append(Art.rail(lv))
    if (lv.lanes) for (const i of board.cells) {
      if (!lv.live[i] || lv.live[i + board.n] || lv.festival && !lv.lanes.includes(board.col(i))) continue
      const basket = place(el("span", "basket"), i, board)
      basket.append(icon(B.BASKET, 100))
      tray.append(basket)
    }
  }
  function timer(tray, nodes, at, left) {
    const old = tray.querySelector(".timer")
    if (old) {
      const node = old.parentNode
      node.removeAttribute("data-oven")
      if (tray === grid) {
        if (g.jam.includes(+node.dataset.pos)) node.setAttribute("aria-description", "有果酱，下一手消到可复烤")
        else node.removeAttribute("aria-description")
      }
      old.remove()
    }
    if (at == null || at < 0) return
    const tag = el("span", "timer")
    tag.append(icon(B.CROISSANT, 120), el("b", "", left))
    tag.setAttribute("aria-hidden", "true")
    nodes[at].dataset.oven = left
    nodes[at].append(tag)
    if (tray === grid) nodes[at].setAttribute("aria-description",
      (g.jam.includes(at) ? "有果酱，" : "") + "牛角包还剩 " + left + " 步，同色消除或用工具救出")
  }
  function moveBelt(tray, path, nodes, board) {
    return Promise.all(path.flatMap((i, k) => {
      const end = path[(k + 1) % path.length]
      const frames = [{ transform: "none" }, { transform: delta(i, end, board) }]
      return [tween(nodes[i], frames, 305), tween(tray.querySelector('[data-jam="' + i + '"]'), frames, 305)]
    }))
  }
  async function rotateBelt(f, left) {
    note(240, .1, 0, "triangle", 100)
    note(385, .12, .2, "triangle", 170)
    await moveBelt(grid, level().belt, pieces, board)
    drawTiles(f.shift.tiles)
    drawCover(f.shift.cover, f.got)
    sauce(f.shift.jam)
    timer(grid, pieces, f.shift.oven, left)
  }
  async function collectEggs(caught) {
    if (!caught?.length) return
    tip("稳稳接住了 " + caught.length + " 颗鸡蛋！")
    note(880, .15)
    note(1320, .23, .16)
    await Promise.all(caught.map(async ({ from, to }) => {
      await tween(pieces[from], [{ transform: "none" }, { transform: delta(from, to), offset: .82 },
        { transform: delta(from, to) + " translateY(44%) scale(.32)", opacity: 0 }], 370)
      spark(to)
    }))
  }
  async function finishWorkshop(f) {
    drawTiles(g.tiles)
    drawCover(g.cover, g.got)
    timer(grid, pieces, g.oven?.at, g.oven?.left)
    for (const i of f.arrivals || []) tween(pieces[i], [{ translate: "0 -86%", opacity: 0 }, { translate: "0 0", opacity: 1 }], 240)
    if (f.heat?.fresh != null) {
      lift(pieces[f.heat.fresh])
      tip("新牛角包入炉 · 还剩 " + g.oven.left + " 步")
    } else if (f.heat?.burnt != null) {
      note(225, .44, 0, "triangle", 52)
      tip("烤糊啦 · 本关最多少一星，继续烤！")
      const smoke = place(el("span", "smoke"), f.heat.burnt)
      $("#effects").append(smoke)
      await tween(smoke, [{ opacity: .88 }, { translate: "0 -105%", scale: 1.45, opacity: 0 }], 740)
      smoke.remove()
    }
  }
  async function pairGlow(i, j) {
    if (reduced.matches) return
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    const path = document.createElementNS(svg.namespaceURI, "path")
    const x = board.col(i) * 100 + 20, end = board.col(j) * 100 + 20, y = board.row(i) * 100 + 80
    svg.setAttribute("viewBox", "0 0 " + board.n * 100 + " " + board.n * 100)
    svg.classList.add("moon-link")
    path.setAttribute("d", "M" + x + " " + y + " Q" + ((x + end) / 2) + " " + (y - 125) + " " + end + " " + y)
    path.setAttribute("pathLength", "1")
    svg.append(path)
    $("#effects").append(svg)
    lift($(".mascot"))
    await tween(path, [
      { strokeDashoffset: 1, opacity: .45 },
      { strokeDashoffset: 0, opacity: 1, offset: .52 },
      { strokeDashoffset: 0, opacity: 0 },
    ], 720)
    svg.remove()
  }
  function hangLanterns(tray, game) {
    const board = B.board(game)
    tray.querySelectorAll(".lamp, .silk").forEach((node) => node.remove())
    for (const [left, right] of B.catalog[game.level].lanterns) {
      const lit = game.lit.includes(left)
      if (!lit) {
        const string = place(el("span", "silk"), left, board)
        string.style.width = (right - left) * 100 / board.n + "%"
        tray.append(string)
      }
      for (const i of [left, right]) {
        const node = place(el("span", "lamp"), i, board)
        node.dataset.state = lit ? "lit" : "waiting"
        node.dataset.lamp = i
        node.setAttribute("aria-hidden", "true")
        node.append(icon(B.LANTERN, 96))
        tray.append(node)
        if (tray === grid) {
          const desc = lit ? "对灯已亮" : "消到这里，可给同排第 " + (board.col(i === left ? right : left) + 1) + " 列传火"
          pieces[i].setAttribute("aria-description", (game.jam.includes(i) ? "有果酱，" : "") + desc)
        }
      }
    }
  }
  async function lightShow(f) {
    const both = f.relays.some((r) => r.both)
    tip(both ? "双灯齐亮 · 扫过整排！" : "对灯传火 · 十字花开！")
    note(760, .22, 0, "triangle", 820)
    note(1180, .36, .09, "sine", 1190)
    if (both) note(1570, .35, .19, "triangle", 1640)
    if (reduced.matches) return
    await Promise.all(f.relays.map(async ({ from, to, both }) => {
      const arc = place(el("span", "firelight"), from)
      $("#effects").append(arc)
      const dx = (board.col(to) - board.col(from)) * 100
      await tween(arc, [{ transform: "none" }, { transform: "translate(" + dx / 2 + "%,-45%) scale(1.45)" },
        { transform: "translateX(" + dx + "%)" }], 285)
      arc.remove()
      spark(to)
      if (both) spark(from)
      pairGlow(from, to)
    }))
  }
  function stamps(tray, game, fresh = []) {
    if (B.catalog[game.level].lanterns) return hangLanterns(tray, game)
    const board = B.board(game)
    const moons = B.catalog[game.level].moons
    if (!moons) return
    tray.querySelectorAll(".stamp").forEach((item) => item.remove())
    for (const i of moons) {
      const lit = game.lit.includes(i), ready = !lit && game.jam.includes(i)
      const state = lit ? "lit" : ready ? "ready" : "waiting"
      const seal = place(el("span", "stamp"), i, board)
      seal.dataset.moon = i
      seal.dataset.state = state
      seal.setAttribute("aria-hidden", "true")
      seal.append(Art.moon(state))
      tray.append(seal)
      if (tray === grid) {
        const label = pieces[i].getAttribute("aria-description") || ""
        const desc = lit ? "月印已点亮" : ready ? "复烤这层果酱即可点亮月印" : "待铺果酱的月印"
        pieces[i].setAttribute("aria-description", label ? label + "，" + desc : desc)
      }
      if (tray === grid && board.col(i) < 3 && lit) {
        const j = board.reflect(i, "x")
        if (game.lit.includes(j) && (fresh.includes(i) || fresh.includes(j))) pairGlow(i, j)
      }
      if (fresh.includes(i)) {
        tween(seal.firstChild, [{ scale: .8 }, { scale: 1.85, rotate: "17deg", offset: .46 }, { scale: 1 }], 470)
        if (tray === grid) spark(i)
      }
    }
  }
  function stampHint() {
    const unlit = level().moons.length - g.lit.length
    if (!unlit) return g.jam.length ? "月印齐啦 · 下一手可以试试复烤" : "月印齐啦 · 继续完成订单"
    const ready = B.pending(g).length
    if (!ready) return g.jam.length ? "把新酱铺到紫色月牙上" : "先在紫色月牙上消除，铺一层果酱"
    const option = BakerTips.stampTool(g)
    return option?.tool === "fold" ? option.label + "能亮 " + ready + " 枚 · 不扣步" : "复烤这层果酱，能亮 " + ready + " 枚月印"
  }
  function bar() {
    $("#pin i").textContent = g.pin
    $("#fold i").textContent = g.fold
    $("#pin").disabled = !g.pin
    $("#fold").disabled = !g.fold
    $("#moves").textContent = drill ? drill.card.limit - drill.path.length : g.slow ? "∞" : g.steps
    $("#movesLabel").textContent = drill ? "还可操作" : g.slow ? "慢慢烤" : "剩余步数"
    $("#pin").classList.toggle("chosen", tool === "pin")
    $(".dock").hidden = tool === "fold"
    $("#foldMenu").hidden = tool !== "fold"
    $("#cook").classList.toggle("active", !!drill || !!g.recipe)
    $("#cook").title = drill ? "查看练习单或重试" : g.recipe ? Art.words(B.describe(g.recipe)) : "自选配方"
  }
  function draw() {
    Art.morning(!!(level().moons || level().cream))
    illuminated = undefined
    if (drill || !costume.lights) Art.frame($("#frame"), level())
    grid.replaceChildren()
    $("#effects").style.setProperty("--n", board.n)
    workshop(grid, level())
    pieces.length = 0
    for (const i of board.cells) {
      if (!level().live[i]) continue
      const b = place(el("button", "cell"), i)
      b.dataset.pos = i
      pieces[i] = b
      b.onclick = (e) => {
        if (e.detail === 0) tap(i)
      }
      grid.append(b)
    }
    drawTiles(g.tiles)
    drawCover(g.cover, g.got)
    sauce(g.jam)
    timer(grid, pieces, g.oven?.at, g.oven?.left)
    stamps(grid, g)
    document.body.classList.toggle("practicing", !!drill)
    $("#levels").lastChild.textContent = drill ? "返回" : trip ? "主线" : "选关"
    $("#levels").title = drill ? "返回原局" : trip ? "回到月光旅程" : "选关"
    $("#levels").setAttribute("aria-label", $("#levels").title)
    $("#journey").setAttribute("aria-label", trip?.name ?? "月光旅程")
    $("#cook").lastChild.textContent = drill ? "练习单" : "配方"
    $("#cook span").replaceChildren(drill ? Art.cream() : icon(18))
    $(".targets .sub").textContent = drill ? "本题目标" : "还需收集"
    $(".mascot").replaceChildren(drill ? Art.cream() : icon(12 + level().guest, 320))
    if (drill) {
      const { card } = drill
      const [label, id] = Practice.goals[card.goal]
      $("#levelName").textContent = "练习 · " + label
      $("#line").textContent = card.order || Practice.goals[card.goal][2]
      const target = el("div", "goal")
      target.append(icon(id), el("b"))
      $("#goals").replaceChildren(target)
    } else {
      drawOrder()
    }
    drawGoals(g.got, g.score)
    bar()
    tip()
  }
  function drawOrder() {
    $("#levelName").replaceChildren(
      el("span", "ordinal", g.cover && !trip ? "" : "第 "),
      g.cover && !trip ? orderName(g.level) : String(orderNumber(g.level)),
      el("span", "ordinal", trip ? " 站" : g.cover ? "" : " 关"),
      " · " + level().name,
    )
    $("#line").textContent = Art.line(g.level)
    $("#goals").replaceChildren()
    for (const k of Object.keys(level().goals)) {
      const box = el("div", "goal")
      box.id = "goal" + k
      box.append(+k === B.MOON ? Art.moon("waiting") : icon(+k), el("b"))
      $("#goals").append(box)
    }
  }
  const coach = $("#coach")
  let helpTimer, inspected, foldAxis
  function diagram(cells, board = B.layouts[7]) {
    const shape = el("span", "pattern")
    const x = Math.min(...cells.map(board.col)), y = Math.min(...cells.map(board.row))
    shape.setAttribute("aria-hidden", "true")
    for (const id of cells) {
      const dot = el("i")
      dot.style.gridColumn = board.col(id) - x + 1
      dot.style.gridRow = board.row(id) - y + 1
      shape.append(dot)
    }
    return shape
  }
  function dismiss() {
    clearTimeout(helpTimer)
    coach.hidden = true
    for (const cell of grid.querySelectorAll(".contact")) cell.classList.remove("contact")
    if (inspected) {
      inspected.removeAttribute("aria-describedby")
      inspected.classList.remove("inspect")
      inspected = null
    }
  }
  function positionCard(node, info) {
    const tile = node.getBoundingClientRect()
    const { width, height } = coach.getBoundingClientRect()
    const x = tile.left + tile.width / 2, y = tile.top + tile.height / 2
    const near = [...new Set([info.action?.a, info.action?.b, ...(info.area || [])])]
      .filter((i) => pieces[i]).map((i) => pieces[i].getBoundingClientRect())
    const obstacles = [$(".tray"), $(".order"), $(".dock:not([hidden])"), $("#tip")]
      .map((n) => n.getBoundingClientRect())
    const clamp = (v, max) => Math.max(8, Math.min(max - 8, v))
    let best
    for (const [edge, l, t] of [
      ["bottom", x - width / 2, tile.top - height - 12],
      ["top", x - width / 2, tile.bottom + 12],
      ["left", tile.right + 12, y - height / 2],
      ["right", tile.left - width - 12, y - height / 2],
    ]) {
      const left = clamp(l, innerWidth - width), top = clamp(t, innerHeight - height)
      const overlap = (box) => Math.max(0, Math.min(left + width, box.right) - Math.max(left, box.left)) *
        Math.max(0, Math.min(top + height, box.bottom) - Math.max(top, box.top))
      const score = overlap(tile) * 10000 + near.reduce((s, r) => s + overlap(r) * 50, 0) +
        obstacles.reduce((s, r) => s + overlap(r), 0) + Math.abs(l - left) + Math.abs(t - top)
      if (!best || score < best.score) best = { left, top, edge, score }
    }
    const across = best.edge === "top" || best.edge === "bottom"
    coach.dataset.edge = best.edge
    coach.style.left = best.left + "px"
    coach.style.top = best.top + "px"
    const offset = across ? x - best.left : y - best.top
    coach.style.setProperty("--pointer", Math.max(22, Math.min(offset, (across ? width : height) - 22)) + "px")
  }
  function inspect(node) {
    if (locked() || !grid.contains(node)) return
    dismiss()
    const i = +node.dataset.pos
    const stage = node.classList.contains("guide") ? "guide" : node.classList.contains("marked") ? "marked" : ""
    const guide = drill && stage === "guide" && hint?.guideTool
    let info = BakerTips.explain(g, i, guide || { stage, hint, selected, tool, axis: foldAxis })
    if (!info) return
    if (drill && info.action) {
      const result = B.play(g, info.action)
      if (result && Practice.forbidden(result, drill.card.ban)) {
        info = { badge: "本题限制", text: "这手会触发禁用的设备，换个走法吧。", label: Practice.bans[drill.card.ban], value: "不扣手数" }
      }
    }
    for (const k of g.cover?.[i] ? info.area : info.breaks ?? []) pieces[k].classList.add("contact")
    const head = el("div", "coach-name")
    const id = g.cover?.[i] === B.TIN ? 23 : g.tiles[i]
    head.append(icon(id, 100), el("strong", "", Art.name(id)), el("small", "", Art.words(info.badge)))
    const formula = el("div", "formula")
    if (info.pattern) formula.append(diagram(info.pattern, board))
    formula.append(el("span", "", Art.words(info.label)), el("span", "yields", "➜"))
    if (info.symbol != null) formula.append(icon(info.symbol, 84))
    formula.append(el("b", "", Art.words(info.value)))
    coach.replaceChildren(head, el("p", "", Art.words(info.text)), formula)
    inspected = node
    node.classList.add("inspect")
    node.setAttribute("aria-describedby", "coach")
    coach.classList.toggle("held", !!pointer?.reading)
    coach.hidden = false
    positionCard(node, info)
  }
  document.addEventListener("pointerdown", dismiss, true)
  window.addEventListener("resize", () => {
    const current = inspected
    dismiss()
    if (current?.matches(":focus-visible")) inspect(current)
  })
  window.addEventListener("blur", dismiss)
  grid.addEventListener("pointerover", (e) => {
    const node = e.target.closest(".cell")
    if (e.pointerType !== "mouse" || !node || node === inspected || pointer || e.buttons || locked()) return
    dismiss()
    helpTimer = setTimeout(() => inspect(node), 300)
  })
  grid.addEventListener("pointerout", (e) => {
    if (e.pointerType === "mouse" && !inspected?.contains(e.relatedTarget)) dismiss()
  })
  grid.addEventListener("focusin", (e) => {
    if (!pointer && e.target.matches(".cell:focus-visible")) inspect(e.target)
  })
  grid.addEventListener("focusout", () => { if (!pointer) dismiss() })
  function clearMark() {
    dismiss()
    clearTimeout(hintTimer)
    $("#hint").classList.remove("waiting")
    $(".dock .guide")?.classList.remove("guide")
    for (const b of grid.querySelectorAll(".marked,.selected,.aim,.guide")) {
      b.classList.remove("marked", "selected", "aim", "guide")
    }
    grid.querySelector(".direction")?.remove()
    selected = -1
  }
  function suggest() {
    if (locked()) return
    clearMark()
    tool = ""
    bar()
    if (drill) {
      const move = Practice.findNext(drill.card, g, drill.path)
      if (!move) return tip("暂时没找到走法 · 点练习单可重试")
      if (move.tool) {
        const axis = move.tool
        const area = axis === "pin" ? [move.a] : B.fold(g, axis)
        const button = axis === "pin" ? "pin" : "fold"
        hint = { guideTool: { tool: button, axis, area, label: Practice.describeMove(g, move) } }
        for (const i of area) pieces[i].classList.add("guide")
        $("#" + button).classList.add("guide")
        return tip("试试" + hint.guideTool.label)
      }
      if (move.a === move.b) {
        pieces[move.a].classList.add("guide")
        return tip(Practice.describeMove(g, move))
      }
      hint = move
    }
    if (!hint) {
      hint = B.hint(g)
      if (!hint) return
      const option = !hint.stamps?.length && BakerTips.stampTool(g)
      if (option) {
        hint.guideTool = option
        for (const i of option.area) pieces[i].classList.add("guide")
        $("#" + option.tool).classList.add("guide")
        return tip(option.label + "可亮印 · 再点提示看交换")
      }
      for (const i of hint.area) pieces[i].classList.add("guide")
      tip(hint.relays?.length ? hint.relays.some((r) => r.both) ? "双灯齐亮能扫整行 · 再点看走法" : "这步能点亮 " + hint.relays.length + " 对灯 · 再点看走法" :
        hint.rescue ? "从亮处消，能及时救出牛角包" :
        hint.eggs ? "从亮处消，能接住 " + hint.eggs + " 颗鸡蛋" :
        hint.stamps?.length ? "复烤亮起的交点 · 点亮 " + hint.stamps.length + " 枚月印" :
        hint.ready?.length ? "在亮处铺酱 · 能盖住 " + hint.ready.length + " 枚月印" :
        hint.cracks && level().tin ? "从亮处消除，能敲一次盒盖" :
        hint.cracks ? "从亮处消除，能震开 " + hint.cracks + " 格覆盖" :
        hint.rebake ? "消到亮起的果酱格，再点提示看走法" :
        g.jam.length ? "试试在这里重新铺酱，再点提示看走法" : "看看亮起的区域，再点提示看走法")
      return
    }
    const { a, b } = hint
    const dx = board.col(b) - board.col(a), dy = board.row(b) - board.row(a)
    for (const [i, sign] of [[a, 1], [b, -1]]) {
      const node = pieces[i]
      node.style.setProperty("--dx", dx * sign * 12 + "%")
      node.style.setProperty("--dy", dy * sign * 12 + "%")
      node.classList.add("marked")
    }
    const arrow = place(el("div", "direction"), a)
    arrow.style.transform = "translate(" + dx * 50 + "%," + dy * 50 + "%) rotate(" + Math.atan2(dy, dx) + "rad)"
    arrow.setAttribute("aria-hidden", "true")
    arrow.append(el("span"))
    grid.append(arrow)
    const way = BakerTips.direction(a, b)
    tip("第" + (board.row(a) + 1) + "行第" + (board.col(a) + 1) + "列的" + B.names[g.tiles[a]] +
      "向" + way + "滑" + (hint.relays?.length ? "，点亮 " + hint.relays.length + " 对灯" : hint.stamps?.length ? "，亮 " + hint.stamps.length + " 枚月印" :
        hint.ready?.length ? "，给月印铺酱" : hint.cracks ? level().tin ? "，敲盒盖" : "，震开覆盖" : hint.rebake ? "，复烤！" : ""))
  }
  function later() {
    clearTimeout(hintTimer)
    hintTimer = setTimeout(() => {
      if (!locked() && selected < 0 && !tool) $("#hint").classList.add("waiting")
    }, 8500)
  }
  function display(game) {
    guided = false
    firstWin = false
    clearMark()
    tool = ""
    pointer = null
    hint = null
    g = game
    board = B.board(game)
    if (sheet.open) sheet.close()
    draw()
    later()
  }
  function begin(index, slow, travel = false, preview) {
    if (busy) return
    history.length = 0
    display(B.start(index, slow, g.recipe))
    guided = travel && lessons && !best[starIndex(index)]
    const intro = level().help?.[0] ?? Lessons.intro(level())
    if (preview && preview === intro) seen.add(preview)
    if (!discover(!trip && level().cream && !intro ? ["belt", "eggs", "oven", "cream"] : [intro])) save()
  }
  function openingHint() {
    if (!guided || locked() || drill || selected >= 0 || tool) return
    hint = B.hint(g)
    if (!hint) return
    suggest()
    if (g.level === 0) tip(g.used ? "牛奶向左滑 · 碰到粉色果酱，烤出夹心包" : "草莓向上滑 · 凑成一排铺果酱")
    if (g.level === 14) tip(g.used ? "草莓向右滑 · 一次点亮两枚月印" : "蓝莓向左滑 · 让果酱盖住两枚月印")
  }
  function journey(focus, showBook = false) {
    if (busy || drill) return
    journeyView({ el, btn, group, icon, stars, open, close, lesson, selectLevel, orderName, begin,
      best, game: g, active: inProgress(g), focus, wardrobe, trip, travel: switchJourney, syncBar, showBook })
  }
  function spark(i) {
    if (reduced.matches) return
    for (let k = 0; k < 4; k++) {
      const star = el("span", "spark")
      const angle = (k + Math.random() * .6) * Math.PI / 2
      star.style.left = (board.col(i) + .408) * 100 / board.n + "%"
      star.style.top = (board.row(i) + .408) * 100 / board.n + "%"
      if (k % 2) star.style.background = "#fffbe4"
      $("#effects").append(star)
      tween(star, [{ scale: .3 }, {
        transform: "translate(" + Math.cos(angle) * 300 + "%," + Math.sin(angle) * 300 + "%) rotate(45deg)",
        opacity: 0,
      }], 330).then(() => star.remove())
    }
  }
  async function bread(i) {
    if (reduced.matches) return
    const bun = place(el("div", "cell sandwich"), i)
    const top = icon(10), bottom = icon(10)
    bun.append(top, bottom)
    $("#effects").append(bun)
    const origin = bun.getBoundingClientRect()
    const dest = ($("#goal10") || ($("#tally").offsetWidth ? $("#bun") : $(".mascot"))).getBoundingClientRect()
    const dx = dest.left + dest.width / 2 - origin.left - origin.width / 2
    const dy = dest.top + dest.height / 2 - origin.top - origin.height / 2
    await Promise.all([top, bottom].map((part, j) => tween(part, [
      { transform: "translateY(" + (j ? 62 : -62) + "%) rotate(" + (j ? 12 : -12) + "deg)", opacity: .15 },
      { transform: "translateY(0)", opacity: 1, offset: .76 },
      { transform: "translateY(" + (j ? 4 : -4) + "%)" },
    ], 230)))
    await tween(bun, [
      { transform: "scale(1.24)" },
      { transform: "translateY(-18%) scale(1.55)", offset: .24 },
      { transform: "translate(" + dx * .46 + "px," + (dy * .5 - origin.height) + "px) scale(1.16)", offset: .64 },
      { transform: "translate(" + dx + "px," + dy + "px) scale(.58)", opacity: .65 },
    ], 460)
    bun.remove()
    lift($("#goal10") || $(".mascot"))
  }
  async function flip(axis) {
    if (reduced.matches) return
    const vertical = axis === "x"
    const flap = el("canvas", "flap"), size = 900
    flap.width = flap.height = size
    const c = flap.getContext("2d"), cell = size * .9 / board.n
    const edge = size * .05 + cell * Math.floor(board.n / 2)
    c.beginPath()
    c.rect(0, 0, vertical ? edge : size, vertical ? size : edge)
    c.clip()
    c.drawImage($("#frame"), 0, 0, size, size)
    const rail = grid.querySelector(".rail")
    if (rail) c.drawImage(rail, size * .05, size * .05, size * .9, size * .9)
    for (const i of board.cells) {
      if (pieces[i] && pieces[i].dataset.cover !== String(B.TIN)) {
        for (const part of pieces[i].querySelectorAll(":scope > canvas")) c.drawImage(
          part,
          size * .05 + cell * board.col(i),
          size * .05 + cell * board.row(i),
          cell,
          cell,
        )
      }
    }
    const tin = grid.querySelector(".cookie-box canvas")
    if (tin) {
      const { left, top, width, height } = tin.getBoundingClientRect()
      const origin = $(".tray").getBoundingClientRect(), scale = size / origin.width
      c.drawImage(tin, (left - origin.left) * scale, (top - origin.top) * scale, width * scale, height * scale)
    }
    $(".tray").append(flap)
    note(330, .22)
    const rotate = vertical ? "rotateY(" : "rotateX(-"
    await tween(flap, [
      { transform: "perspective(1350px) " + rotate + "0deg)" },
      { transform: "perspective(1350px) " + rotate + "110deg)", offset: .52, opacity: 1 },
      { transform: "perspective(1350px) " + rotate + "180deg)", offset: .84, opacity: .9 },
      { transform: "perspective(1350px) " + rotate + "180deg)", opacity: 0 },
    ], 620)
    flap.remove()
  }
  function crackSound(layer) {
    if (layer === B.ICE) {
      for (const [i, hz] of [2637, 4186, 3322, 5274, 2349, 3951].entries()) {
        note(hz, .08 + i * .014, i * .019, "triangle", hz * .83, .043)
      }
      note(650, .08, 0, "sawtooth", 120, .04)
    } else if (layer === B.TIN) {
      note(330, .2, 0, "triangle", 148)
      note(990, .22, .045)
    } else if (layer === B.DOUGH) note(560, .2, 0, "sine", 120)
    else note(990, .18, .05)
  }
  function drawingBoard(holder) {
    return holder === $("#effects") ? board : B.layouts[holder.style.getPropertyValue("--n")]
  }
  function scatter(i, cls, count, holder = $("#effects")) {
    if (reduced.matches) return
    const node = place(el("div", "spray"), i, drawingBoard(holder))
    holder.append(node)
    for (let k = 0; k < count; k++) {
      const part = el("i", cls)
      node.append(part)
      const rad = Math.PI * 2 * k / count
      const x = 100 * Math.cos(rad), y = 76 * Math.sin(rad)
      tween(part, [
        { translate: "0 0", scale: .5 },
        { translate: x * .65 + "% " + (y * .6 - 50) + "%", scale: 1.4, rotate: "130deg", opacity: 1, offset: .52 },
        { translate: x + "% " + (y + 33) + "%", rotate: "290deg", opacity: 0 },
      ], 390 + (k % 3) * 28)
    }
    setTimeout(() => node.remove(), 490)
  }
  async function moonlight({ i, targets }, holder, nodes) {
    for (const [n, hz] of [659, 988, 1319, 1976].entries()) note(hz, .37, .07 * n, "sine", hz * 1.02, .05)
    if (reduced.matches) return
    const board = drawingBoard(holder)
    const light = place(el("div", "spray"), i, board)
    holder.append(light)
    for (const j of targets) {
      const dx = board.col(j) - board.col(i), dy = board.row(j) - board.row(i)
      if (!dx && !dy) continue
      const beam = el("i", "moonray")
      beam.style.width = Math.hypot(dx, dy) * 100 + "%"
      beam.style.rotate = Math.atan2(dy, dx) + "rad"
      light.append(beam)
      tween(beam, [{ scale: "0 1" }, { scale: "1 1", offset: .52 },
        { scale: "1 1", opacity: 1, offset: .89 }, { opacity: 0 }], 510, j % 4 * 19)
    }
    await tween(nodes[i], [{ scale: 1 }, { scale: 1.45, filter: "brightness(1.6)" }, { scale: 1 }], 575)
    light.remove()
  }
  async function pop(i, holder, nodes) {
    await tween(nodes[i], [0, 15, -18, 21, -24, 0].map((angle, k) => ({
      rotate: angle + "deg", scale: 1 + k * .08,
    })), 260)
    note(410, .19, 0, "triangle", 54, .21)
    for (const [k, hz] of [910, 635, 1300].entries()) note(hz, .075, .035 * k, "sine", hz * .39)
    scatter(i, "kernel", 10, holder)
  }
  async function activate(f, holder = $("#effects"), nodes = pieces) {
    const effects = f.beams.map((beam) => moonlight(beam, holder, nodes))
    for (const i of f.hit) {
      if (f.before[i] === 26) effects.push(pop(i, holder, nodes))
      if (f.before[i] === 27 || f.before[i] === 28) effects.push(roll(i, f.before[i] === 28, true, holder))
    }
    await Promise.all(effects)
  }
  async function roll(at, vertical, cutter = false, holder = $("#effects")) {
    if (cutter) {
      for (let k = 0; k < 7; k++) note(1120 - k * 45, .06, .048 * k, "triangle", 220, .06)
    }
    if (reduced.matches) return
    const board = drawingBoard(holder)
    const roller = place(el("div", "cell"), vertical ? board.col(at) : board.row(at) * board.n, board)
    roller.append(icon(cutter ? vertical ? 28 : 27 : 6))
    holder.append(roller)
    const angle = cutter ? 0 : vertical ? 17 : 107
    const move = vertical ? "translateY" : "translateX"
    if (!cutter) note(245, .23, 0, "triangle")
    await tween(roller, [{ transform: move + "(-35%) rotate(" + angle + "deg) scale(1.1)" }, {
      transform: move + "(" + (board.n * 100 - 60) + "%) rotate(" + angle + "deg) scale(1.1)",
    }], cutter ? 400 : 330)
    roller.remove()
  }
  async function animateTurn(result, action, previousOven) {
    const { a, b = a, tool: kind } = action
    if (!kind && a !== b) {
      await Promise.all(
        [[a, b], [b, a]].map(([i, j]) =>
          tween(pieces[i], [{ transform: "none" }, { transform: delta(i, j) }], 145)
        ),
      )
      drawTiles(result.frames[0].before)
    }
    if (kind === "x" || kind === "y") await flip(kind)
    if (kind === "pin") await roll(a, false)
    let delivery
    for (const [index, f] of result.frames.entries()) {
      const batch = []
      if (previousOven) timer(grid, pieces, f.ovenBefore, previousOven.left)
      if (f.relays?.length) await lightShow(f)
      await activate(f)
      const rollers = f.hit.filter((i) => [6, 11].includes(f.before[i]))
      if (rollers.length) await Promise.all(rollers.map((i) => roll(i, f.before[i] === 11)))
      if (f.cracks.length) {
        const layer = f.cracks[0].layer
        crackSound(layer)
        batch.push(...f.cracks.map((c) => release(c, f)))
        if (f.bun < 0 && !index) {
          if (layer === B.TIN) tip(!f.cover[f.cracks[0].i] ? "咔哒！曲奇盒打开啦" : "咚！还差 " + (level().knocks - f.got[23]) + " 次")
          else if (layer >= B.ROPE) tip(B.names[B.coating(layer)] + " × " + f.cracks.length + " · 解开啦！")
          else {
            const sugar = f.cracks.filter((c) => c.layer === 1).length
            const flour = f.cracks.length - sugar
            tip([flour && "抖落 " + flour + " 层面粉霜", sugar && "震断 " + sugar + " 束糖丝"].filter(Boolean).join("，"))
          }
        }
      }
      if (f.bun >= 0) {
        delivery = bread(f.bun)
        tip(f.count === 2 ? "双份夹心，出炉啦！" : "复烤成功！夹心包出炉啦")
        note(785, .3)
        note(1175, .33, .13)
      } else if (f.gifts.length) {
        const id = f.gifts[0][1]
        tip((B.prizes.includes(id) ? "幸运掉落 · " : "做出了") + B.names[id] + "！")
      } else if (index > 0) tip((index + 1) + " 连消 · 好香呀！")
      note([392, 494, 587, 659, 784, 988][Math.min(index, 5)], .22)
      for (const i of f.hit) {
        spark(i)
        batch.push(
          tween(pieces[i], [{ scale: 1 }, { scale: 1.15, offset: .32 }, { scale: .22, opacity: 0 }], 185),
        )
      }
      await Promise.all(batch)
      await collectEggs(f.caught)
      if (f.ovenBefore >= 0 && f.ovenAfter < 0) {
        note(1175, .18)
        tip("牛角包出炉，刚刚好！")
      }
      if (!index) {
        sauce(f.jam ?? result.g.jam)
        if (!f.relays) stamps(grid, result.g, f.stamps)
        if (f.stamps.length) {
          note(1319, .36, .12)
          note(1760, .45, .23)
        }
      }
      if (f.relays && (!index || f.relays.length)) hangLanterns(grid, { ...g, lit: f.lit })
      drawGoals(f.got, f.score, f.cover)
      drawTiles(f.after)
      if (f.cracks.length) drawCover(f.cover, f.got)
      if (previousOven) timer(grid, pieces, f.ovenAfter, previousOven.left)
      const falling = []
      for (const i of board.cells) {
        if (f.after[i] < 0) continue
        const from = f.from[i]
        if (from !== i) {
          const fresh = from < 0 || !level().live[from] ||
            f.hit.includes(from) && !f.gifts.some(([j]) => j === from)
          const source = fresh ? Math.max(-1, -(i - from) / board.n) : -(i - from) / board.n
          falling.push(
            tween(pieces[i], [{ transform: "translateY(" + source * 100 + "%)", opacity: fresh ? 0 : 1 }, {
              transform: "translateY(6%)",
              offset: .78,
              opacity: 1,
            }, { transform: "none" }], 195 + Math.min(125, (i - from) * 3)),
          )
        } else if (f.gifts.some(([j]) => j === i)) lift(pieces[i])
      }
      await Promise.all(falling)
      if (f.shift) await rotateBelt(f, previousOven?.left)
      if (f.reshuffled) {
        tip("换盘啦，继续烤！")
        drawTiles(result.g.tiles)
        lift(grid)
      }
      if (f.rise) {
        const { i, source } = f.rise
        drawCover(f.cover, f.got)
        tip("噗！面团又长了一格")
        note(198, .23, 0, "triangle", 385)
        await tween(pieces[i].lastChild, [{ transform: delta(i, source), scale: .35 },
          { transform: "none", scale: 1.18 }, { scale: 1 }], 320)
      }
    }
    if (level().cream) await finishWorkshop(result.frames.at(-1))
    await delivery
    const count = result.frames[0].stamps.length
    if (count) tip(count === 2 ? "一炉双印！两枚月亮都亮啦" : "点亮了 " + count + " 枚月印！")
  }
  function locked() {
    return busy || sheet.open || finished()
  }
  async function play(action) {
    if (locked() || blocked(action.a) || blocked(action.b)) return
    clearMark()
    pointer = null
    tool = ""
    bar()
    tip()
    const result = drill ? Practice.step(drill.card, g, action) : B.play(g, action)
    const { a, b } = action
    if (!result) {
      if (drill && B.play(g, action)) return tip(Practice.bans[drill.card.ban] + " · 换个走法，不扣手数")
      if (action.tool) return tip("这个方向还没有相同食材")
      note(195, .11)
      busy = true
      await Promise.all(
        [[a, b], [b, a]].map(([i, j]) =>
          tween(pieces[i], [{ transform: "none" }, { transform: delta(i, j), offset: .48 }, {
            transform: "none",
          }], 276)
        ),
      )
      busy = false
      later()
      return
    }
    busy = true
    guided = guided && !g.used && [0, 14, 22].includes(g.level) && !action.tool &&
      (a === hint?.a && b === hint?.b || a === hint?.b && b === hint?.a)
    hint = null
    if (drill) {
      drill.path.push(action)
      drill.solved = result.solved
    } else {
      history.push({ g, move: action })
      if (history.length > 20) history.shift()
    }
    const previousOven = g.oven
    g = result.g
    const index = starIndex(g.level)
    firstWin = !drill && g.status === "won" && !best[index]
    if (!drill && g.status === "won") best[index] = Math.max(best[index], B.stars(g))
    save()
    if (!drill && !g.slow) $("#moves").textContent = result.g.steps
    try {
      await animateTurn(result, action, previousOven)
    } finally {
      busy = false
      retrySync()
      bar()
      if (drill) {
        if (drill.solved || drill.path.length === drill.card.limit) practiceResult()
        else {
          tip()
          later()
        }
      } else if (!discover(Lessons.discover(result, action)) && finished()) settle()
      else if (!sheet.open) {
        if (!result.frames.some((f) => f.gifts.length || f.count || f.cracks.length || f.relays?.length || f.caught?.length || f.heat || f.ovenBefore >= 0 && f.ovenAfter < 0) && result.frames.length < 2) {
          tip()
        }
        later()
        openingHint()
      }
    }
  }
  function tap(i) {
    if (locked() || tool === "fold" || blocked(i)) return
    if (tool === "pin") return play({ a: i, tool })
    const prev = selected
    const following = pieces[i].classList.contains("marked")
    clearMark()
    if (prev === i) {
      if (B.power(g.tiles[i])) return play({ a: i, b: i })
      later()
      return
    }
    if (prev >= 0 && board.adjacent(prev, i)) return play({ a: prev, b: i })
    if (g.tiles[i] === 26 && !following) return play({ a: i, b: i })
    selected = i
    pieces[i].classList.add("selected")
    note(520, .085)
    if (B.power(g.tiles[i])) tip(B.names[g.tiles[i]] + " · 再点一次使用，或与邻格交换")
    later()
  }
  grid.addEventListener("pointerdown", (e) => {
    const b = e.target.closest(".cell")
    if (!b || locked() || !e.isPrimary || e.button !== 0) return
    pointer = { i: +b.dataset.pos, x: e.clientX, y: e.clientY, id: e.pointerId }
    grid.setPointerCapture(e.pointerId)
    clearTimeout(hintTimer)
    if (e.pointerType !== "mouse") {
      helpTimer = setTimeout(() => {
        if (pointer?.id !== e.pointerId) return
        pointer.reading = true
        inspect(b)
      }, 440)
    }
  })
  function direction(e) {
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < grid.clientWidth / board.n * .28) return null
    return pointer.i + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : board.n * Math.sign(dy))
  }
  grid.addEventListener("pointermove", (e) => {
    if (pointer?.id === e.pointerId && direction(e) !== null) clearTimeout(helpTimer)
  })
  grid.addEventListener("contextmenu", (e) => {
    if (pointer?.reading || e.pointerType === "touch") e.preventDefault()
  })
  grid.addEventListener("pointerup", (e) => {
    if (!pointer || pointer.id !== e.pointerId) return
    clearTimeout(helpTimer)
    const { i, reading } = pointer, j = direction(e)
    pointer = null
    if (reading || tool === "fold") return
    if (tool === "pin" || j === null) tap(i)
    else if (level().live[j] && board.adjacent(i, j)) play({ a: i, b: j })
    else later()
  })
  grid.addEventListener("pointercancel", () => {
    dismiss()
    pointer = null
    later()
  })
  grid.addEventListener("keydown", (e) => {
    const i = +e.target.dataset.pos
    const step = { ArrowUp: -board.n, ArrowDown: board.n, ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (step && pieces[i + step] && board.adjacent(i, i + step)) {
      e.preventDefault()
      pieces[i + step].focus()
    }
  })
  function aim(axis) {
    dismiss()
    foldAxis = axis
    grid.querySelectorAll(".aim").forEach((b) => b.classList.remove("aim"))
    $("#foldX").classList.toggle("chosen", axis === "x" && !$("#foldX").disabled)
    $("#foldY").classList.toggle("chosen", axis === "y" && !$("#foldY").disabled)
    for (const i of B.fold(g, axis)) pieces[i].classList.add("aim")
  }
  function cancel() {
    clearMark()
    tool = ""
    bar()
    tip()
    later()
  }
  $("#hint").onclick = () => suggest()
  $("#pin").onclick = () => {
    if (locked()) return
    if (tool === "pin") return cancel()
    clearMark()
    tool = "pin"
    bar()
    const [i] = B.pending(g)
    const at = drill && hint?.guideTool?.tool === "pin" ? hint.guideTool.area[0] : i
    tip(at == null ? "" : "点第 " + (board.row(at) + 1) + " 行的果酱复烤")
  }
  $("#fold").onclick = () => {
    if (locked()) return
    clearMark()
    tool = "fold"
    for (const axis of ["x", "y"]) {
      const b = $("#fold" + axis.toUpperCase()), pairs = B.fold(g, axis).length / 2
      const preview = g.lit && pairs && B.play(g, { tool: axis }).frames[0]
      const light = preview?.relays?.length || preview?.stamps?.length
      b.textContent = (axis === "x" ? "左右" : "上下") + (light ? " · 亮" + light + (preview.relays ? "对灯" : "印") : " · " + pairs + " 对")
      b.disabled = !pairs
      b.onmousemove = b.onfocus = () => {
        if (pairs && foldAxis !== axis) aim(axis)
      }
      b.onclick = () => play({ tool: axis })
    }
    bar()
    tip()
    const suggested = drill && hint?.guideTool?.tool === "fold" ? hint.guideTool.axis : BakerTips.stampTool(g)?.axis
    aim(suggested ?? (B.fold(g, "x").length ? "x" : "y"))
    if (!B.fold(g, "x").length && !B.fold(g, "y").length) tip("还没有对称的食材，稍后再试")
  }
  $("#cancelFold").onclick = cancel
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && g && !sheet.open && !busy) {
      if (coach.hidden) cancel()
      else dismiss()
    }
  })
  function open(title, nodes, type = "menu", back) {
    sheetBack = back
    pointer = null
    clearMark()
    tool = ""
    bar()
    $("#heading").textContent = title
    content.replaceChildren(...nodes)
    sheet.dataset.kind = type
    $("#close").hidden = type === "result" || type === "handoff" || type === "practiceResult"
    if (!sheet.open) sheet.showModal()
    sheet.scrollTop = 0
  }
  function scene({ game, move = {}, frame, after }) {
    const tray = el("div", "demo"), board = B.board(game)
    const { a, b } = move
    const mouse = b == null && game.tiles[a] === 9
    const targets = frame?.hit.filter((i) => i !== a)
    const lv = B.catalog[game.level], nodes = []
    workshop(tray, lv)
    let runner
    for (const i of board.cells) {
      if (!lv.live[i]) continue
      const active = frame?.hit.includes(i)
      const cell = place(el("span", "bit" + (active ? " lit" : "")), i, board)
      if (game.jam.includes(i)) cell.classList.add("jammed")
      const img = icon((frame?.before ?? game.tiles)[i], 88)
      cell.append(img)
      tray.append(cell)
      nodes[i] = cell
      if (game.cover?.[i]) {
        coverTile(cell, game.cover[i], game.cover, i)
        if (frame?.cracks.some((c) => c.i === i)) cell.classList.add("release")
      }
      if (!frame || reduced.matches) continue
      if (b != null && (i === a || i === b)) {
        img.animate([{ transform: delta(i, i === a ? b : a, board) }, { transform: "none" }],
          { delay: 350, duration: 440, fill: "backwards", easing: "ease-in-out" })
      }
      if (!active) continue
      if (mouse && i === a) {
        runner = img
        cell.style.zIndex = "2"
        continue
      }
      const center = (board.n - 1) / 2
      const distance = Math.abs(board.col(i) - center) + Math.abs(board.row(i) - center)
      const delay = mouse ? 550 + targets.indexOf(i) * 350 : 940 + distance * 105
      img.animate([{ scale: 1 }, { scale: 1.22, offset: .44 }, { scale: .48, opacity: .45 }],
        { delay, duration: 340, fill: "forwards", easing: "ease-out" })
      cell.style.setProperty("--pop", delay + "ms")
    }
    timer(tray, nodes, game.oven?.at, game.oven?.left)
    if (frame && lv.cream && !reduced.matches) {
      setTimeout(async () => {
        if (!tray.isConnected || !sheet.open) return
        if (lv.belt) await moveBelt(tray, lv.belt, nodes, board)
        if (tray.isConnected) tray.replaceChildren(...scene({ game: after }).childNodes)
      }, lv.belt ? 1410 : 1710)
    }
    tray.setAttribute("aria-hidden", "true")
    if (!frame) {
      stamps(tray, game)
      cookieBox(tray, lv, game.got[23])
      return tray
    }
    if (lv.lanterns) {
      hangLanterns(tray, game)
      if (!reduced.matches) setTimeout(() => {
        if (tray.isConnected && sheet.open) hangLanterns(tray, after)
      }, 1150)
    }
    if (lv.moons) {
      stamps(tray, reduced.matches ? after : game)
      if (!reduced.matches) setTimeout(() => {
        if (tray.isConnected && sheet.open) stamps(tray, after, frame.stamps)
      }, 1220)
    }
    if (!reduced.matches && frame.hit.some((i) => B.prizes.includes(frame.before[i]))) {
      setTimeout(() => {
        if (sheet.open && tray.isConnected) activate(frame, tray, nodes)
      }, 810)
    }
    if (lv.tin) {
      cookieBox(tray, lv, game.got[23])
      if (frame.got[23] === lv.knocks) tray.classList.add("unlocked")
    }
    if (frame.rise) {
      const { i, source } = frame.rise
      const bread = place(el("span", "bit risen"), i, board)
      bread.append(icon(24))
      tray.append(bread)
      if (!reduced.matches) bread.animate([{ transform: delta(i, source, board), scale: 0 }, { scale: 1.2 }, { scale: 1 }],
        { delay: 1250, duration: 450, fill: "backwards" })
    }
    if (runner) {
      runner.animate([a, ...targets, a].map((i) => ({ transform: delta(a, i, board) })),
        { duration: 1400, delay: 300, easing: "linear" })
    }
    for (const [at, id] of lv.midnight ? [] : frame.count ? [[frame.bun, 10]] : frame.gifts) {
      const baked = place(el("span", "bit baked"), at, board)
      baked.append(icon(id, 120))
      tray.append(baked)
    }
    return tray
  }
  function lesson(key, replay = false, back) {
    const [name, ids, copy] = Lessons.book[key]
    if (!replay) {
      seen.add(key)
      save()
    }
    const formula = el("div", "lesson-formula")
    const equipment = BakerTips.equipment[key]
    if (equipment) formula.append(diagram(equipment[2]), equipment[0], el("span", "yields", "➜"))
    formula.append(icon(ids[0]))
    if (ids[1]) {
      formula.append(key === "10" || key === "layers" ? "➜" : "＋", icon(ids[1]))
    }
    if (!equipment) formula.append(name)
    const demo = el("div", "sample-wrap")
    const [first, nextClip] = Lessons.example(key)
    const second = nextClip ?? (reduced.matches && (B.catalog[first.game.level].cream || B.catalog[first.game.level].lanterns) ? { game: first.after } : null)
    const replayDemo = () => {
      const tray = scene(first)
      demo.replaceChildren(tray)
      if (second && !reduced.matches) {
        setTimeout(() => {
          if (sheet.open && tray.isConnected) tray.replaceWith(scene(second))
        }, 2200)
      }
    }
    replayDemo()
    const next = back ? "回到旅程" : replay ? "回到手册" : queue.length ? "下一项" : finished() ? "查看订单" : "继续烤"
    const buttons = group(btn(next, close, "action"))
    if (!reduced.matches) {
      buttons.prepend(btn("再演一次", replayDemo))
    } else if (second) {
      let showSecond = false
      const flip = btn("看第二步", () => {
        showSecond = !showSecond
        demo.replaceChildren(scene(showSecond ? second : first))
        flip.textContent = showSecond ? "看第一步" : "看第二步"
      })
      buttons.prepend(flip)
    }
    open((replay ? "演示 · " : "新发现 · ") + name, [
      formula, demo, el("p", "lesson-copy", copy), buttons,
    ], replay ? "replay" : "lesson", back)
    sheet.dataset.lesson = key
  }
  function discover(keys) {
    if (!lessons) return false
    queue = keys.filter((key) => key && !seen.has(key))
    if (!queue.length) return false
    lesson(queue.shift())
    return true
  }
  function catalogue() {
    const list = el("div", "catalogue")
    for (const [key, [name, ids]] of Object.entries(Lessons.book)) {
      if (key === "tangyuan" && trip?.id !== "spring" || key === "eggs" && trip?.id === "spring") continue
      const item = btn("", () => lesson(key, true), "lesson-item")
      item.dataset.example = key
      item.append(icon(ids[0]), name)
      list.append(item)
    }
    const toggle = el("label"), check = el("input")
    check.type = "checkbox"
    check.checked = lessons
    check.onchange = () => {
      lessons = check.checked
      save()
    }
    toggle.append(check, "首次发现时自动演示")
    const box = el("div", "guidebook")
    box.append(toggle, list)
    return box
  }
  function close() {
    aiRun?.abort()
    if (sheetBack) return sheetBack()
    if (sheet.dataset.kind === "practiceResult") return leavePractice()
    if (sheet.dataset.kind === "handoff") return
    if (sheet.dataset.kind === "replay") return rules()
    if (sheet.dataset.kind === "lesson" && queue.length) return lesson(queue.shift())
    if (finished()) return settle(false)
    sheet.close()
  }
  sheet.addEventListener("cancel", (e) => {
    e.preventDefault()
    close()
  })
  sheet.addEventListener("close", () => {
    if (sheet.open) return
    retrySync()
    if (!finished()) {
      tip()
      later()
      openingHint()
    }
  })
  $("#close").onclick = close
  function stars(n) {
    const line = el("div", "stars")
    for (let i = 1; i <= 3; i++) line.append(el("span", i <= n ? "gold" : "", "★"))
    line.setAttribute("aria-label", n + " 星")
    return line
  }
  function settle(chime = true) {
    const chapter = chapterOf(g.level)
    const win = g.status === "won", final = trip ? g.level === trip.main.at(-1) : g.level !== 5 && g.level === chapter.first + chapter.count - 1
    if (win && chime) [523, 659, 784, 1047].forEach((v, i) => note(v, .32, i * .11))
    const main = el("div", "result")
    main.append(icon(win && g.level === 5 ? 17 : level().guest + 12, 264))
    if (win) main.append(stars(B.stars(g)))
    main.append(el("h3", "", g.score + " 分 · " + g.got[10] + " 个夹心包"))
    main.append(el("p", "", win ? level().end : "还有一点没烤完。换成「慢慢烤」，就能接着这盘做，不限步数。"))
    const route = trip && B.festivals.plan(trip, best)
    if (win && trip) {
      const stamp = el("div", "travel-result")
      stamp.append(icon(route.earned ? 2 : 4), route.earned ? "纪念章 · " + trip.reward :
        "下一站 · " + B.catalog[route.next].name + "　" + route.completed + "/" + trip.main.length)
      main.append(stamp)
    } else if (win) {
      const progress = Journey.plan(best)
      const seal = firstWin && progress.seals.find((s) => s.earned && s.ids.includes(g.level))
      const branch = Journey.sides.find((i) => Journey.stations[i].parent === g.level && !best[i] && progress.opened(i))
      const stamp = el("div", "travel-result")
      if (seal) stamp.append(icon(seal.reward[1]), "新印章 · " + seal.reward[0] + "　" + progress.rank)
      else if (firstWin && branch != null) stamp.append(icon(12 + B.levels[branch].guest), "支线开放 · " + B.levels[branch].name)
      else if (firstWin && progress.next != null) stamp.textContent = "下一站 · " + B.levels[progress.next].name + "　主线 " + progress.completed + "/18"
      else stamp.textContent = progress.rank + " · 主线 " + progress.completed + "/18　支线 " + progress.count(Journey.sides) + "/8"
      main.append(stamp)
    }
    const next = win
      ? trip ? btn(route.earned ? "回月光旅程" : "下一站",
        () => route.earned ? switchJourney() : begin(route.next, g.slow, true))
      : btn(final ? "查看关卡" : g.level === 5 ? "双子早餐会" : "下一关", final ? selectLevel : () => begin(g.level === 5 ? chapters[1].first : g.level + 1, g.slow))
      : btn("继续慢慢烤", () => {
        g.slow = true
        g.status = "playing"
        bar()
        save()
        close()
      }, "action")
    const replay = btn("再烤一炉", () => begin(g.level, g.slow))
    if (g.oven?.burnt && win) main.append(el("p", "note", "烤糊了 " + g.oven.burnt + " 只牛角包 · 本关最多少一星，保留通关星"))
    const ending = trip ? trip.title + " · 全部点亮" : level().cream ? "晨光早餐出炉！" : level().moons ? "双子早餐会 · 一人一半" : level().midnight ? "特训完成！" : "试烤成功！"
    open(win ? (g.level === 5 ? "三个面包的秘密" : final ? ending : "订单完成！") : "烤箱歇一歇", [
      main, ...(win ? [btn(trip && route.earned ? "查看纪念章" : "继续旅程", () => journey(undefined, trip && route.earned), "action travel-continue")] : []),
      ...(win && g.level === 19 ? [btn("前往回转烘焙坊", () => begin(20, g.slow))] : []), ...(trip ? [] : [practiceLink()]),
      group(...(trip ? [btn(trip.name, () => journey(g.level)), replay, next] :
        final && win ? [replay, next] : [btn("选关", selectLevel), replay, next])),
    ], "result")
  }
  function summary(data) {
    if (trip) return trip.name + " · 点亮 " + data.stars.filter(Boolean).length + "/" + trip.main.length
    return data.stars.filter(Boolean).length + " 关 · " + data.recipes.length + " 份配方 · " + data.cards.length + " 道收藏"
  }
  function claimPanel(candidate) {
    const account = store.data
    const source = candidate.data
    const target = player.user + " @ " + player.zone
    const note = el("p", "note", trip ? "合并这条节日旅程的星级。两边都有订单时可以选一盘继续，主线订单独立保留。" :
      "合并星级、教学和收藏，保留账号设置。若两边都有棋局，可再选一盘。原记录仍保存在本机。")
    open("带入" + candidate.label + "进度？", [
      el("strong", "", target), el("p", "", "账号已有 " + summary(account)),
      el("strong", "", candidate.label), el("p", "", summary(source)),
      ticket(source.game), note,
      group(btn("用账号进度", () => welcome()), btn("确认合并", () => {
        if (!store.claim(candidate)) {
          note.textContent = "记录已变化或无法保存，请重新检查同步状态。"
          return
        }
        history.length = 0
        welcome()
      }, "action")),
    ], "handoff")
  }
  function restorePanel() {
    open("从本机恢复存档？", [
      el("strong", "", player.user + " @ " + player.zone),
      ticket(store.data.game), el("p", "", summary(store.data)),
      el("p", "note", "这个账号原有的 Zone 存档已找不到。继续会重新检查，只在仍然缺档时上传本机记录。如果你主动删过档，请先取消。"),
      group(btn("取消", selectLevel), btn("确认恢复", () => {
        selectLevel()
        store.sync(true)
      }, "action")),
    ], "handoff")
  }
  function connectionLabel() {
    return {
      pending: "正在连接烘焙坊 · 暂存访客区",
      network: player ? "正在等待重连 · 进度留在本机" : "身份待确认 · 暂存访客区",
      limited: "当前身份受限 · 仅存访客区",
      waiting: "已找到账号 · 返回烤盘后接续",
    }[authState]
  }
  function syncBar(post = false) {
    const bar = el("div", "sync-bar")
    const account = el("div")
    if (player) account.append(el("strong", "", player.user + " @ " + player.zone))
    const label = el("span", "sync-status", connectionLabel() || store.status)
    label.setAttribute("role", "status")
    account.append(label)
    bar.append(account)
    if (player) {
      const { version, revision, confirmed } = store.progress
      const detail = "本机修改 " + revision + " 次" + (revision > confirmed ? " · 待上传" : "") + (version ? " · 上次确认 v" + version : "")
      account.append(el("small", "", detail))
      bar.append(btn("立即同步", () => refresh()))
      if (store.missing) bar.append(btn("用本机恢复", restorePanel))
      const candidate = store.offer()
      if (candidate) bar.append(btn("带入" + candidate.label + "进度", () => claimPanel(candidate)))
    } else if (Chef.available) {
      if (authState === "guest") {
        bar.append(btn(post ? "登录后收发来信" : "登录同步", async () => {
          try { await Chef.login() } catch { label.textContent = "暂时无法登录，访客进度留在本机" }
        }))
      }
      if (authState !== "pending") bar.append(btn("重新确认", recheck))
    }
    return bar
  }
  function updateSyncBar() {
    if (sheet.open) $(".sync-bar")?.replaceWith(syncBar(sheet.dataset.kind === "postHome"))
  }
  function safeToSync() {
    return !g || !busy && !drill && !aiRun && !pointer && !tool && selected < 0 &&
      (!sheet.open || ["levels", "resume", "result", "journey"].includes(sheet.dataset.kind) ||
        trip && sheet.dataset.kind === "journal" || !player && ["postHome", "recipes", "practice"].includes(sheet.dataset.kind))
  }
  function synced(updated) {
    if (!g) return
    if (player && !player.active) return leaveAccount()
    if (store.warning) warn(store.warning)
    updateSyncBar()
    const journalOpen = trip && sheet.open && sheet.dataset.kind === "journal"
    if (checkReturn && store.ready && safeToSync()) {
      checkReturn = false
      welcome(true, journalOpen ? () => journey(undefined, true) : undefined)
      return
    }
    if (!updated) return
    const data = store.data
    const levelsOpen = sheet.open && sheet.dataset.kind === "levels"
    const mapOpen = sheet.open && sheet.dataset.kind === "journey"
    if (data.choices.length > 1) return chooseRun(data)
    const game = restoredGame(data)
    preferences(data)
    if (!BakerySync.equal(game, g)) {
      history.length = 0
      display(game)
      if (!journalOpen) {
        if (inProgress(game)) return resume()
        if (!mapOpen) return tip("已接上另一台设备的烤盘")
      }
    }
    if (journalOpen || mapOpen) journey(undefined, !!journalOpen)
    else if (levelsOpen) selectLevel()
  }
  function chooseRun(data) {
    const nodes = [el("p", "note", trip ? "几台设备走出了不同的节日订单。星星已合并，请选一盘接着烤。主线订单独立保留。" : "几台设备走出了不同的棋。星星、配方和收藏已合并，选好后只保留一盘进度。")]
    data.choices.forEach((game, index) => {
      const caption = game.status === "won" ? "已完成" : game.status === "lost" ? "已结束" : "已走 " + game.used + " 步"
      nodes.push(ticket(game, true), btn("保留第 " + (index + 1) + " 盘 · " + caption, () => {
        if (!store.choose(index)) {
          warn(store.warning)
          return
        }
        history.length = 0
        welcome()
      }, "action"))
    })
    open("选一盘接着烤", nodes, "handoff")
  }
  function selectLevel(back) {
    if (busy) return
    if (trip) return journey()
    const box = el("div", "choices"), slow = el("input"), switcher = el("label")
    const tabs = el("nav", "chapters"), total = el("strong", "extra-title")
    tabs.setAttribute("aria-label", "切换章节")
    slow.type = "checkbox"
    slow.checked = g.slow
    switcher.append(slow, "慢慢烤 · 不限步数")
    const sizes = el("nav", "sizes")
    sizes.setAttribute("aria-label", "按棋盘大小选关")
    function show(chapter, size = 0) {
      const { name, first, count } = chapter
      for (const item of tabs.children) item.setAttribute("aria-pressed", +item.dataset.first === first)
      box.replaceChildren()
      sizes.replaceChildren()
      sizes.hidden = first !== 20
      if (!sizes.hidden) for (const n of [0, 7, 9]) {
        const option = btn(n ? n + "×" + n : "全部", () => show(chapter, n), "size-option")
        option.setAttribute("aria-pressed", n === size)
        sizes.append(option)
      }
      const points = best.slice(first, first + count).reduce((a, b) => a + b, 0)
      total.textContent = name + "　★ " + points + " / " + count * 3
      for (let i = first; i < first + count; i++) {
        const v = B.levels[i]
        if (size && v.size !== size) continue
        const item = btn("", () => begin(i, slow.checked), "card" + (g.level === i ? " current" : ""))
        item.dataset.level = i
        item.dataset.number = orderNumber(i)
        if (v.cream) item.dataset.size = v.size + "×" + v.size
        const tray = el("canvas")
        tray.width = tray.height = 230
        Art.frame(tray, v)
        item.append(tray, el("span", "", v.name), stars(best[i]))
        item.setAttribute("aria-label", orderName(i) + " " + v.name + " · " + (v.cream ? item.dataset.size + " " : "") + v.shape + " · " + best[i] + " 星")
        box.append(item)
      }
      sheet.scrollTop = 0
    }
    for (const chapter of chapters) {
      const tab = btn("", () => show(chapter), "chapter")
      tab.dataset.first = chapter.first
      tab.append(icon(chapter.icon, 110), chapter.name)
      tabs.append(tab)
    }
    show(chapterOf(g.level))
    const activities = el("div", "activities")
    activities.append(practiceLink(), office.link())
    open("选择烤盘", [
      tabs, total, sizes, box, activities, switcher, syncBar(),
      el("p", "note", "选择烤盘会重新开局。完成订单得一星，提前 2 步得两星，提前 5 步得三星。"),
    ], "levels", typeof back === "function" ? back : null)
  }
  function restart() {
    if (busy) return
    open("重新开炉", [
      el("p", "", "重新开始「" + level().name + "」？本局收集的食材会清空。"),
      group(btn("继续玩", close), btn("重新开始", () => begin(g.level, g.slow), "action")),
    ])
  }
  function rules() {
    if (busy) return
    const items = [
      [0, "滑动或依次点两格交换。横竖凑齐三个相同食材，或凑成 2×2。无效交换不扣步。"],
      [
        10,
        "手动配对会在原地铺一层粉色果酱。下一手碰到其中一格，整层酱再次消除，烤出夹心包。自动连消不会覆盖它。",
      ],
      [6, "横排四连做横擀面杖，擀掉一行。"],
      [11, "竖排四连做竖擀面杖，擀掉一列。"],
      [9, "田字四消请来滑轮鼠，优先取走三份订单食材。"],
      [7, "T 或 L 形组合做泡芙，炸开周围九格。"],
      [8, "五连做月光可颂，与食材交换消掉同类。连点两下使用设备，或交换相邻设备发动组合。"],
      [18, "擀一行和折叠各有一次免费机会。左右或上下对折，镜像重合的同类食材会消除。"],
      [19, "糖丝会固定食材。消除上下左右的邻格，或用设备扫过，震断一层。斜角不算。"],
      [20, "面粉霜下面可能还有糖丝。一次连消的每一轮各能震掉一层，解开后再消才能收集。"],
      [29, "双子早餐会的月印固定在烤盘上。紫色月牙等你铺酱，红色月牙等你复烤，绿色对勾代表已经点亮。可以分几次完成。"],
      [25, "深夜特训里，主动交换做出普通三消，有 20% 机会掉落糖晶球、爆米花或横竖滚刀。爆米花点一下就炸，拖动可以交换。"],
      [30, "奶油边缘露出食材也算整格锁住。在旁边消一次就能化开。金属轨道上的食材、奶油和果酱每步顺时针移动一格。"],
      [B.LANTERN, "春节对灯每对只亮一次。消到一端，另一端炸开十字。同时消到两端，扫过整行。工具和连消也能点灯。"],
      [31, Art.words("鸡蛋不能交换，消掉下面的点心让它落入篮子。")],
      [33, "牛角包在倒计时内随同色消除或用设备取出。烤糊继续玩，整关最多少一星。免费工具不推进烤盘和计时。"],
      [2, "第一次点提示看消除位置，再点一次看交换方向。果酱只留到下一次有效操作。"],
      [12, "每一手都会保存到本浏览器。想轻松玩就到「选关」勾选慢慢烤。"],
    ]
    open("烘焙手册", [
      el("p", "note", "悬停、长按或用方向键移到棋子上，看这一格的走法。选中后移到邻格，还能预览两者交换的效果。"),
      catalogue(),
      ...items.map(([id, text]) => {
        const r = el("div", "rule")
        if (BakerTips.equipment[id]) {
          const sample = el("div", "sample")
          sample.append(diagram(BakerTips.equipment[id][2]), el("span", "yields", "➜"), icon(id))
          r.append(sample)
        } else r.append(icon(id))
        r.append(el("span", "", text))
        return r
      }),
      group(btn("重新开炉", restart), btn("知道啦", close, "action")),
      el("small", "note", "月亮面包房 · 月光消消乐  " + $('meta[name="version"]').content),
    ])
  }
  function practiceLink() {
    const link = btn("", () => practiceDesk(), "practice-link")
    link.id = "practice"
    const title = el("span")
    title.append(el("strong", "", finished() ? "把那一步再烤一次" : "奶油店长的练习单"),
      el("small", "", finished() ? "回看本局 · 换个走法" : Chef.available ? "本地练习 · AI 出题" : "从这盘挑一道小谜题"))
    link.append(Art.cream(), title, el("b", "", "›"))
    return link
  }
  function memo(title, text, portrait = Art.cream()) {
    const card = el("div", "memo")
    const body = el("div")
    body.append(el("strong", "", title), el("p", "", text))
    card.append(portrait, body)
    return card
  }
  function collection() {
    const list = el("details", "clue favorites")
    list.append(el("summary", "", "我的练习册 · " + cards.length + " 道"))
    cards.forEach((card, i) => {
      const openCard = btn("", () => practicePreview([], { ...card, source: "我的练习册" }, {}, false))
      openCard.append(el("strong", "", card.title), el("small", "", "第 " + (i + 1) + " 题 · " +
        B.levels[card.start.level].name + " · " + Practice.goals[card.goal][0] + " · " + card.limit + " 手"))
      list.append(openCard)
    })
    return list
  }
  function collect(item) {
    if (cards.some((x) => BakerySync.equal(x, item))) return ""
    cards.push(item)
    save()
    if (store.warning) cards.pop()
    return store.warning
  }
  function keepCard(card, title) {
    const wrap = el("details", "clue favorites")
    const input = el("input")
    input.maxLength = 24
    input.placeholder = title
    input.setAttribute("aria-label", "练习题名字")
    const label = el("summary", "", "收藏到练习册")
    const keep = btn("收藏", () => {
      const item = BakerySync.favorite(card, input.value.trim() || title)
      collect(item)
      label.textContent = store.warning ? "收藏失败，请检查本机存储" : "已收藏 · " + item.title
      wrap.open = false
    })
    wrap.append(label, group(input, keep))
    return wrap
  }
  function practiceDesk(draft = {}) {
    if (busy || drill) return
    const form = el("div", "practice-form"), input = el("textarea")
    const msg = el("div", "note"), receipt = el("small", "note receipt", lastPractice || "")
    receipt.hidden = !lastPractice
    msg.setAttribute("role", "status")
    function picker(name, label, choices, initial) {
      const wrap = el("label", "", label), select = el("select")
      select.name = name
      for (const [key, value] of Object.entries(choices)) select.add(new Option(value, key))
      select.value = Object.hasOwn(choices, draft[name]) ? draft[name] : initial
      wrap.append(select)
      form.append(wrap)
      return select
    }
    const goals = Object.fromEntries(Object.entries(Practice.goals).map(([key, [title]]) => [key, title]))
    const goal = picker("goal", "想练什么", { auto: "店长推荐", ...goals }, "auto")
    const limit = picker("limit", "最多", { 2: "2 手", 3: "3 手", 4: "4 手" }, "3")
    const ban = picker("ban", "条件", Practice.bans, "none")
    const size = picker("size", "棋盘", { auto: "不限", 7: "7×7", 9: "9×9" }, "auto")
    input.rows = 2
    input.placeholder = "比如，三步内点亮双印，不用炸弹"
    input.setAttribute("aria-label", "练习灵感")
    input.maxLength = 100
    input.value = draft.text || ""
    function settings() {
      return { text: input.value.trim(), goal: goal.value, limit: limit.value, ban: ban.value, size: size.value }
    }
    const local = btn("本地练习", () => order(false), Chef.available ? "alt" : "action")
    const invite = btn("请店长出题", () => order(true), "action")
    const stop = btn("停止等待", () => aiRun?.abort())
    stop.hidden = true
    async function order(online) {
      if (aiRun) return
      const opts = settings()
      const filter = Practice.rules(opts.text, opts.goal, +opts.limit, opts.ban, +opts.size)
      const pool = Practice.candidates(g, history, filter)
      if (!pool.length) {
        msg.textContent = filter.size === 7 && filter.goal === "oven"
          ? "牛角包只在 9×9 大烤盘出炉，换个尺寸再试试吧。" : filter.size === 9 && ["moon", "pair"].includes(filter.goal)
          ? "月印在双子早餐会的 7×7 烤盘里。换个尺寸，或试试 9×9 复烤吧。" : "这次没找到合适的走法，换个条件再试试吧。"
        return
      }
      let card = pool[0]
      if (online) {
        const controls = [input, goal, limit, ban, size, local]
        for (const c of controls) c.disabled = true
        stop.hidden = false
        card = await askChef(invite, msg, receipt, true,
          (signal, count) => Chef.exercise(opts.text, pool, filter, signal, player, count))
        stop.hidden = true
        for (const c of controls) c.disabled = false
        if (!card) {
          if (msg.dataset.login && msg.isConnected) {
            msg.append(btn("登录后再出题", async () => {
              try {
                sessionStorage.setItem(practiceKey, JSON.stringify({ ...settings(), time: Date.now() }))
                await Chef.login()
              } catch {
                msg.textContent = "暂时无法登录，可以先练本地题。"
              }
            }))
          }
          return
        }
      }
      if (!Practice.verified(card, filter)) return
      practicePreview(pool, card, opts, online)
    }
    const nodes = [
      memo("今天想练哪一手？", history.length >= 2 ? "我记下了刚才的烤盘。试试另一种走法，回来还能接着烤。" :
        "先从这盘找题，找不到就翻翻我的私藏。练习不影响原局。"),
      ...(cards.length ? [collection()] : []),
      form, input, group(local, ...(Chef.available ? [invite, stop] : [])), msg, receipt,
      el("small", "note", Chef.available
        ? "仅点「请店长出题」才发灵感和候选摘要给 BuckyOS AICC。最多一次，可能消耗额度。不会把棋盘和走法发给 AI。"
        : "离线也能做题。在 BuckyOS 的 HTTPS 页面登录后可请 AI 店长选题。"),
    ]
    open("奶油店长的练习单", nodes, "practice")
  }
  function practicePreview(pool, card, opts, online) {
    const meta = Practice.summary(card)
    const [title, id] = Practice.goals[card.goal]
    const task = el("div", "assignment")
    const name = el("div")
    name.append(el("strong", "", title), el("small", "", card.limit + " 手内 · " + meta.restriction))
    task.append(icon(id), name, el("span", "", "已试烤"))
    const order = card.order || (card.goal === "egg" ? "篮子已经铺好软布，帮我接住一颗鸡蛋吧！" :
      card.goal === "oven" ? "闻到奶香了吗？快帮我把牛角包取出来！" : card.original ? "刚才的果酱还来得及！能帮我把它再烤一次吗？" :
      "想尝尝刚出炉的点心，陪我试试这个烤盘吧！")
    const description = el("p", "note", card.source + " · " + meta.size + "×" + meta.size + " " + meta.tray + "盘 · " + (card.start.recipe?.name ?? "经典烘焙"))
    const hint = el("details", "clue")
    hint.append(el("summary", "", "偷看一条提示"), el("p", "", card.clue || Practice.goals[card.goal][2]))
    const start = btn("开始练习", () => startPractice(card), "action")
    const controls = [btn("换条件", () => practiceDesk(opts))]
    if (!online && pool.length > 1) controls.push(btn("换一题", () => {
      practicePreview(pool, pool[(pool.indexOf(card) + 1) % pool.length], opts, false)
    }))
    open(card.title || (online ? "店长来信 · AI 练习单" : "奶油店长 · 本地练习"), [
      memo(meta.guest + "的委托", order, icon(B.levels[card.start.level].guest + 12, 220)),
      task, description, hint, el("small", "note", "每次有效操作算一手，免费工具也算。随时可以回到原局。"),
      ...(!card.title ? [keepCard(card, title)] : []),
      group(...controls, start),
      btn("做成明信片", () => office.compose(card, () => practicePreview(pool, card, opts, online)), "make-post"),
      ...(online ? [el("small", "note receipt", lastPractice)] : []),
    ], "assignment")
  }
  function startPractice(card) {
    drill = { home: g, card, sound }
    retryPractice()
  }
  function retryPractice() {
    if (busy) return
    drill.path = []
    drill.solved = false
    display(structuredClone(drill.card.start))
  }
  function leavePractice() {
    if (busy) return
    const { home, sound: old } = drill
    drill = null
    sound = old
    volume()
    display(home)
    retrySync()
    if (finished()) settle(false)
  }
  function practiceInfo() {
    if (busy) return
    const { card } = drill
    open("练习单 · " + Practice.goals[card.goal][0], [
      memo("店长的小提示", card.clue || Practice.goals[card.goal][2]),
      el("p", "", card.limit + " 手内 · " + Practice.bans[card.ban] + " · " + (card.start.recipe?.name ?? "经典烘焙")),
      el("p", "note", "免费工具也算一手。点「提示」可以看走法。退出练习后，原局的步数和工具都会保留。"),
      group(btn("回原局", leavePractice), btn("重试", retryPractice), btn("继续练习", close, "action")),
    ], "exercise")
  }
  function practiceResult() {
    const { card, path, solved } = drill
    const report = Practice.replay(card, path)
    const routes = el("div", "routes")
    function route(label, data, expand) {
      const item = el("details")
      const summary = el("summary")
      const result = card.goal === "egg" ? "接住 " + data.eggs + " 颗蛋" :
        card.goal === "oven" ? "救出 " + data.rescued + " 只牛角包" : data.buns + " 包 · " + data.stamps + " 月印"
      summary.append(el("strong", "", label), el("span", "", data.lines.length + " 手 · " + result))
      const moves = el("ol")
      for (const line of data.lines) moves.append(el("li", "", Art.words(line)))
      const spent = [data.pin < card.start.pin && "擀一行", data.fold < card.start.fold && "折叠"].filter(Boolean)
      item.append(summary, moves, el("small", "", "消耗 " + data.cost + " 步 · " + (spent.length ? "用了" + spent.join("和") : "未用工具")))
      if (data.made.length) item.append(el("div", "note", "做出" + data.made.join("、")))
      item.open = expand
      routes.append(item)
    }
    route("这次练习", report, false)
    if (card.original) route("原局走法", Practice.replay(card, card.original), false)
    let added = 0
    for (const moves of card.paths) {
      const data = Practice.replay(card, moves)
      if (data.lines.join() === report.lines.join()) continue
      route(added ? "另一种走法" : "店长示范", data, added === 0)
      added++
    }
    const text = solved ? "烤好啦！你用了 " + path.length + " 手。" +
      (added || card.original ? "展开对比两次烘焙的成果吧。" : "这条路和我想的一样！") :
      "差一点点！点开店长示范，看看下一炉可以怎么走。"
    open(solved ? "练习完成！" : "再试一炉吧", [
      memo(Practice.goals[card.goal][0], text), routes,
      group(btn("再练一次", retryPractice), btn("回原局", leavePractice, "action")),
    ], "practiceResult")
  }
  async function askChef(button, msg, receipt, practice, request) {
    if (aiRun || button.disabled) return
    delete msg.dataset.login
    if ((!player && authState !== "guest") || !navigator.onLine) {
      msg.textContent = navigator.onLine ? connectionLabel() || "正在连接烘焙坊，请稍后再试。" : "网络断开了，仍可使用本地配方和练习。"
      return
    }
    const task = new AbortController()
    const started = performance.now()
    let requests = 0, status = practice ? "练习单已通过验证" : "配方已送达"
    receipt.hidden = true
    aiRun = task
    button.disabled = true
    msg.textContent = practice ? "正在请奶油店长挑选练习单…" : "正在请奶油店长试配…"
    const timer = setTimeout(() => task.abort("timeout"), 35000)
    try {
      const stopped = new Promise((_, reject) =>
        task.signal.addEventListener("abort", () => reject(Error("cancelled")), { once: true })
      )
      const result = await Promise.race([request(task.signal, () => requests++), stopped])
      task.signal.throwIfAborted()
      return result
    } catch (e) {
      if (task.signal.aborted && task.signal.reason !== "timeout") {
        status = "已停止等待"
        msg.textContent = "已停止等待。已发出的请求仍可能计入用量。"
        return
      }
      const [reason, message] = Chef.failure(e, task.signal, practice)
      status = reason
      msg.textContent = message
      if (e.message === "login") msg.dataset.login = "yes"
    } finally {
      clearTimeout(timer)
      const elapsed = ((performance.now() - started) / 1000).toFixed(1)
      receipt.textContent = status + " · " + requests + " 次请求 · " + elapsed + " 秒"
      if (practice) lastPractice = receipt.textContent
      else lastOrder = receipt.textContent
      receipt.hidden = false
      if (!task.signal.aborted || task.signal.reason === "timeout") msg.scrollIntoView({ block: "nearest" })
      if (aiRun === task) aiRun = null
      button.disabled = false
    }
  }
  function cook(draft = "") {
    if (busy) return
    const recipes = el("div")
    recipes.style.cssText = "display:grid;gap:9px"
    const msg = el("div", "note"), input = el("textarea")
    const receipt = el("small", "note receipt", lastOrder || "")
    receipt.hidden = !lastOrder
    msg.setAttribute("role", "status")
    input.value = draft
    input.rows = 2
    input.maxLength = 100
    input.placeholder = "想给雨夜迷路的小鸭做一对蓝莓包"
    input.setAttribute("aria-label", "配方灵感")
    function choose(r) {
      hint = null
      g.recipe = r
      if (r && ![...B.recipes, ...customRecipes].some((item) => BakerySync.equal(item, r))) customRecipes.push(r)
      save()
      bar()
      close()
    }
    function recipeButton(r) {
      const b = btn(
        "",
        () => choose(r),
        "recipe" +
          (r?.name === g.recipe?.name && r?.flavor === g.recipe?.flavor && r?.effect === g.recipe?.effect
            ? " active"
            : ""),
      )
      b.append(el("b", "", r?.name ?? "经典烘焙"), el("small", "", Art.words(B.describe(r))))
      return b
    }
    for (const r of [null, ...B.recipes, ...customRecipes]) recipes.append(recipeButton(r))
    const useAI = btn("请 AI 设计", async () => {
      if (useAI.disabled) return
      const text = input.value.trim()
      if (!text) {
        msg.textContent = "先写下你的配方灵感。"
        input.focus()
        return
      }
      const result = await askChef(useAI, msg, receipt, false,
        (signal, count) => Chef.generate(text, signal, player, count))
      if (result) {
        const box = el("div", "recipe")
        box.append(
          el("b", "", result.name),
          el("small", "", Art.words(B.describe(result))),
          btn("收进配方册并使用", () => choose(result), "action"),
        )
        msg.replaceChildren(box)
      } else if (msg.dataset.login) {
        msg.append(btn("登录并带回这盘棋", async () => {
          try {
            sessionStorage.setItem(loginKey, JSON.stringify({ game: g, draft: input.value, time: Date.now() }))
          } catch {
            msg.textContent = "暂存失败，请允许浏览器存储后重试。仍可选用本地配方。"
            return
          }
          try {
            await Chef.login()
          } catch {
            sessionStorage.removeItem(loginKey)
            msg.textContent = "登录失败，仍可选用本地配方。"
          }
        }))
      }
    }, "action")
    const nodes = [el("p", "", "选一份配方，下一手生效。"), recipes, el("h3", "", "奶油店长 · BuckyOS AI")]
    if (Chef.available) {
      nodes.push(
        input,
        useAI,
        el(
          "small",
          "note",
          "仅点击后将灵感发给 AICC，最多一次模型请求，可能消耗额度。同名但做法不同的配方会分别收藏。",
        ),
        msg,
        receipt,
      )
    } else {
      nodes.push(
        el(
          "p",
          "note",
          "本地可直接使用上面的配方。在 BuckyOS 的 HTTPS 应用中还能写下灵感，请 AI 创作一份配方。",
        ),
      )
    }
    open("本店配方", nodes, "recipes")
    if (draft) input.scrollIntoView({ block: "center" })
  }
  function applyTheme(redraw = true) {
    const wanted = MoonThemes.choose(holidaySkin ?? ambience.choice)
    const skin = Art.available(wanted) ? wanted : MoonThemes.classic
    Art.use(skin, trip)
    if (costume === skin) return
    costume = skin
    $("#themes").replaceChildren(icon(skin.badge, 96))
    if (g && redraw) draw()
    updateMusic()
  }
  function wardrobe(back) {
    if (busy) return
    const list = el("div", "styles")
    const follow = el("input"), calendar = el("label", "calendar")
    follow.type = "checkbox"
    follow.onchange = () => choose(follow.checked ? "auto" : costume.id)
    calendar.append(follow, "跟随节日", el("small", "", "12 月圣诞 · 除夕至元宵春节装"))
    const music = el("div", "music-row")
    const slider = el("input"), output = el("output"), title = el("strong")
    slider.type = "range"
    slider.min = 0
    slider.max = 100
    slider.id = "music-volume"
    slider.setAttribute("aria-label", "音乐音量")
    slider.oninput = () => setVolume(+slider.value)
    const toggle = btn("", () => setVolume(ambience.volume ? 0 : lastVolume), "alt")
    const unmute = btn("已静音 · 开启声音", () => {
      toggleSound()
      refresh()
    }, "alt unmute")
    function refresh() {
      follow.checked = !holidaySkin && ambience.choice === "auto"
      for (const node of list.children) node.setAttribute("aria-pressed", node.dataset.skin === costume.id)
      title.textContent = "♫  " + costume.song
      slider.value = ambience.volume
      output.textContent = ambience.volume + "%"
      toggle.textContent = ambience.volume ? "关音乐" : "开音乐"
      unmute.hidden = sound
    }
    function choose(choice) {
      holidaySkin = null
      ambience.choice = choice
      MoonThemes.write(ambience)
      applyTheme()
      refresh()
    }
    function setVolume(value) {
      if (value) lastVolume = value
      ambience.volume = value
      MoonThemes.write(ambience)
      updateMusic()
      refresh()
    }
    for (const skin of MoonThemes.all) {
      const option = btn("", () => choose(skin.id), "skin")
      option.dataset.skin = skin.id
      option.disabled = !Art.available(skin)
      const samples = el("span", "samples")
      if (!option.disabled) {
        option.append(Art.backdrop(skin))
        for (let i = 0; i < 6; i++) {
          const treat = Art.sprite(i, 120, false, skin)
          treat.title = (skin.names?.[i] ?? B.names[i]) + (skin.names ? " · " + B.names[i] : "")
          samples.append(treat)
        }
        option.setAttribute("aria-label", skin.title + "，" + (skin.names ?? B.names.slice(0, 6)).join("、"))
      }
      option.append(el("strong", "", skin.title), el("small", "", option.disabled ? "插画未载入" : "♫ " + skin.song), samples)
      list.append(option)
    }
    music.append(title, toggle, slider, output)
    refresh()
    const trips = drill ? [] : B.festivals.all.filter((item) => item !== trip)
      .map((item) => btn(item.name, () => switchJourney(item)))
    if (trip) trips.push(btn("回月光旅程", () => switchJourney()))
    open("主题与音乐", [list, calendar, music, unmute,
      group(...trips, btn(back ? "回到旅程" : "接着烤", close, "action"))], "wardrobe", back)
  }
  $("#themes").onclick = () => wardrobe()
  function volume() {
    $("#sound use").setAttribute("href", sound ? "#volume" : "#mute")
    $("#sound").setAttribute("aria-label", sound ? "关闭声音" : "开启声音")
    updateMusic()
  }
  function toggleSound() {
    interacted = true
    sound = !sound
    volume()
    save()
    note(659)
  }
  $("#sound").onclick = toggleSound
  $("#journey").onclick = () => journey()
  $("#levels").onclick = () => drill ? leavePractice() : trip ? switchJourney() : selectLevel()
  $("#reset").onclick = () => drill ? retryPractice() : restart()
  $("#help").onclick = () => drill ? practiceInfo() : rules()
  $("#cook").onclick = () => drill ? practiceInfo() : cook()
  function pendingGuest() {
    try {
      const raw = sessionStorage.getItem(loginKey)
      if (!raw) return
      sessionStorage.removeItem(loginKey)
      const p = JSON.parse(raw)
      if (player && Number.isFinite(p.time) && p.time <= Date.now() && Date.now() - p.time < 15 * 60000 &&
        typeof p.draft === "string" && p.draft.length <= 100 && BakerySave.validGame(p.game, trip) &&
        p.game.status === "playing") return p
    } catch {}
  }
  function inProgress(game) {
    return game.status !== "won" && (game.used > 0 || !game.pin || !game.fold)
  }
  function ticket(game, preview = false) {
    const lv = B.catalog[game.level]
    const card = el("div", "ticket")
    const details = el("div")
    const targets = el("div", "progress")
    for (const [id, goal] of Object.entries(lv.goals)) {
      const pair = el("span")
      const text = +id === 24 ? "剩 " + B.remaining(lv, id, game.got, game.cover) : Math.min(game.got[id], goal) + "/" + goal
      pair.append(icon(+id), text)
      pair.setAttribute("aria-label", Art.name(id) + " " + text)
      targets.append(pair)
    }
    details.append(
      el("strong", "", orderName(game.level) + " · " + lv.name),
      el("small", "", (game.slow ? "慢慢烤" : "还剩 " + game.steps + " 步") + " · " + game.score + " 分"),
    )
    if (preview) details.append(el("small", "", game.recipe?.name || "经典烘焙"))
    card.append(preview ? scene({ game }) : icon(12 + lv.guest, 240), details, targets)
    return card
  }
  function resume() {
    if (g.status === "lost") return settle(false)
    if (!inProgress(g)) return
    open("这一炉还热着", [
      ticket(g), ...(Chef.available ? [syncBar()] : []),
      el("p", "welcome", g.jam.length ? "果酱还在，下一手有机会烤出夹心包。" : "食材都留在原位，接着完成这份订单吧。"),
      group(btn("看旅程", () => journey()), btn("重新开炉", restart), btn("接着烤", close, "action")),
    ], "resume")
  }
  function preferences(data) {
    best = data.stars
    if (trip) data = library.book().data
    lessons = data.lessons
    seen = new Set(data.seen)
    sound = data.sound
    customRecipes = data.recipes
    cards = data.cards
    volume()
  }
  function restoredGame({ game }) {
    return game.status === "won" ? B.start(game.level, game.slow, game.recipe) : game
  }
  function welcome(recovered = false, reopen) {
    const data = store.data
    preferences(data)
    display(restoredGame(data))
    if (data.choices.length > 1) return chooseRun(data)
    if (store.warning) warn(store.warning)
    let draft
    checkReturn = !!player && !store.ready
    try {
      const raw = !trip && store.ready && sessionStorage.getItem(practiceKey)
      if (raw) {
        sessionStorage.removeItem(practiceKey)
        const d = JSON.parse(raw)
        if (player && typeof d?.text === "string" && d.text.length <= 100 && Number.isFinite(d.time) &&
          d.time <= Date.now() && Date.now() - d.time < 900000) draft = d
      }
    } catch {}
    const pending = store.ready && pendingGuest()
    const candidate = recovered && store.offer()
    if (pending) {
      open("登录成功 · 欢迎回来", [
        ticket(pending.game),
        el("p", "", inProgress(g)
          ? "接着烤会替换账号里未完成的「" + level().name + "」。原有星级和收藏保留。"
          : "带回访客这盘棋和刚写的灵感，账号的星级和收藏保持不变。"),
        group(btn("用账号进度", () => {
          sheet.close()
          resume()
        }), btn("接着烤", () => {
          display(pending.game)
          save()
          cook(pending.draft)
        }, "action")),
      ], "handoff")
    } else if (draft) practiceDesk(draft)
    else if (reopen) reopen()
    else if (candidate) claimPanel(candidate)
    else if (inProgress(g)) resume()
    else if (!store.warning && (trip || data.game.status === "won" || g.level === 0)) journey()
  }
  function openActivity() {
    if (!sheet.open) return
    const kind = sheet.dataset.kind
    if (trip && kind === "journal") return () => journey(undefined, true)
    if (kind === "postHome") return office.home
    if (kind === "recipes") {
      const text = $("#content textarea").value
      return () => cook(text)
    }
    if (kind === "practice") {
      const draft = { text: $("#content textarea").value }
      for (const field of content.querySelectorAll("select")) draft[field.name] = field.value
      return () => practiceDesk(draft)
    }
  }
  async function identify(force = false) {
    try {
      const account = await Chef.currentPlayer(force)
      return account ? { kind: "account", account } : { kind: "guest" }
    } catch (error) {
      return { kind: error.message === "limited" ? "limited" : "network" }
    }
  }
  const waitFor = (ms) => new Promise((resolve) => setTimeout(() => resolve({ kind: "pending" }), ms))
  function booksFor(account) {
    let storage
    try { storage = localStorage } catch {}
    const books = new Map()
    function book(route) {
      if (books.has(route)) return books.get(route)
      const next = BakerySync.open({
        ...account, storage, trip: route, remote: route ? account?.journey(route) : account?.remote,
        safe: () => store !== next || safeToSync(),
        changed: (updated) => {
          if (store === next) synced(updated)
          else if (!route && trip && updated && library?.book() === next) preferences(store.data)
        },
      })
      books.set(route, next)
      return next
    }
    return {
      book,
      flush() { for (const item of books.values()) item.flush() },
      dispose() { for (const item of books.values()) item.dispose() },
    }
  }
  function switchJourney(route) {
    if (busy || drill || route === trip) return
    library.flush()
    trip = route
    holidaySkin = trip?.theme
    try {
      if (trip) sessionStorage.setItem(tripKey, trip.id)
      else sessionStorage.removeItem(tripKey)
    } catch {}
    store = library.book(trip)
    history.length = queue.length = 0
    lastPractice = lastOrder = null
    warn("")
    applyTheme(false)
    welcome(false, () => journey())
    if (player) store.sync()
  }
  function leaveAccount() {
    if (document.body.hidden) return
    library.dispose()
    aiRun?.abort()
    document.body.hidden = true
    location.reload()
  }
  async function applyIdentity({ kind, account }) {
    authState = kind
    if (player) {
      if (kind === "network" && player.active) return updateSyncBar()
      if (player !== account || !player.active) return leaveAccount()
      return store.sync()
    }
    if (store && !account) return updateSyncBar()
    const initial = !store
    if (!initial && !safeToSync()) {
      authState = "waiting"
      return updateSyncBar()
    }
    const shelf = booksFor(account)
    let next = shelf.book(trip)
    if (account) {
      const first = trip ? Promise.all([shelf.book().sync(), next.sync()]) : next.sync()
      if (initial) await Promise.race([first, waitFor(1500)])
      else await first
      if (!account.active) {
        shelf.dispose()
        return applyIdentity({ kind: "network" })
      }
      if (next !== shelf.book(trip)) {
        next = shelf.book(trip)
        next.sync()
      }
    }
    if (!initial && !safeToSync()) {
      shelf.dispose()
      authState = "waiting"
      return updateSyncBar()
    }
    const levelsOpen = sheet.open && sheet.dataset.kind === "levels"
    const reopen = openActivity()
    library?.dispose()
    library = shelf
    store = next
    player = account
    if (player) player.onChange = leaveAccount
    history.length = queue.length = 0
    lastPractice = lastOrder = null
    warn("")
    if (!initial) {
      welcome(true, reopen)
      if (levelsOpen && sheet.dataset.kind !== "handoff") selectLevel()
    }
  }
  function recheck() {
    return refresh(true)
  }
  function refresh(force = false) {
    if (document.hidden || refreshing) return refreshing
    refreshing = identify(force).then(applyIdentity).finally(() => { refreshing = null })
    return refreshing
  }
  function retrySync() {
    store.retry()
    if (trip) library.book().retry()
    if (authState === "waiting" && safeToSync()) refresh()
  }
  async function boot() {
    try {
      const login = identify()
      const [first] = await Promise.all([Promise.race([login, waitFor(3000)]), Art.load()])
      applyTheme()
      await applyIdentity(first)
      $("#pin span").append(icon(6))
      $("#fold span").append(icon(8))
      $("#bun").append(icon(10))
      welcome()
      $("#loading").hidden = true
      $("header").inert = false
      $("#game").inert = false
      if (Chef.available) {
        if (first.kind === "pending") refreshing = login.then(applyIdentity).finally(() => { refreshing = null })
        window.addEventListener("online", recheck)
        window.addEventListener("focus", recheck)
        window.addEventListener("pageshow", (event) => { if (event.persisted) recheck() })
        window.addEventListener("pagehide", () => library.flush())
        document.addEventListener("visibilitychange", () => document.hidden ? library.flush() : recheck())
        window.addEventListener("offline", () => {
          authState = "network"
          updateSyncBar()
        })
        setInterval(refresh, 45000)
      }
    } catch (e) {
      console.error(e)
      $("#loading").replaceChildren(
        el("p", "", "烤箱预热失败，请检查游戏文件。"),
        btn("重新加载", () => location.reload()),
      )
    }
  }
  const office = MoonOffice({
    el, btn, group, open, memo, scene, mail: () => player?.mail, syncBar, album: () => cards, keep: collect,
    start: startPractice, practice: () => practiceDesk(), levels: selectLevel,
  })
  boot()
  return {
    get state() {
      return structuredClone(g)
    },
    get busy() {
      return busy
    },
  }
})()
