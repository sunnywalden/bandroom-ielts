// V2 workplace voice channel — purpose-bound recording upload route.
// Real SQLite (all drizzle migrations), mock R2 with onlyIf semantics, mock
// auth; mirrors the coach-audio.mjs fixture pattern. No network, no account.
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

// Mock R2: onlyIf put fails when the key exists; head returns the stored file.
const media = new Map();
let forcePutNull = false;
const BUCKET = {
  async put(key, bytes, meta) {
    if (forcePutNull || (meta.onlyIf?.etagDoesNotMatch === "*" && media.has(key))) return null;
    const file = { bytes: Buffer.from(bytes), httpMetadata: meta.httpMetadata, customMetadata: meta.customMetadata, size: bytes.byteLength ?? bytes.length };
    media.set(key, file); return file;
  },
  async head(key) { return media.get(key) ?? null; },
  async get(key, opts) {
    const f = media.get(key);
    if (!f) return null;
    const slice = opts?.range ? f.bytes.subarray(opts.range.offset, opts.range.offset + opts.range.length) : f.bytes;
    return { body: slice, size: f.size, httpMetadata: f.httpMetadata, customMetadata: f.customMetadata };
  },
};
globalThis.testCloud = { DB: d1, BUCKET, BANDROOM_CONSENT_GATE: "off", BANDROOM_QUOTA_GATE: "off" };
globalThis.user = { userId: "u1", displayName: "U", email: "u1@example.com", fullName: null };

const mock = source => ({ url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return mock("export const env=globalThis.testCloud");
    if (specifier === "@/db") return mock(`export function getDb(){return globalThis.__wpDb};export function getTenantDb(){return globalThis.__wpDb};export function drizzleFromBinding(){return globalThis.__wpDb}`);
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
const { POST, GET } = await import("../app/api/workplace/recording/route.ts");

await grantEntitlement(db, "u1", "workplace", "admin");
const scenario = await parseScenario({
  id: "standup-fullstack", version: "v1", surface: "standup", roleLens: "fullstack",
  situation: { zh: "站会更新", en: "Standup update" },
  phraseBank: [["Yesterday I …", "昨天我…"]],
  collocations: [], registerLadders: [],
  tasks: [{ kind: "spoken-turn", brief: "Give your 30-second update.", timeLimitSec: 30 }],
  successCriteria: ["三段清晰"], rubricRef: "workplace-standup-v1", provenance: "original",
});
await publishScenario("u1", scenario);

// Minimal valid webm container head for the sniffer.
function webmBytes() {
  const b = Buffer.alloc(64);
  b[0] = 0x1a; b[1] = 0x45; b[2] = 0xdf; b[3] = 0xa3;
  b.write("webm", 8); b.write("A_OPUS", 20);
  return b;
}
const url = "https://study.example";
function upload(opts = {}) {
  const { account = "u1", turn, type = "audio/webm", bytes = webmBytes() } = opts;
  const scenarioId = "scenarioId" in opts ? opts.scenarioId : "standup-fullstack";
  const headers = { "Content-Type": type, "X-Bandroom-Account": account };
  if (scenarioId !== undefined) headers["X-Bandroom-Scenario"] = scenarioId;
  if (turn !== undefined) headers["X-Bandroom-Turn"] = String(turn);
  return POST(new Request(url + "/api/workplace/recording", { method: "POST", headers, body: bytes }));
}

test("upload binds purpose + scenario metadata under the workplace prefix", async () => {
  const res = await upload();
  assert.equal(res.status, 201);
  const { id } = await res.json();
  const file = media.get(`workplace/u1/${id}`);
  assert.ok(file, "object stored under workplace prefix");
  assert.equal(file.customMetadata.purpose, "workplace");
  assert.equal(file.customMetadata.scenarioId, "standup-fullstack");
  assert.match(file.customMetadata.digest, /^[0-9a-f]{64}$/);
  assert.equal(file.size, 64);
});

test("scenario header is required and must exist in the learner catalog", async () => {
  assert.equal((await upload({ scenarioId: undefined })).status, 400);
  assert.equal((await upload({ scenarioId: "no-such-pack" })).status, 404);
});

test("account mismatch and missing entitlement are rejected", async () => {
  assert.equal((await upload({ account: "someone-else" })).status, 428);
  globalThis.user = { userId: "u2", displayName: "U2", email: "u2@example.com", fullName: null };
  assert.equal((await upload({ account: "u2" })).status, 403);
  globalThis.user = { userId: "u1", displayName: "U", email: "u1@example.com", fullName: null };
});

test("container sniffing rejects non-audio and malformed bytes", async () => {
  assert.equal((await upload({ type: "text/plain" })).status, 415);
  assert.equal((await upload({ bytes: Buffer.alloc(64) })).status, 415);
});

test("turnIndex is validated and bound into metadata", async () => {
  const res = await upload({ turn: 2 });
  assert.equal(res.status, 201);
  const { id } = await res.json();
  assert.equal(media.get(`workplace/u1/${id}`).customMetadata.turnIndex, "2");
  assert.equal((await upload({ turn: 99 })).status, 400);
  assert.equal((await upload({ turn: -1 })).status, 400);
});

test("idempotent replay with matching digest returns 200", async () => {
  const bytes = webmBytes();
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), x => x.toString(16).padStart(2, "0")).join("");
  const key = "workplace/u1/fixed-id";
  media.set(key, { bytes, httpMetadata: { contentType: "audio/webm" }, customMetadata: { purpose: "workplace", scenarioId: "standup-fullstack", digest }, size: bytes.length });
  forcePutNull = true;
  // Force the route's random id onto the pre-seeded key by monkey-patching crypto.randomUUID.
  const orig = crypto.randomUUID;
  crypto.randomUUID = () => "fixed-id";
  try {
    const res = await upload();
    assert.equal(res.status, 200);
    assert.equal((await res.json()).id, "fixed-id");
  } finally { crypto.randomUUID = orig; forcePutNull = false; }
});

test("consent gate fails closed when enabled without consent", async () => {
  globalThis.testCloud.BANDROOM_CONSENT_GATE = "on";
  try {
    const res = await upload();
    assert.equal(res.status, 403);
  } finally { globalThis.testCloud.BANDROOM_CONSENT_GATE = "off"; }
});

test("GET plays back the owner's uploaded workplace recording with byte-range support", async () => {
  const up = await upload();
  assert.equal(up.status, 201);
  const { id } = await up.json();
  const full = await GET(new Request(`${url}/api/workplace/recording?id=${id}`));
  assert.equal(full.status, 200);
  assert.equal(full.headers.get("Content-Type"), "audio/webm");
  assert.equal(full.headers.get("Cache-Control"), "private, no-store");
  assert.equal((await full.arrayBuffer()).byteLength, 64);

  const partial = await GET(new Request(`${url}/api/workplace/recording?id=${id}`, { headers: { Range: "bytes=0-15" } }));
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get("Content-Range"), "bytes 0-15/64");
  assert.equal((await partial.arrayBuffer()).byteLength, 16);

  const badRange = await GET(new Request(`${url}/api/workplace/recording?id=${id}`, { headers: { Range: "bytes=999-1000" } }));
  assert.equal(badRange.status, 416);
});

test("GET enforces UUID validation, tenant isolation, entitlement, and consent", async () => {
  const up = await upload();
  const { id } = await up.json();
  assert.equal((await GET(new Request(`${url}/api/workplace/recording?id=not-a-uuid`))).status, 400);
  assert.equal((await GET(new Request(`${url}/api/workplace/recording?id=00000000-0000-4000-8000-000000000000`))).status, 404);

  // Another entitled user cannot read u1's recording (tenant-scoped R2 prefix).
  await grantEntitlement(db, "u3", "workplace", "admin");
  globalThis.user = { userId: "u3", displayName: "U3", email: "u3@example.com", fullName: null };
  assert.equal((await GET(new Request(`${url}/api/workplace/recording?id=${id}`))).status, 404);

  // Unentitled user gets 403.
  globalThis.user = { userId: "u2", displayName: "U2", email: "u2@example.com", fullName: null };
  assert.equal((await GET(new Request(`${url}/api/workplace/recording?id=${id}`))).status, 403);

  // Consent gate fails closed on GET as well.
  globalThis.user = { userId: "u1", displayName: "U", email: "u1@example.com", fullName: null };
  globalThis.testCloud.BANDROOM_CONSENT_GATE = "on";
  try {
    assert.equal((await GET(new Request(`${url}/api/workplace/recording?id=${id}`))).status, 403);
  } finally { globalThis.testCloud.BANDROOM_CONSENT_GATE = "off"; }
});
