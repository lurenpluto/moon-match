"use strict"

function MoonOffice({ el, btn, group, open, memo, scene, mail, album, keep, start, practice, levels }) {
  const alive = (node) => node.isConnected && node.closest("dialog")?.open
  const note = (line) => el("p", "note", line)
  const show = (heading, nodes) => open(heading, nodes, "post")
  const status = () => {
    const box = el("div", "note post-status")
    box.setAttribute("role", "status")
    return box
  }
  function problem(e) {
    const messages = {
      text: "请给题目起一个短名字，留言最多 60 字。",
      size: "明信片太大了，请选择游戏导出的原图。",
      format: "请选择月光邮局保存的 PNG 原图。",
      missing: "图里没有题目。转发时请选择原图或以文件发送。",
      version: "这是其他版本的明信片，请更新游戏后再试。",
      invalid: "这张明信片没有通过验解，请重新索取原件。",
      recipient: "请填写同一 Zone 的另一位用户的账号 ID。",
      changed: "账号或 Zone 已变化，请刷新游戏。",
      offline: "请检查网络和登录状态，仍可保存原图。",
      expired: "这张明信片已到期。",
    }
    if (messages[e.message]) return messages[e.message]
    if (e.code === "permission_denied" || e.status === 403) return "没有访问权限，或明信片已撤回。"
    if (e.code === "no_such_key") return "这张明信片已撤回或过期。"
    return "邮局暂时无法确认结果，请检查网络后再试。"
  }
  function link() {
    const entry = btn("", home, "post-link")
    const text = el("span")
    text.append(el("strong", "", "月光邮局"), el("small", "", "寄一盘好棋"))
    entry.append(Art.mailbox(), text)
    return entry
  }
  function home() {
    const msg = status()
    const input = el("input")
    input.type = "file"
    input.hidden = true
    input.accept = "image/png,.png,.json"
    input.setAttribute("aria-label", "明信片文件")
    const load = btn("导入明信片", () => input.click())
    async function receive(file) {
      if (!file || load.disabled) return
      msg.textContent = "正在验解…"
      load.disabled = true
      try {
        if (file.size > MoonPost.maxFile) throw Error("size")
        const letter = file.name.toLowerCase().endsWith(".json") ?
          MoonPost.parse(await file.text()) : MoonPost.unpack(new Uint8Array(await file.arrayBuffer()))
        if (alive(msg)) view(letter, "收到一张明信片", home)
      } catch (e) { msg.textContent = problem(e) } finally {
        load.disabled = false
        input.value = ""
      }
    }
    input.onchange = () => receive(input.files[0])
    const intro = memo("把一道好棋寄给朋友", "写一句留言，送一张能玩的明信片。收到原图后，来这里拆信吧。", Art.mailbox())
    intro.classList.add("post-intro")
    intro.ondragover = (e) => e.preventDefault()
    intro.ondrop = (e) => {
      e.preventDefault()
      receive(e.dataTransfer.files[0])
    }
    const controls = group(btn("写明信片", choose, "action"), load)
    const online = []
    if (mail()) {
      online.push(el("h3", "", "我的信箱"), group(btn("收件箱", () => box(false)), btn("寄件箱", () => box(true))),
        note(mail().user + " · " + mail().zone + " · 来信保留 7 天"))
    } else {
      if (Chef.available) online.push(btn("登录后收发来信", async () => {
        try { await Chef.login() } catch { msg.textContent = "登录暂不可用，仍可导入和保存原图。" }
      }))
      online.push(note("离线也能用原图传题。在 BuckyOS 登录后，可以给同一 Zone 的朋友寄信。"))
    }
    show("月光邮局", [intro, controls, input, msg, ...online, group(btn("返回选关", levels))])
  }
  function choose() {
    const saved = album()
    const nodes = [note("从练习册选一道题，或去练习单挑一道新的。")]
    if (saved.length) {
      nodes.push(...saved.map((card) => {
        const item = btn("", () => compose(card, choose), "post-row")
        item.append(Art.sprite(12 + Bakery.levels[card.start.level].guest, 128),
          row(card.title, Bakery.levels[card.start.level].name + " · " + Practice.goals[card.goal][0] + " · " + card.limit + " 手"))
        return item
      }))
    }
    nodes.push(group(btn("返回邮局", home), btn("去练习单挑题", practice, "action")))
    show("挑一盘好棋", nodes)
  }
  function row(title, info) {
    const text = el("span")
    text.append(el("strong", "", title), el("small", "", info))
    return text
  }
  function front(letter) {
    const face = el("div", "post-front")
    face.append(Art.postcard(letter))
    return face
  }
  async function download(letter, msg) {
    const link = el("a")
    let blob
    try {
      const image = await new Promise((done) => Art.postcard(letter).toBlob(done, "image/png"))
      if (!image) throw Error("format")
      const bytes = MoonPost.embed(new Uint8Array(await image.arrayBuffer()), letter)
      blob = new Blob([bytes], { type: "image/png" })
      link.download = "moon-match.png"
      msg.textContent = "请发送 PNG 原图，截图和压缩后的图片无法开玩。"
    } catch (e) {
      if (e.name !== "SecurityError") throw e
      blob = new Blob([JSON.stringify(letter)], { type: "application/json" })
      link.download = "moon-match.json"
      msg.textContent = "浏览器限制了本地图片导出，已改存可导入的题目文件。单文件版可保存 PNG 原图。"
    }
    if (!alive(msg)) return
    link.href = URL.createObjectURL(blob)
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
  }
  function compose(card, back, draft) {
    const title = el("input"), message = el("textarea")
    title.maxLength = 24
    title.setAttribute("aria-label", "明信片标题")
    title.value = draft?.card.title ?? card.title ?? Practice.goals[card.goal][0]
    message.rows = 2
    message.maxLength = 60
    message.setAttribute("aria-label", "明信片留言")
    message.placeholder = "给朋友写句话吧（最多 60 字）"
    message.value = draft?.message || ""
    const msg = status(), face = el("div", "post-front")
    const noteText = () => message.value.replace(/[\r\n]+/g, " ").trim()
    const letter = () => MoonPost.create(card, title.value, noteText())
    function paint() {
      const valid = MoonPost.validTitle(title.value)
      const preview = { ...card, title: valid ? title.value.trim() : "写个题目吧" }
      face.replaceChildren(Art.postcard({ card: preview, message: noteText() }))
      msg.textContent = valid ? "" : problem(Error("text"))
    }
    let redraw
    title.oninput = message.oninput = () => {
      cancelAnimationFrame(redraw)
      redraw = requestAnimationFrame(paint)
    }
    paint()
    const save = btn("保存原图", async () => {
      save.disabled = true
      try { await download(letter(), msg) } catch (e) { msg.textContent = problem(e) }
      finally { save.disabled = false }
    }, mail() ? "alt" : "action")
    const controls = [btn("返回", back), save]
    if (mail()) controls.push(btn("定向寄送", () => {
      try {
        const draft = letter()
        address(draft, () => compose(card, back, draft))
      } catch (e) { msg.textContent = problem(e) }
    }, "action"))
    show("写明信片", [face, title, message, group(...controls), msg,
      note("只附本题的起局、配方、示范解法和你写的内容。原图可以被转发。")])
  }
  function view(letter, heading, back) {
    const { card, message } = letter
    const face = front(letter), details = el("div", "post-back"), msg = status()
    details.hidden = true
    const meta = Practice.summary(card)
    const solutions = el("details", "clue")
    solutions.append(el("summary", "", "展开折好的解法 · " + card.paths.length + " 种"))
    for (const path of card.paths) {
      const steps = el("ol")
      for (const line of Practice.replay(card, path).lines) steps.append(el("li", "", line))
      solutions.append(steps)
    }
    details.append(scene({ game: card.start }), el("h3", "", card.title),
      note(meta.size + "×" + meta.size + " " + meta.tray + "盘 · " + (card.start.recipe?.name || "经典烘焙")), solutions)
    const flip = btn("翻到背面", () => {
      face.hidden = !face.hidden
      details.hidden = !face.hidden
      flip.textContent = face.hidden ? "翻到正面" : "翻到背面"
    })
    const collect = btn("收藏这题", () => {
      msg.textContent = keep(card) || "已收进练习册，随时都能重玩。"
    })
    show(heading, [face, details,
      ...(message ? [el("p", "post-message", message)] : []),
      el("strong", "post-task", meta.task + " · " + card.limit + " 手内 · " + meta.restriction),
      group(flip, collect, btn("开始挑战", () => start(card), "action")), msg, group(btn("返回", back))])
  }
  function address(letter, back) {
    const service = mail(), input = el("input"), msg = status()
    input.placeholder = "收件人的用户 ID"
    input.setAttribute("aria-label", "收件人的用户 ID")
    input.maxLength = 64
    input.autocapitalize = "none"
    input.spellcheck = false
    const next = btn("核对收件人", () => {
      const to = input.value.trim()
      try {
        const send = service.prepare(to, letter)
        const receipt = status()
        const submit = btn("确认寄出", async () => {
          submit.disabled = edit.disabled = true
          receipt.textContent = "正在寄出…"
          try {
            await send()
            if (!alive(receipt)) return
            show("邮戳已盖好", [
              memo("已寄给 " + to, "朋友登录同一 Zone 后，在月光邮局的收件箱就能看到了。", Art.mailbox()),
              front(letter), group(btn("返回邮局", home), btn("查看寄件箱", () => box(true), "action")),
            ])
          } catch (e) {
            receipt.textContent = problem(e) + " 可在寄件箱核对。"
            submit.disabled = edit.disabled = false
          }
        }, "action")
        const edit = btn("改地址", () => address(letter, back))
        show("核对信封", [front(letter), row("寄给 " + to, service.zone + " · 来自 " + service.user),
          note("请仔细核对账号 ID。在线保留 7 天，撤回后对方已收藏的题仍可重玩。"),
          group(edit, submit), receipt])
      } catch (e) { msg.textContent = problem(e) }
    }, "action")
    show("写上地址", [memo("寄到同一 Zone", service.zone, Art.mailbox()),
      input, note("填写对方在选关页看到的账号 ID。请勿使用昵称，邮局不会查询账号是否存在。"),
      group(btn("返回修改", back), next), msg])
  }
  async function box(sent) {
    const service = mail(), list = el("div", "post-list"), msg = status()
    const refresh = () => box(sent)
    msg.textContent = "正在查信…"
    show(sent ? "寄件箱" : "收件箱", [
      group(btn("返回邮局", home), btn("刷新信箱", refresh)), list, msg,
      note("在线保留 7 天。想以后再玩，可以打开明信片收藏题目。"),
    ])
    try {
      const { entries, unavailable } = await service.list(sent)
      if (!alive(msg)) return
      msg.textContent = unavailable ? "有部分来信暂时无法读取，请稍后刷新。" :
        entries.length ? "" : sent ? "还没有寄出的明信片。" : "今天还没有来信。"
      for (const entry of entries) {
        const line = el("div", "post-line")
        const heading = sent ? "寄给 " + entry.to : "来自 " + entry.from
        const read = btn("", async () => {
          read.disabled = true
          try {
            const letter = await service.open(entry)
            if (alive(msg)) view(letter, heading, refresh)
          } catch (e) { msg.textContent = problem(e) } finally { read.disabled = false }
        }, "post-row")
        const date = new Date(entry.expires)
        read.append(row(entry.title, heading + " · " + (date.getMonth() + 1) + " 月 " + date.getDate() + " 日到期"))
        line.append(read)
        if (sent) line.append(btn("撤回", () => {
          const receipt = status()
          const confirm = btn("确认撤回", async () => {
            confirm.disabled = true
            try {
              await service.revoke(entry)
              if (alive(receipt)) box(true)
            } catch (e) {
              confirm.disabled = false
              receipt.textContent = problem(e)
            }
          }, "action")
          show("撤回明信片", [memo(heading, entry.title, Art.mailbox()),
            note("撤回后无法再从收件箱打开。已打开或收藏的题目会保留。"),
            group(btn("返回寄件箱", refresh), confirm), receipt])
        }))
        list.append(line)
      }
    } catch (e) { msg.textContent = problem(e) }
  }
  return { link, compose }
}
