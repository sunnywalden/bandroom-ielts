// V3 C1: read-only review status. Heartbeat freshness, queue counts and ETA
// are honest — offline yields no countdown, never a fabricated one.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/d1";

const root = pathToFileURL(process.cwd() + "/");
const mock = source => ({ url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true });
globalThis.__reviewEnv = {};
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return mock("export const env=new Proxy({},{get(_t,k){return (globalThis.__reviewEnv??{})[k]}});");
    if (specifier === "@/db") return mock("export function getDb(){return globalThis.__reviewDb};export function getTenantDb(){return globalThis.__reviewDb};export function drizzleFromBinding(){return globalThis.__reviewDb}");
    if (specifier.startsWith("@/")) return { url: new URL(specifier.slice(2) + ".ts", root).href, shortCircuit: true };
    if ((specifier.startsWith("./") || specifier.startsWith("../"))
      && !specifier.endsWith(".ts") && context.parentURL?.startsWith(root.href)
      && !context.parentURL.includes("node_modules")) {
      return { url: new URL(specifier + ".ts", context.parentURL).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const sql = new DatabaseSync(":memory:");
for (const file of readdirSync("drizzle").filter(n => n.endsWith(".sql")).sort()) {
  sql.exec(readFileSync("drizzle/" + file, "utf8"));
}
function statement(query, args = []) {
  return {
    bind: (...values) => statement(query, [...args, ...values]),
    async first() { const row = sql.prepare(query).all(...args)[0]; return row ? { ...row } : null; },
    async all() { return { results: sql.prepare(query).all(...args).map(row => ({ ...row })) }; },
    async raw() { return sql.prepare(query).all(...args).map(row => Object.values(row)); },
    async run() { sql.prepare(query).run(...args); return { meta: { changes: Number(sql.prepare("SELECT changes() AS n").get().n) } }; },
  };
}
const d1 = { prepare: query => statement(query) };
const schema = await import("../db/schema.ts");
globalThis.__reviewDb = drizzle(d1, { schema });

const { getReviewStatus, heartbeatOnline, estimateEtaSeconds } = await import("../lib/review-status.ts");

const NOW = 1_800_000_000_000;
function heartbeat(overrides) {
  sql.prepare("INSERT INTO service_heartbeats (service_id,generation,client_run_id,started_at,last_success_at,next_expected_at,status,detail,processed,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .run("coach-runner", 1, "run-1", NOW - 60_000, NOW - 60_000, overrides.nextExpectedAt ?? NOW + 60_000, overrides.status ?? "running", null, 0, NOW);
}
function task(id, userId, kind, state) {
  sql.prepare("INSERT INTO review_tasks (id,review_job_id,user_id,kind,context_kind,attempt_id,day,attempt_revision,state,next_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
    .run(id, "job-" + id, userId, kind, "workplace", "a-" + id, 0, 1, state, NOW, NOW, NOW);
}

test("heartbeatOnline: fresh nextExpectedAt is online; stale/stopped is offline", () => {
  assert.equal(heartbeatOnline({ startedAt: NOW, lastSuccessAt: NOW, nextExpectedAt: NOW + 60_000, status: "running" }, NOW), true);
  assert.equal(heartbeatOnline({ startedAt: NOW, lastSuccessAt: NOW, nextExpectedAt: NOW - 16 * 60_000, status: "running" }, NOW), false);
  assert.equal(heartbeatOnline({ startedAt: NOW, lastSuccessAt: NOW, nextExpectedAt: null, status: "stopped" }, NOW), false);
  assert.equal(heartbeatOnline(null, NOW), false);
});

test("estimateEtaSeconds: no countdown when offline", () => {
  assert.equal(estimateEtaSeconds({ queuedText: 2, queuedSpeaking: 1, running: 0, online: false }), null);
  assert.equal(estimateEtaSeconds({ queuedText: 2, queuedSpeaking: 1, running: 0, online: true }), 165);
  assert.equal(
    estimateEtaSeconds({ queuedText: 0, queuedSpeaking: 1, running: 0, online: true, retryDelaySeconds: 300 }),
    375,
    "a backoff is part of the honest wait",
  );
});

test("getReviewStatus counts the caller's queue and reports offline without ETA", async () => {
  task("t1", "u-a", "text", "queued");
  task("t2", "u-a", "speaking", "retry_wait");
  task("t3", "u-a", "text", "running");
  task("t4", "u-b", "text", "queued");
  heartbeat({ status: "stopped" });
  globalThis.__reviewEnv = {};
  const offline = await getReviewStatus("u-a", NOW);
  assert.equal(offline.executor, "local");
  assert.equal(offline.online, false);
  assert.equal(offline.queued, 2);
  assert.equal(offline.retrying, 1);
  assert.equal(offline.running, 1);
  assert.equal(offline.etaSeconds, null);
});

test("getReviewStatus adds the real retry backoff to the ETA", async () => {
  sql.prepare("UPDATE review_tasks SET next_at=? WHERE id='t2'").run(NOW + 200_000);
  globalThis.__reviewEnv = { BANDROOM_EXECUTOR: "cloud" };
  const status = await getReviewStatus("u-a", NOW);
  assert.equal(status.retrying, 1);
  assert.equal(status.etaSeconds, 45 + 75 + 30 + 200, "queued text + speaking + running + backoff");
  sql.prepare("UPDATE review_tasks SET next_at=? WHERE id='t2'").run(NOW);
});

test("getReviewStatus is online with a fresh heartbeat and cloud mode is always online", async () => {
  sql.prepare("DELETE FROM service_heartbeats").run();
  heartbeat({ status: "running" });
  globalThis.__reviewEnv = {};
  const online = await getReviewStatus("u-a", NOW);
  assert.equal(online.online, true);
  assert.equal(online.etaSeconds, 45 + 75 + 30, "one queued text, one queued speaking, one running");
  globalThis.__reviewEnv = { BANDROOM_EXECUTOR: "cloud" };
  const cloud = await getReviewStatus("u-a", NOW);
  assert.equal(cloud.executor, "cloud");
  assert.equal(cloud.online, true);
  globalThis.__reviewEnv = { BANDROOM_EXECUTOR: "hybrid" };
  sql.prepare("UPDATE service_heartbeats SET status='stopped'").run();
  const hybrid = await getReviewStatus("u-a", NOW);
  assert.equal(hybrid.executor, "hybrid");
  assert.equal(hybrid.online, true);
  globalThis.__reviewEnv = { BANDROOM_EXECUTOR: "none" };
  const none = await getReviewStatus("u-a", NOW);
  assert.equal(none.executor, "none");
  assert.equal(none.online, false);
});

test("provider arrears is surfaced while the executor heartbeat is still fresh", async () => {
  sql.prepare(`INSERT INTO executor_circuit_state (name, consecutive_failures, open_until, last_error, updated_at)
    VALUES ('dashscope', 0, NULL, 'model_provider_arrears', ?)
    ON CONFLICT(name) DO UPDATE SET last_error='model_provider_arrears', updated_at=excluded.updated_at`).run(NOW);
  globalThis.__reviewEnv = { BANDROOM_EXECUTOR: "hybrid" };
  const status = await getReviewStatus("u-a", NOW);
  assert.equal(status.online, true);
  assert.equal(status.providerArrears, true);

  sql.prepare("UPDATE executor_circuit_state SET updated_at=? WHERE name='dashscope'").run(NOW - 11 * 60_000);
  const stale = await getReviewStatus("u-a", NOW);
  assert.equal(stale.providerArrears, false, "old arrears flags age out");

  sql.prepare("UPDATE executor_circuit_state SET last_error=NULL WHERE name='dashscope'").run();
});
