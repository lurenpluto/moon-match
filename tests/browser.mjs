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
const ready = (p) => p.waitForFunction(() => window.document.querySelector("#loading").hidden && !Game.busy)
async function page(width, height, opts = {}) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce", ...opts })
  p.on("pageerror", (e) => errors.push(e.message))
  p.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("401")) errors.push(m.text())
  })
  p.setDefaultTimeout(7000)
  return p
}
async function load(p, address = url) {
  if (address.startsWith("file:")) {
    await p.route(/^https?:/, (route) => {
      errors.push(route.request().url())
      return route.abort()
    })
  }
  await p.goto(address)
  await ready(p)
}
async function select(p, idx) {
  await p.click("#levels")
  await p.locator(".card").nth(idx).click()
  await ready(p)
  assert.equal((await state(p)).level, idx)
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
  await p.getByText("继续慢慢烤", { exact: true }).click()
  assert.deepEqual(await state(p), { ...before, slow: true, status: "playing" })
  const { a, b } = await p.evaluate(() => Bakery.turns(Game.state)[0])
  await p.click(pos(a))
  await p.click(pos(b))
  await ready(p)
  assert.equal((await state(p)).used, 20)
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
  assert.equal((await state(p)).fold, 0)
  await p.click("#pin")
  await p.click(pos(9))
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
  await p.reload()
  await ready(p)
  assert.equal((await state(p)).level, 5)
  await p.click("#levels")
  assert.ok(await p.locator(".gold").count() >= 6)
  await p.locator('input[type="checkbox"]').check()
  await p.locator(".card").first().click()
  assert.ok((await state(p)).slow)
  await p.click("#sound")
  assert.equal(await p.getAttribute("#sound", "aria-label"), "开启音效")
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
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [await center(a)] })
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [await center(b)] })
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
    await ready(p)
  }
  await swipe(31, 24)
  await p.waitForFunction(() => Game.state.used === 1 && !Game.busy)
  await shot(p, "mobile-jam")
  await swipe(25, 24)
  await p.waitForFunction(() => Game.state.got[10] === 1 && !Game.busy)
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
  await p.close()
}
async function responsive() {
  const p = await page(320, 568)
  await load(p, standalone)
  assert.ok(
    await p.evaluate(() => {
      const img = document.querySelector(".back img")
      return img && img.naturalWidth > 1000 && img.src.startsWith("data:image/png;")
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
  for (const i of await p.locator(".marked").evaluateAll((nodes) => nodes.map((n) => n.dataset.pos))) {
    await p.click(pos(i))
  }
  assert.equal((await state(p)).used, 1)
  console.log("单文件离线版", sizes.length, "种视口")
  await p.close()
}
async function ai() {
  const p = await page(1200, 800)
  const site = "https://moon-match.zone.test"
  let signed = false, bad = false
  const calls = []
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
      return route.fulfill({
        json: {
          session_token: "test-session",
          identity: {
            kind: "account",
            user_id: "tester",
            user_type: "user",
            did: "did:example:tester",
            zone_host: "zone.test",
            restricted: false,
          },
        },
      })
    }
    if (u.pathname === "/kapi/aicc/") {
      const { params, sys } = route.request().postDataJSON()
      if (sys[1] !== "test-session") errors.push("missing session")
      calls.push(params)
      const text = JSON.stringify({ name: "蓝莓拥抱", flavor: 3, effect: bad ? "bad" : "mirror" })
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
  await send()
  await p.getByText("登录并重新打开本关", { exact: true }).click()
  await p.waitForURL(site + "/index.html")
  await ready(p)
  assert.equal(calls.length, 0)
  await send()
  await p.getByText("收进配方册并使用", { exact: true }).waitFor()
  await shot(p, "recipe")
  await p.getByText("收进配方册并使用", { exact: true }).click()
  assert.equal((await state(p)).recipe.name, "蓝莓拥抱")
  assert.equal(calls.length, 1)
  assert.equal(calls[0].response_format.json_schema.name, "moon_recipe")
  assert.ok(JSON.stringify(calls[0].messages).includes("雨夜的两只蓝莓冻"))
  bad = true
  await send()
  await p.getByText(/没收到可玩的配方/).waitFor()
  await p.click("#close")
  assert.equal((await state(p)).recipe.name, "蓝莓拥抱")
  assert.equal(calls.length, 2)
  console.log("本机 WebSDK + 模拟登录/AICC", calls.length, "次点单")
  await p.close()
}
try {
  await Promise.all([walkthrough(), mobile(), responsive(), ai(), extraTime()])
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
