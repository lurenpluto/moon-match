"use strict"

const Art = (() => {
  const photos = {}
  let theme = MoonThemes.classic
  let reunion = false
  function use(skin, trip) {
    reunion = trip?.id === "spring"
    theme = skin
    document.body.dataset.theme = theme.id
  }
  const name = (id) => reunion && +id === Bakery.EGG ? "芝麻汤圆" : reunion && +id === Bakery.BASKET ? "青花碗" :
    theme.names?.[id] ?? Bakery.names[id]
  const line = (id) => theme.lines?.[id] ?? Bakery.catalog[id].line
  function words(text) {
    if (reunion) text = text.replace(/月亮蛋|鸡蛋/g, "汤圆").replace(/收蛋篮|篮子/g, "青花碗").replaceAll("入篮", "入碗").replaceAll("进篮", "进碗")
    if (!theme.names) return text
    return text.replace(/草莓|牛奶|星星黄油|蓝莓|薄荷马卡龙|面粉(?!霜)/g, (food) => name(Bakery.names.indexOf(food)))
  }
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
  async function picture(key, ext = "png") {
    const img = new Image()
    img.src = window.moonArt?.[key] ?? "art/" + key + "." + ext
    await img.decode()
    img.alt = ""
    photos[key] = img
  }
  async function load() {
    const base = ["pantry", "friends", "night", "dawn", "logo", "midnight", "cream", "mailbox", "workshop"]
    await Promise.all([
      ...base.map((key) => picture(key)),
      ...MoonThemes.artwork.map((key) => picture(key, "webp").catch(() => {})),
    ])
  }
  function available(skin) {
    return !skin.clips || !!(photos[skin.id] && photos[skin.room])
  }
  function coating(c, id, size, overlay) {
    c.scale(size / 100, size / 100)
    c.lineCap = "round"
    c.lineJoin = "round"
    const bead = (x, y, r, fill) => {
      c.fillStyle = fill
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      c.fill()
    }
    if (id === 19) {
      const silk = new Path2D("M10 17 Q45 53 89 82 M12 84 Q44 48 88 14 M7 36 Q35 63 88 68 M60 43 C52 7 95 22 68 43 M66 47 C91 41 95 72 65 52")
      for (const [color, width, dy] of [["#743012", 9, 2], ["#c86317", 8, 0], ["#ffb020", 6, 0], ["#fff4a0", 2, -1.5]]) {
        c.save()
        c.translate(0, dy)
        c.strokeStyle = color
        c.lineWidth = width
        c.stroke(silk)
        c.restore()
      }
      bead(61, 47, 12, "#933f19")
      bead(61, 45, 10, "#ff941c")
      bead(58, 41, 5, "#fff5ad")
    } else {
      const snow = new Path2D("M7 64 Q0 51 8 40 Q0 19 22 18 Q28 -1 49 9 Q65 -1 78 15 Q98 13 92 38 Q102 50 92 63 Q99 83 79 85 Q70 101 51 91 Q34 102 21 88 Q0 86 7 64Z")
      c.fillStyle = "#e5f7ff73"
      c.fill(snow)
      for (const [color, width] of [["#5185b4", 9], ["#badcf3", 7], ["#fffff8", 4]]) {
        c.strokeStyle = color
        c.lineWidth = width
        c.stroke(snow)
      }
      for (const [x, y, r] of [[14, 32, 10], [28, 25, 12], [38, 20, 10], [52, 15, 9], [70, 20, 10], [83, 27, 8],
        [19, 77, 10], [31, 82, 10], [46, 86, 8], [60, 81, 11], [77, 80, 9], [86, 71, 7]]) {
        bead(x, y + 3, r, "#bbddef")
        bead(x, y, r, "#fffff7")
      }
      for (let i = 0; i < 24; i++) bead(10 + 80 * ((i * 31 % 47) / 47), 20 + i * 43 % 58, 1.8, "#fffffd")
    }
    if (id === 20 && !overlay) {
      bead(50, 50, 31, "#f7ffff")
      c.translate(50, 50)
      c.strokeStyle = "#4c92c4"
      c.lineWidth = 6
      const arm = new Path2D("M0 0 V-28 M-8 -21 L0 -14 L8 -21")
      for (let i = 0; i < 6; i++) {
        c.stroke(arm)
        c.rotate(Math.PI / 3)
      }
      bead(0, 0, 5, "#b6ebf5")
    }
  }
  function braid(c, links) {
    c.lineCap = "round"
    c.lineJoin = "round"
    const stroke = (path, width, color) => {
      c.lineWidth = width
      c.strokeStyle = color
      c.stroke(path)
    }
    c.translate(50, 50)
    const rope = new Path2D("M0 0 H52")
    for (const joined of links) {
      if (joined) {
        for (const [w, color] of [[23, "#652b1f"], [18, "#d66a2b"], [13, "#f5ba5c"]]) stroke(rope, w, color)
        for (let x = 10; x <= 48; x += 13) {
          stroke(new Path2D("M" + x + " -8 l-7 16"), 4, "#ad501f")
          stroke(new Path2D("M" + (x + 4) + " -6 l-5 10"), 4, "#fff2a4")
        }
      }
      c.rotate(Math.PI / 2)
    }
    const knot = new Path2D("M-11 9 C-40 -1 -15 -32 3 -12 S31 5 12 15 S-7 7 -13 -4 Z")
    for (const [w, color] of [[17, "#672a21"], [12, "#ca4b27"], [7, "#f78841"], [2.5, "#ffe89b"]]) stroke(knot, w, color)
  }
  function ice(c, links, variant) {
    const tint = c.createLinearGradient(0, 0, 38, 100)
    tint.addColorStop(0, "#e5ffff91")
    tint.addColorStop(.55, "#2ab7f586")
    tint.addColorStop(1, "#4381e898")
    c.fillStyle = tint
    c.fillRect(0, 0, 100, 100)
    c.translate(50, 50)
    for (const joined of links) {
      c.fillStyle = joined ? "#cbfcff7a" : "#056398"
      c.fillRect(joined ? 49 : 44, -50, joined ? 1 : 6, 100)
      if (!joined) {
        c.fillStyle = "#d5ffff"
        c.fill(new Path2D("M47 -49 L47 49 L35 32 L41 -22 L31 -40Z"))
      }
      c.rotate(Math.PI / 2)
    }
    if (variant % 2) c.scale(-1, 1)
    if (variant % 3 === 1) c.rotate(Math.PI)
    c.fillStyle = "#e1ffff9e"
    c.fill(new Path2D("M-48 -10 L-24 -48 H-1 L-44 22 Z M-32 26 L5 -42 H13Z M22 -13 L44 -36 L38 31Z"))
    c.lineWidth = 2.3
    c.strokeStyle = "#fff"
    c.stroke(new Path2D("M-45 -29 L-22 -18 L-8 -23 M-22 -18 L-13 -4 M10 45 L12 26 L27 15 L29 4 M12 26 L3 19"))
    c.fillStyle = "#fff"
    c.fill(new Path2D("M21 -40 Q22 -26 36 -25 Q22 -24 21 -10 Q20 -24 6 -25 Q20 -26 21 -40Z"))
  }
  function connected(id, links, size = 164, variant = 0) {
    const canvas = document.createElement("canvas")
    canvas.height = canvas.width = size
    const c = canvas.getContext("2d")
    c.scale(size / 100, size / 100)
    if (id === 21) braid(c, links)
    else ice(c, links, variant)
    canvas.setAttribute("aria-hidden", "true")
    return canvas
  }
  const midnight = {
    22: [1040, 530, 468, 460], 23: [540, 540, 442, 445], 24: [15, 540, 486, 448],
    25: [30, 38, 462, 451], 26: [542, 5, 441, 490], 27: [1036, 18, 474, 486],
  }
  function moon(state = "lit", size = 164) {
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = size
    canvas.setAttribute("aria-hidden", "true")
    const c = canvas.getContext("2d")
    c.scale(size / 100, size / 100)
    const lit = state === "lit", ready = state === "ready"
    function gradient(top, bottom) {
      const paint = c.createLinearGradient(0, 8, 0, 94)
      paint.addColorStop(0, top)
      paint.addColorStop(1, bottom)
      return paint
    }
    function disc(radius, color, y = 50) {
      c.beginPath()
      c.arc(50, y, radius, 0, Math.PI * 2)
      c.fillStyle = color
      c.fill()
    }
    disc(46, lit ? "#aa5415" : "#472366", 52)
    disc(43, gradient("#fffbe6", ready || lit ? "#ffbd29" : "#afa1ff"), 48)
    disc(36, lit ? gradient("#5cc59a", "#11726a") : ready ? gradient("#f77c50", "#ba2556") : gradient("#8475ce", "#40337a"), 48)
    const crescent = new Path2D("M48 19 C8 25 15 83 54 78 C69 76 78 65 80 55 C52 69 31 43 48 19 Z")
    c.fillStyle = gradient("#fffedf", ready || lit ? "#ffd021" : "#c4bdff")
    c.fill(crescent)
    if (lit) {
      c.strokeStyle = "#fffee0"
      c.lineCap = c.lineJoin = "round"
      c.lineWidth = 9
      c.stroke(new Path2D("M50 38 L59 47 L78 25"))
    } else {
      c.fillStyle = "#fff9d7"
      c.fill(new Path2D("M65 21 Q67 34 80 36 Q67 38 65 51 Q63 38 50 36 Q63 34 65 21"))
    }
    return canvas
  }
  function backdrop(skin) {
    return (photos[skin.room] ?? photos.night).cloneNode()
  }
  function morning(show) {
    const image = photos[theme.room] ?? (show ? photos.dawn : photos.night)
    if (!image.isConnected) document.querySelector(".back").replaceChildren(image)
  }
  const giftClips = [[90, 39, 474, 617], [690, 117, 463, 452], [58, 764, 530, 429], [666, 633, 513, 571]]
  function gift(index, size = 164) {
    const sheet = photos["spring-gifts"]
    if (!sheet) return sprite([2, 1, 10, 2][index], size)
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = size
    canvas.setAttribute("aria-hidden", "true")
    const c = canvas.getContext("2d")
    const [x, y, w, h] = giftClips[index]
    const scale = (index === 1 ? .87 : 1) * size / Math.max(w, h)
    c.imageSmoothingQuality = "high"
    c.drawImage(sheet, x, y, w, h, (size - w * scale) / 2, (size - h * scale) / 2, w * scale, h * scale)
    return canvas
  }
  function sprite(id, size = 164, overlay = false, skin = theme) {
    if (id === Bakery.LANTERN) return gift(0, size)
    if (reunion && id === Bakery.EGG) return gift(1, size)
    if (reunion && id === Bakery.BASKET) return gift(2, size)
    if (id === Bakery.MOON) return moon("lit", size)
    if (id === 21) return connected(21, [true, true, true, true], size)
    const canvas = document.createElement("canvas")
    canvas.width = size
    canvas.height = size
    const c = canvas.getContext("2d")
    if (id === 19 || id === 20) {
      coating(c, id, size, overlay)
      canvas.setAttribute("aria-hidden", "true")
      return canvas
    }
    if (id >= Bakery.CLOUD) {
      const k = [Bakery.EGG, Bakery.BASKET, Bakery.CROISSANT, Bakery.CLOUD].indexOf(id)
      const s = photos.workshop.naturalWidth / 2
      c.imageSmoothingQuality = "high"
      c.drawImage(photos.workshop, (k % 2) * s, Math.floor(k / 2) * s, s, s, 0, 0, size, size)
      canvas.setAttribute("aria-hidden", "true")
      return canvas
    }
    if (id >= 22) {
      const [x, y, w, h] = midnight[id === 28 ? 27 : id]
      const s = (overlay ? 1 : .95) * size / Math.max(w, h)
      c.imageSmoothingQuality = "high"
      c.translate(size / 2, size / 2)
      if (id === 28) c.rotate(-Math.PI / 2)
      c.drawImage(photos.midnight, x, y, w, h, -w * s / 2, -h * s / 2, w * s, h * s)
      canvas.setAttribute("aria-hidden", "true")
      return canvas
    }
    const friend = (id >= 12 && id < 18) || id === 9
    const index = id === 9 ? 3 : id - 12
    const icon = id === 11 ? 6 : id === 18 ? 9 : id
    const treat = skin.clips?.[id]
    const sheet = treat ? photos[skin.id] : friend ? photos.friends : photos.pantry
    const [x, y, w, h] = treat ?? (friend ? [index % 3 * 512, Math.floor(index / 3) * 512, 512, 512] : clips[icon])
    const s = (treat ? .87 : friend ? 1 : sizes[icon]) * size / Math.max(w, h)
    c.imageSmoothingQuality = "high"
    c.translate(size / 2, size / 2)
    if (id === 11) c.rotate(-Math.PI / 2)
    c.drawImage(sheet, x, y, w, h, -w * s / 2, -h * s / 2, w * s, h * s)
    canvas.setAttribute("aria-hidden", "true")
    return canvas
  }
  let rosette
  function cloud(links, index) {
    const tile = document.createElement("canvas")
    tile.width = tile.height = 164
    const c = tile.getContext("2d")
    c.scale(1.64, 1.64)
    const count = links.filter(Boolean).length
    const x = 50 + (links[0] - links[2]) * 19 + (!links[0] && !links[2] ? (index % 2 ? 10 : -10) : 0)
    const y = 51 + (links[1] - links[3]) * 18 + (!links[1] && !links[3] ? (index % 2 ? 9 : -8) : 0)
    const r = count >= 3 ? 39 : 25 + index % 6
    const cream = new Path2D()
    function lobe(x, y, radius) {
      cream.moveTo(x + radius, y)
      cream.arc(x, y, radius, 0, Math.PI * 2)
    }
    lobe(x, y, r)
    for (let k = 0; k < 4; k++) {
      const angle = k * Math.PI / 2
      const dx = Math.cos(angle), dy = Math.sin(angle)
      if (links[k]) {
        for (let j = 1; j <= 4; j++) {
          const t = j / 4
          lobe(x + (50 + dx * 51 - x) * t, y + (50 + dy * 51 - y) * t, 29 + 4 * Math.sin(t * Math.PI))
        }
      } else {
        const a = angle + .32 + (index % 4) * .15
        lobe(x + Math.cos(a) * r * .76, y + Math.sin(a) * r * .76, 15)
      }
    }
    const shade = c.createLinearGradient(0, 5, 0, 96)
    shade.addColorStop(0, "#fff9e7")
    shade.addColorStop(.62, "#fff4d6")
    shade.addColorStop(1, "#efbf91")
    c.shadowColor = "#9a522c"
    c.shadowBlur = 4
    c.shadowOffsetY = 3
    c.fillStyle = shade
    c.fill(cream)
    c.shadowColor = "transparent"
    const size = r * 2.22
    c.translate(x, y - 2)
    c.rotate((index % 7 - 3) * .115)
    rosette ??= sprite(Bakery.CLOUD)
    c.drawImage(rosette, -size / 2, -size / 2, size, size)
    tile.setAttribute("aria-hidden", "true")
    return tile
  }
  function rail(lv) {
    const canvas = document.createElement("canvas")
    canvas.className = "rail"
    canvas.width = canvas.height = lv.size * 110
    const c = canvas.getContext("2d")
    const { col, row } = Bakery.layouts[lv.size]
    const [x, y, xmax, ymax] = lv.loop
    c.scale(1.1, 1.1)
    const path = new Path2D()
    path.roundRect(x * 100 + 50, y * 100 + 50, (xmax - x) * 100, (ymax - y) * 100, 37)
    for (const [color, width] of [["#434356", 101], ["#ffdf99", 96], ["#584d5c", 90], ["#8896a0", 85]]) {
      c.lineWidth = width
      c.strokeStyle = color
      c.stroke(path)
    }
    const metal = c.createLinearGradient(0, -42, 0, 42)
    for (const [offset, color] of [[0, "#d3e8eb"], [.2, "#97b2bb"], [.72, "#8991a6"], [1, "#586278"]]) {
      metal.addColorStop(offset, color)
    }
    for (const [k, i] of lv.belt.entries()) {
      const next = lv.belt[(k + 1) % lv.belt.length]
      c.save()
      c.translate(col(i) * 100 + 50, row(i) * 100 + 50)
      c.rotate(Math.atan2(row(next) - row(i), col(next) - col(i)))
      const pad = new Path2D()
      pad.roundRect(-47, -42, 94, 84, 15)
      c.fillStyle = metal
      c.fill(pad)
      c.lineWidth = 3
      c.strokeStyle = "#505367"
      c.stroke(pad)
      c.fillStyle = "#fff2ce"
      for (const x of [-35, 35]) for (const y of [-33, 33]) {
        c.beginPath()
        c.arc(x, y, 3, 0, Math.PI * 2)
        c.fill()
      }
      const arrow = new Path2D("M41 -15 L54 0 L41 15")
      c.lineJoin = c.lineCap = "round"
      for (const [color, width] of [["#68452b", 11], ["#ffdf73", 6]]) {
        c.strokeStyle = color
        c.lineWidth = width
        c.stroke(arrow)
      }
      c.restore()
    }
    return canvas
  }
  function contour(live) {
    const n = Math.sqrt(live.length), stride = n + 1
    const { row, col, cells } = Bakery.layouts[n]
    const edges = new Map()
    const edge = (a, b) => edges.set(a, b)
    for (const i of cells) {
      if (live[i]) {
        const a = row(i) * stride + col(i)
        if (!live[i - n]) edge(a, a + 1)
        if (col(i) === n - 1 || !live[i + 1]) edge(a + 1, a + stride + 1)
        if (!live[i + n]) edge(a + stride + 1, a + stride)
        if (col(i) === 0 || !live[i - 1]) edge(a + stride, a)
      }
    }
    const start = edges.keys().next().value, corners = []
    let k = start
    do {
      corners.push([50 + k % stride * 900 / n, 50 + Math.floor(k / stride) * 900 / n])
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
  function trim(c, lv) {
    c.save()
    c.lineCap = c.lineJoin = "round"
    const stroke = (path, layers) => {
      for (const [color, width, y = 0] of layers) {
        c.save()
        c.translate(0, y)
        c.strokeStyle = color
        c.lineWidth = width
        c.stroke(path)
        c.restore()
      }
    }
    if (lv.trim === "lantern") {
      for (const x of [230, 770]) {
        c.save()
        c.translate(x, lv.size === 7 ? 766 : 815)
        const cord = new Path2D("M0 0V110 M-15 180L-7 109 M0 180V110 M15 180L7 109")
        stroke(cord, [["#71312b", 17], ["#ed3020", 10], ["#ffb947", 3]])
        stroke(new Path2D("M0 72L20 90L0 108L-20 90Z"), [["#8f2623", 22], ["#ffd86c", 13], ["#ed6634", 6]])
        c.restore()
      }
    } else if (lv.trim === "paper") {
      for (let i = 0; i < 4; i++) {
        const knot = new Path2D("M316 316L94 94 M57 133L133 57L209 133L133 209Z M35 103L103 35L170 103L103 170Z")
        stroke(knot, [["#772531", 33, 4], ["#ffc16a", 28], ["#c7262e", 21], ["#ff6341", 8]])
        c.translate(1000, 0)
        c.rotate(Math.PI / 2)
      }
    } else if (lv.trim === "snow") {
      const arm = new Path2D("M210 525 Q95 480 48 374 M88 435 L28 419 M74 414 L91 368")
      for (let i = 0; i < 2; i++) {
        stroke(arm, [["#49202a", 32, 4], ["#90411e", 25], ["#dd8645", 16, -3], ["#ffc075", 5, -6]])
        stroke(new Path2D("M27 404 Q53 402 68 415 M81 359 Q90 351 100 360"),
          [["#89bed8", 20], ["#fffaf0", 15, -4]])
        c.translate(1000, 0)
        c.scale(-1, 1)
      }
    } else if (lv.trim === "sock") {
      if (lv.mask[0].startsWith(".")) {
        c.translate(1000, 0)
        c.scale(-1, 1)
      }
      const ribbon = new Path2D("M630 149 C811 -73 924 163 620 211")
      stroke(ribbon, [["#692121", 57, 4], ["#f8bd62", 49], ["#c51e37", 39], ["#f65454", 21, -6]])
      c.setLineDash([9, 14])
      stroke(ribbon, [["#ffdf97", 5]])
    }
    c.restore()
  }
  let treeStar
  function frame(canvas, lv, progress = 1) {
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
    if (lv.trim) trim(ctx, lv)
    const [light, dark, deep, rim] = (theme.colors ?? colors)[lv.hue]
    function layer(w, color, dy = 0) {
      ctx.save()
      ctx.translate(0, dy)
      ctx.strokeStyle = color
      ctx.lineWidth = w
      ctx.stroke(p)
      ctx.restore()
    }
    if (theme.lights) {
      const spring = theme.id === "spring"
      layer(86, "#492420", 6)
      layer(80, "#8b2823", 4)
      layer(77, gradient("#ffeaab", "#db863e"), -2)
      layer(67, gradient("#f55946", "#ac1826"))
      ctx.setLineDash(spring ? [5, 14, 5, 58] : [31, 31])
      layer(66, spring ? "#ffcd63" : gradient("#fffde7", "#ffe1bd"))
      ctx.setLineDash([])
      layer(45, "#80302a")
      layer(41, spring ? gradient("#ffd268", "#e28a30") : gradient("#398574", "#153f3c"))
      ctx.setLineDash([.1, 39])
      ctx.lineCap = "round"
      layer(35, spring ? "#a32a18" : "#82bda0")
      if (progress > 0) {
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(500, 500)
        ctx.arc(500, 500, 750, -Math.PI / 2, (2 * progress - .5) * Math.PI)
        ctx.closePath()
        ctx.clip()
        layer(40, "#e79934")
        layer(35, "#ffec79")
        layer(30, "#fffddd")
        ctx.restore()
      }
      ctx.setLineDash([])
      layer(24, spring ? "#871b23" : "#155747")
    } else {
      layer(86, "#5a281f", 6)
      layer(78, "#a3512a", 5)
      layer(75, gradient("#ffe49d", "#f79241"), -2)
      layer(64, gradient("#ffc366", "#f0a552"))
      layer(54, gradient("#ffe295", "#ffd48a"))
      layer(39, "#b25a30")
      layer(32, gradient("#7e3620", "#d7813d"))
    }
    layer(20, rim)
    layer(12, deep)
    ctx.save()
    ctx.clip(p)
    ctx.fillStyle = gradient(light, dark)
    ctx.fillRect(0, 0, 1000, 1000)
    const { col, row, cells } = Bakery.layouts[lv.size]
    const unit = 900 / lv.size
    if (lv.trim === "sock") {
      ctx.fillStyle = "#fff6ddce"
      ctx.fillRect(0, 0, 1000, 50 + 2 * unit)
      ctx.save()
      ctx.lineWidth = 6
      ctx.setLineDash([14, 13])
      ctx.strokeStyle = "#c95537"
      ctx.strokeRect(0, 0, 1000, 50 + 2 * unit)
      ctx.restore()
    }
    ctx.fillStyle = "#fff8cf28"
    for (const i of cells) {
      if (i % 2 === 0) ctx.fillRect(50 + col(i) * unit, 50 + row(i) * unit, unit, unit)
    }
    layer(29, deep + "44", 5)
    layer(13, deep + "68", 4)
    layer(7, deep + "88", 2)
    if (lv.belt && canvas.id !== "frame") ctx.drawImage(rail(lv), 50, 50, 900, 900)
    if (lv.moons && canvas.id !== "frame") {
      const mark = moon("waiting")
      for (const i of lv.moons) ctx.drawImage(mark, 50 + col(i) * unit, 50 + row(i) * unit, unit, unit)
    }
    ctx.restore()
    if (lv.trim === "lantern") {
      const width = lv.size === 7 ? 328 : 252
      for (const y of [5, 937]) {
        ctx.beginPath()
        ctx.roundRect(500 - width / 2, y, width, 58, 22)
        ctx.fillStyle = "#aa1d25"
        ctx.fill()
        ctx.lineWidth = 8
        ctx.strokeStyle = "#ffcd63"
        ctx.stroke()
        ctx.strokeStyle = "#fff0a6"
        ctx.lineWidth = 5
        for (let i = -2; i <= 2; i++) {
          ctx.save()
          ctx.translate(500 + i * width / 5.5, y + 29)
          ctx.rotate(Math.PI / 4)
          ctx.strokeRect(-11, -11, 22, 22)
          ctx.restore()
        }
      }
    } else if (lv.trim === "ingot") {
      const gold = sprite(2, 190, false, available(MoonThemes.choose("spring")) ? MoonThemes.choose("spring") : MoonThemes.classic)
      for (const x of [165, 835]) {
        ctx.save()
        ctx.translate(x, 838)
        ctx.rotate(x < 500 ? -.45 : .45)
        ctx.drawImage(gold, -88, -88, 176, 176)
        ctx.restore()
      }
    } else if (lv.trim === "pine") {
      treeStar ??= sprite(2, 148, false, MoonThemes.classic)
      ctx.drawImage(treeStar, 458, -7, 84, 84)
    }
    ctx.restore()
  }
  function postcard({ card, message }) {
    const canvas = document.createElement("canvas")
    canvas.width = 1200
    canvas.height = 800
    const c = canvas.getContext("2d")
    c.imageSmoothingQuality = "high"
    const meta = Practice.summary(card), lv = Bakery.levels[card.start.level]
    const font = (size, weight = 800) => {
      c.font = weight + " " + size + 'px "PingFang SC","Microsoft Yahei","Noto Sans CJK SC",sans-serif'
    }
    function rect(x, y, w, h, radius, fill) {
      c.beginPath()
      c.roundRect(x, y, w, h, radius)
      c.fillStyle = fill
      c.fill()
    }
    function label(str, x, y, size, color, width, align = "left") {
      c.textAlign = align
      font(size)
      c.fillStyle = color
      c.fillText(str, x, y, width)
    }
    function lines(text, y, size, step, color, max) {
      font(size)
      const rows = [""]
      for (const letter of text) {
        if (rows.length < max && c.measureText(rows.at(-1) + letter).width > 554) rows.push("")
        rows[rows.length - 1] += letter
      }
      rows.forEach((row, i) => label(row, 582, y + i * step, size, color, 554))
    }
    rect(0, 0, 1200, 800, 0, "#fff2ca")
    for (let x = -850; x <= 1200; x += 80) {
      c.fillStyle = (x + 850) % 160 === 0 ? "#dc5346" : "#488594"
      c.beginPath()
      c.moveTo(x, 0)
      c.lineTo(x + 38, 0)
      c.lineTo(x + 838, 800)
      c.lineTo(x + 800, 800)
      c.fill()
    }
    rect(18, 18, 1164, 764, 14, "#fff6d9")
    rect(41, 41, 496, 718, 29, "#f3b569")
    c.save()
    rect(47, 47, 484, 706, 24, "#503269")
    c.clip()
    const sky = photos[theme.room] ?? (lv.moons || lv.cream ? photos.dawn : photos.night)
    const crop = sky.naturalHeight * 484 / 706
    c.drawImage(sky, (sky.naturalWidth - crop) * (theme.room ? .96 : .5), 0, crop, sky.naturalHeight, 47, 47, 484, 706)
    const shade = c.createLinearGradient(0, 350, 0, 760)
    shade.addColorStop(0, "#54204413")
    shade.addColorStop(1, "#380f42ed")
    rect(47, 47, 484, 706, 24, shade)
    c.fillStyle = "#fff4ab"
    c.beginPath()
    c.moveTo(151, 87)
    c.bezierCurveTo(63, 77, 67, 222, 159, 200)
    c.bezierCurveTo(188, 194, 206, 167, 206, 143)
    c.bezierCurveTo(162, 183, 106, 127, 151, 87)
    c.fill()
    for (const [x, y, r] of [[280, 139, 19], [406, 92, 12], [461, 232, 24], [107, 292, 14], [348, 193, 9]]) {
      c.beginPath()
      c.moveTo(x, y - r * 1.35)
      for (const [dx, dy] of [[r, 0], [0, r * 1.35], [-r, 0], [0, -r * 1.35]]) c.quadraticCurveTo(x, y, x + dx, y + dy)
      c.fill()
    }
    c.shadowColor = "#561435a8"
    c.shadowBlur = 21
    c.shadowOffsetY = 13
    c.drawImage(sprite(lv.guest + 12, 540), 62, 185, 447, 447)
    c.drawImage(sprite(10, 240), 315, 464, 185, 185)
    if (card.goal === "two") c.drawImage(sprite(10, 200), 204, 504, 153, 153)
    label(meta.guest + "的 " + meta.size + "×" + meta.size + " 烤盘", 289, 712, 41, "#fff6d9", 427, "center")
    c.restore()
    label("月光邮局", 581, 128, 56, "#994234", 320)
    label("M O O N   P O S T", 586, 172, 24, "#a76447", 329)
    c.save()
    c.translate(1050, 133)
    c.rotate(.13)
    rect(-88, -88, 176, 176, 8, "#e26447")
    c.strokeStyle = "#fff6d9"
    c.setLineDash([10, 10])
    c.lineWidth = 13
    c.stroke()
    rect(-70, -70, 140, 140, 3, "#fee6a3")
    c.drawImage(photos.mailbox, -67, -68, 134, 134)
    c.restore()
    c.lineWidth = 4
    c.strokeStyle = "#86554c9c"
    for (let j = 0; j < 3; j++) {
      const y = 156 + 14 * j
      c.beginPath()
      c.moveTo(845, y)
      c.bezierCurveTo(917, y - 35, 950, y + 28, 1010, y - 7)
      c.stroke()
    }
    lines(card.title, 293, 52, 63, "#713424", 2)
    for (let i = 0; i < 4; i++) rect(582, 449 + i * 51, 554, 2, 1, "#e4c797")
    lines(message || "给你留了一炉热面包，来试试这一步吧。", 437, 34, 51, "#975137", 4)
    rect(575, 637, 565, 71, 35, "#2b7675")
    label(meta.task + "  ·  " + card.limit + " 手  ·  " + meta.restriction, 857, 684, 33, "#fffbd7", 520, "center")
    label("在「月光消消乐」的邮局导入原图开玩", 858, 751, 28, "#975137", 558, "center")
    canvas.setAttribute("aria-label", card.title + " · " + meta.guest + " · " + message)
    return canvas
  }
  return { load, use, available, backdrop, name, words, line, sprite, gift, cloud, rail, connected, frame, moon, morning, postcard, cream: () => photos.cream.cloneNode(), mailbox: () => photos.mailbox.cloneNode() }
})()
