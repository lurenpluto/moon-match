"use strict"

const Game = (() => {
  const B = Bakery, $ = (s) => document.querySelector(s)
  const sheet = $("#sheet"), content = $("#content"), grid = $(".grid")
  const reduced = matchMedia("(prefers-reduced-motion:reduce)")
  const key = "moon-match.v1"
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(key) || "{}") ?? {}
  } catch {}
  let g, busy = false, selected = -1, tool = "", pointer, firstPair = false, hintTimer, tipTimer, aiRun
  let sound = saved.sound !== false, audio
  let recipe = Chef.valid(saved.recipe) ? saved.recipe : null
  let custom = Chef.valid(saved.custom) ? saved.custom : null
  const best = Array.from(
    { length: B.levels.length },
    (_, i) => [1, 2, 3].includes(saved.stars?.[i]) ? saved.stars[i] : 0,
  )
  const pieces = []
  const level = () => B.levels[g.level]
  const finished = () => g.status !== "playing"
  function save() {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ stars: best, sound, recipe, custom, level: g.level, slow: g.slow }),
      )
    } catch {}
  }
  function note(freq, time = .13, delay = 0, type = "sine") {
    if (!sound || !window.AudioContext) return
    try {
      audio ??= new AudioContext()
      if (audio.state === "suspended") audio.resume().catch(() => {})
      const osc = audio.createOscillator(), gain = audio.createGain()
      const start = audio.currentTime + delay
      osc.type = type
      osc.frequency.setValueAtTime(freq, start)
      osc.frequency.exponentialRampToValueAtTime(freq * 1.035, start + time)
      gain.gain.setValueAtTime(.001, start)
      gain.gain.exponentialRampToValueAtTime(.085, start + .01)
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
  function place(node, i) {
    node.style.left = B.col(i) * 100 / 7 + "%"
    node.style.top = B.row(i) * 100 / 7 + "%"
    return node
  }
  const delta = (i, j) =>
    "translate(" + (B.col(j) - B.col(i)) * 100 + "%," + (B.row(j) - B.row(i)) * 100 + "%)"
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
      : firstPair
      ? "把右边的牛奶向左移，烤出夹心包！"
      : !g.used && g.level === 0 && g.pin && g.fold
      ? "把中间的草莓向上移，铺一层果酱"
      : g.jam.length
      ? "在粉色果酱上再消一次，烤出夹心包！"
      : g.recipe
      ? B.describe(g.recipe)
      : "四连做擀面杖，五连做月光可颂"
    $("#tip").textContent = msg || text
    if (msg) tipTimer = setTimeout(() => tip(), 2400)
  }
  function drawGoals(got, score) {
    for (const [k, goal] of Object.entries(level().goals)) {
      const box = $("#goal" + k)
      const left = Math.max(0, goal - got[k])
      if (box.lastChild.textContent !== (left ? String(left) : "✓")) lift(box)
      box.lastChild.textContent = left || "✓"
      box.classList.toggle("done", !left)
      box.setAttribute("aria-label", B.names[k] + "还需" + left)
      box.title = B.names[k] + " " + Math.min(got[k], goal) + " / " + goal
    }
    $("#score").textContent = score
    $("#bread").textContent = got[10]
  }
  function drawPiece(i, id) {
    const node = pieces[i]
    if (node.dataset.type === String(id)) return
    node.dataset.type = id
    node.classList.toggle("special", B.power(id))
    node.replaceChildren(icon(id))
    node.setAttribute("aria-label", (B.row(i) + 1) + "行" + (B.col(i) + 1) + "列 " + B.names[id])
    node.title = B.names[id]
  }
  function drawTiles(tiles) {
    for (const i of B.cells) if (tiles[i] >= 0) drawPiece(i, tiles[i])
  }
  function sauce(jam) {
    for (const node of grid.querySelectorAll(".sauce")) node.remove()
    for (const i of jam) {
      const layer = place(el("div", "sauce"), i)
      grid.prepend(layer)
      tween(layer, [{ scale: ".48", opacity: .5 }, { scale: "1.05" }, { scale: ".99" }], 260)
    }
  }
  function bar() {
    $("#pin i").textContent = g.pin
    $("#fold i").textContent = g.fold
    $("#pin").disabled = !g.pin
    $("#fold").disabled = !g.fold
    $("#moves").textContent = g.slow ? "∞" : g.steps
    $("#movesLabel").textContent = g.slow ? "慢慢烤" : "剩余步数"
    $("#pin").classList.toggle("chosen", tool === "pin")
    $(".dock").hidden = tool === "fold"
    $("#foldMenu").hidden = tool !== "fold"
    $("#cook").classList.toggle("active", !!g.recipe)
    $("#cook").title = g.recipe ? B.describe(g.recipe) : "自选配方"
  }
  function draw() {
    Art.frame($("#frame"), level())
    grid.replaceChildren()
    pieces.length = 0
    for (const i of B.cells) {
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
    $(".mascot").replaceChildren(icon(12 + level().guest, 320))
    $("#levelName").replaceChildren(
      el("span", "ordinal", "第 "),
      String(g.level + 1),
      el("span", "ordinal", " 关"),
      " · " + level().name,
    )
    $("#line").textContent = level().line
    $("#goals").replaceChildren()
    for (const k of Object.keys(level().goals)) {
      const box = el("div", "goal")
      box.id = "goal" + k
      box.append(icon(+k), el("b"))
      $("#goals").append(box)
    }
    drawGoals(g.got, g.score)
    bar()
    tip()
  }
  function clearMark() {
    clearTimeout(hintTimer)
    for (const b of grid.querySelectorAll(".marked,.selected,.aim")) {
      b.classList.remove("marked", "selected", "aim")
    }
    selected = -1
  }
  function suggest(auto = false) {
    if (busy || sheet.open || finished() || selected >= 0 && auto || tool && auto) return
    clearMark()
    tool = ""
    bar()
    const guide = !g.used && g.level === 0 && g.pin && g.fold
    const { a, b } = guide ? { a: 31, b: 24 } : firstPair ? { a: 25, b: 24 } : B.turns(g)[0]
    for (const [i, j] of [[a, b], [b, a]]) {
      const node = pieces[i]
      node.style.setProperty("--dx", (B.col(j) - B.col(i)) * 12 + "%")
      node.style.setProperty("--dy", (B.row(j) - B.row(i)) * 12 + "%")
      node.classList.add("marked")
    }
    if (!auto) tip(guide || firstPair ? "" : "交换这两格试试")
  }
  function later() {
    clearTimeout(hintTimer)
    hintTimer = setTimeout(() => suggest(true), firstPair ? 360 : !g.used && !g.level ? 2300 : 8500)
  }
  function begin(index, slow, keep = recipe) {
    if (busy) return
    recipe = keep
    clearMark()
    tool = ""
    pointer = null
    firstPair = false
    g = B.start(index, slow, recipe)
    if (sheet.open) sheet.close()
    draw()
    save()
    later()
  }
  function spark(i) {
    if (reduced.matches) return
    for (let k = 0; k < 4; k++) {
      const star = el("span", "spark")
      const angle = (k + Math.random() * .6) * Math.PI / 2
      star.style.left = (B.col(i) + .408) * 100 / 7 + "%"
      star.style.top = (B.row(i) + .408) * 100 / 7 + "%"
      if (k % 2) star.style.background = "#fffbe4"
      $("#effects").append(star)
      tween(star, [{ scale: .3 }, {
        transform: "translate(" + Math.cos(angle) * 300 + "%," + Math.sin(angle) * 300 + "%) rotate(45deg)",
        opacity: 0,
      }], 330).then(() => star.remove())
    }
  }
  function bread(i) {
    const bun = place(el("div", "cell"), i)
    bun.append(icon(10))
    $("#effects").append(bun)
    const origin = bun.getBoundingClientRect(),
      dest = ($("#goal10") || ($("#tally").offsetWidth ? $("#bun") : $(".mascot"))).getBoundingClientRect()
    const dx = dest.left + dest.width / 2 - origin.left - origin.width / 2
    const dy = dest.top + dest.height / 2 - origin.top - origin.height / 2
    Promise.resolve(
      tween(bun, [{ transform: "scale(.45)" }, { transform: "translateY(-20%) scale(1.46)", offset: .32 }, {
        transform: "translateY(-30%) scale(1.35)",
        offset: .52,
      }, { transform: "translate(" + dx + "px," + dy + "px) scale(.55)", opacity: .6 }], 680),
    ).then(() => bun.remove())
  }
  async function flip(axis) {
    if (reduced.matches) return
    const vertical = axis === "x"
    const flap = el("canvas", "flap"), size = 900
    flap.width = flap.height = size
    const c = flap.getContext("2d"), cell = size * .9 / 7
    const edge = size * .05 + cell * 3
    c.beginPath()
    c.rect(0, 0, vertical ? edge : size, vertical ? size : edge)
    c.clip()
    c.drawImage($("#frame"), 0, 0, size, size)
    for (const i of B.cells) {
      if (pieces[i]) {
        c.drawImage(
          pieces[i].firstChild,
          size * .05 + cell * B.col(i),
          size * .05 + cell * B.row(i),
          cell,
          cell,
        )
      }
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
  async function roll(at, vertical) {
    if (reduced.matches) return
    const roller = place(el("div", "cell"), vertical ? B.col(at) : B.row(at) * 7)
    roller.append(icon(6))
    $("#effects").append(roller)
    const angle = vertical ? 17 : 107
    const move = vertical ? "translateY" : "translateX"
    note(245, .23, 0, "triangle")
    await tween(roller, [{ transform: move + "(-35%) rotate(" + angle + "deg) scale(1.1)" }, {
      transform: move + "(640%) rotate(" + angle + "deg) scale(1.1)",
    }], 330)
    roller.remove()
  }
  async function animateTurn(result, action) {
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
    for (const [index, f] of result.frames.entries()) {
      const batch = []
      const rollers = f.hit.filter((i) => [6, 11].includes(f.before[i]))
      if (rollers.length) await Promise.all(rollers.map((i) => roll(i, f.before[i] === 11)))
      if (f.bun >= 0) {
        bread(f.bun)
        tip(f.count === 2 ? "双份夹心，出炉啦！" : "复烤成功！夹心包出炉啦")
        note(785, .3)
        note(1175, .33, .13)
      } else if (f.gifts.length) tip("做出了" + B.names[f.gifts[0][1]] + "！")
      else if (index > 0) tip((index + 1) + " 连消 · 好香呀！")
      note([392, 494, 587, 659, 784, 988][Math.min(index, 5)], .22)
      for (const i of f.hit) {
        spark(i)
        batch.push(
          tween(pieces[i], [{ scale: 1 }, { scale: 1.15, offset: .32 }, { scale: .22, opacity: 0 }], 185),
        )
      }
      await Promise.all(batch)
      if (!index) sauce(result.g.jam)
      drawGoals(f.got, f.score)
      drawTiles(f.after)
      const falling = []
      for (const i of B.cells) {
        if (f.after[i] < 0) continue
        const from = f.from[i]
        if (from !== i) {
          const fresh = from < 0 || !level().live[from] ||
            f.hit.includes(from) && !f.gifts.some(([j]) => j === from)
          const source = fresh ? Math.max(-1, -(i - from) / 7) : -(i - from) / 7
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
      if (f.reshuffled) {
        tip("换盘啦，继续烤！")
        drawTiles(result.g.tiles)
        lift(grid)
      }
    }
  }
  function locked() {
    return busy || sheet.open || finished()
  }
  async function play(action) {
    if (locked()) return
    clearMark()
    pointer = null
    tool = ""
    bar()
    const result = B.play(g, action)
    const { a, b } = action
    if (!result) {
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
    firstPair = g.level === 0 && !g.used && g.pin && g.fold && !action.tool && Math.min(a, b) === 24 &&
      Math.max(a, b) === 31
    if (!g.slow) $("#moves").textContent = result.g.steps
    try {
      await animateTurn(result, action)
    } finally {
      g = result.g
      busy = false
      bar()
      if (finished()) settle()
      else {
        if (firstPair || !result.frames.some((f) => f.gifts.length || f.count) && result.frames.length < 2) {
          tip()
        }
        later()
      }
    }
  }
  function tap(i) {
    if (locked() || tool === "fold") return
    if (tool === "pin") return play({ a: i, tool })
    const prev = selected
    clearMark()
    if (prev === i) {
      if (B.power(g.tiles[i])) return play({ a: i, b: i })
      later()
      return
    }
    if (prev >= 0 && B.adjacent(prev, i)) return play({ a: prev, b: i })
    selected = i
    pieces[i].classList.add("selected")
    note(520, .085)
    if (B.power(g.tiles[i])) tip(B.names[g.tiles[i]] + " · 再点一次使用，或与邻格交换")
    later()
  }
  grid.addEventListener("pointerdown", (e) => {
    const b = e.target.closest(".cell")
    if (!b || locked() || tool === "fold" || !e.isPrimary || e.button !== 0) return
    pointer = { i: +b.dataset.pos, x: e.clientX, y: e.clientY, id: e.pointerId }
    grid.setPointerCapture(e.pointerId)
    clearTimeout(hintTimer)
  })
  function direction(e) {
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < grid.clientWidth / 7 * .28) return null
    return pointer.i + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 7 * Math.sign(dy))
  }
  grid.addEventListener("pointerup", (e) => {
    if (!pointer || pointer.id !== e.pointerId) return
    const i = pointer.i, j = direction(e)
    pointer = null
    if (tool === "pin" || j === null) tap(i)
    else if (level().live[j] && B.adjacent(i, j)) play({ a: i, b: j })
    else later()
  })
  grid.addEventListener("pointercancel", () => {
    pointer = null
    later()
  })
  grid.addEventListener("keydown", (e) => {
    const i = +e.target.dataset.pos
    const step = { ArrowUp: -7, ArrowDown: 7, ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (step && pieces[i + step] && B.adjacent(i, i + step)) {
      e.preventDefault()
      pieces[i + step].focus()
    }
  })
  function aim(axis) {
    grid.querySelectorAll(".aim").forEach((b) => b.classList.remove("aim"))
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
    tip()
  }
  $("#fold").onclick = () => {
    if (locked()) return
    clearMark()
    tool = "fold"
    for (const axis of ["x", "y"]) {
      const b = $("#fold" + axis.toUpperCase()), pairs = B.fold(g, axis).length / 2
      b.textContent = (axis === "x" ? "左右" : "上下") + " · " + pairs + " 对"
      b.disabled = !pairs
      b.onmouseenter = b.onfocus = () => aim(axis)
      b.onclick = () => play({ tool: axis })
    }
    bar()
    tip()
    aim(B.fold(g, "x").length ? "x" : "y")
    if (!B.fold(g, "x").length && !B.fold(g, "y").length) tip("还没有对称的食材，稍后再试")
  }
  $("#cancelFold").onclick = cancel
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sheet.open && !busy) cancel()
  })
  function open(title, nodes, type = "menu") {
    pointer = null
    clearMark()
    tool = ""
    bar()
    $("#heading").textContent = title
    content.replaceChildren(...nodes)
    sheet.dataset.kind = type
    $("#close").hidden = type === "result"
    if (!sheet.open) sheet.showModal()
    sheet.scrollTop = 0
  }
  function close() {
    if (finished()) return settle(false)
    sheet.close()
  }
  sheet.addEventListener("cancel", (e) => {
    e.preventDefault()
    close()
  })
  sheet.addEventListener("close", () => {
    aiRun?.abort()
    if (!finished()) {
      tip()
      later()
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
    const win = g.status === "won", final = g.level === B.levels.length - 1
    if (win) {
      if (chime) [523, 659, 784, 1047].forEach((v, i) => note(v, .32, i * .11))
      best[g.level] = Math.max(best[g.level], B.stars(g))
      save()
    }
    const main = el("div", "result")
    main.append(icon(win && final ? 17 : level().guest + 12, 264))
    if (win) main.append(stars(B.stars(g)))
    main.append(el("h3", "", g.score + " 分 · " + g.got[10] + " 个夹心包"))
    main.append(el("p", "", win ? level().end : "还有一点没烤完。换成「慢慢烤」，就能接着这盘做，不限步数。"))
    const next = win
      ? btn(final ? "查看关卡" : "下一关", final ? selectLevel : () => begin(g.level + 1, g.slow), "action")
      : btn("继续慢慢烤", () => {
        g.slow = true
        g.status = "playing"
        bar()
        save()
        close()
      }, "action")
    const replay = btn("再烤一炉", () => begin(g.level, g.slow))
    open(win ? (final ? "三个面包的秘密" : "订单完成！") : "烤箱歇一歇", [
      main,
      group(...(final && win ? [replay, next] : [btn("选关", selectLevel), replay, next])),
    ], "result")
  }
  function selectLevel() {
    if (busy) return
    const box = el("div", "choices"), slow = el("input"), switcher = el("label")
    slow.type = "checkbox"
    slow.checked = g.slow
    switcher.append(slow, "慢慢烤 · 不限步数")
    B.levels.forEach((v, i) => {
      const item = btn("", () => begin(i, slow.checked), "card" + (g.level === i ? " current" : ""))
      const tray = el("canvas")
      tray.width = tray.height = 230
      Art.frame(tray, v)
      item.append(tray, el("span", "", v.name), stars(best[i]))
      item.setAttribute(
        "aria-label",
        "第 " + (i + 1) + " 关 " + v.name + " · " + v.shape + " · " + best[i] + " 星",
      )
      box.append(item)
    })
    open("第一章 · 雪夜来客", [
      box,
      switcher,
      el("p", "note", "选择烤盘会重新开局。完成订单得一星，提前 2 步得两星，提前 5 步得三星。"),
    ])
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
      [6, "四连做擀面杖，沿横向或竖向滚过整条线。"],
      [9, "田字四消请来滑轮鼠，优先取走三份订单食材。"],
      [7, "T 或 L 形组合做泡芙，炸开周围九格。"],
      [8, "五连做月光可颂，与食材交换消掉同类。连点两下使用设备，或交换相邻设备发动组合。"],
      [11, "下面的擀面杖和折叠各有一次免费机会。左右或上下对折，镜像重合的同类食材会消除。"],
      [12, "想轻松玩就到「选关」勾选慢慢烤。音效、星级和配方记在本浏览器。"],
    ]
    open("烘焙手册", [
      ...items.map(([id, text]) => {
        const r = el("div", "rule")
        r.append(icon(id), el("span", "", text))
        return r
      }),
      group(btn("重新开炉", restart), btn("知道啦", close, "action")),
      el("small", "note", "月亮面包房 · 月光消消乐  " + $('meta[name="version"]').content),
    ])
  }
  function cook() {
    if (busy) return
    const recipes = el("div")
    recipes.style.cssText = "display:grid;gap:9px"
    const msg = el("div", "note"), input = el("textarea")
    msg.setAttribute("role", "status")
    input.rows = 2
    input.maxLength = 100
    input.placeholder = "想给雨夜迷路的小鸭做一对蓝莓包"
    input.setAttribute("aria-label", "配方灵感")
    function choose(r) {
      g.recipe = recipe = r
      if (r && !B.recipes.includes(r)) custom = r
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
      b.append(el("b", "", r?.name ?? "经典烘焙"), el("small", "", B.describe(r)))
      return b
    }
    for (const r of [null, ...B.recipes, ...(custom ? [custom] : [])]) recipes.append(recipeButton(r))
    const useAI = btn("请 AI 设计", async () => {
      if (useAI.disabled) return
      const text = input.value.trim()
      if (!text) {
        msg.textContent = "先写下你的配方灵感。"
        input.focus()
        return
      }
      const task = new AbortController()
      aiRun = task
      useAI.disabled = true
      msg.textContent = "正在请奶油店长试配…"
      const timer = setTimeout(() => task.abort("timeout"), 35000)
      try {
        const stopped = new Promise((_, reject) =>
          task.signal.addEventListener("abort", () => reject(Error("cancelled")), { once: true })
        )
        const result = await Promise.race([Chef.generate(text, task.signal), stopped])
        if (task.signal.aborted) return
        const box = el("div", "recipe")
        box.append(
          el("b", "", result.name),
          el("small", "", B.describe(result)),
          btn("收进配方册并使用", () => choose(result), "action"),
        )
        msg.replaceChildren(box)
      } catch (e) {
        if (task.signal.aborted && task.signal.reason !== "timeout") return
        msg.textContent = Chef.message(e, task.signal)
        if (e.message === "login") {
          msg.append(btn("登录并重新打开本关", async () => {
            try {
              await Chef.login()
            } catch {
              msg.textContent = "登录失败，仍可选用本地配方。"
            }
          }))
        }
      } finally {
        clearTimeout(timer)
        if (!task.signal.aborted || task.signal.reason === "timeout") msg.scrollIntoView({ block: "nearest" })
        if (aiRun === task) aiRun = null
        useAI.disabled = false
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
          "仅点击后将灵感发给 AICC，最多一次模型请求，可能消耗额度。新配方会替换上次收藏。",
        ),
        msg,
      )
    } else {nodes.push(
        el(
          "p",
          "note",
          "本地可直接使用上面的配方。在 BuckyOS 的 HTTPS 应用中还能写下灵感，请 AI 创作一份配方。",
        ),
      )}
    open("本店配方", nodes)
  }
  function volume() {
    $("#sound use").setAttribute("href", sound ? "#volume" : "#mute")
    $("#sound").setAttribute("aria-label", sound ? "关闭音效" : "开启音效")
  }
  $("#sound").onclick = () => {
    sound = !sound
    volume()
    save()
    note(659)
  }
  $("#levels").onclick = selectLevel
  $("#reset").onclick = restart
  $("#help").onclick = rules
  $("#cook").onclick = cook
  async function boot() {
    try {
      await Art.load()
      $("#pin span").append(icon(6))
      $("#fold span").append(icon(8))
      $("#cook span").append(icon(18))
      $("#bun").append(icon(10))
      volume()
      begin(B.levels[saved.level] && Number.isInteger(saved.level) ? saved.level : 0, saved.slow === true)
      $("#loading").hidden = true
    } catch (e) {
      console.error(e)
      $("#loading").replaceChildren(
        el("p", "", "烤箱预热失败，请检查游戏文件。"),
        btn("重新加载", () => location.reload()),
      )
    }
  }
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
