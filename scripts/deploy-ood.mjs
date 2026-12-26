import {
  appId,
  buckyRoot,
  build,
  checkPackage,
  did,
  json,
  matchesDigest,
  noScopes,
  owner,
  root,
  runCli,
  sha,
  versionTag,
} from "./pack.mjs"
import MoonFestivals from "../web/festivals.js"
import MoonThemes from "../web/themes.js"
import { execFile } from "node:child_process"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { createInterface } from "node:readline/promises"
import { Writable } from "node:stream"
import { setTimeout as delay } from "node:timers/promises"
import { pathToFileURL } from "node:url"
import { promisify } from "node:util"

const zone = "lurenpluto.web3.buckyos.ai"
const endpoint = "http://127.0.0.1:3180"
const instance = appId + "@" + owner
const gatewayFile = join(buckyRoot, "etc/node_gateway_info.json")
const exec = promisify(execFile)
const cancelled = new AbortController()
const signal = cancelled.signal
const usage = `./moon-match deploy [--build] [--check] | --probe
  不带参数    在本机 OOD 安装或升级已打好的包
  --build     先从 web/ 重新构建
  --check     只离线验包，可与 --build 连用
  --probe     免登录检查本机 HTTPS 资源及公网 IPv4 首页和图标`

export async function requestAdminSession(password, fetcher = fetch) {
  const { buckyos, VerifyHubClient } = await import(
    pathToFileURL(join(buckyRoot, "libexec/buckyos-tool/dist/node.mjs"))
  )
  const nonce = Date.now()
  const rpc = new buckyos.kRPCClient(endpoint + "/kapi/verify-hub", null, nonce, {
    fetcher: (url, init) =>
      fetcher(url, {
        ...init,
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
      }),
  })
  const result = await new VerifyHubClient(rpc).sudoByPassword({
    username: owner,
    password: buckyos.hashPassword(owner, password, nonce),
    target: { kind: "system", service_id: "control-panel" },
    login_nonce: nonce,
    expires_in_secs: 600,
  })
  if (!result.session_token) throw Error("认证未返回管理员会话")
  return result.session_token
}

export async function readPassword() {
  if (!process.stdin.isTTY || !process.stderr.isTTY) {
    throw Error("请在这台 OOD 的交互终端运行 ./moon-match deploy，密码只在本机隐藏输入")
  }
  const output = new Writable({
    write(_chunk, _encoding, done) {
      done()
    },
  })
  const prompt = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 })
  prompt.on("SIGINT", () => cancelled.abort())
  process.stderr.write("BuckyOS lurenpluto 登录密码（输入不显示） ")
  try {
    const value = await prompt.question("", { signal })
    if (!value) throw Error("密码不能为空")
    return value
  } finally {
    prompt.close()
    process.stdin.pause()
    process.stderr.write("\n")
  }
}

export async function bump(directory, expected, rebuild) {
  const paths = ["app.json", "pikg.json"].map((name) => join(directory, "dapp_meta", name))
  paths.push(join(directory, "web/index.html"))
  const original = await Promise.all(paths.map((path) => readFile(path, "utf8")))
  const [app, pkg] = original.slice(0, 2).map((text) => JSON.parse(text))
  const m = /^(\d+\.\d+)\.(\d+)$/.exec(expected)
  if (
    !m || app.did !== did || app.version !== expected || pkg.pikg_file !== `moon-match-${expected}.pikg`
  ) throw Error("本地元数据已变动，停止升版")
  const stamp = versionTag(expected)
  if (!original[2].includes(stamp)) throw Error("月光消消乐页面显示版本与包不一致")
  app.version = m[1] + "." + (BigInt(m[2]) + 1n)
  pkg.pikg_file = `moon-match-${app.version}.pikg`
  try {
    await writeFile(
      paths[0],
      original[0].replace(/("version"\s*:\s*")[^"]+"/, (_, prefix) => prefix + app.version + '"'),
    )
    await writeFile(paths[1], original[1].replace(`moon-match-${expected}.pikg`, pkg.pikg_file))
    await writeFile(paths[2], original[2].replace(stamp, versionTag(app.version)))
    const result = await rebuild()
    if (result.version !== app.version) throw Error("重新打包后版本不一致")
    return result
  } catch (error) {
    for (const [i, value] of original.entries()) await writeFile(paths[i], value)
    throw error
  }
}

export async function install(run, candidate, planFile, rebuild) {
  const identity = await run(["auth", "whoami"])
  if (identity.principal !== owner || identity.appid !== "control-panel") {
    throw Error("需要 lurenpluto 的 Control Panel 会话")
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    const args = ["app", "install", candidate.path]
    let checked
    try {
      checked = await run([...args, "--dry-run"])
    } catch (error) {
      if (error.code !== "PLAN_REQUIRED" || attempt !== 0) throw error
      await run(["app", "fetch", candidate.path, "--owner", owner, "--plan", planFile])
      args.push("--plan", planFile)
      checked = await run([...args, "--dry-run"])
    }
    const { plan, source } = checked
    const kind = plan?.plan_use
    const allowed = args.includes("--plan") ? ["FRESH_INSTALL"] : ["UPGRADE", "SATISFIED"]
    const mismatches = []
    if (plan?.app?.did !== did) mismatches.push("plan.app.did")
    if (plan?.owner_user_id !== owner) mismatches.push("plan.owner_user_id")
    if (plan?.app_instance_id !== instance) mismatches.push("plan.app_instance_id")
    if (plan?.app?.version !== candidate.version) mismatches.push("plan.app.version")
    if (plan?.app?.object_id !== candidate.objectId) mismatches.push("plan.app.object_id")
    if (!matchesDigest(source?.pikg_digest, candidate.digest)) mismatches.push("source.pikg_digest")
    if (!allowed.includes(kind)) mismatches.push("plan.plan_use")
    if (mismatches.length) {
      throw Error(`预检字段 ${mismatches.join("、")} 不匹配，已停止提交`)
    }
    const permissions = plan.install_params?.permissions ?? []
    if (!noScopes(permissions)) throw Error("月光消消乐预检包含额外权限，停止提交")
    console.log("预检", kind, plan.app.version, plan.owner_user_id, checked.status?.readiness ?? "")
    if (kind === "SATISFIED") return { candidate, submitted: { action: "satisfied" } }
    try {
      const submitted = await run(args)
      return { candidate, submitted }
    } catch (error) {
      const refusal = error.details?.version_rejection
      if (
        attempt !== 0 || kind !== "UPGRADE" || error.code !== "VERSION_REJECTED" ||
        refusal?.code !== "same_version_different_content" || refusal.version !== candidate.version
      ) throw error
      console.log("同版本内容不同，递增一次补丁版本后重新预检")
      candidate = await rebuild(candidate.version)
    }
  }
}

export function route(info, candidate) {
  if (info.node_info?.this_zone_host !== zone) throw Error("本机 Zone 与目标不符")
  const [label, app] =
    Object.entries(info.app_info ?? {}).find(([key, v]) =>
      /^[a-z0-9-]+$/.test(key) && v?.app_instance_id === instance && !v.service_id
    ) ?? []
  if (!label) throw Error("本机尚未登记月光消消乐的 Web 路由")
  if (
    app.app_id !== appId || app.app_owner_user_id !== owner || app.access_mode !== "public" ||
    !candidate.webObject || app.dir_pkg_objid !== candidate.webObject ||
    app.deployment?.app_instance_id !== instance ||
    app.deployment?.app_doc_object_id !== candidate.objectId ||
    !matchesDigest(app.deployment?.pikg_digest, candidate.digest)
  ) throw Error("月光消消乐的路由、访问范围或部署摘要未匹配")
  return label + "." + zone
}

const timing = ["time_namelookup", "time_connect", "time_appconnect", "time_starttransfer", "time_total"]
const report = "\n%{http_code}\t%{content_type}\t" + timing.map((name) => "%{" + name + "}").join("\t")

function timeoutDetail(stdout) {
  if (!Buffer.isBuffer(stdout)) return ""
  const [, , ...times] = stdout.toString("utf8", stdout.lastIndexOf("\n") + 1).split("\t")
  if (times.length !== timing.length || times.some((t) => !/^\d+(?:\.\d+)?$/.test(t))) return ""
  const [dns, tcp, tls, first, total] = times.map(Number)
  const stage = first ? "已收到首字节" : tls ? "已完成 TLS 握手" : tcp ? "已完成 TCP 连接" :
    dns ? "已完成 DNS 解析，TCP/TLS 连接尚未就绪" : "未取得 DNS 计时"
  return " · " + stage + " · 总计 " + Math.round(total * 1000) + " ms"
}

export async function httpsAsset(host, path, ipv4 = false, run = exec) {
  const routeArgs = ipv4
    ? ["--ipv4", "--connect-timeout", "8", "--max-time", "12"]
    : ["--resolve", host + ":443:127.0.0.1", "--max-time", "6"]
  let stdout
  try {
    const response = await run("/usr/bin/curl", [
      "-q", "--noproxy", "*", "--silent", "--show-error", ...routeArgs,
      "-H", "Cache-Control: no-cache", "-w", report, `https://${host}${path}`,
    ], { signal, encoding: "buffer", maxBuffer: 8 * 1024 * 1024 })
    stdout = response.stdout
  } catch (error) {
    signal.throwIfAborted()
    const reason = {
      6: "DNS 解析失败", 7: "TCP 连接失败", 28: "请求超时", 35: "TLS 握手失败",
      52: "响应为空", 56: "接收中断", 60: "TLS 证书校验失败",
    }[error.code] ?? "请求失败"
    const detail = error.code === 28 ? timeoutDetail(error.stdout) : ""
    throw Object.assign(Error(`${path} ${reason}（curl ${error.code}）${detail}`), {
      transient: [6, 7, 16, 28, 35, 52, 56, 92].includes(error.code),
    })
  }
  const split = stdout.lastIndexOf("\n")
  const [code, type, ...seconds] = stdout.toString("utf8", split + 1).split("\t")
  if (code !== "200") {
    throw Object.assign(Error(`${path} HTTP ${code}`), { transient: ["502", "503", "504"].includes(code) })
  }
  if (path.endsWith(".mjs") && !/^(?:application|text)\/(?:x-)?(?:java|ecma)script\b/i.test(type)) {
    throw Error(path + " 的模块类型不正确")
  }
  if (path.startsWith("/icon.png") && !/^image\/png\b/i.test(type)) throw Error("图标类型不是 PNG")
  if (path === "/" && !/^text\/html\b/i.test(type)) throw Error("首页类型不是 HTML")
  const [dns, tcp, tls, first, total] = seconds.map((s) => Math.round(Number(s) * 1000))
  const data = stdout.subarray(0, split)
  const stats = `DNS ${dns} ms · TCP ${tcp - dns} ms · TLS ${tls - tcp} ms · 首字节 ${first} ms · 总计 ${total} ms · ${data.length} B`
  return { data, stats }
}

async function localHttps(host, path) {
  return (await httpsAsset(host, path)).data
}

function checkHome(page, candidate) {
  if (
    !page.includes("<title>月光消消乐 · 月亮面包房</title>") || !page.includes(versionTag(candidate.version))
  ) {
    throw Error("尚未读到月光消消乐目标版本的首页")
  }
}

function checkIcon(image, candidate) {
  if (sha(image) !== candidate.iconDigest) throw Error("桌面图标与目标版本不一致")
}

export async function probePublic(url, candidate, { get = httpsAsset, wait = delay, log = console.log } = {}) {
  const host = new URL(url).hostname
  const checks = [["首页", "/", checkHome], ["图标", candidate.iconPath, checkIcon]]
  const results = await Promise.all(checks.map(async ([name, path, check]) => {
    const label = "公网 IPv4 · " + name
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { data, stats } = await get(host, path, true)
        check(data, candidate)
        log(label + (attempt ? " 重试通过 · " : " 通过 · ") + stats)
        return true
      } catch (error) {
        signal.throwIfAborted()
        if (!error.transient || attempt) {
          log(label + " 未通过 · " + error.message)
          return false
        }
        log(label + " 首次失败，1 秒后再试一次 · " + error.message)
        await wait(1000, undefined, { signal })
      }
    }
  }))
  return results.every(Boolean)
}

export async function probe(candidate, info, get = localHttps) {
  const host = route(info ?? await json(gatewayFile), candidate)
  checkHome(await get(host, "/"), candidate)
  checkIcon(await get(host, candidate.iconPath), candidate)
  for (
    const [path, marker] of [
      ["/game.js", "const Game ="],
      ["/journey.js", "const Journey ="],
      ["/festivals.js", "const MoonFestivals ="],
      ["/engine.js", "const Bakery ="],
      ["/save.js", "const BakerySave ="],
      ["/sync.js", appId],
      ["/post.js", "const MoonPost ="],
      ["/mailbox.js", "const MoonMailbox ="],
      ["/postoffice.js", "function MoonOffice("],
      ["/advice.js", "const BakerTips ="],
      ["/lessons.js", "const Lessons ="],
      ["/practice.js", "const Practice ="],
      ["/themes.js", "const MoonThemes ="],
      ["/music.js", "const BakeryMusic ="],
      ["/art.js", "const Art ="],
      ["/recipe.js", "const Chef ="],
      ["/game.css", ".tray"],
      ["/sdk/browser.mjs", "buckyos"],
    ]
  ) {
    if (!(await get(host, path)).includes(marker)) throw Error("尚未读到游戏资源 " + path)
  }
  for (
    const path of ["/art/logo.png", "/art/night.png", "/art/dawn.png", "/art/pantry.png", "/art/friends.png", "/art/midnight.png", "/art/cream.png", "/art/mailbox.png", "/art/workshop.png"]
  ) {
    const image = await get(host, path)
    if (!image.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) {
      throw Error("尚未读到游戏插画 " + path)
    }
  }
  for (const key of ["trail-snow", "trail-morning", "trail-oven", ...MoonFestivals.all.map((trip) => "trail-" + trip.art), ...MoonThemes.artwork]) {
    const path = "/art/" + key + ".webp"
    const image = await get(host, path)
    if (image.toString("ascii", 0, 4) !== "RIFF" || image.toString("ascii", 8, 12) !== "WEBP") {
      throw Error("尚未读到游戏插画 " + path)
    }
  }
  for (const { music } of MoonThemes.all) {
    if (!music) continue
    const data = await get(host, "/" + music)
    if (data.length < 1024 || data.toString("ascii", 0, 3) !== "ID3" && !(data[0] === 255 && (data[1] & 224) === 224)) {
      throw Error("尚未读到游戏音乐资源 " + music)
    }
  }
  return "https://" + host + "/"
}

export async function verifyDeployment(run, candidate, probeApp = probe, wait = delay) {
  let last = ""
  for (let i = 0; i < 24; i++) {
    if (i) await wait(4000, undefined, { signal })
    const status = await run(["app", "status", did])
    if (status.app_instance_id !== instance || status.app_did !== did) {
      throw Error("应用实例与目标不符")
    }
    const state = status.deployment?.state
    if (status.app_version !== candidate.version) {
      last = "等待目标版本生效（app_version）"
    } else if (!matchesDigest(status.desired_deployment?.pikg_digest, candidate.digest)) {
      last = "等待目标包摘要生效（desired_deployment.pikg_digest）"
    } else if (["start_failed", "deploy_failed", "stopped"].includes(state)) {
      throw Error("安装任务已完成，但应用状态为 " + state)
    } else if (state === "running") {
      const { details } = await run(["app", "get", did])
      if (details?.app_instance_id !== instance || details?.summary?.version !== candidate.version) {
        throw Error("运行中应用与目标版本不符")
      }
      const grants = details.spec?.permission ?? []
      if (!noScopes(grants)) throw Error("安装后发现额外权限")
      try {
        return await probeApp(candidate)
      } catch (error) {
        last = error.message
      }
    } else last = "等待应用就绪 " + (state ?? "unknown")
    if (i % 5 === 0) console.log(last)
  }
  throw Error("未确认应用已就绪，请查看应用状态，不要卸载重装。" + last)
}

function handleInterrupts() {
  for (const event of ["SIGINT", "SIGTERM"]) process.once(event, () => cancelled.abort())
}

async function withAdminSession(action) {
  if ((await json(gatewayFile)).node_info?.this_zone_host !== zone) throw Error("本机 Zone 与目标不符")
  const token = await requestAdminSession(await readPassword())
  const parent = join(root, ".local")
  await mkdir(parent, { recursive: true, mode: 0o700 })
  const directory = await mkdtemp(join(parent, "moon-match-ood-"))
  try {
    const tokenFile = join(directory, "session-token")
    await writeFile(tokenFile, token, { flag: "wx", mode: 0o600 })
    const run = (args) =>
      runCli(
        [
          "--zone",
          zone,
          "--endpoint",
          endpoint,
          "--session-token-file",
          tokenFile,
          "--yes",
          "--timeout",
          "8m",
          ...args,
        ],
        process.env,
        signal,
      )
    const snapshot = async (pkg) => {
      const bytes = await readFile(pkg.path)
      if (sha(bytes) !== pkg.digest) throw Error("等待认证时安装包发生变化，请重新核对")
      const path = join(directory, `moon-match-${pkg.version}.pikg`)
      await writeFile(path, bytes, { flag: "wx", mode: 0o600 })
      return { ...pkg, path }
    }
    return await action({ run, snapshot, directory })
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

async function main(flags) {
  if (flags.length === 1 && ["--help", "-h"].includes(flags[0])) return console.log(usage)
  if (flags.length === 1 && flags[0] === "--probe") {
    const candidate = await checkPackage()
    const url = await probe(candidate)
    console.log("本机 HTTPS、版本与游戏资源验证通过", url)
    if (!await probePublic(url, candidate)) throw Error("本机验收通过，公网 IPv4 检查未通过。请检查公网解析和中继连接。")
    return
  }
  if (flags.some((x) => !["--check", "--build"].includes(x)) || new Set(flags).size !== flags.length) {
    throw Error(usage)
  }
  const candidate = flags.includes("--build") ? await build() : await checkPackage()
  if (flags.includes("--check")) return
  console.log("部署到", zone, "月光消消乐的静态页面公开可访问，不申请额外权限。")
  const deployed = await withAdminSession(async ({ run, snapshot, directory }) => {
    const result = await install(
      run,
      await snapshot(candidate),
      join(directory, "plan.json"),
      async (v) => snapshot(await bump(root, v, build)),
    )
    console.log("操作", result.submitted.action, "任务", result.submitted.task_id ?? "无")
    const url = await verifyDeployment(run, result.candidate)
    return { url, candidate: result.candidate }
  })
  console.log("OOD 本机验收通过", deployed.url)
  if (!await probePublic(deployed.url, deployed.candidate)) {
    console.warn("已完成本机部署，公网 IPv4 检查未通过。无需重新安装，可运行 ./moon-match deploy --probe 复查。")
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  handleInterrupts()
  main(process.argv.slice(2)).catch((error) => {
    console.error(String(error.message).replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[REDACTED]"))
    process.exitCode = 1
  })
}
