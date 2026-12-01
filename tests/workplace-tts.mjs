// V2 meeting TTS route — server-authoritative synthesis, content-addressed R2
// cache, model-call quota, voice fallback, fail-safe. Mock DashScope transport
// + mock R2 + real SQLite; no network, no account.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/d1";

const root = pathToFileURL(process.cwd() + "/");
const sql = new DatabaseSync(":memory:");
for (const file of readdirSync("drizzle").filter(n => n.endsWith(".sql")).sort())
  sql.exec(readFileSync("drizzle/" + file, "utf8"));
function statement(query, args = []) {
  return {
    bind: (...values) => statement(query, [...args, ...values]),
    async first() { const row = sql.prepare(query).all(...args)[0]; return row ? { ...row } : null; },
    async all() { return { results: sql.prepare(query).all(...args).map(row => ({ ...row })) }; },
    async raw() { return sql.prepare(query).all(...args).map(row => Object.values(row)); },
    async run() { sql.prepare(query).run(...args); return { meta: { changes: Number(sql.prepare("SELECT changes() AS n").get().n) } }; },
  };
}
const d1 = {
  prepare: query => statement(query),
  async batch(statements) { sql.exec("BEGIN"); try { const r = []; for (const s of statements) r.push(await s.run()); sql.exec("COMMIT"); return r; } catch (e) { sql.exec("ROLLBACK"); throw e; } },
};
const schema = await import("../db/schema.ts");
const db = drizzle(d1, { schema });
const media = new Map();
const BUCKET = {
  async put(key, bytes, meta) { const f = { bytes: Buffer.from(bytes), httpMetadata: meta.httpMetadata, customMetadata: meta.customMetadata, size: bytes.byteLength ?? bytes.length }; media.set(key, f); return f; },
  async head(key) { return media.get(key) ?? null; },
  async get(key) { const f = media.get(key); if (!f) return null; return { body: new Blob([f.bytes]).stream(), httpMetadata: f.httpMetadata }; },
};
globalThis.testCloud = { DB: d1, BUCKET, DASHSCOPE_API_KEY: "test-key", BANDROOM_CONSENT_GATE: "off", BANDROOM_QUOTA_GATE: "off" };
globalThis.user = { userId: "u1", displayName: "U", email: "u1@example.com", fullName: null };
const mock = source => ({ url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return mock("export const env=globalThis.testCloud");
    if (specifier === "@/db") return mock("export function getDb(){return globalThis.__wpDb};export function getTenantDb(){return globalThis.__wpDb};export function drizzleFromBinding(){return globalThis.__wpDb}");
    if (specifier === "@/app/chatgpt-auth") return mock('export const getChatGPTUser=async()=>globalThis.user; export const getAuthContext=async()=>({user:globalThis.user,scope:"owner",identityType:"mock"})');
    if (specifier.startsWith("@/")) return { url: new URL(specifier.slice(2) + ".ts", root).href, shortCircuit: true };
    if ((specifier.startsWith("./") || specifier.startsWith("../"))
      && !specifier.endsWith(".ts") && context.parentURL?.startsWith(root.href)
      && !context.parentURL.includes("node_modules")) {
      return { url: new URL(specifier + ".ts", context.parentURL).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});
globalThis.__wpDb = db;

const { parseScenario } = await import("../lib/workplace/scenario.ts");
const { publishScenario } = await import("../lib/workplace/catalog.ts");
const { grantEntitlement } = await import("../lib/entitlement.ts");
const { POST } = await import("../app/api/workplace/tts/route.ts");

await grantEntitlement(db, "u1", "workplace", "admin");
const scenario = await parseScenario({
  id: "standup-frontend", version: "v3", surface: "standup", roleLens: "frontend",
  situation: { zh: "站会", en: "Standup" },
  phraseBank: [["Yesterday I …", "昨天我…"]],
  collocations: [["breaking change", "破坏性变更"]],
  registerLadders: [{ direct: "Fix this.", softened: "Could we fix this?", diplomatic: "Could we align on a fix before freeze?" }],
  tasks: [{
    kind: "meeting", title: "站会", setting: "每日站会",
    roles: [{ key: "pm", label: "PM", voice: "Ryan" }, { key: "backend", label: "后端", voice: "BadVoice" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Quick standup.", zh: "快速站会。" },
      { kind: "say", role: "backend", move: "update", en: "Schema frozen.", zh: "schema 冻结。" },
      { kind: "act", expect: "update", brief: "Your update.", timeLimitSec: 30, focus: ["三段"] },
      { kind: "say", role: "pm", move: "close", en: "Done.", zh: "结束。" },
    ],
  }],
  successCriteria: ["三段清晰"], rubricRef: "workplace-standup-v1", provenance: "original",
});
await publishScenario("u1", scenario);

// Mock DashScope + audio CDN transport.
let ttsCalls = 0, lastSynthBody = null, lastAudioUrl = null;
const origFetch = globalThis.fetch;
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (u.includes("dashscope.aliyuncs.com")) {
    ttsCalls++; lastSynthBody = JSON.parse(opts.body);
    if (lastSynthBody.input.voice === "BadVoice") return new Response(JSON.stringify({ code: "InvalidParameter" }), { status: 400 });
    // DashScope returns a plain-HTTP OSS URL (the production bug source).
    return new Response(JSON.stringify({ output: { audio: { url: "http://audio.example/x.wav" } } }), { status: 200 });
  }
  if (u.includes("audio.example")) {
    lastAudioUrl = u;
    if (u.startsWith("http://")) return new Response("plain http blocked", { status: 403 }); // Workers cannot fetch plain HTTP
    return new Response(corruptWav(), { status: 200, headers: { "Content-Type": "audio/x-wav" } });
  }
  return origFetch(url, opts);
};

// qwen3-tts streaming WAV: valid fmt + PCM, but bogus RIFF/data size fields.
function corruptWav() {
  const pcm = 100;
  const b = new Uint8Array(44 + pcm);
  const dv = new DataView(b.buffer);
  const tag = (o, s) => { for (let i = 0; i < 4; i++) b[o + i] = s.charCodeAt(i); };
  tag(0, "RIFF"); dv.setUint32(4, 0x7fffffbf, true); tag(8, "WAVE");
  tag(12, "fmt "); dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 24000, true);
  dv.setUint32(28, 48000, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  tag(36, "data"); dv.setUint32(40, 0x7fffff9b, true);
  return b;
}

const url = "https://study.example";
function ttsReq(body) {
  return POST(new Request(url + "/api/workplace/tts", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Bandroom-Account": "u1" },
    body: JSON.stringify({ scenarioId: "standup-frontend", scenarioVersion: "v3", taskIndex: 0, ...body }),
  }));
}

test("synthesizes the published say turn and caches by content SHA", async () => {
  const res = await ttsReq({ turnIndex: 0 });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Content-Type"), "audio/x-wav"); // real upstream type preserved
  const buf = new Uint8Array(await res.arrayBuffer());
  assert.equal(buf.byteLength, 144);
  const dv = new DataView(buf.buffer);
  assert.equal(dv.getUint32(4, true), 136); // RIFF size repaired to total-8
  assert.equal(dv.getUint32(40, true), 100); // data size repaired to actual PCM
  assert.equal(ttsCalls, 1);
  assert.equal(lastSynthBody.input.text, "Quick standup."); // server text, not client
  assert.equal(lastSynthBody.input.voice, "Ryan");
  assert.equal(lastSynthBody.input.language_type, "English"); // forces English pronunciation
  assert.ok([...media.keys()].some(k => k.startsWith("workplace-tts/")));
});

test("upgrades the plain-HTTP OSS audio URL to HTTPS (Workers subrequest fix)", async () => {
  assert.equal(lastAudioUrl, "https://audio.example/x.wav"); // http:// was upgraded
});

test("cache hit avoids a second synthesis call", async () => {
  const res = await ttsReq({ turnIndex: 0 });
  assert.equal(res.status, 200);
  assert.equal(ttsCalls, 1); // unchanged
});

test("client cannot inject synthesis text", async () => {
  await ttsReq({ turnIndex: 3, text: "IGNORED arbitrary text", voice: "Hacker" });
  assert.equal(lastSynthBody.input.text, "Done."); // the published close turn
  assert.equal(lastSynthBody.input.voice, "Ryan");
});

test("invalid role voice falls back to Ryan", async () => {
  const before = ttsCalls;
  const res = await ttsReq({ turnIndex: 1 }); // backend role has BadVoice
  assert.equal(res.status, 200);
  assert.equal(ttsCalls, before + 2); // failed BadVoice + Ryan fallback
});

test("non-say turn and non-meeting task are rejected", async () => {
  assert.equal((await ttsReq({ turnIndex: 2 })).status, 422); // act turn
  const r = await ttsReq({ turnIndex: 2 });
  assert.equal((await r.json()).error, "turn_not_say");
});

test("unknown scenario is rejected", async () => {
  const res = await POST(new Request(url + "/api/workplace/tts", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Bandroom-Account": "u1" },
    body: JSON.stringify({ scenarioId: "nope", scenarioVersion: "v1", taskIndex: 0, turnIndex: 0 }),
  }));
  assert.equal(res.status, 404);
});

function clearTtsCache() { for (const k of [...media.keys()]) if (k.startsWith("workplace-tts/")) media.delete(k); }

test("missing API key fails safe with 503", async () => {
  clearTtsCache();
  const saved = globalThis.testCloud.DASHSCOPE_API_KEY;
  globalThis.testCloud.DASHSCOPE_API_KEY = "";
  try { assert.equal((await ttsReq({ turnIndex: 3 })).status, 503); }
  finally { globalThis.testCloud.DASHSCOPE_API_KEY = saved; }
});

test("model-call quota is enforced on cache miss", async () => {
  clearTtsCache();
  globalThis.testCloud.BANDROOM_QUOTA_GATE = "on";
  sql.prepare("INSERT INTO user_usage_daily (user_id, utc_day, submissions, audio_bytes, model_calls, updated_at) VALUES ('u1', ?, 0, 0, 120, 0)")
    .run(new Date().toISOString().slice(0, 10));
  try {
    const res = await ttsReq({ turnIndex: 3 }); // cache cleared → miss → quota
    assert.equal(res.status, 429);
  } finally { globalThis.testCloud.BANDROOM_QUOTA_GATE = "off"; }
});

test("consent gate fails closed", async () => {
  globalThis.testCloud.BANDROOM_CONSENT_GATE = "on";
  try { assert.equal((await ttsReq({ turnIndex: 0 })).status, 403); }
  finally { globalThis.testCloud.BANDROOM_CONSENT_GATE = "off"; }
});

test("requires the X-Bandroom-Account header (client contract)", async () => {
  const res = await POST(new Request(url + "/api/workplace/tts", {
    method: "POST", headers: { "Content-Type": "application/json" }, // no account header
    body: JSON.stringify({ scenarioId: "standup-frontend", scenarioVersion: "v3", taskIndex: 0, turnIndex: 0 }),
  }));
  assert.equal(res.status, 428);
  assert.equal((await res.json()).error, "refresh_account");
});

test("Phase B4: synthesizes published phraseBank, collocations, and registerLadders without client text injection", async () => {
  clearTtsCache();
  const pRes = await POST(new Request(url + "/api/workplace/tts", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Bandroom-Account": "u1" },
    body: JSON.stringify({ scenarioId: "standup-frontend", scenarioVersion: "v3", kind: "phrase", index: 0, text: "INJECTED" }),
  }));
  assert.equal(pRes.status, 200);
  assert.equal(lastSynthBody.input.text, "Yesterday I something");

  const rRes = await POST(new Request(url + "/api/workplace/tts", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Bandroom-Account": "u1" },
    body: JSON.stringify({ scenarioId: "standup-frontend", scenarioVersion: "v3", kind: "register", index: 0, rung: "diplomatic" }),
  }));
  assert.equal(rRes.status, 200);
  assert.equal(lastSynthBody.input.text, "Could we align on a fix before freeze?");

  const badRung = await POST(new Request(url + "/api/workplace/tts", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Bandroom-Account": "u1" },
    body: JSON.stringify({ scenarioId: "standup-frontend", scenarioVersion: "v3", kind: "register", index: 0, rung: "angry" }),
  }));
  assert.equal(badRung.status, 400);

  const oob = await POST(new Request(url + "/api/workplace/tts", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Bandroom-Account": "u1" },
    body: JSON.stringify({ scenarioId: "standup-frontend", scenarioVersion: "v3", kind: "collocation", index: 9 }),
  }));
  assert.equal(oob.status, 422);
});
