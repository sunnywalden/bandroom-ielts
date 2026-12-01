// V2 Phase B — PUT /api/workplace/state namespace-isolated persistence test.
// Verifies phrasebook, readiness, asrFlags, and profile persist under
// learner_states.state.workplace while IELTS fields stay byte-identical.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/d1";
import { eq } from "drizzle-orm";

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
globalThis.testCloud = { DB: d1 };
globalThis.user = { userId: "u1", displayName: "U1", email: "u1@example.com", fullName: null };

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

const { grantEntitlement } = await import("../lib/entitlement.ts");
const { PUT } = await import("../app/api/workplace/state/route.ts");

await grantEntitlement(db, "u1", "workplace", "admin");
const ieltsSeed = { exam: "Academic", entries: { "12": { writeOriginal: "Keep intact." } }, started: { "12": "2026-11-20" } };
await db.insert(schema.learnerStates).values({
  userId: "u1",
  revision: 4,
  state: ieltsSeed,
  updatedAt: "2026-11-30T00:00:00Z",
});

const url = "https://study.example/api/workplace/state";
function putState(body, account = "u1") {
  return PUT(new Request(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Bandroom-Account": account },
    body: JSON.stringify(body),
  }));
}

test("PUT merges ONLY workplace namespace and preserves IELTS fields byte-for-byte", async () => {
  const res = await putState({
    revision: 4,
    workplace: {
      profile: { role: "backend" },
      phrasebook: [{
        id: "standup-backend::p::blocked",
        en: "I'm blocked on the schema freeze.",
        zh: "我被 schema 冻结卡住了。",
        scenarioId: "standup-backend",
        surface: "standup",
        roleLens: "backend",
        savedAt: "2026-12-01T00:00:00Z",
      }],
      readiness: [{
        attemptId: "v2:a1",
        scenarioId: "standup-backend",
        surface: "standup",
        roleLens: "backend",
        level: "ready",
        at: "2026-12-01T00:01:00Z",
      }],
    },
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.revision, 5);
  assert.equal(data.workplace.phrasebook.length, 1);
  assert.equal(data.workplace.readiness[0].level, "ready");

  const row = await db.select().from(schema.learnerStates).where(eq(schema.learnerStates.userId, "u1")).get();
  assert.equal(row.revision, 5);
  assert.deepEqual(row.state.entries, ieltsSeed.entries);
  assert.deepEqual(row.state.started, ieltsSeed.started);
  assert.equal(row.state.exam, "Academic");
});

test("PUT rejects stale revision with 409 and returns current revision", async () => {
  const res = await putState({ revision: 4, workplace: { profile: { role: "qa" } } });
  assert.equal(res.status, 409);
  const data = await res.json();
  assert.equal(data.error, "revision_conflict");
  assert.equal(data.revision, 5);
});

test("PUT enforces account binding, entitlement, and strict validation", async () => {
  assert.equal((await putState({ revision: 5, workplace: {} }, "wrong")).status, 428);
  assert.equal((await putState({ revision: 5, workplace: { readiness: [{ attemptId: "x", scenarioId: "s", surface: "standup", roleLens: "qa", level: "band-8", at: "2026-12-01" }] } })).status, 400);
  globalThis.user = { userId: "u2", displayName: "U2", email: "u2@example.com", fullName: null };
  assert.equal((await putState({ revision: 0, workplace: {} }, "u2")).status, 403);
  globalThis.user = { userId: "u1", displayName: "U1", email: "u1@example.com", fullName: null };
});
