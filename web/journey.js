"use strict"

const Journey = (() => {
  const chapters = [
    { first: 0, count: 6, name: "雪夜来客", icon: 12 },
    { first: 14, count: 6, name: "双子早餐会", icon: 17 },
    { first: 20, count: 6, name: "回转烘焙坊", icon: 33 },
    { first: 6, count: 3, name: "糖霜挑战", icon: 20 },
    { first: 9, count: 5, name: "深夜特训", icon: 25 },
  ]
  const routes = [
    {
      name: "初雪草莓村", art: "snow", prize: ["草莓夹心包", 10], keepsake: ["初雪糖霜", 20],
      letter: "谢谢你点亮窗台。雪停之前，最后两位小客人也吃上了热面包。",
      stops: [[35, 78], [60, 69], [65, 48], [41, 52], [32, 31], [57, 28]],
      bends: [[53, 83], [77, 61], [54, 42], [22, 48], [43, 18]],
      branches: [[6, 1, 83, 64], [7, 3, 15, 57], [8, 4, 13, 29]],
    },
    {
      name: "蓝莓晨园", art: "morning", prize: ["双子月印", 29], keepsake: ["小熊曲奇盒", 23],
      letter: "我们把两枚月印拼在一起，刚好是个笑脸。也分给你一半！",
      stops: [[43, 77], [23, 62], [45, 53], [68, 58], [60, 36], [36, 28]],
      bends: [[22, 81], [24, 45], [55, 66], [80, 39], [47, 43]],
      branches: [[9, 1, 14, 39], [10, 3, 85, 45], [11, 4, 78, 28]],
    },
    {
      name: "云上烘焙坊", art: "oven", prize: ["晨光可颂", 33], keepsake: ["极夜糖晶", 25],
      letter: "清晨的邮车刚刚出发。今天整片森林的第一口早餐，都是你烤的。",
      stops: [[49, 79], [70, 66], [54, 51], [29, 59], [23, 37], [46, 27]],
      bends: [[68, 81], [73, 50], [44, 65], [14, 55], [25, 22]],
      branches: [[12, 2, 81, 44], [13, 4, 12, 22]],
    },
  ]
  const lessons = [
    ["10", "交换相邻的两格，凑三个相同的。下一手消到粉色果酱，就能烤出夹心包。"],
    ["6", "试着让四个食材排成一行，做一根能扫过整行的擀面杖。"],
    ["9", "沿着爱心的两边找小方块，凑成田字格请滑轮鼠来帮忙。"],
    ["7", "横排和竖排交在一起，能烤出一颗炸开九格的泡芙。"],
    ["10", "先铺果酱，再看折叠预览。对称位置相同的食材会一起消失。"],
    ["8", "五个食材排成直线，把月光可颂和缺的那种食材交换。"],
    ["sugar", "糖丝粘住的食材推不动。先在它的上下左右消一次。"],
    ["flour", "先在白霜旁消除，再把露出来的食材送进夹心包。"],
    ["layers", "白霜下还有一层金线。把连消留给重叠的地方。"],
    ["rope", "找十字绳的交点，失去邻居的孤结会自己松开。"],
    ["ice", "在冰花边缘连消，冰下的食材解冻后才能收集。"],
    ["tin", "挨着盒子消三轮，连消也算。猜猜里面藏着什么？"],
    ["dough", "每手至少碰到一团面。来不及时，用免费的擀一行。"],
    ["25", "从冰窖中央打开缺口。幸运掉落的糖晶球可以收走整盘同类。"],
    ["moon", "先用同一层果酱盖住两枚月印，下一手复烤，一起点亮。"],
    ["moon", "两枚月印隔得远，可以分两次铺酱、两次复烤。"],
    ["moon", "兔耳朵里的月印比较难够到，先从最窄的地方铺酱。"],
    ["moon", "月印上有果酱时，看看左右折叠能不能省下一步。"],
    ["moon", "每只杯子都有两枚月印，先把靠近杯底的那一对点亮。"],
    ["10", "月印亮了就不会熄灭，余下的步数留给两种食材。"],
    ["cream", "露出半边的食材也被粘住了。紧挨着奶油消，就能擦掉一格。"],
    ["belt", "每走一步，烤盘顺时针转一格。免费的工具不会让它转动。"],
    ["eggs", "鸡蛋不能交换。先消鸡蛋正下方的点心，让它落进篮子。"],
    ["belt", "烤盘变大了，先守住一个转角，让远处的奶油自己转过来。"],
    ["oven", "看牛角包底下的食材，和同色一起消。免费工具不减倒计时。"],
    ["eggs", "先救倒数的牛角包，再清掉蛋下方的奶油，赶上第一班邮车。"],
  ]
  const main = [], sides = [], stations = []
  routes.forEach((route, region) => {
    const { first, count } = chapters[region]
    route.main = Array.from({ length: count }, (_, i) => first + i)
    route.side = route.branches.map(([id]) => id)
    route.main.forEach((id, i) => {
      stations[id] = { region, point: route.stops[i], order: main.length, parent: main.at(-1), bend: route.bends[i - 1] }
      main.push(id)
    })
    for (const [id, anchor, x, y] of route.branches) {
      const parent = route.main[anchor]
      stations[id] = { region, point: [x, y], order: stations[parent].order + 1, parent, side: true }
      sides.push(id)
    }
  })
  const chapterOf = (i) => chapters.find((c) => i >= c.first && i < c.first + c.count)
  function plan(best) {
    const cleared = (i) => best[i] > 0
    const next = main.find((i) => !cleared(i))
    const count = (ids) => ids.filter(cleared).length
    const completed = count(main)
    const opened = (id) => cleared(id) || next == null || stations[id].order <= stations[next].order
    const seals = routes.flatMap((r, region) => [r.main, r.side].map((ids, i) => ({
      region, ids, reward: i ? r.keepsake : r.prize, side: !!i, earned: ids.every(cleared),
    })))
    const rank = ["见习烘焙师", "果酱烘焙师", "月印烘焙师", "晨光店长"][Math.floor(completed / 6)]
    const target = next ?? sides.find((id) => !cleared(id)) ?? main.at(-1)
    return { next, count, completed, opened, seals, target, rank, stars: best.reduce((total, n) => total + n, 0) }
  }
  return { chapters, chapterOf, routes, lessons, main, sides, stations, plan }
})()
if (typeof module !== "undefined") module.exports = Journey

function journeyView({ el, btn, group, icon, stars, open, close, lesson, selectLevel, orderName, begin, best, game, active, focus, wardrobe, trip, travel, syncBar, showBook }) {
  const { chapters, sides } = Journey
  const routes = trip ? [trip] : Journey.routes
  const stations = trip?.stations ?? Journey.stations
  const progress = trip ? MoonFestivals.plan(trip, best) : Journey.plan(best)
  if (trip) best = Object.fromEntries(trip.main.map((id, i) => [id, best[i]]))
  const names = ["草莓兔", "花尾狐狸", "雨衣鸭", "滑轮鼠", "背篓熊", "蓝莓冻双胞胎"]
  let selected = focus ?? (active ? game.level : progress.target)
  let slow = game.slow, preview, swipe
  const level = (i) => Bakery.catalog[i]
  const name = (i) => orderName(i) + " · " + level(i).name
  const returning = () => openMap()
  function festivalBook() {
    const prize = el("div", "festival-prize")
    prize.dataset.earned = progress.earned
    const stamp = el("span")
    if (trip.id === "spring") {
      stamp.className = "rabbit-lamp"
      stamp.append(Art.gift(3, 260))
    } else {
      const picture = el("img")
      picture.src = window.moonArt?.[trip.art] ?? "art/trail-" + trip.art + ".webp"
      picture.alt = ""
      stamp.append(picture)
    }
    const details = el("div")
    details.append(el("strong", "", trip.reward + (progress.earned ? " · 已点亮" : " · 待点亮")),
      el("p", "", progress.earned ? trip.letter : "每站获得一颗星，就能收到小动物的来信和这枚纪念章。"))
    prize.append(stamp, details)
    const boards = el("div", "choices")
    for (const id of trip.main) {
      const tile = btn("", () => jump(id), "card" + (id === selected ? " current" : ""))
      tile.append(previewTray(level(id)), el("span", "", level(id).name), stars(best[id]))
      boards.append(tile)
    }
    open(trip.name + " · 手账", [prize, boards, syncBar(),
      group(btn("回月光旅程", () => travel()), btn("回到旅程", returning, "action"))], "journal", returning)
  }
  function previewTray(lv) {
    const canvas = el("canvas", "shape-preview")
    canvas.width = canvas.height = 220
    Art.frame(canvas, lv)
    canvas.setAttribute("aria-label", lv.size + "×" + lv.size + " " + lv.shape)
    return canvas
  }
  function book() {
    if (trip) return festivalBook()
    const intro = el("div", "journal-intro")
    const title = el("div")
    title.append(el("strong", "", progress.rank), el("div", "", "主线 " + progress.completed + "/18　支线 " + progress.count(sides) + "/8"))
    intro.append(Art.cream(), title, el("strong", "", "★ " + progress.stars + "/78"))
    const pages = routes.map((route, region) => {
      const page = el("div", "journal-page")
      page.append(el("strong", "", route.name))
      const stamps = el("div", "travel-stamps")
      for (const seal of progress.seals.filter((s) => s.region === region)) {
        const [label, art] = seal.reward
        const target = seal.ids.find((id) => !best[id]) ?? seal.ids.at(-1)
        const stamp = btn("", () => {
          selected = target
          openMap()
        }, "souvenir")
        stamp.dataset.earned = seal.earned
        const caption = el("span", "", label)
        const path = seal.side ? "支线" : "主线"
        caption.append(el("small", "", path + " " + progress.count(seal.ids) + "/" + seal.ids.length + (seal.earned ? " · 重温" : " · 前往")))
        stamp.append(icon(art), caption)
        stamps.append(stamp)
      }
      page.append(stamps)
      if (route.main.every((i) => best[i])) page.append(el("p", "", route.letter))
      return page
    })
    open("旅行手账", [intro, el("p", "note", progress.completed === 18 ? "森林的早餐都送到啦！点一枚印章，回去看看老朋友。" :
      "再完成 " + (6 - progress.completed % 6) + " 份主线订单就能晋级。每章的主线和支线各有一枚印章。"), ...pages,
      btn("回到旅程", returning, "action")], "journal", returning)
  }
  function start() {
    const leave = () => begin(selected, slow, true, preview)
    if (!active) return leave()
    if (selected === game.level) return close()
    open("还有一炉没烤完", [
      el("p", "", "「" + level(game.level).name + "」已走 " + game.used + " 步。出发去「" + level(selected).name + "」会换掉这盘棋，已得的星星和印章会保留。"),
      group(btn("回到旅程", returning), btn("换一盘出发", leave, "action")),
    ], "travel-confirm", returning)
  }
  function order() {
    const id = selected, lv = level(id), stop = stations[id]
    const [key, tip] = lv.help ?? Journey.lessons[id]
    const resume = active && game.level === id
    const locked = !resume && !progress.opened(id)
    const card = el("section", "travel-order")
    card.setAttribute("aria-live", "polite")
    const head = el("div", "travel-guest")
    const title = el("div")
    title.append(el("small", "", (stop.side ? "支线 · " : "") + orderName(id) + "　" + names[lv.guest]),
      el("h3", "", lv.name))
    head.append(icon(12 + lv.guest, 300), title)
    if (trip) head.append(previewTray(lv))
    if (best[id]) head.append(stars(best[id]))
    const wish = el("p", "travel-wish", Art.line(id))
    const goals = el("div", "travel-goals")
    for (const [k, goal] of Object.entries(lv.goals)) {
      const n = resume ? Bakery.remaining(lv, k, game.got, game.cover) : goal
      const item = el("span")
      item.append(icon(+k), el("b", "", n || "✓"))
      item.title = Art.name(k) + " " + n
      item.setAttribute("aria-label", item.title)
      goals.append(item)
    }
    const tutorial = btn("", () => {
      preview = key
      lesson(key, true, returning)
    }, "travel-lesson")
    tutorial.append(icon(Lessons.book[key][1][0]), el("span", "", Lessons.book[key][0] + "演示"), el("b", "", "▶"))
    const summary = el("div", "travel-meta")
    summary.append(el("span", "", lv.size + "×" + lv.size + " · " + lv.shape), el("span", "", resume ?
      (game.slow ? "慢慢烤" : "余 " + game.steps + " 步") : lv.steps + " 步"))
    const footer = el("div", "travel-footer")
    if (locked) {
      const next = progress.next
      footer.append(el("small", "", "先完成" + name(next)), btn("去第 " + (stations[next].order + 1) + (trip ? " 站" : " 关"), () => jump(next), "action"))
    } else {
      if (!resume) {
        const mode = el("label"), check = el("input")
        check.type = "checkbox"
        check.checked = slow
        check.onchange = () => { slow = check.checked }
        mode.append(check, "慢慢烤")
        footer.append(mode)
      }
      const label = resume ? game.status === "lost" ? "查看这一炉" : "接着烤" :
        best[id] ? "再烤一炉" : stop.side ? "挑战支线" : trip ? "出发烘焙" : id === 0 ? "开始旅程" : "接单出发"
      footer.append(btn(label, start, "action"))
    }
    card.append(head, wish, summary, goals, el("p", "travel-hint", tip), tutorial, footer)
    return card
  }
  function jump(id) {
    selected = id
    openMap()
  }
  function change(delta) {
    const route = routes[stations[selected].region + delta]
    if (!route) return
    jump(route.main.find((id) => !best[id]) ?? route.side.find((id) => !best[id]) ?? route.main.at(-1))
  }
  function trail(route) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    svg.setAttribute("viewBox", "0 0 100 100")
    svg.setAttribute("preserveAspectRatio", "none")
    svg.setAttribute("aria-hidden", "true")
    const path = (d, style) => {
      const line = document.createElementNS(svg.namespaceURI, "path")
      line.setAttribute("d", d)
      line.setAttribute("class", style)
      svg.append(line)
    }
    for (const id of [...route.side, ...route.main.slice(1)]) {
      const { point, parent, bend, side } = stations[id]
      const d = "M" + stations[parent].point + (bend ? " Q" + bend + " " : " L") + point
      if (side) {
        path(d, "crumbs")
      } else {
        path(d, "crust")
        path(d, best[parent] ? "icing baked-road" : "icing")
        path(d, "stitches")
      }
    }
    return svg
  }
  function openMap() {
    const region = stations[selected].region, route = routes[region]
    const tripTotal = trip?.main.length
    const shell = el("div", "travel")
    shell.dataset.land = route.art
    if (trip) shell.classList.add("holiday")
    const top = el("div", "travel-bar")
    const logo = document.querySelector(".logo").cloneNode()
    logo.className = "travel-logo"
    const journal = btn("", book, "travel-journal")
    journal.append(el("span", "", "手账"), el("small", "", trip ? progress.completed + "/" + tripTotal : progress.seals.filter((s) => s.earned).length + "/6"))
    const badge = el("div", "travel-rank")
    badge.append(Art.sprite(2, 110, false, MoonThemes.classic), el("strong", "", String(progress.stars)), el("span", "", trip ? trip.name : progress.rank))
    const themes = btn("", () => wardrobe(returning), "round dress")
    themes.setAttribute("aria-label", "主题与音乐")
    themes.title = "主题与音乐"
    themes.append(Art.sprite(1, 96), el("span", "", "主题"))
    const exit = trip ? btn("回主线", () => travel(), "alt travel-home") :
      btn("自由选关", () => selectLevel(returning), "alt travel-free")
    top.append(logo, badge, themes, journal, exit)
    const map = el("section", "trail")
    const img = el("img", "trail-art")
    img.src = window.moonArt?.[route.art] ?? "art/trail-" + route.art + ".webp"
    img.draggable = false
    img.alt = ""
    const nav = el("nav", "trail-nav")
    const arrow = (n) => {
      const button = btn(n > 0 ? "›" : "‹", () => change(n), "round")
      button.setAttribute("aria-label", n > 0 ? "下一章" : "上一章")
      button.disabled = !routes[region + n]
      return button
    }
    const label = el("div", "land-title")
    if (trip) {
      label.append(el("small", "", trip.name), el("strong", "", trip.title))
      nav.append(label)
    } else {
      label.append(el("small", "", "第" + "一二三"[region] + "章"), el("strong", "", route.name))
      nav.append(arrow(-1), label, arrow(1))
    }
    map.setAttribute("aria-label", trip ? trip.name + " · " + trip.title : route.name + " · " + chapters[region].name)
    map.append(img, trail(route), nav)
    const stops = []
    function choose(id) {
      selected = id
      for (const mark of stops) {
        const picked = mark.dataset.station === String(id)
        mark.setAttribute("aria-pressed", picked)
      }
      shell.querySelector(".travel-order")?.remove()
      shell.append(order())
    }
    for (const id of [...route.main, ...route.side]) {
      const { point: [x, y], side, order } = stations[id]
      const locked = !progress.opened(id) && !(active && id === game.level)
      const mark = btn("", () => choose(id), "station" + (side ? " branch" : ""))
      mark.dataset.station = id
      mark.dataset.state = best[id] ? "done" : locked ? "locked" : "open"
      mark.setAttribute("aria-label", (side ? "支线 " : "") + name(id) + (locked ? " · 未开放" : " · " + best[id] + " 星"))
      mark.style.left = x + "%"
      mark.style.top = y + "%"
      const biscuit = el("span", "biscuit")
      if (trip?.id === "spring" && best[id]) mark.append(Art.gift(0, 104))
      if (side) biscuit.append(icon(id === 8 ? 17 : Lessons.book[Journey.lessons[id][0]][1][0]))
      else biscuit.textContent = order + 1
      mark.append(biscuit)
      if (locked) mark.append(el("i", "tiny-lock"))
      if (best[id]) mark.append(stars(best[id]))
      if (id === (active ? game.level : progress.target) && (active || !best[id])) {
        mark.setAttribute("aria-current", "step")
        const guest = icon(12 + level(id).guest, 220)
        guest.className = "traveler" + (y < 41 ? x > 65 ? " guest-left" : " guest-right" : "")
        mark.append(guest)
      }
      map.append(mark)
      stops.push(mark)
    }
    const footer = el("div", "trail-count")
    if (trip) {
      footer.append(el("span", "", "点亮 " + progress.completed + "/" + tripTotal),
        el("span", "", "★ " + progress.stars + "/" + tripTotal * 3))
    } else {
      footer.append(el("span", "", "主线 " + progress.count(route.main) + "/6"),
        el("span", "", "支线 " + progress.count(route.side) + "/" + route.side.length))
      for (const special of MoonFestivals.all) {
        const entrance = btn("", () => travel(special), "festival-link")
        entrance.dataset.trip = special.id
        const skin = MoonThemes.choose(special.theme)
        const badge = special.id === "spring" ? Art.gift(0, 120) : Art.sprite(4, 120, false, Art.available(skin) ? skin : MoonThemes.classic)
        entrance.append(badge, el("strong", "", special.name.slice(0, 2)), el("span", "", special.name.slice(2)), el("b", "", "›"))
        entrance.setAttribute("aria-label", special.name)
        map.append(entrance)
      }
    }
    map.append(footer)
    shell.append(top, map)
    choose(selected)
    map.onpointerdown = (e) => {
      if (e.isPrimary) swipe = { x: e.clientX, y: e.clientY }
    }
    map.onpointercancel = () => { swipe = null }
    map.onpointerup = (e) => {
      if (!swipe || !e.isPrimary) return
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y
      swipe = null
      if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.6)) change(dx < 0 ? 1 : -1)
    }
    shell.onkeydown = (e) => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return
      e.preventDefault()
      change(e.key === "ArrowRight" ? 1 : -1)
    }
    open(trip?.name ?? "月光旅程", [shell], "journey")
    shell.querySelector('[aria-pressed="true"]').focus({ preventScroll: true })
  }
  if (trip && showBook) festivalBook()
  else openMap()
}
