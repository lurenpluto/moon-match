"use strict"

const BakerySave = ((B) => {
  const level = (id) => Number.isInteger(id) && id >= 0 && id < B.levels.length
  const count = (n) => Number.isSafeInteger(n) && n >= 0
  const recipe = (r) => r === null || B.validRecipe(r)
  const stars = (v, size) => Array.isArray(v) && v.length === size && v.every((n) => count(n) && n <= 3)
  const expand = (v) => B.levels.map((_, i) => v[i] ?? 0)
  function validCover(g, lv) {
    if (!lv.cover) return g.cover === undefined
    if (!Array.isArray(g.cover) || g.cover.length !== B.cells.length || !g.cover.every((d, i) =>
      [0, 1, 2, 3].includes(d) && (d === 0 || (d === lv.cover[i] || d === 1 && lv.cover[i] === 3) &&
        B.food(g.tiles[i]) && !g.jam.includes(i)))) return false
    return [1, 2].every((layer) => {
      const k = 18 + layer
      return g.got[k] + g.cover.filter((d) => d & layer).length === (lv.goals[k] || 0)
    })
  }
  function validGame(g) {
    if (!g || !level(g.level) || typeof g.slow !== "boolean" || !recipe(g.recipe)) return false
    const lv = B.levels[g.level]
    if (
      !count(g.seed) || g.seed > 0xffffffff || !count(g.used) || !count(g.steps) || !count(g.score) ||
      ![0, 1].includes(g.pin) || ![0, 1].includes(g.fold) ||
      !Array.isArray(g.got) || g.got.length !== (lv.cover ? 21 : 12) || !g.got.every(count) ||
      !Array.isArray(g.tiles) || g.tiles.length !== 49 ||
      !g.tiles.every((id, i) => lv.live[i] ? B.food(id) || B.power(id) : id === -1) ||
      !Array.isArray(g.jam) || !g.jam.every((i) => count(i) && lv.live[i]) ||
      new Set(g.jam).size !== g.jam.length || !Array.isArray(g.flavors) ||
      !g.flavors.every(B.food) || !!g.jam.length !== !!g.flavors.length ||
      g.flavors.length * 3 > g.jam.length || g.steps > lv.steps ||
      (!g.slow && g.steps + g.used !== lv.steps) || (g.slow && ![0, lv.steps].includes(g.steps))
    ) return false
    if (!validCover(g, lv)) return false
    const won = Object.entries(lv.goals).every(([k, need]) => g.got[k] >= need)
    const status = won ? "won" : !g.slow && !g.steps ? "lost" : "playing"
    return g.status === status && !B.matches(g.tiles, g.cover).length && B.turns(g).length > 0
  }

  function fresh() {
    return { version: 3, stars: expand([]), seen: [], lessons: true, sound: true, custom: null, game: B.start() }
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
    if (!s || s.version !== version || !stars(s.stars, version === 2 ? 6 : B.levels.length) ||
      typeof s.sound !== "boolean" || !recipe(s.custom) || !validGame(s.game)) throw Error("invalid save")
    if (version === 2 && s.game.level < 6) {
      return { ...fresh(), stars: expand(s.stars), game: s.game, sound: s.sound, custom: s.custom }
    }
    if (version !== 3 || typeof s.lessons !== "boolean" || !Array.isArray(s.seen) ||
      !s.seen.every((id) => typeof id === "string")) throw Error("invalid discoveries")
    return s
  }
  function open(owner, storage) {
    const suffix = owner ? ".account." + encodeURIComponent(owner) : ""
    const key = "moon-match.v3" + suffix
    let raw, data, legacy, warning = ""
    try {
      raw = storage.getItem(key)
      if (raw !== null) data = decode(raw, 3)
      else {
        const previous = storage.getItem("moon-match.v2" + suffix)
        if (previous !== null) data = decode(previous, 2)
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
    return { data: data ?? fresh(), legacy, warning, write }
  }
  return { open, validGame }
})(typeof module === "undefined" ? Bakery : require("./engine.js"))
if (typeof module !== "undefined") module.exports = BakerySave
