"use strict"

const BakerySave = ((B) => {
  const level = (id) => Number.isInteger(id) && id >= 0 && id < B.levels.length
  const count = (n) => Number.isSafeInteger(n) && n >= 0
  const recipe = (r) => r === null || B.validRecipe(r)
  const stars = (v, size) => Array.isArray(v) && v.length === size && v.every((n) => count(n) && n <= 3)
  const expand = (v) => B.levels.map((_, i) => v[i] ?? 0)
  function validCover(g, lv) {
    if (!lv.cover) return g.cover === undefined
    if (!Array.isArray(g.cover) || g.cover.length !== g.tiles.length) return false
    if (lv.cream) {
      const allowed = new Set(lv.cream.map((i) => {
        const k = lv.belt?.indexOf(i) ?? -1
        return k < 0 ? i : lv.belt[(k + g.used % lv.belt.length) % lv.belt.length]
      }))
      return g.cover.every((d, i) => d === 0 ||
        d === B.CREAM && allowed.has(i) && B.food(g.tiles[i]) && !g.jam.includes(i)) &&
        g.got[B.CLOUD] + g.cover.filter(Boolean).length === lv.cream.length
    }
    if (lv.midnight) {
      if (!g.cover.every((d, i) => d === 0 || (d === lv.cover[i] || d === B.DOUGH && lv.dough) &&
        B.food(g.tiles[i]) && !g.jam.includes(i))) return false
      const left = (d) => g.cover.filter((layer) => layer === d).length
      if (lv.tin && (g.got[23] > lv.knocks || left(B.TIN) !== (g.got[23] < lv.knocks ? lv.tin.length : 0))) return false
      if (lv.rope && g.got[21] + left(B.ROPE) !== lv.rope.length) return false
      if (lv.ice && g.got[22] + left(B.ICE) !== lv.ice.length) return false
      if (lv.dough) {
        const grown = left(B.DOUGH) + g.got[24] - lv.dough.length
        if (left(B.DOUGH) > lv.cap || grown < 0 || grown > g.used) return false
      }
      return true
    }
    if (!g.cover.every((d, i) =>
      [0, 1, 2, 3].includes(d) && (d === 0 || (d === lv.cover[i] || d === 1 && lv.cover[i] === 3) &&
        B.food(g.tiles[i]) && !g.jam.includes(i)))) return false
    return [1, 2].every((layer) => {
      const k = 18 + layer
      return g.got[k] + g.cover.filter((d) => d & layer).length === (lv.goals[k] || 0)
    })
  }
  function validWorkshop(g, lv) {
    if (lv.cream) {
      const eggs = g.tiles.filter((id) => id === B.EGG).length
      if (eggs > 2 || g.got[B.EGG] + eggs > (lv.goals[B.EGG] ?? 0) || g.got[B.BASKET]) return false
    }
    const oven = g.oven
    if (!lv.oven) return oven === undefined && !g.got[B.CROISSANT]
    if (!oven || Object.keys(oven).length !== 4 || !Number.isInteger(oven.at) ||
      !count(oven.left) || !count(oven.next) || !count(oven.burnt) ||
      oven.burnt + g.got[B.CROISSANT] + Number(oven.at >= 0) > 2) return false
    if (oven.at === -1) return oven.left === 0
    return B.food(g.tiles[oven.at]) && !g.cover[oven.at] && oven.left > 0 && oven.left <= lv.oven
  }
  function validGame(g, trip) {
    if (!g || !(trip ? trip.main.includes(g.level) : level(g.level)) || typeof g.slow !== "boolean" || !recipe(g.recipe)) return false
    const lv = B.catalog[g.level]
    if (
      !count(g.seed) || g.seed > 0xffffffff || !count(g.used) || !count(g.steps) || !count(g.score) ||
      ![0, 1].includes(g.pin) || ![0, 1].includes(g.fold) ||
      !Array.isArray(g.got) || g.got.length !== lv.counters || !g.got.every(count) ||
      !Array.isArray(g.tiles) || g.tiles.length !== lv.size ** 2 ||
      !g.tiles.every((id, i) => lv.live[i] ? B.food(id) || B.power(id) || lv.lanes && id === B.EGG && lv.live[i + lv.size] : id === -1) ||
      !Array.isArray(g.jam) || !g.jam.every((i) => count(i) && lv.live[i]) ||
      new Set(g.jam).size !== g.jam.length || !Array.isArray(g.flavors) ||
      !g.flavors.every(B.food) || !!g.jam.length !== !!g.flavors.length ||
      g.flavors.length * 3 > g.jam.length || g.steps > lv.steps ||
      (!g.slow && g.steps + g.used !== lv.steps) || (g.slow && ![0, lv.steps].includes(g.steps))
    ) return false
    if (!validCover(g, lv) || !validWorkshop(g, lv)) return false
    if (lv.lanterns) {
      if (!Array.isArray(g.lit) || new Set(g.lit).size !== g.lit.length ||
        !g.lit.every((i) => lv.lanterns.some(([left]) => left === i)) || g.got[B.LANTERN] !== g.lit.length) return false
    } else if (lv.moons) {
      if (!Array.isArray(g.lit) || new Set(g.lit).size !== g.lit.length ||
        !g.lit.every((i) => lv.moons.includes(i)) || g.lit.length !== g.got[B.MOON] ||
        g.lit.length && !g.got[10]) return false
    } else if (g.lit !== undefined) return false
    const won = B.complete(g)
    const status = won ? "won" : !g.slow && !g.steps ? "lost" : "playing"
    return g.status === status && !B.matches(g.tiles, g.cover).length && B.turns(g).length > 0
  }

  function fresh() {
    return { version: 5, stars: expand([]), seen: [], lessons: true, sound: true, custom: null, game: B.start() }
  }
  function migrate(old) {
    if (!old || old.version !== undefined || !level(old.level) || old.level >= 6 || typeof old.slow !== "boolean" ||
      typeof old.sound !== "boolean" || !stars(old.stars, 6) || !recipe(old.recipe) || !recipe(old.custom)) {
      throw Error("invalid legacy save")
    }
    return {
      ...fresh(), stars: expand(old.stars), sound: old.sound, custom: old.custom,
      game: B.start(old.level, old.slow, old.recipe),
    }
  }
  function decode(raw, version) {
    const s = JSON.parse(raw)
    const size = version === 2 ? 6 : version === 3 ? 9 : version === 4 ? 14 : s?.stars?.length === 20 ? 20 : B.levels.length
    if (!s || s.version !== version || !stars(s.stars, size) || typeof s.sound !== "boolean" ||
      !recipe(s.custom) || !validGame(s.game) || s.game.level >= size) throw Error("invalid save")
    if (version === 2) {
      return { ...fresh(), stars: expand(s.stars), game: s.game, sound: s.sound, custom: s.custom }
    }
    if (typeof s.lessons !== "boolean" || !Array.isArray(s.seen) ||
      !s.seen.every((id) => typeof id === "string")) throw Error("invalid discoveries")
    return { ...s, version: 5, stars: expand(s.stars) }
  }
  function open(owner, storage) {
    const suffix = owner ? ".account." + encodeURIComponent(owner) : ""
    const key = "moon-match.v5" + suffix
    let raw, data, legacy, warning = ""
    try {
      raw = storage.getItem(key)
      if (raw !== null) data = decode(raw, 5)
      for (const version of [4, 3, 2]) {
        if (data) break
        const previous = storage.getItem("moon-match.v" + version + suffix)
        if (previous !== null) data = decode(previous, version)
      }
      if (!data) {
        const old = storage.getItem("moon-match.v1")
        if (old !== null) {
          if (owner) legacy = migrate(JSON.parse(old))
          else data = migrate(JSON.parse(old))
        }
      }
    } catch {
      warning = "读不到本机存档，已保留原记录。本次进度暂不保存。"
    }
    function write(value) {
      if (warning) return warning
      try {
        if (storage.getItem(key) !== raw) {
          warning = "另一页已更新进度，本页暂停保存。刷新后可读取最新存档。"
        } else {
          const next = JSON.stringify(value)
          storage.setItem(key, next)
          raw = next
        }
      } catch {
        warning = "浏览器无法保存进度，离开前请检查存储空间或权限。"
      }
      return warning
    }
    return { data: data ?? fresh(), hasData: !!data, legacy, warning, write }
  }
  return { open, validGame, fresh }
})(typeof module === "undefined" ? Bakery : require("./engine.js"))
if (typeof module !== "undefined") module.exports = BakerySave
