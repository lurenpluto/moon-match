import assert from "node:assert/strict"
import { mkdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { relative, resolve } from "node:path"
const os = process.env.BUCKYOS_ROOT || "/opt/buckyos"
const { chromium } = await import(
  os + "/tools/store/ext-core/playwright/node_modules/playwright-core/index.mjs"
)
const browser = await chromium.launch({ executablePath: os + "/tools/bin/chromium" })
process.chdir(fileURLToPath(new URL("../", import.meta.url)))
mkdirSync("test-results", { recursive: true })
const errors = []
const url = new URL("../web/index.html", import.meta.url).href
const standalone = new URL("../dist/moon-match.html", import.meta.url).href
const pos = (i) => '[data-pos="' + i + '"]'
const shot = (p, name) => p.screenshot({ path: "test-results/" + name + ".png" })
const state = (p) => p.evaluate(() => Game.state)
const stable = (p) => p.waitForFunction(() => window.document.querySelector("#loading").hidden && !Game.busy)
async function ready(p) {
  await stable(p)
  await p.evaluate(() => {
    while (document.querySelector('#sheet[open][data-kind="lesson"]')) document.querySelector("#content .action").click()
  })
}
async function page(width, height, opts = {}) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce", ...opts })
  p.on("pageerror", (e) => errors.push(e.message))
  p.on("console", (m) => {
    if (m.location().url?.includes("/bucket/v1/") && /404|412/.test(m.text())) return
    if (m.type() === "error" && !m.text().includes("401")) errors.push(m.text())
  })
  p.setDefaultTimeout(7000)
  return p
}
async function load(p, address = url, map = false) {
  if (address.startsWith("file:")) {
    await p.route(/^https?:/, (route) => {
      errors.push(route.request().url())
      return route.abort()
    })
  }
  await p.goto(address)
  await ready(p)
  if (!map && await p.locator('#sheet[open][data-kind="journey"]').count()) await p.click("#close")
}
async function select(p, idx) {
  await p.click("#levels")
  const card = p.locator('[data-level="' + idx + '"]')
  if (!await card.count()) await p.locator('[data-first="' + (idx >= 20 ? 20 : idx >= 14 ? 14 : idx >= 9 ? 9 : idx >= 6 ? 6 : 0) + '"]').click()
  await card.click()
  await ready(p)
  assert.equal((await state(p)).level, idx)
}
async function revisitEnd(p) {
  const before = await state(p)
  const save = () => p.evaluate(() => localStorage.getItem("moon-match.v7"))
  const record = await save()
  await p.getByText("把那一步再烤一次", { exact: true }).click()
  await p.getByText("本地练习", { exact: true }).click()
  await p.getByText("开始练习", { exact: true }).click()
  await p.click("#hint")
  await p.click("#levels")
  assert.deepEqual(await state(p), before)
  assert.equal(await save(), record)
  assert.equal(await p.getAttribute("#sheet", "data-kind"), "result")
}
async function holidays() {
  const p = await page(1366, 768)
  await p.addInitScript(() => {
    window.songs = []
    const Player = window.Audio
    window.Audio = class extends Player {
      constructor(src) {
        super(src)
        window.recording = this
      }
    }
    const start = AudioBufferSourceNode.prototype.start
    const stop = AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.songs.push(this)
      return start.apply(this, args)
    }
    AudioBufferSourceNode.prototype.stop = function (...args) {
      this.stopped = true
      return stop.apply(this, args)
    }
  })
  const skin = (id) => '[data-skin="' + id + '"]'
  const saved = () => p.evaluate(() => localStorage.getItem("moon-match.v7"))
  const playing = async (id) => {
    await p.waitForFunction((id) => {
      const active = songs.filter((s) => !s.stopped)
      const s = active[0]
      if (id === "spring") return active.length === 0 && window.recording?.loop && !recording.paused &&
        recording.currentTime > 0 && Math.round(recording.duration) === 54
      return active.length === 1 && s.context.state === "running" && s.buffer.numberOfChannels === 2 &&
        Math.round(s.buffer.duration) === (id === "christmas" ? 69 : 74) &&
        s.buffer.getChannelData(0).subarray(0, 5000).some((x) => Math.abs(x) > .01)
    }, id)
  }
  await load(p, standalone, true)
  const initial = await p.evaluate(() => MoonThemes.choose("auto").id)
  assert.equal(await p.getAttribute("body", "data-theme"), initial)
  assert.equal(await p.evaluate(() => songs.length), 0)
  await p.click(".travel-bar .dress")
  await playing(initial)
  assert.ok(await p.isChecked(".calendar input"))
  await p.click(skin("spring"))
  await playing("spring")
  await shot(p, "spring-wardrobe")
  assert.ok(await p.evaluate(() => recording.src.startsWith("data:audio/mpeg") && recording.volume === .4))
  await p.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true })
    document.dispatchEvent(new Event("visibilitychange"))
  })
  await p.waitForFunction(() => recording.paused)
  await p.evaluate(() => {
    delete document.hidden
    document.dispatchEvent(new Event("visibilitychange"))
  })
  await playing("spring")
  await p.locator("#music-volume").press("Home")
  await p.waitForFunction(() => recording.paused)
  await p.getByText("开音乐", { exact: true }).click()
  await playing("spring")
  await p.click(skin("christmas"))
  await playing("christmas")
  assert.ok(await p.evaluate(() => recording.paused))
  assert.equal(await p.getAttribute(skin("christmas"), "aria-pressed"), "true")
  assert.equal(await p.locator(".samples canvas").count(), 18)
  assert.match(await p.innerText(".music-row"), /驯鹿来敲门/)
  await shot(p, "christmas-wardrobe")
  for (const [width, height] of [[320, 568], [390, 844], [568, 320]]) {
    await p.setViewportSize({ width, height })
    assert.ok(await p.evaluate(() => {
      const sheet = document.querySelector("#sheet")
      return sheet.scrollWidth <= sheet.clientWidth + 1 && [...sheet.querySelectorAll(".skin,.music-row")].every((node) =>
        node.scrollWidth <= node.clientWidth + 1)
    }))
  }
  await p.setViewportSize({ width: 1366, height: 768 })
  await p.click("#close")
  assert.equal(await p.getAttribute("#sheet", "data-kind"), "journey")
  await shot(p, "christmas-journey")
  await p.click("#close")
  assert.ok(await p.evaluate(() => document.querySelector(".back img").src.startsWith("data:image/webp;")))
  assert.match(await p.getAttribute("#goal0", "aria-label"), /拐杖糖/)
  await shot(p, "christmas-bakery")
  await p.locator('.grid [data-type="0"]').first().hover()
  await p.locator("#coach:not([hidden]) strong").filter({ hasText: "拐杖糖" }).waitFor()
  const border = () => p.evaluate(() => {
    const ctx = document.querySelector("#frame").getContext("2d")
    const band = ctx.getImageData(700, 40, 600, 28)
    return band.data.reduce((sum, value) => sum + value, 0)
  })
  const dark = await border()
  const { a, b } = await p.evaluate(() => Bakery.hint(Game.state))
  await p.click(pos(a))
  await p.click(pos(b))
  await ready(p)
  const before = await state(p), original = await saved()
  const lit = await border()
  assert.notEqual(lit, dark)
  assert.equal(before.used, 1)
  const frame = () => p.evaluate(() => document.querySelector("#frame").getContext("2d").getImageData(700, 700, 1, 1).data.join())
  const color = await frame()
  await p.click("#themes")
  await p.click(skin("classic"))
  await playing("classic")
  assert.notEqual(color, await frame())
  assert.doesNotMatch(await p.getAttribute("#goal0", "aria-label"), /拐杖糖/)
  await p.focus("#music-volume")
  await p.keyboard.press("Home")
  await p.waitForFunction(() => songs.every((s) => s.stopped))
  assert.equal(await p.getAttribute("#sound", "aria-label"), "关闭声音")
  await p.click(skin("christmas"))
  await p.click("#close")
  assert.equal(color, await frame())
  assert.equal(lit, await border())
  assert.deepEqual(await state(p), before)
  assert.equal(await saved(), original)
  await p.reload()
  await ready(p)
  await p.getByText("接着烤", { exact: true }).click()
  assert.equal(await p.getAttribute("body", "data-theme"), "christmas")
  assert.deepEqual(await state(p), before)
  await p.click("#themes")
  assert.equal(await p.inputValue("#music-volume"), "0")
  assert.equal(await p.evaluate(() => songs.length), 0)
  await p.getByText("开音乐", { exact: true }).click()
  await playing("christmas")
  await p.focus("#music-volume")
  await p.keyboard.press("ArrowRight")
  assert.equal(await p.inputValue("#music-volume"), "41")
  await p.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true })
    document.dispatchEvent(new Event("visibilitychange"))
  })
  await p.waitForFunction(() => songs[0].context.state === "suspended")
  await p.evaluate(() => {
    delete document.hidden
    document.dispatchEvent(new Event("visibilitychange"))
  })
  await playing("christmas")
  assert.equal(await p.evaluate(() => songs.length), 1)
  await p.check(".calendar input")
  assert.equal(await p.getAttribute("body", "data-theme"), initial)
  await p.click("#close")
  await p.click("#sound")
  await p.waitForFunction(() => songs.every((s) => s.stopped))
  await p.reload()
  await ready(p)
  await p.getByText("接着烤", { exact: true }).click()
  await p.click("#themes")
  assert.ok(await p.isVisible(".unmute"))
  assert.equal(await p.evaluate(() => songs.length), 0)
  await p.click(".unmute")
  await playing(initial)
  await p.close()
  console.log("节日换装、订单、小抄、续局不变、离线曲目、音量、总静音和切后台通过")
}
async function springLights() {
  const p = await page(390, 844, { reducedMotion: "no-preference", hasTouch: true, isMobile: true })
  await load(p, standalone, true)
  for (const [width, height] of [[320, 480], [568, 320], [390, 844]]) {
    await p.setViewportSize({ width, height })
    assert.ok(await p.evaluate(() => {
      const rect = (selector) => document.querySelector(selector).getBoundingClientRect()
      const left = rect("[data-trip=spring]"), right = rect("[data-trip=christmas]"), center = rect(".trail-count")
      return left.right < center.left && center.right < right.left && left.left >= 0 && right.right <= innerWidth
    }))
  }
  await shot(p, "fair-mobile-entry")
  await p.tap("[data-trip=spring]")
  await shot(p, "fair-mobile-map")
  await p.tap(".travel-footer .action")
  await ready(p)
  assert.equal(await p.locator(".grid .lamp[data-state=waiting]").count(), 2)
  await p.tap(pos(18))
  await p.tap(pos(25))
  await p.waitForSelector(".firelight")
  await ready(p)
  const spring = await state(p)
  assert.deepEqual(spring.lit, [22])
  assert.equal(await p.locator(".grid .lamp[data-state=lit]").count(), 2)
  await shot(p, "fair-mobile-lit")
  await p.tap("#themes")
  await p.getByText("圣诞旅程", { exact: true }).tap()
  await p.tap(".travel-footer .action")
  await ready(p)
  const hint = await p.evaluate(() => Bakery.hint(Game.state))
  await p.tap(pos(hint.a))
  await p.tap(pos(hint.b))
  await ready(p)
  const winter = await state(p)
  assert.equal(winter.level, "christmas/pine")
  assert.equal(winter.used, 1)
  await p.tap("#themes")
  await p.getByText("春节旅程", { exact: true }).tap()
  await p.tap(".travel-footer .action")
  assert.deepEqual(await state(p), spring)
  await p.tap("#levels")
  assert.equal((await state(p)).level, 0)
  await p.tap("[data-trip=christmas]")
  assert.deepEqual(await state(p), winter)
  await p.close()
  console.log("春节对灯动画、窄屏双入口和主线、圣诞、春节三盘切换通过")
}

async function holidayJourney(id) {
  const p = await page(1366, 768)
  await load(p, standalone)
  await p.click(pos(31))
  await p.click(pos(24))
  await ready(p)
  const main = await state(p)
  const trip = await p.evaluate((key) => MoonFestivals.find(key), id)
  const map = ".travel[data-land=" + trip.art + "]"
  const start = ".travel-footer .action"
  await p.click("#themes")
  await p.click('[data-skin="classic"]')
  await p.click("#close")
  await p.click("#journey")
  await p.click(".festival-link[data-trip=" + id + "]")
  await p.waitForSelector(map)
  assert.equal(await p.getAttribute("body", "data-theme"), trip.theme)
  assert.equal(await p.locator(".station").count(), 6)
  assert.equal(await p.locator(".station[data-state=locked]").count(), 5)
  assert.ok(await p.locator(".trail-art").evaluate((img) => img.src.startsWith("data:image/webp;")))
  await shot(p, trip.art + "-map")
  await p.locator(".station").last().click()
  await p.click(".travel-lesson")
  await p.click("#close")
  await p.click(start)
  assert.ok((await p.innerText(".travel-guest")).includes(trip.boards[0].name))
  await p.click(start)
  await ready(p)
  for (let i = 0; i < 6; i++) {
    const game = await state(p)
    assert.equal(game.level, trip.main[i])
    assert.equal(game.used, 0)
    const count = await p.locator(".grid button").count()
    assert.equal(count, game.tiles.filter((n) => n >= 0).length)
    await shot(p, trip.art + "-order-" + (i + 1))
    if (id === "spring") {
      assert.equal(await p.locator(".grid .lamp").count(), trip.boards[i].lanterns.length * 2)
      if (trip.boards[i].lanes) {
        assert.match(await p.getAttribute("#goal31", "aria-label"), /汤圆/)
        assert.equal(await p.locator(".grid .basket").count(), trip.boards[i].lanes.length)
      }
    }
    let used = 0
    while ((await state(p)).status === "playing" && used < 30) {
      await p.evaluate(() => {
        const { a, b } = Bakery.hint(Game.state)
        for (const index of [a, b]) document.querySelector('[data-pos="' + index + '"]').click()
      })
      await ready(p)
      used++
      const now = await state(p)
      assert.equal(now.used, used)
      if (i === 0 && used === 2) {
        await p.click("#levels")
        assert.deepEqual(await state(p), main)
        assert.equal(await p.getAttribute("body", "data-theme"), "classic")
        await p.click(".travel-bar .dress")
        await p.getByText(trip.name, { exact: true }).click()
        await p.click(start)
        assert.deepEqual(await state(p), now)
        await p.reload()
        await ready(p)
        await p.getByText("接着烤", { exact: true }).click()
        assert.deepEqual(await state(p), now)
      }
    }
    assert.equal((await state(p)).status, "won")
    if (i < 5) {
      await p.getByText("下一站", { exact: true }).click()
      await ready(p)
    }
  }
  await p.getByText("查看纪念章", { exact: true }).click()
  await p.waitForSelector('.festival-prize[data-earned=true]')
  assert.equal(await p.locator(".card .gold").count(), 18)
  await shot(p, trip.art + "-seal")
  assert.match(await p.innerText(".festival-prize"), new RegExp(trip.reward))
  await p.getByText("回月光旅程", { exact: true }).click()
  assert.deepEqual(await state(p), main)
  await p.click(".travel-journal")
  assert.match(await p.innerText("#content"), /0\/78/)
  await p.close()
  console.log(trip.name + "六站交单、18 星、纪念章、离线续局与主线保护通过")
}

async function journey() {
  const p = await page(390, 844, { hasTouch: true, isMobile: true })
  const selected = (id) => p.locator('[data-station="' + id + '"][aria-pressed=true]')
  const active = "#sheet[open][data-kind=journey]"
  const action = ".travel-footer .action"
  const saved = () => p.evaluate(() => localStorage.getItem("moon-match.v7"))
  const board = async (a, b) => {
    await p.waitForSelector(".direction")
    const marks = await p.locator(".marked").evaluateAll((buttons) => buttons.map((b) => +b.dataset.pos))
    assert.deepEqual(marks, [a, b].sort((x, y) => x - y))
    await p.click(pos(a))
    await p.click(pos(b))
    await ready(p)
  }
  await load(p, standalone, true)
  await selected(0).waitFor()
  const record = await saved()
  assert.equal(await p.locator(active + " .station").count(), 9)
  assert.equal(await p.locator('[data-state="locked"]').count(), 8)
  await p.locator(".trail-art").evaluate(async (img) => {
    await img.decode()
    if (!img.src.startsWith("data:image/webp;")) throw Error("离线旅程缺少插画")
  })
  await shot(p, "travel-phone")
  await p.tap('[data-station="6"]')
  await selected(6).waitFor()
  await p.tap(".travel-lesson")
  assert.equal(await p.getAttribute("#sheet", "data-lesson"), "sugar")
  await p.keyboard.press("Escape")
  await selected(6).waitFor()
  await p.tap(action)
  await selected(0).waitFor()
  await p.keyboard.press("ArrowRight")
  await selected(14).waitFor()
  const cdp = await p.context().newCDPSession(p)
  const swipe = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x ? [{ x, y: 260 }] : [] })
  await swipe("touchStart", 309)
  await swipe("touchMove", 165)
  await swipe("touchEnd")
  await selected(20).waitFor()
  await p.tap(".travel-journal")
  assert.equal(await p.locator(".souvenir[data-earned=false]").count(), 6)
  await p.locator(".souvenir").first().tap()
  await selected(0).waitFor()
  await p.tap(".travel-free")
  await p.tap("#close")
  await selected(0).waitFor()
  await p.tap(".travel-lesson")
  await p.getByText("回到旅程", { exact: true }).tap()
  assert.equal(await saved(), record)
  await p.tap(action)
  await p.waitForSelector(".direction")
  assert.equal((await state(p)).used, 0)
  await shot(p, "travel-guide")
  await board(31, 24)
  await board(25, 24)
  const before = await state(p)
  assert.equal(before.got[10], 1)
  assert.equal(await p.locator(".direction").count(), 0)
  await p.tap("#journey")
  await selected(0).waitFor()
  await p.tap(action)
  assert.deepEqual(await state(p), before)
  while ((await state(p)).status === "playing") {
    const { a, b } = await p.evaluate(() => Bakery.hint(Game.state))
    await p.click(pos(a))
    await p.click(pos(b))
    await ready(p)
  }
  assert.equal((await state(p)).status, "won")
  await shot(p, "travel-win")
  await p.tap(".travel-continue")
  await selected(1).waitFor()
  assert.equal(await p.locator('[data-station="0"] .gold').count(), 3)
  await p.reload()
  await selected(1).waitFor()
  await p.tap(".travel-footer input")
  await p.tap(action)
  await p.waitForSelector(".direction")
  const { a, b } = await p.evaluate(() => Bakery.hint(Game.state))
  await board(a, b)
  const pending = await state(p)
  assert.ok(pending.slow)
  await p.tap("#journey")
  await p.tap('[data-station="0"]')
  await p.tap(action)
  assert.equal(await p.getAttribute("#sheet", "data-kind"), "travel-confirm")
  await p.keyboard.press("Escape")
  await p.tap("#close")
  assert.deepEqual(await state(p), pending)
  await p.reload()
  await p.getByText("看旅程", { exact: true }).click()
  await selected(1).waitFor()
  await p.tap('[data-station="0"]')
  await p.tap(action)
  await p.getByText("换一盘出发", { exact: true }).tap()
  await ready(p)
  assert.equal((await state(p)).level, 0)
  assert.equal(await p.locator(".direction").count(), 0)
  await p.close()
  const d = await page(1366, 768)
  await load(d, url, true)
  await d.locator(".trail-art").evaluate((img) => img.decode())
  await shot(d, "travel-desktop")
  await d.click("#close")
  await d.click("#sound")
  await d.evaluate(() => {
    const cache = JSON.parse(localStorage.getItem("moon-match.v7"))
    for (let i = 0; i < 9; i++) cache.book.stars[i] = 1 + i % 3
    localStorage.setItem("moon-match.v7", JSON.stringify(cache))
  })
  await d.reload()
  await d.waitForSelector('[data-station="14"][aria-pressed=true]')
  await d.locator(".trail-art").evaluate((img) => img.decode())
  await shot(d, "travel-garden")
  await d.click(".travel-journal")
  assert.equal(await d.locator(".souvenir[data-earned=true]").count(), 2)
  await shot(d, "travel-stamps")
  await d.click("#close")
  await d.click(action)
  await ready(d)
  await d.waitForSelector(".direction")
  assert.equal((await state(d)).level, 14)
  await d.close()
  console.log("旅程出发、跨章滑动、教学实走、印章、重进定位、慢慢烤与保护旧局通过")
}
async function extraTime() {
  const p = await page(375, 667)
  await load(p)
  await select(p, 1)
  for (let i = 0; i < 19; i++) {
    const { a, b } = await p.evaluate(() => Bakery.turns(Game.state).at(-1))
    await p.locator(pos(a)).press("Enter")
    await p.keyboard.press(b === a + 1 ? "ArrowRight" : "ArrowDown")
    await p.keyboard.press("Enter")
    await ready(p)
    assert.equal((await state(p)).used, i + 1)
  }
  const before = await state(p)
  assert.equal(before.status, "lost")
  await shot(p, "last-step")
  await revisitEnd(p)
  await p.reload()
  await ready(p)
  assert.deepEqual(await state(p), before)
  await p.getByText("继续慢慢烤", { exact: true }).click()
  assert.deepEqual(await state(p), { ...before, slow: true, status: "playing" })
  const { a, b } = await p.evaluate(() =>
    Bakery.turns(Game.state).find((action) => Bakery.play(Game.state, action).g.status === "playing")
  )
  await p.click(pos(a))
  await p.click(pos(b))
  await ready(p)
  assert.equal((await state(p)).used, 20)
  const unhurried = await state(p)
  await p.reload()
  await ready(p)
  await p.getByText("接着烤", { exact: true }).click()
  assert.deepEqual(await state(p), unhurried)
  console.log("步数用尽后保留原盘继续，键盘通过")
  await p.close()
}
async function walkthrough() {
  const p = await page(1366, 768)
  await load(p)
  await shot(p, "first")
  await p.click("#levels")
  await shot(p, "orders")
  await p.click("#close")
  await p.click("#help")
  await shot(p, "help")
  await p.click("#close")
  await p.click("#cook")
  assert.equal(await p.locator("textarea").count(), 0)
  await p.click("#close")
  await p.click(pos(0))
  await p.click(pos(1))
  assert.equal((await state(p)).used, 0)
  await p.click("#fold")
  await p.click("#foldX")
  await ready(p)
  assert.equal((await state(p)).fold, 0)
  await p.click("#pin")
  await p.click(pos(9))
  await ready(p)
  assert.equal((await state(p)).pin, 0)
  assert.equal((await state(p)).used, 0)
  await p.click("#reset")
  await p.locator(".action").click()
  for (let idx = 0; idx < 6; idx++) {
    let g = await state(p)
    assert.equal(g.level, idx)
    assert.equal(await p.locator(".cell").count(), g.tiles.filter((v) => v >= 0).length)
    await shot(p, "level-" + (idx + 1))
    while (g.status === "playing") {
      await p.click("#hint")
      assert.ok(await p.locator(".cell.guide").count())
      assert.equal(await p.locator(".cell.marked").count(), 0)
      if (!idx && g.used === 1) await shot(p, "hint-area")
      await p.click("#hint")
      assert.equal(await p.locator(".direction").count(), 1)
      if (!idx && g.used === 1) await shot(p, "hint-direction")
      const targets = await p.locator(".cell.marked").evaluateAll((nodes) => nodes.map((b) => b.dataset.pos))
      assert.equal(targets.length, 2)
      for (const i of targets) await p.click(pos(i))
      await ready(p)
      const after = await state(p)
      assert.equal(after.used, g.used + 1)
      g = after
      if (!idx && g.used === 1) await shot(p, "jam")
    }
    assert.equal(g.status, "won", "未完成第 " + (idx + 1) + " 关")
    console.log("交单", idx + 1, g.used, g.got[10])
    if (idx < 5) await p.getByText("下一关", { exact: true }).click()
  }
  await shot(p, "ending")
  await revisitEnd(p)
  await p.getByText("双子早餐会", { exact: true }).click()
  await ready(p)
  assert.equal((await state(p)).level, 14)
  await select(p, 5)
  await p.reload()
  await ready(p)
  assert.equal((await state(p)).level, 5)
  await p.click("#levels")
  assert.ok(await p.locator(".gold").count() >= 6)
  await p.locator('input[type="checkbox"]').check()
  await p.locator(".card").first().click()
  assert.ok((await state(p)).slow)
  await p.click("#sound")
  assert.equal(await p.getAttribute("#sound", "aria-label"), "开启声音")
  await p.close()
}
async function guidance() {
  const p = await page(1366, 768)
  await load(p)
  const coach = p.locator("#coach")
  const read = async (i) => {
    await p.hover(pos(i))
    await p.waitForSelector(pos(i) + '[aria-describedby="coach"]')
    return coach.innerText()
  }
  assert.equal(await p.locator(".cell[title]").count(), 0)
  const start = await state(p)
  await p.click("#hint")
  assert.match(await read(24), /草莓/)
  assert.match(await coach.innerText(), /横排三消/)
  await p.mouse.move(1, 1)
  assert.equal(await coach.isVisible(), false)
  assert.deepEqual(await state(p), start)
  await p.click(pos(0))
  assert.match(await read(1), /无效交换/)
  await p.click(pos(0))
  await p.click(pos(31))
  assert.match(await read(24), /铺果酱/)
  await p.click(pos(24))
  await ready(p)
  const jam = await state(p)
  await p.click("#hint")
  assert.match(await read(24), /复烤交点/)
  assert.doesNotMatch(await coach.innerText(), /右边|向左/)
  await p.click("#hint")
  assert.match(await read(24), /右边的牛奶/)
  await shot(p, "coach-rebake")
  await p.keyboard.press("Escape")
  assert.equal(await coach.isVisible(), false)
  assert.equal(await p.locator(".marked").count(), 2)
  await p.locator(pos(24)).press("ArrowRight")
  await p.waitForSelector(pos(25) + '[aria-describedby="coach"]')
  assert.match(await coach.innerText(), /向左滑/)
  await p.click("#fold")
  await p.hover("#foldX")
  assert.match(await read(23), /对折搭档/)
  await p.click("#cancelFold")
  await p.click("#pin")
  assert.match(await read(24), /夹心包 × 1/)
  await p.click("#pin")
  assert.deepEqual(await state(p), jam)
  await p.click("#help")
  assert.equal(await coach.isVisible(), false)
  assert.equal(await p.locator(".rule .pattern").count(), 5)
  await p.click("#close")
  await p.keyboard.press("Tab")
  for (const [width, height] of [[320, 480], [390, 844], [568, 320], [768, 1024], [1366, 768]]) {
    await p.setViewportSize({ width, height })
    const issues = await p.evaluate(() => {
      document.activeElement.blur()
      const card = document.querySelector("#coach"), list = []
      for (const cell of document.querySelectorAll(".grid button")) {
        cell.focus()
        const r = card.getBoundingClientRect(), b = cell.getBoundingClientRect()
        if (card.hidden || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight ||
          Array.from(card.children).some((n) => n.scrollWidth > n.clientWidth + 1) ||
          (r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top)) list.push({ pos: cell.dataset.pos, hidden: card.hidden, card: r.toJSON(), tile: b.toJSON() })
      }
      return list
    })
    assert.deepEqual(issues, [], "小抄未遮挡目标格 " + width + "×" + height)
  }
  assert.deepEqual(await state(p), jam)
  await p.close()
  console.log("悬停、键盘、两段提示、相邻交换、工具与五种尺寸逐格定位通过")
}
async function trials() {
  const p = await page(390, 844, { reducedMotion: "no-preference" })
  await load(p)
  const lesson = p.locator('#sheet[open][data-kind="lesson"]')
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem("moon-match.v7")).book)
  const discover = async () => {
    await p.click(pos(17))
    await p.click(pos(24))
    await stable(p)
  }
  await discover()
  assert.equal(await lesson.getAttribute("data-lesson"), "6")
  const after = await state(p)
  assert.deepEqual((await save()).seen, ["6"])
  await p.getByText("再演一次", { exact: true }).click()
  assert.equal(await p.locator(".demo .lit").count(), 4)
  await p.waitForFunction(() => document.querySelectorAll(".demo .lit").length === 7)
  await shot(p, "first-roller")
  assert.deepEqual(await state(p), after)
  await p.keyboard.press("Escape")
  await p.emulateMedia({ reducedMotion: "reduce" })
  await p.reload()
  await ready(p)
  await p.getByText("接着烤", { exact: true }).click()
  assert.deepEqual(await state(p), after)
  await select(p, 0)
  await discover()
  assert.equal(await lesson.count(), 0)
  assert.deepEqual(await state(p), after)
  await p.click("#help")
  const toggle = p.locator(".guidebook input")
  await toggle.uncheck()
  await p.click('[data-example="9"]')
  assert.equal(await p.getAttribute("#sheet", "data-kind"), "replay")
  await p.getByText("看第二步", { exact: true }).click()
  assert.equal(await p.locator(".demo .lit").count(), 4)
  await p.click("#content .action")
  assert.deepEqual(await state(p), after)
  assert.deepEqual((await save()).seen, ["6"])
  await p.click("#close")
  await select(p, 0)
  for (const [a, b] of [[31, 24], [25, 24]]) {
    await p.click(pos(a))
    await p.click(pos(b))
    await stable(p)
  }
  assert.equal((await state(p)).got[10], 1)
  assert.equal(await lesson.count(), 0)
  await p.click("#help")
  assert.equal(await toggle.isChecked(), false)
  await toggle.check()
  await p.click("#close")
  await p.click("#levels")
  await p.click('[data-first="6"]')
  await p.click('[data-level="6"]')
  for (const idx of [6, 7, 8]) {
    await stable(p)
    assert.equal(await lesson.getAttribute("data-lesson"), ["sugar", "flour", "layers"][idx - 6])
    await ready(p)
    let g = await state(p)
    assert.equal(g.level, idx)
    const at = g.cover.findIndex(Boolean)
    await p.click(pos(at), { force: true })
    await p.waitForSelector("#coach")
    assert.match(await p.innerText("#coach"), [/糖丝/, /面粉霜/, /双层覆盖/][idx - 6])
    assert.ok(await p.locator(".cell.contact").count())
    assert.equal(await p.locator(".cell.selected").count(), 0)
    assert.deepEqual(await state(p), g)
    while (g.status === "playing") {
      const pair = await p.evaluate(() => {
        const hint = document.querySelector("#hint")
        hint.click()
        hint.click()
        const marked = [...document.querySelectorAll(".cell.marked")]
        const indices = marked.map((el) => +el.dataset.pos)
        marked.forEach((el) => el.click())
        return indices
      })
      assert.equal(pair.length, 2)
      assert.ok(pair.every((i) => !g.cover[i]))
      await ready(p)
      const next = await state(p)
      assert.equal(next.used, g.used + 1)
      const visible = await p.locator(".grid [data-cover]").evaluateAll((nodes) =>
        nodes.map((node) => [+node.dataset.pos, +node.dataset.cover, node.querySelectorAll(".shell").length]))
      assert.deepEqual(visible, next.cover.flatMap((d, i) => d ? [[i, d, d === 3 ? 2 : 1]] : []))
      if (idx === 8 && !g.used) {
        assert.equal(next.cover[11], 1)
        await p.reload()
        await ready(p)
        await p.getByText("接着烤", { exact: true }).click()
        assert.deepEqual(await state(p), next)
        assert.equal(await p.getAttribute(pos(11), "data-cover"), "1")
      }
      g = next
    }
    assert.equal(g.status, "won")
    assert.equal(await p.getAttribute("#sheet", "data-kind"), "result")
    console.log("试烤交单", idx - 5, g.used)
    if (idx < 8) await p.getByText("下一关", { exact: true }).click()
  }
  await p.getByText("查看关卡", { exact: true }).click()
  assert.equal(await p.locator(".card").count(), 3)
  assert.ok((await save()).stars.slice(6, 9).every(Boolean))
  await p.close()
  console.log("首次与重播、教学开关、试烤通关和双层拆解后续玩通过")
}
async function workshopMotion() {
  const p = await page(1180, 788, { reducedMotion: "no-preference" })
  await load(p)
  await select(p, 24)
  const { oven } = await state(p)
  await p.hover(pos(oven.at))
  await p.waitForSelector("#coach")
  assert.match(await p.innerText("#coach"), /牛角包/)
  await p.focus(pos(67))
  await p.keyboard.press("ArrowUp")
  assert.equal(await p.evaluate(() => document.activeElement.dataset.pos), "58")
  await p.click("#fold")
  await p.click("#foldX")
  await ready(p)
  assert.equal((await state(p)).used, 0)
  assert.equal(await p.locator(".flap").count(), 0)
  await select(p, 24)
  for (let step = 1; step <= 8; step++) {
    await p.evaluate(() => {
      const g = Game.state
      const h = Bakery.turns(g).find((move) => !Bakery.play(g, move).g.got[Bakery.CROISSANT])
      document.querySelector('[data-pos="' + h.a + '"]').click()
      document.querySelector('[data-pos="' + h.b + '"]').click()
    })
    if (step === 8) await p.waitForSelector(".smoke")
    await ready(p)
  }
  const burnt = await state(p)
  assert.equal(burnt.oven.burnt, 1)
  assert.equal(burnt.status, "playing")
  await select(p, 25)
  for (let step = 0; step < 4; step++) {
    const h = await p.evaluate(() => Bakery.hint(Game.state))
    await p.click(pos(h.a))
    await p.click(pos(h.b))
    await ready(p)
  }
  await p.mouse.move(1, 1)
  await shot(p, "workshop-morning")
  await p.close()
}
async function workshop() {
  const p = await page(390, 844, { hasTouch: true })
  await load(p, standalone)
  await p.tap("#levels")
  await p.tap('[data-first="20"]')
  await shot(p, "workshop-menu")
  await p.getByRole("button", { name: "9×9", exact: true }).tap()
  assert.deepEqual(await p.locator(".card").evaluateAll((list) => list.map((item) => +item.dataset.level)), [23, 24, 25])
  await p.getByRole("button", { name: "全部", exact: true }).tap()
  await p.tap('[data-level="20"]')
  await p.waitForSelector('#sheet[open][data-lesson="cream"]')
  await ready(p)
  for (let index = 20; index < 26; index++) {
    let g = await state(p)
    assert.equal(g.level, index)
    const n = index < 23 ? 7 : 9
    assert.equal(g.tiles.length, n * n)
    await shot(p, "workshop-" + (index - 7))
    if (index === 22) {
      await p.tap(pos(g.tiles.indexOf(31)))
      assert.match(await p.innerText("#coach"), /篮子/)
      assert.deepEqual(await state(p), g)
    }
    if (index === 24) {
      assert.equal(await p.innerText(".grid .timer b"), "8")
      await p.tap("#pin")
      await p.tap(pos(g.oven.at))
      await ready(p)
      assert.equal((await state(p)).got[33], 1)
      await select(p, 24)
    }
    if (index === 25) {
      await p.setViewportSize({ width: 1280, height: 800 })
      await shot(p, "workshop-desktop")
    }
    while (g.status === "playing") {
      const expected = await p.evaluate(() => {
        const h = Bakery.hint(Game.state)
        const next = Bakery.play(Game.state, h).g
        document.querySelector("#hint").click()
        document.querySelector("#hint").click()
        document.querySelector('[data-pos="' + h.a + '"]').click()
        document.querySelector('[data-pos="' + h.b + '"]').click()
        return next
      })
      await ready(p)
      g = await state(p)
      assert.deepEqual(g, expected)
      const dom = await p.evaluate(() => {
        const nodes = Array.from(document.querySelectorAll(".grid .cell"))
        return nodes.every((item) => {
          const i = +item.dataset.pos
          const g = Game.state
          return +item.dataset.type === g.tiles[i] && +(item.dataset.cover || 0) === g.cover[i]
        }) && document.querySelectorAll(".grid .rail").length === Number(!!Bakery.levels[Game.state.level].belt)
      })
      assert.ok(dom)
      assert.equal(await p.locator(".grid .timer").count(), Number(g.oven?.at >= 0))
      if (g.oven?.at >= 0) assert.equal(await p.innerText(pos(g.oven.at) + " .timer b"), String(g.oven.left))
      if (index === 25 && g.used === 5) {
        await p.reload()
        await stable(p)
        await p.getByText("接着烤", { exact: true }).click()
        await ready(p)
        assert.deepEqual(await state(p), g)
      }
    }
    assert.equal(g.status, "won")
    assert.equal(g.oven?.burnt ?? 0, 0)
    console.log("回转烘焙坊", index - 7, g.used, "步", g.got[31], "蛋", g.got[33], "牛角包")
    if (index < 25) {
      await p.getByText("下一关", { exact: true }).tap()
      await ready(p)
    }
  }
  await p.getByText("查看关卡", { exact: true }).click()
  await p.click("#practice")
  await p.selectOption('[name="size"]', "9")
  await p.getByText("本地练习", { exact: true }).click()
  assert.match(await p.innerText("#content"), /9×9/)
  await p.getByText("开始练习", { exact: true }).click()
  await ready(p)
  assert.equal((await state(p)).tiles.length, 81)
  await p.close()
}
async function breakfast() {
  const p = await page(390, 844, { reducedMotion: "no-preference" })
  await load(p, standalone)
  await p.click("#levels")
  await p.click('[data-first="14"]')
  await shot(p, "breakfast-menu")
  assert.equal(await p.locator(".card").count(), 6)
  await p.click('[data-level="14"]')
  await p.waitForSelector('#sheet[open][data-lesson="moon"]')
  await shot(p, "breakfast-intro")
  await ready(p)
  await p.mouse.move(1, 1)
  const count = (name) => p.locator('.grid .stamp[data-state="' + name + '"]').count()
  assert.equal(await count("waiting"), 2)
  await shot(p, "breakfast-7")
  await p.click("#hint")
  await p.hover(pos(23))
  await p.waitForSelector("#coach")
  assert.match(await p.innerText("#coach"), /月印铺酱/)
  await p.click(pos(26))
  await p.click(pos(25))
  await ready(p)
  const jam = await state(p)
  assert.equal(await count("ready"), 2)
  await p.mouse.move(1, 1)
  await shot(p, "breakfast-jam")
  await p.reload()
  await ready(p)
  await p.getByText("接着烤", { exact: true }).click()
  assert.deepEqual(await state(p), jam)
  assert.equal(await count("ready"), 2)
  await p.click("#hint")
  await p.hover(pos(23))
  await p.waitForSelector("#coach")
  assert.match(await p.innerText("#coach"), /点亮 2 枚/)
  await shot(p, "breakfast-rebake")
  await p.click("#fold")
  assert.match(await p.innerText("#foldX"), /亮2印/)
  await p.click("#foldX")
  await p.waitForSelector(".moon-link")
  await ready(p)
  assert.equal(await count("lit"), 2)
  assert.equal((await state(p)).steps, 20)
  await p.emulateMedia({ reducedMotion: "reduce" })
  await p.reload()
  await ready(p)
  await p.getByText("接着烤", { exact: true }).click()
  assert.equal(await count("lit"), 2)
  await p.click("#levels")
  await p.click('[data-level="14"]')
  await stable(p)
  assert.equal(await p.locator("#sheet[open]").count(), 0)
  for (let idx = 14; idx < 20; idx++) {
    let g = await state(p)
    assert.equal(g.level, idx)
    assert.match(await p.innerText("#levelName"), new RegExp("^" + (idx - 7) + " ·"))
    if (idx > 14) await shot(p, "breakfast-" + (idx - 7))
    const total = idx >= 18 ? 4 : 2
    assert.equal(await count("waiting"), total)
    while (g.status === "playing") {
      const expected = await p.evaluate(() => {
        const h = Bakery.hint(Game.state)
        const next = Bakery.play(Game.state, h).g
        document.querySelector("#hint").click()
        if (Game.state.level === 16 && Game.state.used === 1 && !document.querySelector("#pin.guide")) throw Error("漏掉擀一行")
        if (Game.state.level === 18 && Game.state.used === 5 && !document.querySelector("#tip").textContent.includes("上下折叠")) throw Error("漏掉上下折叠")
        document.querySelector("#hint").click()
        if (document.querySelector(".dock .guide")) throw Error("切换为交换提示后仍高亮工具")
        document.querySelector('[data-pos="' + h.a + '"]').click()
        document.querySelector('[data-pos="' + h.b + '"]').click()
        return next
      })
      await ready(p)
      g = await state(p)
      assert.deepEqual(g, expected)
      assert.equal(await count("lit"), g.lit.length)
      assert.equal(await p.innerText("#goal29 b"), String(total - g.lit.length || "✓"))
      if (idx === 14 && g.used === 2) {
        assert.equal(g.fold, 1)
        assert.ok(g.tiles.includes(11))
      }
    }
    assert.equal(g.status, "won")
    console.log("双子早餐会", idx - 7, g.used, g.lit.length)
    if (idx < 19) {
      await p.getByText("下一关", { exact: true }).click()
      await ready(p)
    }
  }
  await shot(p, "breakfast-end")
  await p.getByText("查看关卡", { exact: true }).click()
  assert.ok((await p.locator(".gold").count()) >= 6)
  await p.click('[data-first="0"]')
  await p.click('[data-level="0"]')
  await ready(p)
  assert.equal(await p.locator(".grid .stamp").count(), 0)
  assert.equal((await state(p)).level, 0)
  await p.close()
}
async function midnight() {
  const p = await page(390, 844)
  await load(p)
  for (let idx = 9; idx < 14; idx++) {
    if (idx === 9) await select(p, idx)
    else {
      await p.getByText("下一关", { exact: true }).click()
      await ready(p)
    }
    let g = await state(p)
    assert.equal(g.level, idx)
    await p.mouse.move(0, 0)
    await shot(p, "midnight-" + idx)
    if (idx === 11) {
      await p.click(pos(17), { force: true })
      await p.waitForSelector("#coach")
      assert.equal(await p.innerText(".cookie-box b"), "还差 3 次")
      assert.equal(await p.locator(".cell.contact").count(), 10)
      assert.match(await p.innerText("#coach"), /神秘礼盒/)
      assert.equal(await p.locator('.grid [data-cover="6"] canvas:visible').count(), 0)
      assert.ok((await p.getAttribute(pos(17), "aria-label")).startsWith("3行4列 曲奇盒"))
      await shot(p, "midnight-tin")
    }
    while (g.status === "playing") {
      const expected = await p.evaluate(() => {
        const h = Bakery.hint(Game.state)
        const result = Bakery.play(Game.state, h).g
        document.querySelector("#hint").click()
        document.querySelector("#hint").click()
        document.querySelector('[data-pos="' + h.a + '"]').click()
        document.querySelector('[data-pos="' + h.b + '"]').click()
        return result
      })
      await ready(p)
      assert.equal(expected.used, g.used + 1)
      g = await state(p)
      assert.deepEqual(g, expected)
      const covers = await p.locator(".grid [data-cover]").evaluateAll((nodes) =>
        nodes.map((n) => [+n.dataset.pos, +n.dataset.cover]))
      assert.deepEqual(covers, g.cover.flatMap((d, i) => d ? [[i, d]] : []))
      if (idx === 11) {
        assert.equal(await p.locator(".grid .cookie-box").count(), g.got[23] < 3 ? 1 : 0)
        if (g.used === 1) {
          assert.equal(await p.innerText(".cookie-box b"), "还差 2 次")
          await shot(p, "midnight-drop-11")
          await p.reload()
          await ready(p)
          await p.getByText("接着烤", { exact: true }).click()
          assert.deepEqual(await state(p), g)
          assert.equal(await p.innerText(".cookie-box b"), "还差 2 次")
        }
      }
      if (idx === 12) {
        const remaining = g.cover.filter((d) => d === 7).length
        assert.equal(await p.innerText("#goal24 b"), String(remaining || "✓"))
      }
    }
    assert.equal(g.status, "won")
    console.log("深夜特训", idx - 8, g.used)
  }
  await p.close()
}
async function lucky() {
  const p = await page(390, 844)
  await p.addInitScript(() => {
    window.tones = []
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      window.tones.push(this.type)
      return start.apply(this, args)
    }
    window.effects = []
    new MutationObserver((events) => {
      for (const event of events) for (const node of event.addedNodes) {
        if (node.className) window.effects.push(node.className)
      }
    }).observe(document, { childList: true, subtree: true })
  })
  await load(p)
  for (const [idx, id] of [[9, 27], [10, 26], [11, 25], [12, 28]]) {
    await select(p, idx)
    const h = await p.evaluate(() => Bakery.hint(Game.state))
    await p.click(pos(h.a))
    await p.click(pos(h.b))
    await stable(p)
    assert.equal(await p.getAttribute("#sheet", "data-lesson"), String(id))
    await ready(p)
    const g = await state(p)
    const i = g.tiles.indexOf(id)
    assert.ok(i >= 0)
    await p.emulateMedia({ reducedMotion: "no-preference" })
    await p.evaluate(() => {
      window.tones.length = 0
      window.effects.length = 0
    })
    await p.click(pos(i))
    if (id !== 26) await p.click(pos(id === 25 ? i - 1 : i))
    await ready(p)
    const played = await p.evaluate(() => ({ sounds: window.tones, effects: window.effects }))
    assert.equal((await state(p)).used, g.used + 1)
    assert.ok(played.sounds.length > 3)
    if (id === 26) {
      assert.ok(played.effects.includes("kernel"))
      assert.ok(played.effects.includes("shard"))
      assert.ok(played.sounds.includes("sawtooth"))
    } else if (id === 25) assert.ok(played.effects.includes("moonray"))
    else assert.ok(played.effects.includes("cell"))
    await p.emulateMedia({ reducedMotion: "reduce" })
  }
  await select(p, 12)
  await p.click("#sound")
  await p.evaluate(() => { window.tones.length = 0 })
  await p.click(pos(1))
  await p.click(pos(2))
  await ready(p)
  assert.equal(await p.locator('.grid [data-cover="7"]').count(), 5)
  assert.equal(await p.evaluate(() => window.tones.length), 0)
  console.log("四种掉落、单击爆米花、碎冰、月光射线、滚刀、静音与面团发酵通过")
  await p.close()
}
async function mobile() {
  const p = await page(390, 844, { hasTouch: true, isMobile: true, reducedMotion: "no-preference" })
  await load(p)
  const cdp = await p.context().newCDPSession(p)
  async function swipe(a, b) {
    const center = async (i) => {
      const r = await p.locator(pos(i)).boundingBox()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }
    const [from, to] = await Promise.all([center(a), center(b)])
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] })
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [to] })
    await p.waitForTimeout(100)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
    await ready(p)
  }
  const hold = async (i) => {
    const r = await p.locator(pos(i)).boundingBox()
    const point = { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] })
    await p.waitForSelector(pos(i) + '[aria-describedby="coach"]')
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
    await p.waitForSelector("#coach")
  }
  const unchanged = await state(p)
  await hold(31)
  assert.deepEqual(await state(p), unchanged)
  assert.equal(await p.locator(".cell.selected").count(), 0)
  await p.tap("#pin")
  await hold(24)
  await p.tap("#coach")
  assert.equal(await p.locator("#coach").isVisible(), false)
  assert.deepEqual(await state(p), unchanged)
  await p.tap("#pin")
  await swipe(31, 24)
  await p.waitForFunction(() => Game.state.used === 1 && !Game.busy)
  await shot(p, "mobile-jam")
  await p.tap("#hint")
  await hold(24)
  assert.match(await p.innerText("#coach"), /复烤交点/)
  await shot(p, "coach-touch")
  await swipe(25, 24)
  await p.waitForFunction(() => Game.state.got[10] === 1 && !Game.busy)
  await ready(p)
  await shot(p, "mobile-rebake")
  await p.waitForTimeout(350)
  await p.tap("#fold")
  await p.tap("#foldX")
  await ready(p)
  assert.equal((await state(p)).fold, 0)
  await p.tap("#pin")
  await p.tap(pos(32))
  await ready(p)
  assert.equal((await state(p)).pin, 0)
  await select(p, 2)
  await shot(p, "mobile-heart")
  await p.tap("#cook")
  await p.locator(".recipe").nth(2).tap()
  assert.equal((await state(p)).recipe.effect, "twins")
  await p.reload()
  await ready(p)
  assert.equal((await state(p)).recipe.effect, "twins")
  await select(p, 8)
  const covered = await state(p)
  await hold(9)
  assert.match(await p.innerText("#coach"), /双层覆盖/)
  await swipe(9, 10)
  await swipe(10, 9)
  assert.deepEqual(await state(p), covered)
  await p.tap("#pin")
  await p.tap(pos(9), { force: true })
  assert.deepEqual(await state(p), covered)
  await p.tap("#pin")
  await swipe(19, 26)
  assert.equal((await state(p)).cover[11], 1)
  assert.equal(await p.locator(pos(11) + " .shell").count(), 1)
  await p.close()
}
async function responsive() {
  const p = await page(320, 568)
  await load(p, standalone)
  assert.ok(
    await p.evaluate(async () => {
      const img = document.querySelector(".back img")
      const icon = new Image()
      icon.src = document.querySelector('link[rel="icon"]').href
      await icon.decode()
      return img && img.naturalWidth > 1000 && /^data:image\/(?:png|webp);/.test(img.src) &&
        icon.src.startsWith("data:image/png;") && icon.naturalWidth === 256 && icon.naturalHeight === 256
    }),
  )
  await select(p, 5)
  const sizes = [
    [320, 480],
    [320, 568],
    [375, 667],
    [390, 844],
    [412, 915],
    [540, 720],
    [600, 570],
    [620, 510],
    [667, 375],
    [568, 320],
    [740, 360],
    [844, 390],
    [896, 414],
    [960, 540],
    [1024, 600],
    [1024, 768],
    [1180, 820],
    [1140, 720],
    [1200, 700],
    [1280, 800],
    [1440, 900],
    [1536, 864],
    [1024, 1024],
    [1280, 900],
    [1920, 1080],
    [1200, 960],
    [768, 1024],
    [1080, 1800],
    [480, 560],
    [1024, 810],
  ]
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    const issues = await p.evaluate(() => {
      const out = []
      const title = document.querySelector("h1").getBoundingClientRect()
      const moves = document.querySelector(".moves").getBoundingClientRect()
      if (title.bottom > moves.top && title.right > moves.left) out.push("title")
      for (const sel of [".logo", ".order", ".dock", "#tip", ".tray", ".mascot", "#tally", "header"]) {
        const r = document.querySelector(sel).getBoundingClientRect()
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(sel)
      }
      for (const cell of document.querySelectorAll(".grid button")) {
        const r = cell.getBoundingClientRect()
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        if (!cell.contains(top)) out.push(cell.dataset.pos)
      }
      return out
    })
    assert.deepEqual(issues, [], width + "×" + height)
    if ([320, 390, 844, 1024].includes(width)) await shot(p, "board-" + width + "x" + height)
  }
  await p.click("#hint")
  await p.click("#hint")
  for (const i of await p.locator(".marked").evaluateAll((nodes) => nodes.map((n) => n.dataset.pos))) {
    await p.click(pos(i))
  }
  assert.equal((await state(p)).used, 1)
  console.log("单文件离线版", sizes.length, "种视口")
  await p.close()
}
async function continuation() {
  const p = await page(390, 844, { reducedMotion: "no-preference" })
  await load(p, standalone)
  await p.evaluate(() => {
    const custom = { flavor: 0, effect: "twins", name: "星夜双子" }
    const legacy = { level: 0, stars: [2, 0, 1, 0, 0, 0], sound: false, slow: false, custom, recipe: custom }
    localStorage.setItem("moon-match.v1", JSON.stringify(legacy))
  })
  await p.reload()
  await ready(p)
  await p.click('#sheet[data-kind=journey] #close')
  assert.equal((await state(p)).recipe.name, "星夜双子")
  assert.equal(await p.getAttribute("#sound", "aria-label"), "开启声音")
  const next = await p.evaluate(() => {
    const one = Bakery.play(Game.state, { a: 31, b: 24 }).g
    const two = Bakery.play(one, { a: 25, b: 24 }).g
    document.querySelector('[data-pos="31"]').click()
    document.querySelector('[data-pos="24"]').click()
    return { one, two, busy: Game.busy }
  })
  assert.ok(next.busy)
  await p.reload()
  await ready(p)
  assert.deepEqual(await state(p), next.one)
  assert.equal(await p.locator(".sauce").count(), 3)
  await shot(p, "resume")
  await p.getByText("接着烤", { exact: true }).click()
  await p.click("#hint")
  assert.equal(await p.locator(".cell.guide").getAttribute("data-pos"), "24")
  await shot(p, "mobile-guidance")
  await p.click("#hint")
  await p.click(pos(25))
  await Promise.all([p.waitForFunction(() => !!document.querySelector(".sandwich")), p.click(pos(24))])
  await ready(p)
  assert.deepEqual(await state(p), next.two)
  assert.equal(next.two.got[10], 2)
  await p.click("#fold")
  await p.click("#foldX")
  await ready(p)
  await p.click("#pin")
  await p.click(pos(24))
  await ready(p)
  const done = await state(p)
  assert.equal(done.fold + done.pin, 0)
  await p.reload()
  await ready(p)
  assert.deepEqual(await state(p), done)
  await p.getByText("重新开炉", { exact: true }).click()
  await p.getByRole("button", { name: "重新开始", exact: true }).last().click()
  assert.equal((await state(p)).used, 0)
  await p.click("#levels")
  assert.equal(await p.locator(".gold").count(), 3)
  await p.evaluate(() => localStorage.setItem("moon-match.v7", "unreadable"))
  await p.reload()
  await ready(p)
  assert.match(await p.innerText("#saveWarning"), /保留原记录/)
  await p.click("#sound")
  assert.equal(await p.evaluate(() => localStorage.getItem("moon-match.v7")), "unreadable")
  console.log("旧档、动画中刷新、续烤双份、工具、重开和损坏存档通过")
  await p.close()
}
async function practice() {
  const p = await page(390, 844, { hasTouch: true })
  const save = () => p.evaluate(() => localStorage.getItem("moon-match.v7"))
  const tap = (text) => p.getByText(text, { exact: true }).tap()
  const move = async (a, b) => {
    await p.tap(pos(a))
    await p.tap(pos(b))
    await ready(p)
  }
  await load(p, standalone)
  await select(p, 14)
  await move(26, 25)
  await move(22, 29)
  const orig = await state(p), record = await save()
  await p.tap("#levels")
  await shot(p, "practice-select")
  await p.tap("#practice")
  assert.equal(await p.getByText("请店长出题", { exact: true }).count(), 0)
  await shot(p, "practice-desk")
  await tap("本地练习")
  assert.match(await p.innerText("#content"), /本局第 1 手前/)
  await shot(p, "practice-intro")
  await tap("开始练习")
  await ready(p)
  await p.tap("#hint")
  assert.equal(await p.locator(".marked").count(), 2)
  await shot(p, "practice-hint")
  await move(26, 25)
  await p.tap("#sound")
  await p.tap("#fold")
  await p.tap("#foldX")
  await ready(p)
  assert.equal(await p.getAttribute("#sheet", "data-kind"), "practiceResult")
  assert.equal(await p.locator(".routes details").count(), 3)
  assert.match(await p.innerText(".routes"), /原局走法/)
  await shot(p, "practice-result")
  await tap("再练一次")
  assert.equal(await p.innerText("#moves"), "3")
  await p.tap("#cook")
  await tap("回原局")
  assert.deepEqual(await state(p), orig)
  assert.equal(await save(), record)
  await p.tap("#levels")
  await p.tap("#practice")
  await p.selectOption("[name=goal]", "fold")
  await tap("本地练习")
  await tap("开始练习")
  await move(26, 25)
  await p.tap("#hint")
  await p.hover(pos(23))
  await p.waitForSelector("#coach")
  assert.match(await p.innerText("#coach"), /左右对折/)
  assert.doesNotMatch(await p.innerText("#coach"), /再点提示看交换/)
  await p.tap("#levels")
  await p.tap("#levels")
  await p.tap("#practice")
  await p.selectOption("[name=goal]", "pin")
  await p.selectOption("[name=limit]", "2")
  await p.selectOption("[name=ban]", "power")
  await tap("本地练习")
  await tap("开始练习")
  for (const [width, height] of [[320, 480], [390, 844], [568, 320], [768, 1024], [1366, 768]]) {
    await p.setViewportSize({ width, height })
    assert.deepEqual(await p.evaluate(() => ["#tip", "#levelName", "#goals", ".dock", "#cook"].filter((s) => {
      const el = document.querySelector(s)
      return el.scrollWidth > el.clientWidth + 2
    })), [], width + "x" + height)
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await p.tap("#hint")
  const [a, b] = await p.locator(".marked").evaluateAll((nodes) => nodes.map((n) => +n.dataset.pos))
  await move(a, b)
  await p.tap("#hint")
  assert.equal(await p.locator("#pin.guide").count(), 1)
  const target = await p.locator(".cell.guide").first().getAttribute("data-pos")
  await p.tap("#pin")
  await p.tap(pos(target))
  await ready(p)
  assert.equal(await p.innerText("#heading"), "练习完成！")
  await tap("再练一次")
  await p.tap("#pin")
  await p.tap(pos(23))
  await ready(p)
  await p.evaluate(() => {
    const { a, b } = Bakery.turns(Game.state).find((m) => !Practice.forbidden(Bakery.play(Game.state, m), "power"))
    for (const i of [a, b]) document.querySelector('[data-pos="' + i + '"]').click()
  })
  await ready(p)
  assert.match(await p.innerText("#heading"), /再试/)
  await tap("再练一次")
  await p.reload()
  await ready(p)
  await tap("接着烤")
  assert.deepEqual(await state(p), orig)
  assert.equal(await save(), record)
  await p.close()
  console.log("练习单离线出题、原局对照、工具提示、重试、刷新与五种屏幕通过")
}
async function postcards() {
  const a = await page(390, 844)
  await load(a, standalone)
  await a.click("#levels")
  await shot(a, "post-entry")
  await a.click(".post-link")
  await shot(a, "post-office")
  await a.getByText("写明信片", { exact: true }).click()
  await a.getByText("去练习单挑题", { exact: true }).click()
  await a.getByText("本地练习", { exact: true }).click()
  await a.click(".make-post")
  await a.getByLabel("明信片标题").fill("草莓月夜的小约定")
  await a.getByLabel("明信片留言").fill("第一炉是草莓味的，三手之内能烤出夹心包吗？")
  await shot(a, "post-write")
  const wait = a.waitForEvent("download", { timeout: 8000 })
  await a.getByText("保存原图", { exact: true }).click()
  const file = await wait
  assert.equal(file.suggestedFilename(), "moon-match.png")
  await file.saveAs("test-results/moon-match.png")
  await a.close()
  const b = await page(390, 844)
  await load(b, standalone)
  await select(b, 3)
  const orig = await state(b)
  await b.click("#levels")
  await b.click(".post-link")
  const input = b.getByLabel("明信片文件")
  await input.setInputFiles({ name: "bad.png", mimeType: "image/png", buffer: Buffer.from("not a picture") })
  await b.getByText(/请选择月光邮局/).waitFor()
  await input.setInputFiles("test-results/moon-match.png")
  await b.getByText(/第一炉是草莓味/).waitFor()
  await shot(b, "post-front")
  for (const [width, height] of [[320, 480], [568, 320], [390, 844]]) {
    await b.setViewportSize({ width, height })
    assert.ok(await b.evaluate(() => {
      const sheet = document.querySelector("#sheet")
      return sheet.scrollWidth <= sheet.clientWidth + 1
    }))
  }
  await b.getByText("翻到背面").click()
  assert.equal(await b.locator(".post-back details[open]").count(), 0)
  await shot(b, "post-back")
  await b.locator(".post-back summary").click()
  assert.ok(await b.locator(".post-back li").count() >= 2)
  await b.getByText("收藏这题").click({ clickCount: 2 })
  const data = () => b.evaluate(() => JSON.parse(localStorage.getItem("moon-match.v7")).book)
  const before = await data()
  assert.equal(before.cards.length, 1)
  const [card] = before.cards
  assert.equal(card.title, "草莓月夜的小约定")
  await b.getByText("开始挑战").click()
  await ready(b)
  assert.deepEqual(await state(b), card.start)
  for (const move of card.paths[0]) {
    if (move.tool === "pin") {
      await b.click("#pin")
      await b.click(pos(move.a))
    } else if (move.tool) {
      await b.click("#fold")
      await b.click("#fold" + move.tool.toUpperCase())
    } else {
      await b.click(pos(move.a))
      if (move.a !== move.b) await b.click(pos(move.b))
    }
    await ready(b)
  }
  await b.getByText("练习完成！", { exact: true }).waitFor()
  await b.getByText("回原局", { exact: true }).click()
  assert.deepEqual(await state(b), orig)
  assert.deepEqual(await data(), before)
  await b.close()
  console.log("离线原图导出、跨浏览器导入验解、收藏、实走通关和原局恢复通过")
}
const expires = Math.floor(Date.now() / 1000) + 900
function browserSession(user) {
  const data = { sub: user, exp: expires, appid: "moon-match.lurenpluto.bns.did" }
  return "test-session." + Buffer.from(JSON.stringify(data)).toString("base64url") + ".fixture"
}
function testBucket(festivals = false) {
  const docs = new Map()
  return async function serve(route, user) {
    const req = route.request()
    const id = "user/moon-match.lurenpluto.bns.did/" + user + "/saves"
    const path = new URL(req.url()).pathname
    const key = festivals && /\/journeys\/(christmas|spring)-v1\.json$/.test(path) ? path.slice(path.lastIndexOf("/journeys/") + 1) : "profile.json"
    if (path !== "/bucket/v1/" + id + "/" + key) errors.push("unexpected save path " + path)
    const headers = req.headers()
    if (headers.authorization !== "Bearer " + browserSession(user)) errors.push("missing bucket session")
    const head = docs.get(path)
    if (req.method() === "GET") {
      if (!head) return route.fulfill({ status: 404, json: { error: "no_such_key" } })
      return route.fulfill({ headers: { "x-bucky-version": String(head.version) }, json: head.doc })
    }
    if (req.method() !== "PUT" || !user) errors.push("unexpected save write")
    if (head ? +headers["x-bucky-if-version"] !== head.version : headers["if-none-match"] !== "*") {
      return route.fulfill({ status: 412, json: { error: "precondition_failed" } })
    }
    const version = (head?.version ?? 0) + 1
    if (req.postData().includes("test-session")) errors.push("session copied into save")
    docs.set(path, { version, doc: req.postDataJSON() })
    return route.fulfill({ json: { version, bucket_id: id, key, obj_id: "test-object-" + version } })
  }
}
async function onlinePost() {
  const { withStorage } = await import(new URL("../scripts/storage-probe.mjs", import.meta.url))
  await withStorage(async ({ session, endpoint }) => {
    async function player(user) {
      const token = session(user)
      const saves = testBucket()
      return zonePage(390, user, async (route) => {
        const request = route.request(), url = new URL(request.url())
        if (url.pathname.endsWith("/saves/profile.json")) return saves(route, user)
        const rpc = url.pathname.startsWith("/kapi/")
        const path = rpc ? "/kapi/nfs-server" : url.pathname
        if (rpc && !/^\/kapi\/nfs-server\/?$/.test(url.pathname)) errors.push("unexpected RPC " + url.pathname)
        const headers = { ...request.headers() }
        let postData = request.postDataBuffer()
        if (rpc) {
          const body = request.postDataJSON()
          assert.equal(body.sys[1], browserSession(user))
          body.sys[1] = token
          postData = Buffer.from(JSON.stringify(body))
        } else {
          assert.equal(headers.authorization, "Bearer " + browserSession(user))
          headers.authorization = "Bearer " + token
        }
        delete headers["content-length"]
        const result = await route.fetch({ url: endpoint + path + url.search, headers, postData })
        await route.fulfill({ response: result })
      })
    }
    const a = await player("alice"), b = await player("bob"), c = await player("carol")
    const click = (p, label) => p.getByText(label, { exact: true }).click()
    await a.click("#levels")
    await a.click("#practice")
    await click(a, "本地练习")
    await click(a, "做成明信片")
    await a.getByLabel("明信片标题").fill("给小熊的一封信")
    await a.getByLabel("明信片留言").fill("今晚也有面包吃")
    await click(a, "定向寄送")
    await a.getByLabel("收件人的用户 ID").fill("alice")
    await click(a, "核对收件人")
    await a.getByText(/另一位用户/).waitFor()
    await a.getByLabel("收件人的用户 ID").fill("bob")
    await click(a, "核对收件人")
    await shot(a, "post-confirm")
    await click(a, "确认寄出")
    await click(a, "查看寄件箱")
    await a.getByText("给小熊的一封信").waitFor()
    for (const p of [b, c]) {
      await p.click("#levels")
      await p.click(".post-link")
      await click(p, "收件箱")
    }
    await c.getByText(/今天还没有来信/).waitFor()
    await click(b, "给小熊的一封信")
    await b.getByText("今晚也有面包吃").waitFor()
    await shot(b, "post-open")
    await click(b, "收藏这题")
    await click(b, "返回")
    await b.getByText("给小熊的一封信").waitFor()
    await click(a, "撤回")
    await click(a, "确认撤回")
    await a.getByText(/还没有寄出的/).waitFor()
    await click(b, "刷新信箱")
    await b.getByText(/今天还没有来信/).waitFor()
    await b.click("#close")
    await b.click("#levels")
    await b.click("#practice")
    await b.locator(".favorites summary").click()
    await b.getByText("给小熊的一封信").waitFor()
    for (const p of [a, b, c]) await p.close()
  })
  console.log("真实 WebSDK 与隔离存储服务，三账号寄信、收件、隔离、撤回与保留收藏通过")
}
async function zonePage(width, user, handle, session, desktop = false) {
  const site = "https://moon-match.zone.test"
  const p = await page(width, 850)
  await p.route("**/*", async (route) => {
    const url = new URL(route.request().url())
    if (desktop && url.href === "https://zone.test/") return route.fulfill({
      contentType: "text/html",
      body: '<iframe name="game" style="border:0;position:fixed;inset:0;width:100%;height:100%" src="' + site + '/sso_callback"></iframe>',
    })
    if (url.origin !== site) {
      errors.push(url.origin)
      return route.abort()
    }
    if (desktop && url.pathname === "/sso_callback") return route.fulfill({
      contentType: "text/html",
      headers: { "set-cookie": "fixture=ready; HttpOnly; Secure; Path=/; SameSite=Lax" },
      body: '<script>location.replace("/index.html")</script>',
    })
    if (url.pathname.startsWith("/bucket/v1/") || url.pathname.startsWith("/kapi/")) return handle(route)
    if (url.pathname === "/1.0/identifiers/self") return route.fulfill({ json: { hostname: "zone.test" } })
    if (url.pathname === "/sso_refresh" && session) return session(route)
    if (url.pathname === "/sso_refresh") return route.fulfill({ json: signedIn(user) })
    const file = resolve("web", "." + url.pathname)
    return route.fulfill({ path: file, contentType: file.endsWith(".mjs") || file.endsWith(".js") ? "text/javascript" : undefined })
  })
  if (desktop) {
    await p.goto("https://zone.test/")
    return p.frame("game")
  }
  await load(p, site + "/index.html")
  return p
}
function signedIn(user) {
  return {
    session_token: browserSession(user),
    identity: { kind: "account", user_id: user, user_type: "user", did: "did:example:" + user,
      zone_host: "zone.test", restricted: false },
  }
}
async function desktopSession() {
  const user = "tester", serve = testBucket()
  let refreshes = 0, reads = 0, writes = 0, letters = 0, orders = 0, rejectRead = false
  const p = await zonePage(390, user, async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path.startsWith("/bucket/v1/")) {
      if (request.method() === "GET") {
        reads++
        if (rejectRead) {
          rejectRead = false
          return route.fulfill({ status: 401, json: { error: "invalid_token" } })
        }
      } else writes++
      return serve(route, user)
    }
    const { sys, method } = request.postDataJSON()
    assert.equal(sys[1], browserSession(user))
    if (method === "bucket.list") {
      letters++
      return route.fulfill({ json: { sys: [sys[0]], result: [] } })
    }
    assert.equal(path, "/kapi/aicc/")
    orders++
    const text = JSON.stringify({ name: "星光牛奶", flavor: 0, effect: "twins" })
    const result = { status: "succeeded", message: { role: "assistant", content: [{ type: "text", text }] } }
    return route.fulfill({ json: { sys: [sys[0]], result } })
  }, async (route) => {
    refreshes++
    assert.match(await route.request().headerValue("cookie"), /fixture=ready/)
    return route.fulfill({ json: signedIn(user) })
  }, true)
  const tab = p.page()
  await p.locator("#loading[hidden]").waitFor({ state: "attached" })
  await p.click("#close")
  const click = (label) => p.getByText(label, { exact: true }).click()
  assert.deepEqual([refreshes, reads], [1, 1])
  await p.click("#sound")
  await p.click("#levels")
  await click("立即同步")
  await p.getByText("已同步到此 Zone", { exact: true }).waitFor()
  assert.equal(writes, 1)
  await p.click(".post-link")
  await click("收件箱")
  await p.getByText(/今天还没有来信/).waitFor()
  await p.click("#close")
  await p.click("#cook")
  await p.fill("textarea", "月光下的鲜牛奶")
  await click("请 AI 设计")
  await p.getByText("收进配方册并使用", { exact: true }).waitFor()
  assert.deepEqual([refreshes, letters, orders], [1, 1, 1])
  await p.click("#close")
  await p.click("#levels")
  rejectRead = true
  const previous = reads
  await Promise.all([
    tab.waitForResponse((res) => res.url().endsWith("profile.json") && res.status() === 200),
    click("立即同步"),
  ])
  await p.getByText("已同步到此 Zone", { exact: true }).waitFor()
  assert.deepEqual([refreshes, reads, writes, orders], [2, previous + 2, 1, 1])
  await tab.context().setOffline(true)
  await p.locator(".sync-status").filter({ hasText: "等待重连" }).waitFor()
  await p.click("#close")
  await p.click(pos(31))
  await p.click(pos(24))
  await ready(p)
  const saved = await state(p)
  await p.click("#levels")
  assert.equal(await p.getByText("登录同步").count(), 0)
  assert.equal(writes, 1)
  await tab.context().setOffline(false)
  await p.getByText("已同步到此 Zone", { exact: true }).waitFor()
  assert.equal(writes, 2)
  const beforeReload = refreshes
  await tab.reload()
  const resumed = tab.frame("game")
  await resumed.getByText("接着烤", { exact: true }).waitFor()
  assert.deepEqual(await state(resumed), saved)
  await shot(tab, "session-desktop-frame")
  assert.equal(refreshes, beforeReload + 1)
  await tab.close()
  console.log("桌面应用会话一次确认，存档、信箱和 AI 共用，失效后重读、断网继续和重开接续通过")
}
async function lateSession() {
  for (const kind of ["postHome", "recipes", "practice"]) {
    const user = "tester", serve = testBucket()
    let release, refreshes = 0
    const waiting = new Promise((resolve) => { release = resolve })
    const p = await zonePage(390, user, (route) => serve(route, user), async (route) => {
      refreshes++
      await waiting
      return route.fulfill({ json: signedIn(user) })
    })
    if (kind === "recipes") await p.click("#cook")
    else {
      await p.click("#levels")
      await p.click(kind === "postHome" ? ".post-link" : "#practice")
    }
    if (kind === "postHome") {
      await p.getByText(/正在连接烘焙坊/).waitFor()
      assert.equal(await p.getByText("登录后收发来信").count(), 0)
    } else {
      await p.fill("textarea", "等牛奶慢慢煮热")
      if (kind === "practice") await p.selectOption('[name="size"]', "9")
      await p.getByText(kind === "recipes" ? "请 AI 设计" : "请店长出题", { exact: true }).click()
      await p.getByText(/正在连接烘焙坊/).waitFor()
      assert.equal(await p.getByText(/^登录/).count(), 0)
    }
    release()
    if (kind === "postHome") {
      await p.getByText("收件箱", { exact: true }).waitFor()
      await shot(p, "post-desktop-session")
    } else {
      await p.getByText(/正在连接烘焙坊/).waitFor({ state: "hidden" })
      assert.equal(await p.inputValue("textarea"), "等牛奶慢慢煮热")
      if (kind === "practice") assert.equal(await p.inputValue('[name="size"]'), "9")
    }
    assert.equal(refreshes, 1)
    await p.close()
  }
  console.log("慢登录时邮局自动接通信箱，配方和练习单保留输入，不弹二次登录、不自行点单")
}
async function loginRecovery() {
  let release
  const delayed = new Promise((resolve) => { release = resolve })
  let serve = testBucket(), user = "late", mode = "late"
  const requests = []
  const p = await zonePage(390, "", async (route) => {
    requests.push(route.request().method() + " " + user)
    return serve(route, user)
  }, async (route) => {
    if (mode === "late") await delayed
    if (mode === "offline") return route.fulfill({ json: {} })
    if (mode === "guest") return route.fulfill({ status: 401, json: {} })
    const payload = signedIn(user)
    payload.identity.restricted = mode === "limited"
    return route.fulfill({ json: payload })
  })
  const click = (text) => p.getByText(text, { exact: true }).click()
  const status = (text) => p.locator(".sync-status").filter({ hasText: text }).waitFor()
  const writes = () => requests.filter((v) => v.startsWith("PUT"))
  await p.click(pos(31))
  await p.click(pos(24))
  await ready(p)
  const game = await state(p)
  const original = await p.evaluate(() => localStorage.getItem("moon-match.v7"))
  await p.click("#levels")
  await status("正在连接烘焙坊")
  assert.deepEqual(requests, [])
  mode = "normal"
  release()
  await p.getByText("带入本机访客进度？", { exact: true }).waitFor()
  assert.deepEqual(requests, ["GET late"])
  assert.equal((await state(p)).used, 0)
  await shot(p, "zone-claim")
  await click("确认合并")
  await status("已同步到此 Zone")
  assert.deepEqual(await state(p), game)
  assert.deepEqual(writes(), ["PUT late"])
  assert.equal(await p.evaluate(() => localStorage.getItem("moon-match.v7")), original)
  await p.reload()
  await ready(p)
  await status("已同步到此 Zone")
  assert.equal(await p.getByText(/带入本机访客/).count(), 0)
  serve = testBucket()
  await p.reload()
  await ready(p)
  await status("缺失")
  assert.deepEqual(await state(p), game)
  await shot(p, "zone-missing")
  await click("用本机恢复")
  await p.locator("#sheet").getByText("取消", { exact: true }).click()
  assert.deepEqual(writes(), ["PUT late"])
  await click("用本机恢复")
  await click("确认恢复")
  await status("已同步到此 Zone")
  assert.deepEqual(writes(), ["PUT late", "PUT late"])
  user = "other"
  await Promise.all([p.waitForEvent("load"), p.evaluate(() => window.dispatchEvent(new Event("focus")))])
  await ready(p)
  assert.equal((await state(p)).used, 0)
  await p.click("#close")
  await p.click("#levels")
  await p.locator(".sync-bar strong").filter({ hasText: "other" }).waitFor()
  assert.equal(await p.getByText(/带入本机访客/).count(), 0)
  const before = requests.length
  for (const [state, label] of [["limited", "身份受限"], ["guest", "访客 · 仅存本机"], ["offline", "身份待确认"]]) {
    mode = state
    await p.reload()
    await ready(p)
    await status(label)
    assert.equal(requests.length, before)
  }
  mode = "limited"
  await click("重新确认")
  await status("身份受限")
  assert.equal(requests.length, before)
  mode = "normal"
  user = "late"
  await p.evaluate(() => window.dispatchEvent(new Event("online")))
  await status("已同步到此 Zone")
  assert.equal(requests.at(-1), "GET late")
  assert.deepEqual(await state(p), game)
  assert.equal(writes().length, 2)
  assert.equal(await p.evaluate(() => JSON.stringify(localStorage).includes("test-session")), false)
  await p.close()
  console.log("慢登录、访客确认、账号切换、缺档保护和恢复、受限身份、重试及重新联网通过")
}
async function festivalSync(id) {
  const serve = testBucket(true)
  const device = (width) => zonePage(width, "tester", (route) => serve(route, "tester"))
  const a = await device(1200)
  await a.click(pos(31))
  await a.click(pos(24))
  await ready(a)
  const main = await state(a)
  await a.click("#journey")
  await a.click(".festival-link[data-trip=" + id + "]")
  await a.waitForSelector(".travel.holiday")
  await a.click(".travel-footer .action")
  await ready(a)
  const { a: from, b: to } = await a.evaluate(() => Bakery.hint(Game.state))
  await a.click(pos(from))
  await a.click(pos(to))
  await ready(a)
  const seasonal = await state(a)
  assert.equal(seasonal.used, 1)
  await a.click("#journey")
  await a.click(".travel-journal")
  await a.getByText("立即同步", { exact: true }).click()
  await a.getByText("已同步到此 Zone", { exact: true }).waitFor()
  const b = await device(390)
  assert.deepEqual(await state(b), main)
  await b.getByText("看旅程", { exact: true }).click()
  await b.click(".festival-link[data-trip=" + id + "]")
  await b.getByText("接着烤", { exact: true }).click()
  assert.deepEqual(await state(b), seasonal)
  await b.evaluate(() => {
    const { a, b } = Bakery.hint(Game.state)
    for (const i of [a, b]) document.querySelector('[data-pos="' + i + '"]').click()
  })
  await ready(b)
  const advanced = await state(b)
  assert.equal(advanced.used, 2)
  await b.click("#journey")
  await b.click(".travel-journal")
  await b.getByText("立即同步", { exact: true }).click()
  await b.getByText("已同步到此 Zone", { exact: true }).waitFor()
  await a.getByText("立即同步", { exact: true }).click()
  await a.waitForFunction(() => Game.state.used === 2)
  assert.deepEqual(await state(a), advanced)
  assert.equal(await a.getAttribute("#sheet[open]", "data-kind"), "journal")
  await b.getByText("回月光旅程", { exact: true }).click()
  assert.deepEqual(await state(b), main)
  await b.close()
  await a.close()
  console.log("真实 WebSDK + 模拟用户桶，双设备主线和节日各自续玩通过")
}
async function syncGame() {
  const serve = testBucket()
  const device = (width) => zonePage(width, "tester", (route) => serve(route, "tester"))
  const sync = async (p) => {
    await p.click("#levels")
    await p.getByText("立即同步", { exact: true }).click()
    await p.getByText("已同步到此 Zone", { exact: true }).waitFor()
    await p.click("#close")
  }
  const a = await device(1180)
  await a.click(pos(31))
  await a.click(pos(24))
  await ready(a)
  await a.click("#levels")
  await a.click(".practice-link")
  await a.getByText("本地练习", { exact: true }).click()
  await a.getByText("收藏到练习册").click()
  await a.getByLabel("练习题名字").fill("试一试果酱")
  await a.getByText("收藏", { exact: true }).click()
  await a.getByText("已收藏 · 试一试果酱").waitFor()
  await a.click("#close")
  await sync(a)
  const b = await device(390)
  assert.deepEqual(await state(b), await state(a))
  await b.getByText("接着烤", { exact: true }).click()
  await b.click("#levels")
  await b.click(".practice-link")
  await b.getByText("我的练习册 · 1 道").click()
  await shot(b, "synced-cards")
  await b.getByText("试一试果酱", { exact: true }).click()
  await b.getByText("开始练习", { exact: true }).click()
  await b.click("#levels")
  assert.deepEqual(await state(b), await state(a))
  await select(a, 2)
  await select(b, 4)
  await sync(a)
  await b.getByText("选一盘接着烤").waitFor()
  assert.equal(await b.locator(".ticket .demo").count(), 2)
  await shot(b, "choose-run")
  const name = await b.locator(".ticket strong").first().innerText()
  await b.getByText(/^保留第 1 盘/).click()
  const chosen = await state(b)
  assert.ok(name.includes(await b.evaluate(() => Bakery.levels[Game.state.level].name)))
  await sync(b)
  await a.reload()
  await ready(a)
  assert.deepEqual(await state(a), chosen)
  await a.close()
  await b.close()
  console.log("真实 WebSDK + 模拟用户桶，双设备续玩、收藏回放与选盘通过")
}
async function ai() {
  const serve = testBucket()
  const p = await page(1200, 800)
  const site = "https://moon-match.zone.test"
  let signed = false, mode = "ok", user = "tester", finish
  const calls = []
  let cancels = 0
  await p.route("**/*", async (route) => {
    const u = new URL(route.request().url())
    if (u.origin === "https://sys.zone.test" && u.pathname === "/login") {
      signed = true
      return route.fulfill({
        contentType: "text/html",
        body: '<script>location.replace("' + site + '/index.html")</script>',
      })
    }
    const file = resolve("web", "." + u.pathname)
    if (u.origin !== site || relative(resolve("web"), file).startsWith("..")) {
      errors.push(u.origin)
      return route.abort()
    }
    if (u.pathname === "/1.0/identifiers/self") return route.fulfill({ json: { hostname: "zone.test" } })
    if (u.pathname === "/sso_refresh") {
      if (!signed) return route.fulfill({ status: 401, json: {} })
      return route.fulfill({ json: signedIn(user) })
    }
    if (u.pathname.startsWith("/bucket/v1/")) return serve(route, signed ? user : null)
    if (u.pathname === "/kapi/aicc/") {
      const { params, sys } = route.request().postDataJSON()
      if (sys[1] !== browserSession(user)) errors.push("missing session")
      if (params.method === "helper.llm_chat") {
        if (params.idempotency_key !== calls.at(-1).idempotency_key) errors.push("wrong cancellation key")
        return route.fulfill({ json: { sys: [sys[0]], result: { state: "running", task_id: "mock-order" } } })
      }
      if (params.task_id === "mock-order") {
        cancels++
        return route.fulfill({ json: { sys: [sys[0]], result: { accepted: true } } })
      }
      calls.push(params)
      if (mode === "expired") {
        return route.fulfill({ json: { sys: [sys[0]], error: "Login expired", code: "invalid_token" } })
      }
      if (mode === "quota") {
        return route.fulfill({ json: { sys: [sys[0]], error: "No credit", code: "quota_exhausted" } })
      }
      if (mode === "delayed") await new Promise((resolve) => { finish = resolve })
      const text = JSON.stringify(params.response_format.json_schema.name === "moon_practice"
        ? { id: mode === "bad" ? "unknown" : "P1", order: "能让我们的两个月亮一起出炉吗？", hint: "找找能盖住两枚月牙的同一层果酱。" }
        : { name: "蓝莓拥抱", flavor: 0, effect: mode === "bad" ? "bad" : "twins" })
      const result = {
        status: "succeeded",
        message: { role: "assistant", content: [{ type: "text", text }] },
        usage: { input_tokens: 15, output_tokens: 23 },
        route_trace: { final_model: "test" },
      }
      return route.fulfill({ json: { sys: [sys[0]], result } })
    }
    return route.fulfill({
      path: file,
      contentType: file.endsWith(".mjs") || file.endsWith(".js") ? "text/javascript" : undefined,
    })
  })
  await load(p, site + "/index.html")
  async function send() {
    await p.click("#cook")
    await p.fill("textarea", "雨夜的两只蓝莓冻")
    await p.getByText("请 AI 设计", { exact: true }).click()
  }
  await p.click(pos(31))
  await p.click(pos(24))
  await ready(p)
  const checkpoint = await state(p)
  await send()
  await p.getByText("登录并带回这盘棋", { exact: true }).click()
  await p.getByText("登录成功 · 欢迎回来").waitFor()
  await p.getByText("接着烤", { exact: true }).click()
  assert.deepEqual(await state(p), checkpoint)
  assert.equal(await p.inputValue("textarea"), "雨夜的两只蓝莓冻")
  assert.equal(calls.length, 0)
  await p.getByText("请 AI 设计", { exact: true }).click()
  await p.getByText("收进配方册并使用", { exact: true }).waitFor()
  await shot(p, "recipe")
  await p.getByText("收进配方册并使用", { exact: true }).click()
  assert.equal((await state(p)).recipe.name, "蓝莓拥抱")
  assert.equal(calls.length, 1)
  assert.equal(calls[0].response_format.json_schema.name, "moon_recipe")
  assert.ok(JSON.stringify(calls[0].messages).includes("雨夜的两只蓝莓冻"))
  await p.click(pos(25))
  await p.click(pos(24))
  await ready(p)
  const baked = await state(p)
  assert.equal(baked.got[10], 2)
  mode = "bad"
  await send()
  await p.getByText(/没收到可玩的配方/).waitFor()
  await p.click("#close")
  assert.equal((await state(p)).recipe.name, "蓝莓拥抱")
  assert.equal(calls.length, 2)
  mode = "quota"
  await send()
  await p.getByText(/AI 额度不足/).waitFor()
  assert.equal(calls.length, 3)
  assert.match(await p.innerText(".receipt"), /额度不可用 · 1 次请求/)
  await p.click("#close")
  mode = "delayed"
  async function startWaiting() {
    await Promise.all([p.waitForRequest(site + "/kapi/aicc/"), send()])
    assert.ok(await p.getByText("请 AI 设计", { exact: true }).isDisabled())
  }
  async function respondLate() {
    const response = p.waitForResponse(site + "/kapi/aicc/")
    finish()
    await (await response).finished()
  }
  await startWaiting()
  await p.evaluate(() => document.querySelector("#content .action").click())
  await p.click("#close")
  assert.equal(calls.length, 4)
  await respondLate()
  assert.deepEqual(await state(p), baked)
  await p.evaluate(() => {
    const timer = window.setTimeout
    window.setTimeout = (f, ms, ...args) => timer(f, ms === 35000 ? 450 : ms, ...args)
  })
  await startWaiting()
  await p.getByText(/等待超时。/).waitFor()
  assert.equal(calls.length, 5)
  await respondLate()
  assert.equal(await p.getByText("收进配方册并使用").count(), 0)
  await p.click("#close")
  assert.deepEqual(await state(p), baked)
  user = "other"
  await p.reload()
  await ready(p)
  await p.click('#sheet[data-kind=journey] #close')
  assert.equal((await state(p)).used, 0)
  assert.equal((await state(p)).recipe, null)
  await p.click("#sound")
  user = "tester"
  await p.reload()
  await ready(p)
  assert.deepEqual(await state(p), baked)
  assert.equal(calls.length, 5)
  assert.equal(await p.evaluate(() => sessionStorage.getItem("moon-match.return.v2")), null)
  signed = false
  await p.reload()
  await ready(p)
  assert.deepEqual(await state(p), checkpoint)
  await p.getByText("接着烤", { exact: true }).click()
  await send()
  await p.getByText("登录并带回这盘棋", { exact: true }).click()
  await p.getByText("用账号进度", { exact: true }).click()
  await p.getByText("接着烤", { exact: true }).click()
  assert.deepEqual(await state(p), baked)
  assert.equal(calls.length, 5)
  console.log("本机 WebSDK + 模拟登录、返回续玩、双账号、错误、无额度、取消、超时，AICC", calls.length, "次点单")
  signed = false
  mode = "ok"
  await p.setViewportSize({ width: 390, height: 844 })
  await p.reload()
  await ready(p)
  const click = (text) => p.getByText(text, { exact: true }).click()
  const desk = async () => {
    await p.click("#levels")
    await p.click("#practice")
  }
  const ask = () => click("请店长出题")
  const idea = "请给我三步以内点亮双印，不用炸弹的题"
  await click("接着烤")
  await desk()
  await p.fill("textarea", idea)
  await ask()
  await click("登录后再出题")
  await p.waitForSelector("#sheet[open][data-kind=practice]")
  assert.equal(await p.inputValue("textarea"), idea)
  assert.equal(await p.evaluate(() => sessionStorage.getItem("moon-match.practice-return.v1")), null)
  assert.deepEqual(await state(p), baked)
  assert.equal(calls.length, 5)
  const record = await p.evaluate(() => JSON.stringify(localStorage))
  await shot(p, "practice-ask")
  await ask()
  await p.waitForSelector("#sheet[data-kind=assignment]")
  assert.match(await p.innerText(".receipt"), /通过验证 · 1 次请求/)
  assert.match(await p.innerText("#content"), /双印/)
  assert.match(await p.innerText("#content"), /禁用炸弹/)
  assert.equal(calls.length, 6)
  const sent = calls.at(-1)
  assert.equal(sent.response_format.json_schema.name, "moon_practice")
  assert.equal(sent.logical_model, "llm.chat")
  assert.deepEqual(sent.disable, { web_search: true })
  const prompt = sent.messages[0].content[0].text
  assert.ok(prompt.includes(idea))
  assert.doesNotMatch(prompt, /"seed"|"tiles"|"paths"|"got"|"stars"|"history"|user_id|test-session|蓝莓拥抱/)
  await p.click("summary")
  await shot(p, "practice-ai")
  await click("开始练习")
  await ready(p)
  assert.equal(await p.innerText("#moves"), "3")
  await p.click("#hint")
  await p.click("#levels")
  assert.deepEqual(await state(p), baked)
  assert.equal(calls.length, 6)
  await desk()
  mode = "bad"
  await p.selectOption('[name="size"]', "9")
  await p.selectOption('[name="goal"]', "egg")
  await ask()
  await p.getByText(/没通过本机检查/).waitFor()
  assert.equal(calls.length, 7)
  const large = calls.at(-1).messages[0].content[0].text
  assert.match(large, /"size":9/)
  assert.match(large, /接住鸡蛋/)
  assert.doesNotMatch(large, /"size":7|"tiles"|"paths"/)
  mode = "quota"
  await ask()
  await p.getByText(/AI 额度不足/).waitFor()
  assert.equal(calls.length, 8)
  mode = "expired"
  await ask()
  await p.getByText(/登录状态已变化/).waitFor()
  assert.equal(calls.length, 9)
  mode = "delayed"
  for (const action of ["stop", "close", "timeout"]) {
    if (action === "timeout") {
      await desk()
      await p.evaluate(() => {
        const timer = window.setTimeout
        window.setTimeout = (f, ms, ...args) => timer(f, ms === 35000 ? 400 : ms, ...args)
      })
    }
    const waiting = p.waitForRequest((r) => r.url() === site + "/kapi/aicc/" && !!r.postDataJSON().params.messages)
    await p.evaluate(() => {
      const invite = document.querySelector("#content .action")
      invite.click()
      invite.click()
    })
    await waiting
    const cancel = p.waitForResponse((r) => r.url() === site + "/kapi/aicc/" && !!r.request().postDataJSON().params.task_id)
    if (action === "stop") await click("停止等待")
    if (action === "close") await p.click("#close")
    if (action === "timeout") await p.getByText(/等待超时。/).waitFor()
    await cancel
    await respondLate()
    assert.equal(await p.locator("#sheet[data-kind=assignment]").count(), 0)
    assert.deepEqual(await state(p), baked)
  }
  assert.equal(calls.length, 12)
  assert.equal(new Set(calls.map((r) => r.idempotency_key)).size, calls.length)
  assert.equal(cancels, 3)
  await click("本地练习")
  await click("开始练习")
  await p.click("#levels")
  assert.deepEqual(await state(p), baked)
  assert.equal(await p.evaluate(() => JSON.stringify(localStorage)), record)
  console.log("练习单真实 WebSDK + 模拟登录、出题、过期、非法题号、额度、取消、迟到响应通过")
  await p.close()
}
try {
  await Promise.all([walkthrough(), extraTime()])
  await mobile()
  await journey()
  await holidays()
  await springLights()
  await Promise.all([holidayJourney("christmas"), holidayJourney("spring")])
  await Promise.all([responsive(), continuation()])
  await Promise.all([guidance(), trials(), lucky()])
  await Promise.all([midnight(), breakfast(), workshop()])
  await Promise.all([practice(), workshopMotion()])
  await postcards()
  await onlinePost()
  await syncGame()
  await Promise.all([festivalSync("christmas"), festivalSync("spring")])
  await loginRecovery()
  await desktopSession()
  await lateSession()
  await ai()
  assert.deepEqual(errors, [])
  console.log("浏览器验收通过")
} catch (e) {
  console.log(errors)
  for (const c of browser.contexts()) {
    for (const p of c.pages()) {
      console.log(
        p.url(),
        (await p.locator("body").innerText().catch(() => "")).slice(-185),
      )
    }
  }
  throw e
} finally {
  await browser.close()
}
