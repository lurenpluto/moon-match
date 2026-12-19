import assert from "node:assert/strict"
import Sync from "../web/sync.js"
import Bakery from "../web/engine.js"
import { spawn } from "node:child_process"
import { generateKeyPairSync, sign } from "node:crypto"
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises"
import { createServer } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

const os = process.env.BUCKYOS_ROOT || "/opt/buckyos"
const { bucket, buckyos } = await import(pathToFileURL(join(os, "libexec/buckyos-tool/dist/node.mjs")).href)
const manifest = JSON.parse(await readFile(new URL("../dapp_meta/app.json", import.meta.url)))
const app = Sync.app
assert.equal(app, manifest.name + "." + manifest.author.slice(8) + ".bns.did")
const { publicKey, privateKey } = generateKeyPairSync("ed25519")
function session(user) {
  const encode = (x) => Buffer.from(JSON.stringify(x)).toString("base64url")
  const msg = encode({ alg: "EdDSA", typ: "JWT" }) + "." + encode({
    iss: "verify-hub", sub: user, exp: Math.floor(Date.now() / 1000) + 180,
    ...(user === "alice" ? { appid: "control-panel", target_kind: "system" } : {
      appid: app, app_instance_id: app + "@" + user, app_owner_user_id: user, target_kind: "app",
    }),
    principal_kind: "user", token_use: "session", sudo: false,
  })
  return msg + "." + sign(null, Buffer.from(msg), privateKey).toString("base64url")
}
const root = await mkdtemp(join(tmpdir(), "moon-match-test-"))
const port = await new Promise((resolve, reject) => {
  const socket = createServer().on("error", reject)
  socket.listen(0, "127.0.0.1", () => {
    const { port } = socket.address()
    socket.close(() => resolve(port))
  })
})
const endpoint = "http://127.0.0.1:" + port
function client(user) {
  const token = session(user)
  return new bucket.BucketClient(new buckyos.kRPCClient(endpoint + "/kapi/nfs-server", token),
    { dataPlaneBase: endpoint, sessionTokenProvider: () => token })
}
let server
async function start() {
  server = spawn(join(os, "bin/nfs-server/nfs_server"), [
    "--data-dir", join(root, "state"), "--export", "home=" + join(root, "files"),
    "--named-store", join(root, "objects"), "--bucket-specs", join(root, "specs.json"),
    "--auth-test-config", join(root, "auth.json"), "--debug-api",
    "--listen", "127.0.0.1:" + port, "--log-level", "warn",
  ], { stdio: "ignore" })
  for (let i = 0; i < 80 && server.exitCode == null; i++) {
    try { await fetch(endpoint); return } catch { await new Promise((r) => setTimeout(r, 100)) }
  }
  throw Error("隔离 nfs_server 未能启动")
}
async function stop() {
  if (!server?.pid || server.exitCode !== null || server.signalCode !== null) return
  const done = new Promise((resolve) => server.once("exit", resolve))
  server.kill("SIGTERM")
  const timer = setTimeout(() => server.kill("SIGKILL"), 3000)
  try { await done } finally { clearTimeout(timer) }
}
try {
  await mkdir(join(root, "files"))
  await writeFile(join(root, "specs.json"), JSON.stringify({ [app]: manifest.service_config_tips }))
  await writeFile(join(root, "auth.json"), JSON.stringify({ public_key: publicKey.export({ format: "jwk" }).x, zone_owner: "alice" }))
  await start()
  const alice = client("alice"), bob = client("bob")
  const id = bucket.userBucketId(app, "alice", "saves")
  const key = "profile.json"
  const scope = Sync.scopeOf("example.test", "alice")
  const remote = Sync.bucket(alice, id, async () => {})
  const local = new Map()
  const device = Sync.open({
    zone: "example.test", user: "alice", remote,
    storage: { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => local.set(k, v) },
  })
  assert.equal(await remote.read(scope), null)
  assert.equal(device.write({ ...device.data, game: Bakery.start(3) }), "")
  await device.sync()
  const first = await remote.read(scope)
  assert.equal(first.doc.runs[0].game.level, 3)
  const stale = (e) => e.code === "precondition_failed" && e.status === 412
  await assert.rejects(remote.put(first.doc), stale)
  const other = { ...first.doc, seen: ["moon"] }
  await remote.put(other, first.version)
  await assert.rejects(remote.put(first.doc, first.version), stale)
  const denied = (e) => e.code === "permission_denied" && e.status === 403
  await assert.rejects(bob.fetchObject(id, key), denied)
  await assert.rejects(bob.putBytes(id, key, "{}"), denied)
  await stop()
  await start()
  const saved = await remote.read(scope)
  assert.deepEqual(saved.doc, other)
  assert.ok(saved.version > first.version)
  assert.equal(device.write({ ...device.data, game: Bakery.start(4) }), "")
  await device.sync()
  const merged = await remote.read(scope)
  assert.equal(merged.doc.runs[0].game.level, 4)
  assert.deepEqual(merged.doc.seen, ["moon"])
  console.log("隔离 nfs_server + 本机 SDK · 仅测试服务使用临时 owner 会话")
  console.log("创建条件、版本冲突、跨账号拒绝、重启后读取和增量合并通过")
} finally {
  await stop()
  await rm(root, { recursive: true, force: true })
}
