// V2 workplace catalog repository + migration 0017 + context_kind task routing.
// Applies every drizzle migration to in-memory SQLite (proves 0017 applies cleanly
// after 0016), then exercises the Drizzle-backed repository over a D1 shim.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/d1";

const root = pathToFileURL(process.cwd() + "/");
const sql = new DatabaseSync(":memory:");
const migrationFiles = readdirSync("drizzle").filter(n => n.endsWith(".sql")).sort();
for (const file of migrationFiles) sql.exec(readFileSync("drizzle/" + file, "utf8"));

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
globalThis.__wpDb = drizzle(d1, { schema });
const mock = source => ({ url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return mock(
      "export const env=new Proxy({},{get(_t,k){return (globalThis.__wpEnv??{})[k]}});",
    );
    if (specifier === "@/db") return mock("export function getDb(){return globalThis.__wpDb};export function getTenantDb(){return globalThis.__wpDb};export function drizzleFromBinding(){return globalThis.__wpDb}");
    if (specifier.startsWith("@/")) return { url: new URL(specifier.slice(2) + ".ts", root).href, shortCircuit: true };
    if ((specifier.startsWith("./") || specifier.startsWith("../"))
      && !specifier.endsWith(".ts") && context.parentURL?.startsWith(root.href)
      && !context.parentURL.includes("node_modules")) {
      return { url: new URL(specifier + ".ts", context.parentURL).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const { parseScenario } = await import("../lib/workplace/scenario.ts");
const { publishScenario, readScenario, listCatalog, listCatalogWithMeta, assignScenario, listAssignments } = await import("../lib/workplace/catalog.ts");
const { seedGlobalScenarios, readGlobalScenario } = await import("../lib/workplace/global-catalog.ts");
const { createReviewTaskStatement } = await import("../lib/review-tasks.ts");

const input = {
  id: "standup-fullstack", version: "v1", surface: "standup", roleLens: "fullstack",
  situation: { zh: "明早 30 秒站会。", en: "30-second standup tomorrow." },
  phraseBank: [["Yesterday I wrapped up …", "昨天我完成了…"]], collocations: [],
  registerLadders: [{ direct: "I need help.", softened: "I could use a hand.", diplomatic: "Would anyone have a few minutes?" }],
  tasks: [{ kind: "spoken-turn", brief: "Yesterday / today / blocker.", timeLimitSec: 30 }],
  successCriteria: ["blocker 说明影响与所需帮助"], rubricRef: "workplace-standup-v1", provenance: "original",
};

test("migration 0017 is present and applied after 0016", () => {
  assert.ok(migrationFiles.includes("0017_workplace_catalog.sql"));
  const tables = sql.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name);
  assert.ok(tables.includes("workplace_scenarios"));
  assert.ok(tables.includes("workplace_assignments"));
  const cols = sql.prepare("PRAGMA table_info(review_tasks)").all().map(r => r.name);
  assert.ok(cols.includes("context_kind"));
});

test("publishScenario is idempotent per (user,id,version)", async () => {
  const scenario = await parseScenario(input);
  assert.deepEqual(await publishScenario("u-1", scenario), { published: true });
  assert.deepEqual(await publishScenario("u-1", scenario), { published: false });
});

test("readScenario returns the payload and verifies its SHA", async () => {
  const scenario = await parseScenario(input);
  const read = await readScenario("u-1", "standup-fullstack", "v1");
  assert.equal(read.sha256, scenario.sha256);
  assert.equal(read.surface, "standup");
});

test("readScenario fails closed when stored content does not match its SHA", async () => {
  const scenario = await parseScenario(input);
  await publishScenario("u-tamper", scenario);
  // Tamper with the payload without updating the addressed SHA.
  const tampered = { ...scenario, rubricRef: "evil" };
  sql.prepare("UPDATE workplace_scenarios SET payload_json=? WHERE user_id=?").run(JSON.stringify(tampered), "u-tamper");
  assert.equal(await readScenario("u-tamper", "standup-fullstack", "v1"), null);
});

test("readScenario is tenant-scoped (another user cannot read it)", async () => {
  assert.equal(await readScenario("u-other", "standup-fullstack", "v1"), null);
});

test("listCatalog filters by surface", async () => {
  const all = await listCatalog("u-1");
  assert.equal(all.length, 1);
  assert.equal((await listCatalog("u-1", "standup")).length, 1);
  assert.equal((await listCatalog("u-1", "triage")).length, 0);
});

test("assignScenario is idempotent and listable by week", async () => {
  assert.deepEqual(await assignScenario("u-1", "standup-fullstack", "v1", "2026-W49"), { assigned: true });
  assert.deepEqual(await assignScenario("u-1", "standup-fullstack", "v1", "2026-W49"), { assigned: false });
  const rows = await listAssignments("u-1", "2026-W49");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].scenarioId, "standup-fullstack");
});

test("createReviewTaskStatement writes context_kind; legacy default is ielts", async () => {
  // Seed a review_jobs row so the task INSERT's EXISTS guard passes.
  sql.prepare("INSERT INTO review_jobs(id,user_id,day,submission_key,request_hash,revision,snapshot,created_at) VALUES(?,?,?,?,?,?,?,?)")
    .run("job-1", "u-1", 0, "sk-1", "h", 1, "{}", "2026-11-30");
  await createReviewTaskStatement(d1, { taskId: "t-wp", reviewJobId: "job-1", userId: "u-1", kind: "text", contextKind: "workplace", attemptId: "a-1", day: 0, attemptRevision: 1, now: 1 }).run();
  const wp = sql.prepare("SELECT context_kind FROM review_tasks WHERE id=?").get("t-wp");
  assert.equal(wp.context_kind, "workplace");

  sql.prepare("INSERT INTO review_jobs(id,user_id,day,submission_key,request_hash,revision,snapshot,created_at) VALUES(?,?,?,?,?,?,?,?)")
    .run("job-2", "u-1", 12, "sk-2", "h", 1, "{}", "2026-11-30");
  await createReviewTaskStatement(d1, { taskId: "t-ielts", reviewJobId: "job-2", userId: "u-1", kind: "text", attemptId: "a-2", day: 12, attemptRevision: 1, now: 1 }).run();
  const ielts = sql.prepare("SELECT context_kind FROM review_tasks WHERE id=?").get("t-ielts");
  assert.equal(ielts.context_kind, "ielts");
});

// --- V3 B1: global catalog fallback -----------------------------------------
globalThis.__wpEnv = {};
const inputB = {
  ...input,
  id: "triage-fullstack",
  surface: "triage",
  situation: { zh: "分诊一个阻塞问题。", en: "Triage a blocker." },
  tasks: [{ kind: "spoken-turn", brief: "Ask for the missing evidence.", timeLimitSec: 30 }],
};
const inputNewer = {
  ...input,
  version: "v9",
  situation: { zh: "更新后的站会版本。", en: "Newer standup version." },
};

test("migrations 0018/0019 add the allowlist and global catalog tables", () => {
  assert.ok(migrationFiles.includes("0018_access_allowlist.sql"));
  assert.ok(migrationFiles.includes("0019_workplace_global_catalog.sql"));
  const tables = sql.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name);
  assert.ok(tables.includes("access_allowlist"));
  assert.ok(tables.includes("workplace_scenarios_global"));
});

test("global catalog: per-user id wins, global fills missing ids, both verify SHA", async () => {
  const scenario = await parseScenario(input);
  const newer = await parseScenario(inputNewer);
  const other = await parseScenario(inputB);
  globalThis.__wpEnv = {BANDROOM_GLOBAL_CATALOG: "1"};
  assert.deepEqual(await seedGlobalScenarios([scenario, newer, other]), {inserted: 3, existing: 0, failed: []});

  // u-1 owns standup-fullstack v1: the newer global version must NOT replace it.
  const user = await listCatalogWithMeta("u-1");
  assert.equal(user.scenarios.find(s => s.id === "standup-fullstack").version, "v1");
  assert.equal(user.source.user, 1);
  assert.equal(user.source.global, 1, "only triage-fullstack comes from global; standup is user-owned");
  assert.ok(user.scenarios.some(s => s.id === "triage-fullstack"));

  // A user with no private rows sees every global id at its highest version.
  const fresh = await listCatalogWithMeta("u-fresh");
  assert.equal(fresh.scenarios.length, 2);
  assert.equal(fresh.scenarios.find(s => s.id === "standup-fullstack").version, "v9");
  assert.equal(fresh.source.user, 0);
  assert.equal(fresh.source.global, 2);

  // Exact version reads do not drift.
  assert.equal((await readScenario("u-fresh", "standup-fullstack", "v1")).version, "v1");
  assert.equal((await readScenario("u-fresh", "standup-fullstack", "v9")).version, "v9");
});

test("global catalog: tampering fails closed on read and browse", async () => {
  const scenario = await parseScenario(inputNewer);
  sql.prepare("UPDATE workplace_scenarios_global SET payload_json=? WHERE id=? AND version=?")
    .run(JSON.stringify({ ...scenario, rubricRef: "evil" }), "standup-fullstack", "v9");
  assert.equal(await readGlobalScenario("standup-fullstack", "v9"), null);
  const fresh = await listCatalogWithMeta("u-fresh");
  assert.equal(fresh.scenarios.find(s => s.id === "standup-fullstack").version, "v1", "corrupt v9 is dropped");
});

test("global catalog: cross-tenant rows never leak into another user's browse", async () => {
  const scenario = await parseScenario(input);
  await publishScenario("u-other-global", scenario);
  sql.prepare("UPDATE workplace_scenarios SET provenance='synthetic' WHERE user_id=?")
    .run("u-other-global");
  const fresh = await listCatalog("u-fresh");
  assert.ok(!fresh.some(s => s.sha256 === scenario.sha256 && s.provenance === "synthetic"));
});

test("global seed: a SHA owned by another id is a failure, not a silent skip", async () => {
  const scenarioB = await parseScenario(inputB);
  sql.prepare("DELETE FROM workplace_scenarios_global WHERE id=?").run("triage-fullstack");
  sql.prepare("INSERT INTO workplace_scenarios_global (id,version,sha256,surface,role_lens,level,payload_json,provenance,created_at) VALUES (?,?,?,?,?,?,?,?,?)")
    .run("collision-owner", "v1", scenarioB.sha256, "triage", "fullstack", null, JSON.stringify(scenarioB), "original", "2026-12-02");
  const result = await seedGlobalScenarios([scenarioB]);
  assert.deepEqual(result.failed, [{id: "triage-fullstack", version: "v1", reason: "sha_collision"}]);
});

test("flag off: the global catalog is invisible and behaviour matches pre-V3", async () => {
  globalThis.__wpEnv = {};
  const user = await listCatalogWithMeta("u-1");
  assert.equal(user.source.global, 0);
  assert.equal((await listCatalog("u-fresh")).length, 0);
  assert.equal(await readScenario("u-fresh", "standup-fullstack", "v1"), null);
});
