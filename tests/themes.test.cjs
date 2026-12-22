const test = require("node:test")
const assert = require("node:assert/strict")
const Themes = require("../web/themes.js")

test("按本机月份换装，手动选择跨月保留", () => {
  const dates = [new Date(2026, 10, 30, 23, 59), new Date(2026, 11, 1), new Date(2026, 11, 31, 23, 59), new Date(2027, 0, 1)]
  assert.deepEqual(dates.map((date) => Themes.choose("auto", date).id), ["classic", "christmas", "christmas", "classic"])
  for (const date of dates) {
    for (const skin of Themes.all) assert.equal(Themes.choose(skin.id, date), skin)
    assert.equal(Themes.choose("__proto__", date), Themes.classic)
  }
})

test("每套节日装有六枚独立棋子，四种烤盘配色和各自的曲名", () => {
  assert.equal(new Set(Themes.all.map((skin) => skin.id)).size, Themes.all.length)
  assert.equal(new Set(Themes.all.map((skin) => skin.song)).size, Themes.all.length)
  for (const skin of Themes.all) {
    if (skin === Themes.classic) continue
    assert.equal(new Set(skin.names).size, 6)
    assert.equal(skin.colors.length, 4)
    assert.equal(skin.clips.length, 6)
    for (const [i, [x, y, w, h]] of skin.clips.entries()) {
      assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0)
      for (const [a, b, c, d] of skin.clips.slice(0, i)) assert.ok(x >= a + c || x + w <= a || y >= b + d || y + h <= b)
    }
  }
})

test("音乐和换装只写到设备偏好，受限或损坏的存储不妨碍开局", () => {
  const data = new Map()
  const device = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) }
  const defaults = { choice: "auto", volume: 40 }
  assert.deepEqual(Themes.read(), defaults)
  assert.doesNotThrow(() => Themes.write(defaults))
  for (const bad of ["not json", "null", '{"choice":"constructor","volume":-2}', '{"volume":"40"}', '{"volume":101}']) {
    data.set("moon-match.ambience.v1", bad)
    assert.deepEqual(Themes.read(device), defaults)
  }
  const off = { choice: "christmas", volume: 0 }
  Themes.write(off, device)
  assert.deepEqual(Themes.read(device), off)
  assert.deepEqual([...data.keys()], ["moon-match.ambience.v1"])
})
