import assert from "node:assert/strict"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { test } from "node:test"
import { checkProfile, desktopIcon } from "../scripts/pack.mjs"
import { bump, httpsAsset, install, probe, probePublic, requestAdminSession, route, verifyDeployment } from "../scripts/deploy-ood.mjs"

const owner = "lurenpluto", did = "did:bns:moon-match." + owner
const instance = "moon-match.lurenpluto.bns.did@lurenpluto"
const account = { principal: owner, appid: "control-panel" }
const permissions = []
const pkg = {
  path: "moon-match-0.1.0.pikg",
  version: "0.1.0",
  digest: "sha256:" + "a".repeat(64),
  objectId: "appdoc:first",
  webObject: "pkg:web",
}
const replacement = {
  ...pkg,
  path: "moon-match-0.1.1.pikg",
  version: "0.1.1",
  digest: "sha256:" + "b".repeat(64),
  objectId: "appdoc:next",
}
const refusal = (code, reason) =>
  Object.assign(Error(code), {
    code,
    details: { version_rejection: { code: reason, version: "0.1.0" } },
  })
function preflight(kind, candidate = pkg) {
  return {
    source: { pikg_digest: candidate.digest.slice("sha256:".length) },
    plan: {
      plan_use: kind,
      owner_user_id: owner,
      app_instance_id: instance,
      app: { did, version: candidate.version, object_id: candidate.objectId },
      install_params: { permissions },
    },
  }
}

test("只向本机 Verify Hub 申请 600 秒 Control Panel 会话，发送 nonce 散列", async () => {
  const { buckyos } = await import(
    join(process.env.BUCKYOS_ROOT || "/opt/buckyos", "libexec/buckyos-tool/dist/node.mjs")
  )
  const answer = await requestAdminSession("test-only", (url, init) => {
    assert.equal(String(url), "http://127.0.0.1:3180/kapi/verify-hub")
    assert.equal(init.redirect, "error")
    const { method, params, sys } = JSON.parse(init.body)
    assert.equal(method, "sudo_by_password")
    assert.equal(params.username, owner)
    assert.deepEqual(params.target, { kind: "system", service_id: "control-panel" })
    assert.equal(params.expires_in_secs, 600)
    assert.equal(params.password, buckyos.hashPassword(owner, "test-only", params.login_nonce))
    assert.ok(!init.body.includes("test-only"))
    return Response.json({ result: { session_token: "fixture" }, sys: [sys[0]] })
  })
  assert.equal(answer, "fixture")
})

test("首次安装新建计划，不申请额外权限", async () => {
  const calls = []
  const result = await install(
    (args, input) => {
      calls.push(args)
      if (args[0] === "auth") return account
      if (args[1] === "fetch") {
        assert.equal(args[args.indexOf("--owner") + 1], owner)
        assert.equal(input, undefined)
        return {}
      }
      if (!args.includes("--plan")) throw refusal("PLAN_REQUIRED")
      if (args.includes("--dry-run")) return preflight("FRESH_INSTALL")
      return { task_id: "test" }
    },
    pkg,
    "plan.json",
  )
  assert.equal(result.submitted.task_id, "test")
  assert.deepEqual(calls.map((a) => a[1]), ["whoami", "install", "fetch", "install", "install"])
  assert.deepEqual(calls.at(-1), ["app", "install", pkg.path, "--plan", "plan.json"])
})
test("错误身份在预检前终止", async () => {
  for (const bad of [{ ...account, principal: "other" }, { ...account, appid: "buckycli" }]) {
    let n = 0
    await assert.rejects(
      install(() => {
        n++
        return bad
      }, pkg),
      /Control Panel/,
    )
    assert.equal(n, 1)
  }
})
test("拒绝错包、错目标、错误计划和额外权限", async () => {
  for (
    const change of [
      (p) => p.plan.app.did = "did:bns:moon-bakery.lurenpluto",
      (p) => p.plan.app_instance_id = "other",
      (p) => p.plan.app.object_id = "wrong",
      (p) => p.plan.owner_user_id = "other",
      (p) => p.source.pikg_digest = "bad",
      (p) => p.plan.plan_use = "UPGRADE",
      (p) => p.plan.install_params.permissions = [{ scope_path: "sso/share/open" }],
    ]
  ) {
    const checked = preflight("FRESH_INSTALL")
    change(checked)
    await assert.rejects(
      install(
        (args) => {
          if (args[0] === "auth") return account
          if (args[1] === "fetch") return {}
          assert.ok(args.includes("--dry-run"))
          if (!args.includes("--plan")) throw refusal("PLAN_REQUIRED")
          return checked
        },
        pkg,
        "example",
      ),
      /预检|额外权限/,
    )
  }
})
test("预检只接受同一份完整 SHA-256 的裸值或带前缀值", async () => {
  const raw = pkg.digest.slice("sha256:".length)
  const different = raw.slice(0, -1) + "b"
  const inspect = (digest) =>
    install((args) => {
      if (args[0] === "auth") return account
      assert.ok(args.includes("--dry-run"))
      const checked = preflight("SATISFIED")
      checked.source.pikg_digest = digest
      return checked
    }, pkg)
  for (const digest of [raw, pkg.digest]) {
    assert.equal((await inspect(digest)).submitted.action, "satisfied")
  }
  for (
    const digest of [
      different,
      "sha256:" + different,
      raw.slice(1),
      "sha1:" + raw,
      "sha256:" + pkg.digest,
      raw + " ",
      null,
      undefined,
      [raw],
    ]
  ) {
    await assert.rejects(inspect(digest), /source\.pikg_digest/)
  }
})

test("预检按字段报告错误，不输出计划内容", async () => {
  const checked = preflight("UPGRADE")
  checked.plan.app.object_id = "hidden"
  checked.plan.app_instance_id = "hidden"
  checked.plan.plan_use = "FRESH_INSTALL"
  await assert.rejects(
    install((args) => {
      if (args[0] === "auth") return account
      assert.ok(args.includes("--dry-run"))
      return checked
    }, pkg),
    (error) => {
      for (const field of ["plan.app.object_id", "plan.app_instance_id", "plan.plan_use"]) {
        assert.ok(error.message.includes(field), error.message)
      }
      assert.doesNotMatch(error.message, /hidden/)
      return true
    },
  )
})

test("相同内容跳过提交，普通升级不重置权限", async () => {
  for (const kind of ["SATISFIED", "UPGRADE"]) {
    let writes = 0
    await install((args) => {
      if (args[0] === "auth") return account
      assert.equal(args[1], "install")
      assert.ok(!args.includes("--plan") && !args.includes("--grant-new-permissions"))
      if (args.includes("--dry-run")) return preflight(kind)
      writes++
      return { action: "upgrade" }
    }, pkg)
    assert.equal(writes, kind === "SATISFIED" ? 0 : 1)
  }
})
test("只有同版本内容冲突才允许重新打包和再提交一次", async () => {
  for (
    const error of [
      refusal("TIMEOUT"),
      refusal("AUTH_REQUIRED"),
      refusal("VERSION_REJECTED", "downgrade"),
      refusal("VERSION_REJECTED", "same_version_different_content"),
    ]
  ) {
    let rebuilds = 0, submissions = 0
    await assert.rejects(
      install(
        (args) => {
          if (args[0] === "auth") return account
          if (args.includes("--dry-run")) return preflight("UPGRADE", rebuilds ? replacement : pkg)
          submissions++
          throw error
        },
        pkg,
        "unused",
        (version) => {
          assert.equal(version, pkg.version)
          rebuilds++
          return replacement
        },
      ),
      error,
    )
    assert.equal(
      rebuilds,
      error.details.version_rejection.code === "same_version_different_content" ? 1 : 0,
    )
    assert.equal(submissions, rebuilds + 1)
  }
})
test("元数据同步递增，构建失败恢复原文件", async () => {
  const temp = await mkdtemp(join(tmpdir(), "moon-match-check-"))
  try {
    const dir = join(temp, "dapp_meta")
    await mkdir(dir)
    const files = [join(dir, "app.json"), join(dir, "pikg.json")]
    await mkdir(join(temp, "web"), { recursive: true })
    files.push(join(temp, "web/index.html"))
    const original = [
      JSON.stringify({ version: pkg.version, did }),
      JSON.stringify({ pikg_file: pkg.path }),
      '<meta name="version" content="0.1.0">',
    ]
    for (const [i, file] of files.entries()) await writeFile(file, original[i])
    const inspect = async () => {
      assert.match(await readFile(files[2], "utf8"), /0\.1\.1/)
      assert.equal(JSON.parse(await readFile(files[0], "utf8")).version, replacement.version)
      assert.equal(JSON.parse(await readFile(files[1], "utf8")).pikg_file, replacement.path)
    }
    await assert.rejects(
      bump(temp, pkg.version, async () => {
        await inspect()
        throw Error("build failed")
      }),
      /build failed/,
    )
    for (const [i, file] of files.entries()) assert.equal(await readFile(file, "utf8"), original[i])
    await bump(temp, pkg.version, async () => {
      await inspect()
      return replacement
    })
    await assert.rejects(bump(temp, pkg.version, () => assert.fail()), /元数据/)
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
})

const status = {
  app_instance_id: instance,
  app_did: did,
  app_version: pkg.version,
  desired_deployment: { pikg_digest: pkg.digest },
  deployment: { state: "running" },
}
const details = {
  app_instance_id: instance,
  summary: { version: pkg.version },
  spec: { permission: permissions },
}
test("任务成功后还要等摘要、运行状态和 HTTPS 路由就绪", async () => {
  let probes = 0
  const states = [
    { ...status, desired_deployment: {} },
    { ...status, deployment: { state: "deployed" } },
    status,
    status,
  ]
  const result = await verifyDeployment(
    (args) => args[1] === "get" ? { details } : states.shift(),
    pkg,
    () => {
      if (!probes++) throw Error("route not ready")
      return "ready"
    },
    () => {},
  )
  assert.equal(result, "ready")
  assert.equal(probes, 2)
  assert.equal(states.length, 0)
})
test("运行验收识别裸摘要，错误摘要不能通过", async () => {
  const raw = pkg.digest.slice("sha256:".length)
  const verify = (pikg_digest) =>
    verifyDeployment(
      (args) => args[1] === "get" ? { details } : { ...status, desired_deployment: { pikg_digest } },
      pkg,
      () => "ready",
      () => {},
    )
  assert.equal(await verify(raw), "ready")
  await assert.rejects(verify(raw.slice(0, -1) + "b"), /desired_deployment\.pikg_digest/)
})

test("部署失败、版本未切换均不能报成功", async () => {
  for (const state of ["start_failed", "deploy_failed", "stopped"]) {
    await assert.rejects(
      verifyDeployment(() => ({ ...status, deployment: { state } }), pkg, () => assert.fail()),
      new RegExp(state),
    )
  }
  await assert.rejects(
    verifyDeployment(() => ({ ...status, app_version: "0.0.9" }), pkg, () => assert.fail(), () => {}),
    /未确认/,
  )
})

test("仅接受无额外权限且只带存档与明信片两个用户桶的静态 Web 包", async () => {
  const doc = JSON.parse(await readFile(new URL("../dapp_meta/app.json", import.meta.url)))
  assert.ok(checkProfile(doc))
  assert.ok(!checkProfile({ ...doc, service_config_tips: {} }))
  const wrong = structuredClone(doc)
  wrong.service_config_tips.buckets.postcards.scope = "zone"
  assert.ok(!checkProfile(wrong))
  delete wrong.service_config_tips.buckets.postcards
  assert.ok(!checkProfile(wrong))
  for (
    const override of [
      { selector_type: "single" },
      { categories: ["dapp"] },
      { permissions: [{ scope_path: "sso/share/open" }] },
      { service_config_tips: { buckets: ["private"] } },
    ]
  ) assert.ok(!checkProfile({ ...doc, ...override }))
})

const zone = "lurenpluto.web3.buckyos.ai"
const app = {
  app_id: "moon-match.lurenpluto.bns.did",
  app_instance_id: instance,
  app_owner_user_id: owner,
  access_mode: "public",
  dir_pkg_objid: pkg.webObject,
  deployment: {
    app_instance_id: instance,
    app_doc_object_id: pkg.objectId,
    pikg_digest: pkg.digest.slice("sha256:".length),
  },
}
const gateway = { node_info: { this_zone_host: zone }, app_info: { "match-2": app } }

test("使用网关分配的地址，拒绝错误 Zone、实例、路由和旧包", () => {
  assert.equal(route(gateway, pkg), "match-2." + zone)
  assert.throws(() => route({ ...gateway, node_info: {} }, pkg), /Zone/)
  assert.throws(() => route({ ...gateway, app_info: { "other.example": app } }, pkg), /路由/)
  for (
    const override of [
      { app_id: "other" },
      { app_owner_user_id: "other" },
      { app_instance_id: "other" },
      { service_id: "api" },
      { access_mode: "private" },
      { dir_pkg_objid: "pkg:previous" },
      { deployment: { ...app.deployment, pikg_digest: replacement.digest } },
      { deployment: { ...app.deployment, app_doc_object_id: replacement.objectId } },
    ]
  ) {
    assert.throws(() => route({ ...gateway, app_info: { match: { ...app, ...override } } }, pkg), /路由/)
  }
})

test("同版本升级后对新包再次预检，返回新版本供 HTTPS 验收", async () => {
  const actions = []
  const result = await install(
    (args) => {
      if (args[0] === "auth") return account
      const current = args[2] === pkg.path ? pkg : replacement
      const dryRun = args.includes("--dry-run")
      actions.push([current.version, dryRun])
      if (dryRun) return preflight("UPGRADE", current)
      if (current === pkg) throw refusal("VERSION_REJECTED", "same_version_different_content")
      return { action: "upgrade", task_id: "second" }
    },
    pkg,
    "unused",
    () => replacement,
  )
  assert.equal(result.candidate.digest, replacement.digest)
  assert.equal(result.submitted.task_id, "second")
  assert.deepEqual(actions, [["0.1.0", true], ["0.1.0", false], ["0.1.1", true], ["0.1.1", false]])
})

test("验收当前消消乐首页、脚本、SDK、样式和游戏插画，拒绝旧版本和错误页", async () => {
  const { version } = JSON.parse(await readFile(new URL("../dapp_meta/app.json", import.meta.url)))
  const candidate = { ...pkg, version, ...desktopIcon(await readFile(new URL("../web/icon.png", import.meta.url))) }
  const paths = [
    "/",
    "/game.js",
    "/journey.js",
    "/festivals.js",
    "/engine.js",
    "/save.js",
    "/sync.js",
    "/post.js",
    "/mailbox.js",
    "/postoffice.js",
    "/advice.js",
    "/lessons.js",
    "/practice.js",
    "/themes.js",
    "/music.js",
    "/art.js",
    "/recipe.js",
    "/game.css",
    "/sdk/browser.mjs",
    candidate.iconPath,
    "/art/logo.png",
    "/art/night.png",
    "/art/dawn.png",
    "/art/pantry.png",
    "/art/friends.png",
    "/art/midnight.png",
    "/art/cream.png",
    "/art/mailbox.png",
    "/art/workshop.png",
    "/art/christmas.webp",
    "/art/christmas-room.webp",
    "/art/trail-snow.webp",
    "/art/trail-morning.webp",
    "/art/trail-oven.webp",
    "/art/trail-yule.webp",
    "/art/trail-fair.webp",
    "/art/spring.webp",
    "/art/spring-room.webp",
    "/art/spring-gifts.webp",
    "/music/spring.mp3",
  ]
  const assets = new Map()
  for (const path of paths) {
    const file = path === "/sdk/browser.mjs"
      ? join(process.env.BUCKYOS_ROOT || "/opt/buckyos", "libexec/buckyos-tool/dist/browser.mjs")
      : new URL("../web" + (path === "/" ? "/index.html" : path), import.meta.url)
    assets.set(path, await readFile(file))
  }
  const get = (host, path) => {
    assert.equal(host, "match-2." + zone)
    return assets.get(path)
  }
  assert.equal(await probe(candidate, gateway, get), "https://match-2." + zone + "/")
  await assert.rejects(probe({ ...candidate, version: "0.0.0" }, gateway, get), /首页/)
  for (const file of paths) {
    const bad = (host, path) => path === file ? Buffer.from("<title>月亮面包房</title>") : get(host, path)
    await assert.rejects(probe(candidate, gateway, bad), /首页|资源|插画|图标/)
  }
})

const icon = await readFile(new URL("../web/icon.png", import.meta.url))
const page = await readFile(new URL("../web/index.html", import.meta.url))
const manifest = JSON.parse(await readFile(new URL("../dapp_meta/app.json", import.meta.url)))
const current = { ...pkg, version: manifest.version, ...desktopIcon(icon) }
const host = "match-2." + zone
const url = "https://" + host + "/"
const reply = (data, type, code = 200) => ({
  stdout: Buffer.concat([data, Buffer.from(`\n${code}\t${type}\t0.012\t0.042\t0.084\t0.090\t0.130`)]),
})

test("桌面与页面使用同一个按内容更新的 256 像素小图标，高清原件保留在包外", async () => {
  assert.ok(icon.length < 64 * 1024)
  assert.equal(manifest.presentation.links.app_icon_url, current.iconPath)
  assert.ok(page.includes('href="' + current.iconPath.slice(1) + '"'))
  const source = await readFile(new URL("../assets/icon-original.png", import.meta.url))
  assert.equal(source.readUInt32BE(16), 1254)
  assert.equal(source.readUInt32BE(20), 1254)
  assert.throws(() => desktopIcon(source), /256/)
  assert.throws(() => desktopIcon(Buffer.from("broken")), /PNG/)
})

test("本机固定回环，公网走 IPv4 解析且限制耗时，保留图标字节和分段耗时", async () => {
  for (const ipv4 of [false, true]) {
    const result = await httpsAsset(host, current.iconPath, ipv4, async (command, args) => {
      assert.equal(command, "/usr/bin/curl")
      assert.equal(args[0], "-q")
      assert.equal(args.includes("--ipv4"), ipv4)
      assert.equal(args.includes("--resolve"), !ipv4)
      assert.equal(args.includes(host + ":443:127.0.0.1"), !ipv4)
      assert.equal(args[args.indexOf("--max-time") + 1], ipv4 ? "12" : "6")
      assert.equal(args.at(-1), "https://" + host + current.iconPath)
      assert.equal(args[args.indexOf("--noproxy") + 1], "*")
      assert.doesNotMatch(args.join(" "), /Authorization|Cookie|--insecure|--location|--user|--token/i)
      return reply(icon, "image/png")
    })
    assert.deepEqual(result.data, icon)
    assert.match(result.stats, /DNS 12 ms · TCP 30 ms · TLS 42 ms · 首字节 90 ms · 总计 130 ms/)
  }
})

test("公网首页首次超时后只重试首页，图标单独校验，保留首次故障和重试结果", async () => {
  const calls = [], waits = [], logs = []
  const get = async (name, path, ipv4) => {
    assert.equal(name, host)
    assert.equal(ipv4, true)
    calls.push(path)
    return httpsAsset(name, path, ipv4, async () => {
      if (path !== "/") return reply(icon, "image/png")
      if (calls.length === 1) throw Object.assign(Error("private output"), {
        code: 28,
        stdout: Buffer.from("private output\n000\t\t0.005\t0.040\t0\t0\t8.002"),
      })
      return reply(page, "text/html; charset=utf-8")
    })
  }
  assert.equal(await probePublic(url, current, { get, wait: (t) => waits.push(t), log: (s) => logs.push(s) }), true)
  assert.deepEqual(calls, ["/", current.iconPath, "/"])
  assert.deepEqual(waits, [1000])
  assert.match(logs.join("\n"), /首页 首次失败.*请求超时.*已完成 TCP 连接.*8002 ms/)
  assert.match(logs.join("\n"), /首页 重试通过/)
  assert.match(logs.join("\n"), /图标 通过/)
  assert.doesNotMatch(logs.join("\n"), /private output/)
})

test("超时只报告已确认的阶段，TLS 超时时 curl 也可能未返回 TCP 计时", async () => {
  for (const [times, stage] of [
    ["0.001\t0\t0\t0", /已完成 DNS 解析，TCP\/TLS 连接尚未就绪/],
    ["0.001\t0.002\t0.3\t0", /已完成 TLS 握手/],
    ["0.001\t0.002\t0.3\t0.6", /已收到首字节/],
  ]) {
    await assert.rejects(httpsAsset(host, "/", true, async () => {
      throw Object.assign(Error("timeout"), { code: 28, stdout: Buffer.from("\n000\t\t" + times + "\t12.0") })
    }), stage)
  }
})

test("公网重试有上限，坏图、旧版本、跳转和证书错误均报告失败", async () => {
  for (const [response, count, reason] of [
    [() => reply(Buffer.from("<html>旧页面</html>"), "text/html"), 1, /目标版本/],
    [() => reply(page, "text/html", 302), 1, /HTTP 302/],
    [() => reply(page, "text/html", 503), 2, /HTTP 503/],
    [() => { throw Object.assign(Error("cert"), { code: 60 }) }, 1, /证书/],
  ]) {
    const calls = [], logs = []
    const get = (name, path, ipv4) => httpsAsset(name, path, ipv4, async () => {
      calls.push(path)
      return path === "/" ? response() : reply(icon.subarray(0, 60), "image/png")
    })
    assert.equal(await probePublic(url, current, { get, wait: () => {}, log: (s) => logs.push(s) }), false)
    assert.equal(calls.filter((p) => p === "/").length, count)
    assert.equal(calls.filter((p) => p === current.iconPath).length, 1)
    assert.match(logs.join("\n"), reason)
    assert.match(logs.join("\n"), /图标与目标版本不一致/)
  }
  await assert.rejects(httpsAsset(host, current.iconPath, true, async () => reply(icon, "text/html")), /PNG/)
})
