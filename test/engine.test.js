import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import sharp from "sharp";
import { createEngine } from "../src/core/engine.js";
import { openStore } from "../src/core/store.js";
import { buildServer } from "../src/mcp/server.js";
import { writeIdentity, bioFor } from "../src/core/identity.js";
import { inspectMedia } from "../src/core/media.js";
import { linkFacets } from "../src/adapters/bluesky.js";

process.env.EVERYHANDLE_NO_KEYRING = "1";
let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "eh-"));
  process.env.EVERYHANDLE_HOME = dir;
});

/** A pretend internet: no test touches a real platform. */
function net(routes) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push({ url: String(url), ...init });
    const hit = Object.entries(routes).find(([key]) => String(url).includes(key));
    if (!hit) throw new Error(`Unexpected request: ${url}`);
    const [status, body, headers] = typeof hit[1] === "function" ? hit[1](init) : [200, hit[1]];
    return new Response(JSON.stringify(body), { status, headers });
  };
  return { fetch, calls };
}
const engineWith = (routes = {}, extra = {}) => {
  const n = net(routes);
  return { engine: createEngine({ fetch: n.fetch, sleep: async () => {}, ...extra }), calls: n.calls };
};
const png = async (name = "me.png", background = "#5B45E0") => {
  const path = join(dir, name);
  writeFileSync(path, await sharp({ create: { width: 60, height: 40, channels: 3, background } }).png().toBuffer());
  return path;
};
const result = (plan, platform) => plan.results.find((r) => r.platform === platform);
const SESSION = { accessJwt: "jwt", refreshJwt: "r", did: "did:plc:abc", handle: "me.bsky.social" };
const BSKY = { handle: "me.bsky.social", appPassword: "secret-pass-1" };

test("nothing is sent until approved, and approval works once", async () => {
  const { engine } = engineWith();
  await engine.connect("demo");
  const plan = await engine.planPost({ text: "hello" });
  assert.equal(plan.status, "pending");
  assert.equal((await engine.tick()).length, 0);
  assert.equal(engine.getPlan(plan.id).results.length, 0);
  assert.equal(result(await engine.approve(plan.id), "demo").status, "done");
  await assert.rejects(engine.approve(plan.id), /finished/);
});

test("each platform is reported separately", async () => {
  const { engine } = engineWith({ createSession: SESSION, createRecord: () => [500, { message: "boom" }] });
  await engine.connect("demo");
  await engine.connect("bluesky", BSKY);
  const done = await engine.approve((await engine.planPost({ text: "hi", platforms: ["demo", "bluesky", "pinterest", "youtube"] })).id);
  assert.equal(result(done, "demo").status, "done");
  assert.equal(result(done, "bluesky").status, "failed");
  assert.equal(result(done, "pinterest").status, "waiting");
  assert.equal(result(done, "youtube").status, "not_possible");
});

test("tokens never appear in errors", async () => {
  const { engine } = engineWith({ "api.telegram.org": () => [401, { description: "bad token 123456:SECRETTOKEN" }] });
  await assert.rejects(engine.connect("telegram", { chatId: "@c", botToken: "123456:SECRETTOKEN" }), (e) => {
    assert.doesNotMatch(e.message, /SECRETTOKEN/);
    return true;
  });
});

test("schedule: waits, then sends; very late is not sent", async () => {
  let time = Date.now();
  const { engine } = engineWith({}, { now: () => time });
  await engine.connect("demo");
  const soon = await engine.planPost({ text: "later", at: new Date(time + 60_000).toISOString() });
  const late = await engine.planPost({ text: "too late", at: new Date(time + 120_000).toISOString() });
  assert.equal((await engine.approve(soon.id)).status, "approved");
  assert.equal((await engine.tick()).length, 0);
  time += 90_000;
  assert.equal((await engine.tick()).length, 1);
  await engine.approve(late.id);
  time += 8 * 3600_000;
  await engine.tick();
  assert.equal(engine.getPlan(late.id).status, "missed");
});

test("pause stops sending; cancel stops a plan", async () => {
  const { engine } = engineWith();
  await engine.connect("demo");
  engine.pause(true);
  const plan = await engine.planPost({ text: "held" });
  assert.equal((await engine.approve(plan.id)).status, "approved");
  engine.cancel(plan.id);
  engine.pause(false);
  assert.equal((await engine.tick()).length, 0);
});

test("an interrupted send is never retried", async () => {
  let time = Date.now();
  const { engine, calls } = engineWith({ createSession: SESSION }, { now: () => time });
  await engine.connect("bluesky", BSKY);
  const plan = await engine.planPost({ text: "x" });
  const store = openStore();
  store.move(plan.id, "pending", "running", time);
  store.setResult(plan.id, "bluesky", { status: "sending" });
  store.close();
  time += 3600_000;
  const before = calls.length;
  await engine.tick();
  assert.match(result(engine.getPlan(plan.id), "bluesky").message, /Interrupted/);
  assert.equal(calls.length, before);
});

test("a file changed after approval is not sent", async () => {
  let time = Date.now();
  const { engine, calls } = engineWith({ createSession: SESSION }, { now: () => time });
  await engine.connect("bluesky", BSKY);
  const path = await png();
  const plan = await engine.planPost({ text: "pic", media: [{ path }], at: new Date(time + 60_000).toISOString() });
  await engine.approve(plan.id);
  await png("me.png", "#000000");
  time += 90_000;
  await engine.tick();
  assert.match(result(engine.getPlan(plan.id), "bluesky").message, /changed after you approved/);
  assert.equal(calls.some((c) => c.url.includes("createRecord")), false);
});

test("a renamed text file cannot be attached", () => {
  const path = join(dir, "secrets.png");
  writeFileSync(path, "API_KEY=1");
  assert.throws(() => inspectMedia(path), /not really/);
});

test("profile sync: changes what it can, hands over the rest, and can be undone", async () => {
  const { engine } = engineWith();
  await engine.connect("demo");
  writeIdentity({ name: "Sam", bio: { short: "Builder" }, avatar: await png() });
  const plan = await engine.planProfile({ platforms: ["demo", "instagram"] });
  const done = await engine.approve(plan.id);
  assert.equal(result(done, "demo").status, "done");
  const insta = result(done, "instagram");
  assert.equal(insta.status, "waiting");
  assert.equal(insta.extra.files.length, 1);
  assert.equal((await sharp(insta.extra.files[0]).metadata()).width, 1080);
  assert.equal(result(engine.markDone(plan.id, "instagram"), "instagram").status, "done");
  assert.deepEqual((await engine.profileDiff(["demo"]))[0].differs, []);

  const undo = engine.planUndo(plan.id);
  assert.deepEqual(undo.items[0].set, { name: "Demo user", bio: "" });
  assert.match(undo.cannot.join(), /old avatar/);
  await engine.approve(undo.id);
  assert.deepEqual((await engine.profileDiff(["demo"]))[0].differs, ["name", "bio"]);
});

test("a post can be undone by deleting it", async () => {
  const { engine } = engineWith();
  await engine.connect("demo");
  const done = await engine.approve((await engine.planPost({ text: "oops" })).id);
  const undo = engine.planUndo(done.id);
  assert.equal(undo.kind, "delete");
  assert.equal(result(await engine.approve(undo.id), "demo").status, "done");
});

test("bluesky: image upload, link positions and profile merge", async () => {
  const { engine, calls } = engineWith({
    createSession: SESSION,
    uploadBlob: { blob: { ref: "b" } },
    createRecord: { uri: "at://did:plc:abc/app.bsky.feed.post/k1", cid: "c" },
    getRecord: { cid: "old", value: { description: "keep me", pinnedPost: { uri: "p" } } },
    putRecord: { uri: "u", cid: "c2" },
  });
  await engine.connect("bluesky", BSKY);
  const post = await engine.approve((await engine.planPost({ text: "é https://a.example/x.", media: [{ path: await png() }] })).id);
  assert.equal(result(post, "bluesky").url, "https://bsky.app/profile/me.bsky.social/post/k1");
  const record = JSON.parse(calls.find((c) => c.url.includes("createRecord")).body).record;
  assert.deepEqual(record.facets[0].index, { byteStart: 3, byteEnd: 22 });
  assert.equal(record.embed.images.length, 1);
  assert.equal(linkFacets("no link").length, 0);

  writeIdentity({ name: "Sam" });
  await engine.approve((await engine.planProfile({ fields: ["name"] })).id);
  const put = JSON.parse(calls.find((c) => c.url.includes("putRecord")).body);
  assert.equal(put.record.displayName, "Sam");
  assert.equal(put.record.description, "keep me");
  assert.deepEqual(put.record.pinnedPost, { uri: "p" });
  assert.equal(put.swapRecord, "old");
});

test("mastodon, telegram, facebook, x, linkedin and threads send the documented requests", async () => {
  const { engine, calls } = engineWith({
    verify_credentials: { acct: "me" },
    "/api/v1/statuses": { id: "9", url: "https://m.example/9" },
    getMe: { ok: true, result: {} },
    getChat: { ok: true, result: { title: "C" } },
    sendMessage: { ok: true, result: { message_id: 5 } },
    "/v27.0/7?fields=name": { name: "Page" },
    "/7/feed": { id: "7_1" },
    "api.x.com/2/tweets": { data: { id: "42" } },
    "api.linkedin.com/rest/posts": () => [201, null, { "x-restli-id": "urn:li:share:1" }],
    "/u1/threads_publish": { id: "t2" },
    "/u1/threads": { id: "t1" },
  });
  await engine.connect("mastodon", { instance: "m.example", token: "tok-mastodon" });
  await engine.connect("telegram", { chatId: "@chan", botToken: "tok-telegram" });
  await engine.connect("facebook", { pageId: "7", token: "tok-facebook" });
  await engine.connect("x", { token: "tok-xxxxxx" });
  await engine.connect("linkedin", { author: "urn:li:person:1", token: "tok-linkedin" });
  await engine.connect("threads", { userId: "u1", token: "tok-threads" });
  const plan = await engine.planPost({ text: "Hello (world)" });
  assert.match(plan.items.find((i) => i.platform === "x").cost, /0\.015/);
  const done = await engine.approve(plan.id);
  assert.deepEqual(done.results.map((r) => r.status), Array(6).fill("done"), JSON.stringify(done.results));
  const li = JSON.parse(calls.find((c) => c.url.includes("linkedin")).body);
  assert.equal(li.commentary, "Hello \\(world\\)");
  assert.equal(calls.find((c) => c.url.includes("/api/v1/statuses")).headers["Idempotency-Key"], `${plan.id}-mastodon`);
});

test("instagram needs a public address and waits for the container", async () => {
  const { engine } = engineWith({
    "/me?fields=user_id,username": { user_id: "u9", username: "me" },
    "/u9/media_publish": { id: "m1" },
    "/u9/media": { id: "c1" },
    "/c1?fields=status_code": { status_code: "FINISHED" },
  });
  await engine.connect("instagram", { token: "tok-instagram" });
  assert.match((await engine.planPost({ text: "x" })).items[0].issues.join(), /Needs a picture/);
  const plan = await engine.planPost({ text: "x", media: [{ url: "https://cdn.example/a.jpg" }] });
  assert.equal(result(await engine.approve(plan.id), "instagram").status, "done");
});

test("youtube and tiktok upload video, privately by default", async () => {
  const { engine, calls } = engineWith({
    "oauth2.googleapis.com/token": { access_token: "a" },
    "channels?part=brandingSettings&mine=true": { items: [{ id: "ch", brandingSettings: { channel: { description: "old" } } }] },
    "uploadType=resumable": () => [200, {}, { location: "https://www.googleapis.com/upload/session" }],
    "/upload/session": { id: "vid" },
    "video/init": { data: { publish_id: "p", upload_url: "https://up.tiktok.example/x" }, error: { code: "ok" } },
    "up.tiktok.example": {},
  });
  await engine.connect("youtube", { clientId: "id", clientSecret: "tok-secret", refreshToken: "tok-refresh" });
  await engine.connect("tiktok", { token: "tok-tiktok" });
  const path = join(dir, "v.mp4");
  writeFileSync(path, Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(40)]));
  const done = await engine.approve((await engine.planPost({ text: "clip", media: [{ path }] })).id);
  assert.deepEqual(done.results.map((r) => r.status), ["done", "done"], JSON.stringify(done.results));
  assert.equal(JSON.parse(calls.find((c) => c.url.includes("video/init")).body).post_info.privacy_level, "SELF_ONLY");
  assert.equal(JSON.parse(calls.find((c) => c.url.includes("resumable")).body).status.privacyStatus, "private");
});

test("mastodon uses the limits of the user's own server", async () => {
  const { engine } = engineWith({
    verify_credentials: { acct: "me" },
    "/api/v2/instance": { configuration: { statuses: { max_characters: 5000 }, accounts: { max_note_length: 20 } } },
  });
  await engine.connect("mastodon", { instance: "big.example", token: "tok-mastodon" });
  assert.deepEqual((await engine.planPost({ text: "a".repeat(900) })).items[0].issues, []);
  writeIdentity({ bio: { short: "a very long bio that will not fit here" } });
  const [item] = (await engine.planProfile({ fields: ["bio"] })).items;
  assert.ok(item.set.bio.length <= 20);
  assert.equal(item.url, "https://big.example/settings/profile");
});

test("bio picks the longest that fits", () => {
  const identity = { bio: { short: "ab", medium: "abcdef", long: "abcdefghij" } };
  assert.equal(bioFor(identity, 7), "abcdef");
  assert.equal(bioFor(identity, 100), "abcdefghij");
});

test("the MCP server can plan but has no way to approve", async () => {
  const { engine } = engineWith();
  await engine.connect("demo");
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "t", version: "1" });
  await buildServer(engine).connect(b);
  await client.connect(a);
  const names = (await client.listTools()).tools.map((t) => t.name);
  assert.equal(names.some((n) => /approve|connect|publish|resume/.test(n)), false);
  const out = await client.callTool({ name: "post_plan", arguments: { text: "from the agent" } });
  assert.match(out.content[0].text, /NOT SENT/);
  assert.equal(engine.queue().length, 1);
  assert.equal(engine.history()[0].results.length, 0);
  await client.close();
});
