"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { readFileSync } = require("node:fs")
const { join } = require("node:path")
const B = require("../web/engine.js")
const P = require("../web/practice.js")
const S = require("../web/sync.js")
const Post = require("../web/post.js")
const Mailbox = require("../web/mailbox.js")

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/1sAAAAASUVORK5CYII=", "base64")
const [sample] = P.candidates(B.start(), [], P.rules("", "bun", 3, "none"), 0)
const letter = Post.create({ ...sample, order: "secret", original: ["move"], clue: "unlisted" }, "月光蛋糕 🌙", "请试试复烤！")
const packet = Post.embed(png, letter)

test("随仓库附带的草莓月夜原图可以导入并按原规则通关", () => {
  const { card } = Post.unpack(readFileSync(join(__dirname, "../examples/strawberry-moon.png")))
  assert.equal(card.title, "草莓月夜的小约定")
  assert.equal(card.goal, "bun")
  assert.equal(card.limit, 3)
  assert.ok(card.paths.every((path) => P.replay(card, path).solved))
})

test("明信片可以从 PNG 原图还原，只带选中的题与留言，不带创作草稿或原局走法", () => {
  const result = Post.unpack(Buffer.from(packet))
  assert.deepEqual(result, letter)
  assert.equal(result.card.title, "月光蛋糕 🌙")
  assert.deepEqual(Object.keys(result).sort(), ["card", "message", "rules", "type", "version"])
  assert.deepEqual(Object.keys(result.card).sort(), ["ban", "goal", "limit", "paths", "start", "title"])
  assert.equal(JSON.stringify(result).includes("secret"), false)
  assert.deepEqual(result.card.start, sample.start)
  assert.ok(result.card.paths.every((path) => P.replay(result.card, path).solved))
  assert.deepEqual(Post.parse(JSON.stringify(result)), result)
})

test("不同目标、禁用条件与工具的明信片都可重放", () => {
  const goals = new Set(), tools = new Set()
  for (const goal of Object.keys(P.goals)) for (const ban of Object.keys(P.bans)) {
    const pool = P.candidates(B.start(14), [], { goal, ban, limit: 4 })
    for (const card of pool) {
      const received = Post.unpack(Post.embed(png, Post.create(card, P.goals[goal][0], ""))).card
      assert.deepEqual(received.start, card.start)
      assert.equal(received.ban, ban)
      goals.add(received.goal)
      for (const path of received.paths) {
        assert.deepEqual(P.replay(received, path), P.replay(card, path))
        for (const move of path) if (move.tool) tools.add(move.tool)
      }
    }
  }
  assert.deepEqual(goals, new Set(Object.keys(P.goals)))
  assert.ok(tools.has("pin") && tools.has("x"))
})

test("拒绝压缩丢题、损坏、重复数据段、超限和未来版本的图", () => {
  assert.throws(() => Post.unpack(png), /missing/)
  assert.throws(() => Post.unpack(packet.subarray(0, -4)), /invalid/)
  assert.throws(() => Post.unpack(Post.embed(packet, letter)), /invalid/)
  const corrupt = packet.slice()
  corrupt[corrupt.length - 19] ^= 1
  assert.throws(() => Post.unpack(corrupt), /invalid/)
  assert.throws(() => Post.unpack(new Uint8Array(Post.maxFile + 1)), /size/)
  assert.throws(() => Post.parse("x".repeat(Post.maxBody + 1)), /size/)
  assert.throws(() => Post.parse("broken"), /invalid/)
  for (const field of ["rules", "version"]) {
    assert.throws(() => Post.unpack(Post.embed(png, { ...letter, [field]: 12 })), /version/)
  }
})

test("导入时检查额外字段、标题与留言、起局、路线合法性和是否达标", () => {
  for (const damage of [
    (d) => d.card.title = " ",
    (d) => d.card.title = "标题\u202e伪装",
    (d) => d.message = "长".repeat(61),
    (d) => d.card.original = d.card.paths[0],
    (d) => d.card.start.token = "credential",
    (d) => d.card.start.seed = -1,
    (d) => d.card.start.tiles[0] = 1000,
    (d) => d.card.paths[0] = [{ tool: "x" }, { a: 3, b: 49 }],
    (d) => d.card.paths = [],
    (d) => d.card.goal = "moon",
    (d) => d.card.limit = 5,
    (d) => d.profile = {},
  ]) {
    const bad = structuredClone(letter)
    damage(bad)
    assert.throws(() => Post.parse(JSON.stringify(bad)), /invalid/)
  }
})

function fixture() {
  const bucket = { userBucketId: (app, user, name) => "user/" + app + "/" + user + "/" + name }
  const id = bucket.userBucketId(S.app, "alice", "postcards")
  const client = {
    rows: [], grants: [], uploads: 0, issues: 0,
    async putBytes(box, key, text, opts) {
      assert.equal(box, id)
      assert.equal(opts.if_none_match, "*")
      assert.equal(opts.contentType, "application/json")
      assert.equal(text, JSON.stringify(letter))
      if (this.rows.some((r) => r.key === key)) throw Object.assign(Error(), { status: 412 })
      this.rows.push({ key, metadata: opts.metadata, expires_at: opts.expiresAt, created_at: Date.now(), etag: "a" })
      this.uploads++
      return { bucket_id: id, key, created: true }
    },
    async grant(box, req) {
      assert.equal(box, id)
      this.issues++
      const record = { ...req, bucket_id: id, grant_id: "g_" + this.issues }
      this.grants.push(record)
      if (this.drop) throw Error("dropped")
      return record
    },
    async list() {
      return [{ bucket_id: id, appid: S.app, name: "postcards", scope: "user", owner: "alice" }]
    },
    async listObjects(box, { prefix }) {
      assert.equal(box, id)
      return { items: this.rows.filter((r) => r.key.startsWith(prefix)) }
    },
    async listGrants() { return this.grants },
    async fetchObject() { return new Response(JSON.stringify(letter)) },
    async revoke(grant_id) {
      this.grants = this.grants.filter((g) => g.grant_id !== grant_id)
      return { revoked: true }
    },
    async delete(box, key, options) {
      assert.equal(box, id)
      assert.deepEqual(options, { ifMatch: "a" })
      this.rows = this.rows.filter((r) => r.key !== key)
    },
  }
  const connect = (user, check = async () => {}) => Mailbox.connect({ bucket, client, user, zone: "test", check })
  return { client, connect }
}

test("寄信只授权收件人读取一个随机目录，重复点击、丢回执重试不重复寄出", async () => {
  const { client, connect } = fixture()
  const sender = connect("alice")
  for (const id of ["alice", "", "../other", "x/y", "bob@example.test", "bob?"]) {
    assert.throws(() => sender.prepare(id, letter), /recipient/)
  }
  const send = sender.prepare("bob", letter)
  client.drop = true
  await assert.rejects(send(), /dropped/)
  await Promise.all([send(), send()])
  assert.equal(client.uploads, 1)
  assert.equal(client.issues, 1)
  const [g] = client.grants
  assert.deepEqual(g.grantee, { kind: "user", id: "bob" })
  assert.deepEqual(g.actions, ["list", "read"])
  assert.match(g.prefix, /^letters\/bob\/[0-9a-f]{32}\/$/)
  assert.equal(client.rows[0].key, g.prefix + "card.json")
  assert.equal(g.expires_at, client.rows[0].expires_at)
  assert.ok(g.expires_at - Date.now() <= 604800000 && g.expires_at > Date.now())
  assert.equal((await connect("carol").list(false)).entries.length, 0)
  const [entry] = (await connect("bob").list(false)).entries
  assert.deepEqual(await connect("bob").open(entry), letter)
  assert.throws(() => connect("carol").open(entry), /recipient/)
  assert.throws(() => connect("bob").open({ ...entry, expires: 0 }), /expired/)
  assert.equal((await sender.list(true)).entries.length, 1)
  await sender.revoke(entry)
  assert.equal(client.grants.length + client.rows.length, 0)
})

test("身份切换后不授权，未确认的寄件和过期件不进入寄件箱", async () => {
  const { client, connect } = fixture()
  let signed = true
  const sender = connect("alice", async () => { if (!signed) throw Error("changed") })
  const original = client.putBytes.bind(client)
  client.putBytes = async (...args) => {
    const put = await original(...args)
    signed = false
    return put
  }
  await assert.rejects(sender.prepare("bob", letter)(), /changed/)
  assert.equal(client.grants.length, 0)
  signed = true
  assert.equal((await sender.list(true)).entries.length, 0)
  client.putBytes = original
  await sender.prepare("bob", letter)()
  client.rows.at(-1).expires_at = 0
  assert.equal((await sender.list(true)).entries.length, 0)
})

test("规则 1 保留旧图，规则 2 接受九列与新机制，拒绝跨版本、越界和损坏的烤箱", () => {
  assert.equal(letter.rules, 1)
  for (const goal of ["egg", "oven", "two"]) {
    const [card] = P.candidates(B.start(), [], P.rules("", goal, 2, "none", 9), 0)
    const large = Post.create(card, "晨光小纸条", "请帮忙！")
    assert.equal(large.rules, 2)
    const read = Post.unpack(Post.embed(png, large))
    assert.deepEqual(read, large)
    assert.ok(read.card.paths.some((p) => p.some((m) => m.a >= 49)))
    assert.ok(P.replay(read.card, read.card.paths[0]).solved)
    for (const change of [
      (v) => v.rules = 1,
      (v) => v.card.paths[0][0].a = 81,
      (v) => v.card.start.oven = { at: 85, burnt: 0, left: 8, next: 0 },
    ]) {
      const bad = structuredClone(large)
      change(bad)
      assert.throws(() => Post.parse(JSON.stringify(bad)))
    }
  }
  assert.throws(() => Post.parse(JSON.stringify({ ...letter, rules: 2 })))
})
