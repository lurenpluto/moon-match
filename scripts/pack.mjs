import { execFile, execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { copyFile, mkdir, readdir, readFile, stat, unlink } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { isDeepStrictEqual, promisify } from "node:util"

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
export const buckyRoot = process.env.BUCKYOS_ROOT || "/opt/buckyos"
const cli = join(buckyRoot, "bin/buckyos")
export const owner = "lurenpluto"
export const did = "did:bns:moon-match." + owner
export const appId = "moon-match." + owner + ".bns.did"
const exec = promisify(execFile)
export const json = async (path) => JSON.parse(await readFile(path, "utf8"))
export const sha = (bytes) => "sha256:" + createHash("sha256").update(bytes).digest("hex")

async function prepareSDK() {
  const tool = join(buckyRoot, "libexec/buckyos-tool")
  const dist = join(tool, "dist")
  const dest = join(root, "web/sdk")
  const files = new Map()
  const graph = JSON.parse(execFileSync(join(tool, "runtime/deno"), [
    "info",
    "--no-config",
    "--no-remote",
    "--json",
    join(dist, "browser.mjs"),
  ], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 }))
  for (const mod of graph.modules) {
    if (mod.error) throw Error(mod.error)
    const path = fileURLToPath(mod.specifier)
    const file = path.slice(dist.length + 1)
    if (!path.startsWith(dist + "/") || !/^[\w.-]+\.mjs$/.test(file)) throw Error("SDK 模块越界")
    files.set(file, path)
  }
  for (const name of ["LICENSE", "NOTICE"]) files.set(name, join(tool, name))
  await mkdir(dest, { recursive: true })
  for (const file of await readdir(dest)) {
    if (!files.has(file) && /^[\w.-]+-[a-f0-9]{8}\.mjs$/.test(file)) await unlink(join(dest, file))
  }
  for (const [file, path] of files) {
    const target = join(dest, file)
    const old = await readFile(target).catch((e) => {
      if (e.code !== "ENOENT") throw e
    })
    if (!old || !old.equals(await readFile(path))) await copyFile(path, target)
  }
  const { version } = JSON.parse(await readFile(join(tool, "package.json"), "utf8"))
  console.log("BuckyOS WebSDK " + version + " · " + files.size + " 个本地文件")
}

export async function runCli(args, env = process.env, signal) {
  const result = await exec(cli, ["--non-interactive", ...args], {
    cwd: root,
    env,
    signal,
    maxBuffer: 8 * 1024 * 1024,
  }).catch(
    (error) => {
      if (!error.stdout || signal?.aborted) {
        throw Error(signal?.aborted ? "已取消部署" : "CLI 执行失败，请检查本机 BuckyOS 工具")
      }
      return { stdout: error.stdout, failed: true }
    },
  )
  let payload
  try {
    payload = JSON.parse(result.stdout)
  } catch {
    throw Error("CLI 返回了无效的 JSON")
  }
  if (payload.ok !== true || result.failed) {
    const { code, message, details } = payload.error ?? {}
    const task = details?.task_id
    throw Object.assign(
      Error(`${code ?? "CLI"} ${message ?? "执行失败"}${task ? "，任务 " + task : ""}`),
      { code, details },
    )
  }
  return payload.data
}

export function matchesDigest(actual, expected) {
  return /^sha256:[0-9a-f]{64}$/.test(expected) &&
    (actual === expected || actual === expected.slice("sha256:".length))
}

export function noScopes(permissions) {
  return permissions === undefined || Array.isArray(permissions) && permissions.length === 0
}

export const versionTag = (version) => '<meta name="version" content="' + version + '">'

export function checkProfile(doc) {
  return doc?.selector_type === "static" && doc.categories?.length === 1 &&
    doc.categories[0] === "web" && noScopes(doc.permissions) &&
    isDeepStrictEqual(doc.service_config_tips, {
      storage_quota_mib: 8,
      buckets: {
        saves: { kind: "data", data_policy: "app_data", versioning: false },
        postcards: { kind: "data", data_policy: "temp", versioning: false, quota_mib: 3, default_ttl_days: 7 },
      },
    })
}

export function desktopIcon(bytes) {
  if (bytes.length < 24 ||
    bytes.toString("hex", 0, 8) !== "89504e470d0a1a0a" || bytes.toString("ascii", 12, 16) !== "IHDR" ||
    bytes.readUInt32BE(16) !== 256 || bytes.readUInt32BE(20) !== 256) {
    throw Error("桌面图标应为 256×256 的 PNG")
  }
  const iconDigest = sha(bytes)
  const revision = iconDigest.split(":")[1].slice(0, 8)
  return { iconDigest, iconPath: "/icon.png?v=" + revision }
}

export async function checkPackage() {
  const manifest = await json(join(root, "dapp_meta/app.json"))
  const packaging = await json(join(root, "dapp_meta/pikg.json"))
  const { version } = manifest
  const index = await readFile(join(root, "web/index.html"), "utf8")
  const icon = desktopIcon(await readFile(join(root, "web/icon.png")))
  if (manifest.presentation?.links?.app_icon_url !== icon.iconPath ||
    !index.includes('href="' + icon.iconPath.slice(1) + '"')) {
    throw Error("请将应用和网页的图标地址同步到 " + icon.iconPath)
  }
  if (
    !/^\d+\.\d+\.\d+$/.test(version) || manifest.did !== did || !checkProfile(manifest) ||
    packaging.pikg_file !== `moon-match-${version}.pikg` || !index.includes(versionTag(version))
  ) throw Error("应用身份、类型、网页版本或包名不一致")
  const path = join(root, "dapp_dist", packaging.pikg_file)
  const bytes = await readFile(path).catch((e) => {
    if (e.code === "ENOENT") throw Error("尚未打包，请先运行 ./moon-match pack")
    throw e
  })
  const info = await runCli(["pikg", "info", path])
  const { app, app_doc: doc, subpackages } = info
  const digest = sha(bytes)
  const web = subpackages?.[0]
  if (
    !info.valid || info.offline_content_validation !== "passed" || !info.canonical_match ||
    !matchesDigest(info.pikg_digest, digest) || app?.did !== did || app.app_id !== appId ||
    app.owner !== "did:bns:" + owner || app.app_type !== "web" || app.version !== version ||
    !app.app_doc_object_id || !checkProfile(doc) || doc.presentation?.links?.app_icon_url !== icon.iconPath ||
    subpackages?.length !== 1 ||
    web.key !== "web" || !web.required || !web.pkg_objid || doc.pkg_list?.web?.pkg_objid !== web.pkg_objid
  ) throw Error("月光消消乐 PIKG 的应用、版本、内容摘要、权限或静态网页子包不匹配")
  const signature = info.signature_validation === "not-present" ? "未签名" : info.signature_validation
  console.log(`月光消消乐 ${version} · ${signature} · ${digest}\n${path}`)
  return { version, path, digest, objectId: app.app_doc_object_id, webObject: web.pkg_objid, ...icon }
}

export async function build() {
  console.log("正在检查元数据并打包游戏…")
  const result = await runCli(["pikg", "doctor", "dapp_meta"])
  if (!result.healthy) throw Error("元数据检查未通过，请运行 buckyos pikg doctor dapp_meta")
  await prepareSDK()
  const inputs = await Promise.all(["web", "dapp_meta"].map(async (dir) => {
    const base = join(root, dir)
    const files = await readdir(base, { recursive: true })
    return Promise.all(files.map(async (file) => (await stat(join(base, file))).mtimeMs))
  }))
  const env = {
    ...process.env,
    SOURCE_DATE_EPOCH: process.env.SOURCE_DATE_EPOCH ??
      String(Math.floor(Math.max(...inputs.flat()) / 1000)),
  }
  await runCli(["pikg", "build", "dapp_meta"], env)
  await runCli(["pikg", "pack", "dapp_dist"], env)
  return checkPackage()
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  build().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
