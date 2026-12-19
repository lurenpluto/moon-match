"use strict"

const Art = (() => {
  const photos = {}
  const clips = [
    [60, 32, 288, 308],
    [427, 21, 236, 328],
    [748, 38, 307, 301],
    [1103, 40, 318, 294],
    [52, 383, 289, 307],
    [375, 365, 321, 324],
    [720, 448, 342, 179],
    [1107, 366, 303, 336],
    [23, 747, 337, 311],
    [387, 736, 309, 326],
    [734, 736, 322, 321],
    [1098, 731, 325, 324],
  ]
  const sizes = [.82, .87, .82, .86, .8, .82, .93, .88, .91, .91, .89, .9]
  async function load() {
    await Promise.all(["pantry", "friends", "night", "logo"].map(async (key) => {
      const img = new Image()
      img.src = window.moonArt?.[key] ?? "art/" + key + ".png"
      await img.decode()
      if (key === "night") {
        img.alt = ""
        document.querySelector(".back").append(img)
      }
      photos[key] = img
    }))
  }
  function sprite(id, size = 164) {
    const canvas = document.createElement("canvas")
    canvas.width = size
    canvas.height = size
    const c = canvas.getContext("2d")
    const friend = (id >= 12 && id < 18) || id === 9
    const index = id === 9 ? 3 : id - 12
    const icon = id === 11 ? 6 : id === 18 ? 9 : id
    const [x, y, w, h] = friend ? [index % 3 * 512, Math.floor(index / 3) * 512, 512, 512] : clips[icon]
    const s = (friend ? 1 : sizes[icon]) * size / Math.max(w, h)
    c.imageSmoothingQuality = "high"
    c.translate(size / 2, size / 2)
    if (id === 11) c.rotate(-Math.PI / 2)
    c.drawImage(friend ? photos.friends : photos.pantry, x, y, w, h, -w * s / 2, -h * s / 2, w * s, h * s)
    canvas.setAttribute("aria-hidden", "true")
    return canvas
  }
  function contour(live) {
    const edges = new Map()
    const edge = (a, b) => edges.set(a, b)
    for (const i of Bakery.cells) {
      if (live[i]) {
        const a = Bakery.row(i) * 8 + Bakery.col(i)
        if (!live[i - 7]) edge(a, a + 1)
        if (i % 7 === 6 || !live[i + 1]) edge(a + 1, a + 9)
        if (!live[i + 7]) edge(a + 9, a + 8)
        if (i % 7 === 0 || !live[i - 1]) edge(a + 8, a)
      }
    }
    const start = edges.keys().next().value, corners = []
    let k = start
    do {
      corners.push([50 + k % 8 * 900 / 7, 50 + Math.floor(k / 8) * 900 / 7])
      k = edges.get(k)
    } while (k !== start)
    const path = new Path2D()
    let prev = corners.at(-1)
    const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2)
    path.moveTo(...mid(prev, corners[0]))
    corners.forEach((p, i) => {
      const next = corners[(i + 1) % corners.length]
      path.arcTo(...p, ...next, 55)
      path.lineTo(...mid(p, next))
    })
    path.closePath()
    return path
  }
  const colors = [
    ["#87d9ce", "#70c5bc", "#307d84", "#ecffd2"],
    ["#c6c3f6", "#aaa1d6", "#63518d", "#ffeaff"],
    ["#ffd4be", "#f8b092", "#b75561", "#fff8db"],
    ["#fbe9ac", "#eec37b", "#af6735", "#fff8e5"],
  ]
  function frame(canvas, lv) {
    const ctx = canvas.getContext("2d"), p = contour(lv.live)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.save()
    ctx.scale(canvas.width / 1000, canvas.height / 1000)
    ctx.lineJoin = "round"
    const gradient = (a, b) => {
      const g = ctx.createLinearGradient(0, 40, 0, 960)
      g.addColorStop(0, a)
      g.addColorStop(1, b)
      return g
    }
    const [light, dark, deep, rim] = colors[lv.hue]
    function layer(w, color, dy = 0) {
      ctx.save()
      ctx.translate(0, dy)
      ctx.strokeStyle = color
      ctx.lineWidth = w
      ctx.stroke(p)
      ctx.restore()
    }
    layer(86, "#5a281f", 6)
    layer(78, "#a3512a", 5)
    layer(75, gradient("#ffe49d", "#f79241"), -2)
    layer(64, gradient("#ffc366", "#f0a552"))
    layer(54, gradient("#ffe295", "#ffd48a"))
    layer(39, "#b25a30")
    layer(32, gradient("#7e3620", "#d7813d"))
    layer(20, rim)
    layer(12, deep)
    ctx.clip(p)
    ctx.fillStyle = gradient(light, dark)
    ctx.fillRect(0, 0, 1000, 1000)
    const unit = 900 / 7
    ctx.fillStyle = "#fff8cf28"
    for (const i of Bakery.cells) {
      if (i % 2 === 0) ctx.fillRect(50 + Bakery.col(i) * unit, 50 + Bakery.row(i) * unit, unit, unit)
    }
    layer(29, deep + "44", 5)
    layer(13, deep + "68", 4)
    layer(7, deep + "88", 2)
    ctx.restore()
  }
  return { load, sprite, frame }
})()
