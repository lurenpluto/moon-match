import MoonFestivals from "../web/festivals.js"
import MoonThemes from "../web/themes.js"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
process.chdir(fileURLToPath(new URL("../", import.meta.url)))
const read = (name) => readFileSync("web/" + name, "utf8")
const data = (file) => "data:image/png;base64," + readFileSync("web/" + file).toString("base64")
const assets = Object.fromEntries(
  ["pantry", "friends", "logo", "night", "dawn", "midnight", "cream", "mailbox", "workshop"].map((key) => [key, data("art/" + key + ".png")]),
)
for (const key of MoonThemes.artwork) {
  assets[key] = "data:image/webp;base64," + readFileSync("web/art/" + key + ".webp").toString("base64")
}
for (const key of ["snow", "morning", "oven", ...MoonFestivals.all.map((trip) => trip.art)]) {
  assets[key] = "data:image/webp;base64," + readFileSync("web/art/trail-" + key + ".webp").toString("base64")
}
const audio = Object.fromEntries(MoonThemes.all.filter((skin) => skin.music).map(({ id, music }) =>
  [id, "data:audio/mpeg;base64," + readFileSync("web/" + music).toString("base64")]))
const css = read("game.css")
const boot = "window.moonAudio=" + JSON.stringify(audio) + ";window.moonArt=" + JSON.stringify(assets) +
  ';document.querySelectorAll("[data-logo]").forEach(x=>x.src=moonArt.logo);'
const scripts = []
const html = read("index.html")
  .replace(/<script defer src="([^"]+)"><\/script>/g, (_, file) => {
    scripts.push(read(file))
    return ""
  })
  .replace(/href="icon\.png\?v=[a-f0-9]{8}"/, 'href="' + data("icon.png") + '"')
  .replaceAll('src="art/logo.png"', "data-logo")
  .replace('<link rel="stylesheet" href="game.css">', () => "<style>" + css + "</style>")
  .replace(
    "</body>",
    () => [boot, ...scripts].map((text) => "<script>\n" + text + "\n</script>").join("\n") + "\n</body>",
  )
mkdirSync("dist", { recursive: true })
writeFileSync("dist/moon-match.html", html)
console.log("dist/moon-match.html")
