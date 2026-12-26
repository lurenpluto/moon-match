import assert from "node:assert/strict"
import Sync from "../web/sync.js"
import Bakery from "../web/engine.js"
import Practice from "../web/practice.js"
import Post from "../web/post.js"
import Mailbox from "../web/mailbox.js"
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
export async function withStorage(run) {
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
    await run({session, endpoint, client, start, stop})
  } finally {
    await stop()
    await rm(root, { recursive: true, force: true })
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await withStorage(async ({client, start, stop}) => {
  const alice = client("alice"), bob = client("bob")
  const id = bucket.userBucketId(app, "alice", "saves")
  const key = "profile.json"
  const scope = Sync.scopeOf("example.test", "alice")
  const remote = Sync.bucket(alice, id, async () => {})
  const local = new Map()
  const open = (trip, target = remote) => Sync.open({
    zone: "example.test", user: "alice", did: "did:example:alice", trip, remote: target,
    storage: { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => local.set(k, v) },
  })
  const device = open()
  assert.equal(await remote.read(scope), null)
  assert.equal(device.write({ ...device.data, game: Bakery.start(3) }), "")
  await device.sync()
  const first = await remote.read(scope)
  assert.equal(first.doc.runs[0].game.level, 3)
  const stale = (e) => e.code === "precondition_failed" && e.status === 412
  await assert.rejects(remote.put(first.doc), stale)
  const other = { ...first.doc, seen: ["moon"] }
  await remote.put({ ...other, version: 6, stars: other.stars.slice(0, 20) }, first.version)
  const previous = await remote.read(scope)
  assert.equal(previous.migrated, true)
  await device.sync()
  assert.equal((await remote.read(scope)).migrated, false)
  await assert.rejects(remote.put(first.doc, first.version), stale)
  const denied = (e) => e.code === "permission_denied" && e.status === 403
  await assert.rejects(bob.fetchObject(id, key), denied)
  await assert.rejects(bob.putBytes(id, key, "{}"), denied)
  const journeys = []
  for (const trip of Bakery.festivals.all) {
    const store = Sync.bucket(alice, id, async () => {}, trip)
    const holiday = open(trip, store)
    const journeyScope = scope + "/" + trip.id
    assert.equal(await store.read(journeyScope), null)
    const initial = Bakery.start(trip.main[1])
    const game = Bakery.play(initial, Bakery.hint(initial)).g
    const stars = trip.main.map((_, i) => i ? 0 : 3)
    assert.equal(holiday.write({ ...holiday.data, game, stars }), "")
    await holiday.sync()
    await assert.rejects(bob.fetchObject(id, "journeys/" + trip.id + "-v1.json"), denied)
    const { doc } = await store.read(journeyScope)
    assert.deepEqual(doc.runs[0].game, game)
    assert.deepEqual(doc.stars, stars)
    journeys.push(async () => assert.deepEqual((await store.read(journeyScope)).doc, doc))
  }
  await stop()
  await start()
  for (const check of journeys) await check()
  const saved = await remote.read(scope)
  assert.deepEqual(saved.doc, other)
  assert.ok(saved.version > first.version)
  let morning = Bakery.start(25)
  for (let i = 0; i < 4; i++) morning = Bakery.play(morning, Bakery.hint(morning)).g
  assert.equal(device.write({ ...device.data, game: morning }), "")
  await device.sync()
  const merged = await remote.read(scope)
  assert.deepEqual(merged.doc.runs[0].game, morning)
  assert.deepEqual(merged.doc.seen, ["moon"])
  const mail = (user) => Mailbox.connect({
    user, zone: "example.test", client: client(user), bucket, check: async () => {},
  })
  const sender = mail("alice"), receiver = mail("bob"), third = mail("carol")
  const [card] = Practice.candidates(Bakery.start(), [], Practice.rules("", "egg", 3, "none", 9))
  const letter = Post.create(card, "晨光来信", "试试把这颗蛋送进篮子")
  const send = sender.prepare("bob", letter)
  await Promise.all([send(), send()])
  const [out] = (await sender.list(true)).entries
  const incoming = (await receiver.list(false)).entries
  assert.equal(incoming.length, 1)
  const [entry] = incoming
  assert.equal(entry.title, letter.card.title)
  assert.equal(out.key, entry.key)
  assert.equal(entry.from, "alice")
  assert.deepEqual(await receiver.open(entry), letter)
  const box = bucket.userBucketId(app, "alice", "postcards")
  assert.equal((await third.list(false)).entries.length, 0)
  await assert.rejects(client("carol").fetchObject(box, entry.key), denied)
  await assert.rejects(bob.putBytes(box, entry.key, "{}"), denied)
  await assert.rejects(bob.fetchObject(id, key), denied)
  await stop()
  await start()
  assert.deepEqual(await receiver.open(entry), letter)
  await sender.revoke(out)
  await assert.rejects(bob.fetchObject(box, entry.key), denied)
  assert.equal((await receiver.list(false)).entries.length, 0)
  assert.equal((await sender.list(true)).entries.length, 0)
  assert.deepEqual((await remote.read(scope)).doc, merged.doc)
  const [profile] = (await alice.listObjects(id, { prefix: key, limit: 1 })).items
  assert.equal(profile.key, key)
  assert.ok(profile.etag)
  await alice.delete(id, key, { ifMatch: profile.etag })
  const reopened = open()
  await reopened.sync()
  assert.equal(reopened.missing, true)
  assert.equal(reopened.progress.version, merged.version)
  assert.deepEqual(reopened.data.game, morning)
  assert.equal(await remote.read(scope), null)
  await reopened.sync(true)
  assert.deepEqual((await remote.read(scope)).doc, merged.doc)
  for (const check of journeys) await check()
  console.log("春节、圣诞旅程独立对象、跨用户隔离、重启续局与主线恢复互不覆盖通过")
  console.log("临时用户桶移除存档、重开暂停上传和确认恢复通过")
  console.log("定向寄送、第三人隔离、拒绝改写、重启收件、撤回和存档隔离通过")
  console.log("隔离 nfs_server + 本机 SDK · 仅测试服务使用临时 owner 会话")
  console.log("创建条件、版本冲突、跨账号拒绝、重启后读取和增量合并通过")
})
