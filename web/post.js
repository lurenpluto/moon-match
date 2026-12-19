"use strict"

const MoonPost = ((Sync) => {
  const encoder = new TextEncoder()
  const decoder = new TextDecoder("utf-8", { fatal: true })
  const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)
  const tag = encoder.encode("moon-match\0\0\0\0\0")
  const maxFile = 6 * 1024 * 1024
  const maxBody = 16384
  const text = (s, limit) => typeof s === "string" && s.length <= limit &&
    !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(s)
  const validTitle = (s) => text(s, 24) && !!s.trim()
  function create(source, title, message) {
    if (!validTitle(title) || !text(message, 60) ||
      source.start?.recipe && !text(source.start.recipe.name, 16)) throw Error("text")
    const card = Sync.favorite(source, title)
    return { type: "moon-match.postcard", version: 1, rules: card.start.level >= 20 ? 2 : 1, card, message: message.trim() }
  }
  function parse(raw) {
    if (typeof raw !== "string" || encoder.encode(raw).length > maxBody) throw Error("size")
    let data
    try { data = JSON.parse(raw) } catch { throw Error("invalid") }
    if (data?.type !== "moon-match.postcard") throw Error("invalid")
    if (data.version !== 1 || ![1, 2].includes(data.rules)) throw Error("version")
    try {
      const letter = create(data.card, data.card.title, data.message)
      if (!Sync.equal(letter, data)) throw Error()
      return letter
    } catch { throw Error("invalid") }
  }
  function checksum(bytes) {
    let crc = -1
    for (const byte of bytes) {
      crc ^= byte
      for (let i = 0; i < 8; i++) crc = crc >>> 1 ^ (crc & 1 ? 0xedb88320 : 0)
    }
    return (crc ^ -1) >>> 0
  }
  function embed(png, letter) {
    const body = encoder.encode(JSON.stringify(letter))
    if (body.length > maxBody) throw Error("size")
    const extra = new Uint8Array(12 + tag.length + body.length)
    const view = new DataView(extra.buffer)
    view.setUint32(0, extra.length - 12)
    extra.set(encoder.encode("iTXt"), 4)
    extra.set(tag, 8)
    extra.set(body, 8 + tag.length)
    view.setUint32(extra.length - 4, checksum(extra.subarray(4, -4)))
    const result = new Uint8Array(png.length + extra.length)
    result.set(png.subarray(0, -12))
    result.set(extra, png.length - 12)
    result.set(png.subarray(-12), result.length - 12)
    return result
  }
  function unpack(png) {
    if (png.byteLength > maxFile) throw Error("size")
    if (!signature.every((n, i) => n === png[i])) throw Error("format")
    const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
    let raw, image = false
    for (let i = 8; i + 12 <= png.length;) {
      const length = view.getUint32(i), end = i + length + 8
      if (end + 4 > png.length) throw Error("invalid")
      const kind = String.fromCharCode(...png.subarray(i + 4, i + 8))
      if (i === 8 && (kind !== "IHDR" || length !== 13)) throw Error("invalid")
      if (kind === "IDAT") image = true
      if (kind === "iTXt" && length >= tag.length && tag.every((n, k) => n === png[i + 8 + k])) {
        if (raw !== undefined || length > tag.length + maxBody ||
          checksum(png.subarray(i + 4, end)) !== view.getUint32(end)) throw Error("invalid")
        try { raw = decoder.decode(png.subarray(i + 8 + tag.length, end)) } catch { throw Error("invalid") }
      }
      if (kind === "IEND") {
        if (!image || length || end + 4 !== png.length) throw Error("invalid")
        if (raw === undefined) throw Error("missing")
        return parse(raw)
      }
      i = end + 4
    }
    throw Error("invalid")
  }
  return { create, parse, embed, unpack, maxFile, maxBody, validTitle }
})(typeof module === "undefined" ? BakerySync : require("./sync.js"))
if (typeof module !== "undefined") module.exports = MoonPost
