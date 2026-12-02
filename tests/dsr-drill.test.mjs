// V3 G2 DSR full-lifecycle drill (VERIFICATION #8):
// Synthetic export + irreversible delete across IELTS & Workplace tables
// (`workplace_profile`, `learner_goals`, `workplace_scenarios`, `review_*`, R2),
// confirming cross-tenant isolation, `workplace_scenarios_global` retention, and idempotency.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { registerHooks } from "node:module";
import { createHash } from "node:crypto";

globalThis.__dsrDrillEnv = {};
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") {
      return { url: "data:text/javascript,export const env=globalThis.__dsrDrillEnv", shortCircuit: true };
    }
    if (specifier === "@/db") {
      return { url: "data:text/javascript,export function getDb(){throw new Error('not used')};export function getTenantDb(){throw new Error('not used')};export function drizzleFromBinding(){throw new Error('not used')}", shortCircuit: true };
    }
    if (specifier.startsWith("@/")) {
      return { url: new URL("../" + specifier.slice(2) + ".ts", import.meta.url).href, shortCircuit: true };
    }
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\.[a-z]+$/i.test(specifier)
      && context.parentURL?.endsWith(".ts")) {
      return { url: new URL(specifier + ".ts", context.parentURL).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const migrations = readdirSync("drizzle").filter(f => f.endsWith(".sql")).sort()
  .map(f => readFileSync("drizzle/" + f, "utf8"));
const { drizzle } = await import("drizzle-orm/d1");
const schema = await import("../db/schema.ts");
const { exportDsr, runDsrDelete, DSR_EXPORT_FORMAT } = await import("../lib/dsr.ts");

function makeDb() {
  const sql = new DatabaseSync(":memory:");
  for (const m of migrations) sql.exec(m);
  const statement = (query, args = []) => ({
    bind: (...vals) => statement(query, [...args, ...vals]),
    async first() { return sql.prepare(query).get(...args) ?? null; },
    async all() { return { results: sql.prepare(query).all(...args) }; },
    async raw() { return sql.prepare(query).all(...args).map(r => Object.values(r)); },
    async run() {
      const res = sql.prepare(query).run(...args);
      return { success: true, meta: { changes: Number(res.changes) } };
    },
    async _execute() {
      if (/^\s*(select|with|pragma)/i.test(query)) {
        return { success: true, meta: { changes: 0 }, results: sql.prepare(query).all(...args) };
      }
      const res = sql.prepare(query).run(...args);
      return { success: true, meta: { changes: Number(res.changes) }, results: [] };
    },
  });
  const d1 = {
    prepare: q => statement(q),
    async batch(stmts) {
      sql.exec("BEGIN");
      try {
        const out = [];
        for (const s of stmts) out.push(await s._execute());
        sql.exec("COMMIT");
        return out;
      } catch (e) {
        sql.exec("ROLLBACK");
        throw e;
      }
    },
  };
  return { sql, db: drizzle(d1, { schema }) };
}

class DrillBucket {
  constructor() { this.map = new Map(); }
  seed(key, body) {
    const bytes = new TextEncoder().encode(body);
    this.map.set(key, { bytes, etag: createHash("md5").update(bytes).digest("hex") });
  }
  async list({ prefix = "", limit = 1000, cursor } = {}) {
    const keys = [...this.map.keys()].filter(k => k.startsWith(prefix)).sort();
    const start = cursor ? Number(cursor) : 0;
    const slice = keys.slice(start, start + limit);
    return {
      objects: slice.map(key => ({ key, size: this.map.get(key).bytes.byteLength, etag: this.map.get(key).etag })),
      truncated: start + limit < keys.length,
      cursor: start + limit < keys.length ? String(start + limit) : undefined,
    };
  }
  async delete(keys) {
    for (const k of Array.isArray(keys) ? keys : [keys]) this.map.delete(k);
  }
  keys() { return [...this.map.keys()].sort(); }
}

function seedLearner(sql, userId) {
  const now = 1_733_000_000_000;
  const iso = "2026-12-01T00:00:00.000Z";
  const jobId = `job-${userId}`;
  sql.prepare(`INSERT INTO users (user_id,idp_iss,idp_sub,email_normalized,display_name,role,status,consent_version,consent_at,revocation_epoch,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,0,?,?)`)
    .run(userId, "https://idp.example.test", `sub-${userId}`, `${userId}@example.test`, `User ${userId}`, "learner", "active", "voice-processing-v2", now, now, now);
  sql.prepare(`INSERT INTO learner_states (user_id,revision,state) VALUES (?,?,?)`)
    .run(userId, 4, JSON.stringify({ entries: [{ id: `e-${userId}` }], workplace: { phrasebook: [{ id: "p1", en: "Quick check" }] } }));
  sql.prepare(`INSERT INTO workplace_profile (user_id,role_lens,start_level,zh_mode,playback_rate,weekly_minutes,onboarded_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?)`)
    .run(userId, "backend", "starter", "both", 0.85, 60, now, now);
  sql.prepare(`INSERT INTO learner_goals (user_id,exam,listening,reading,writing,speaking,overall,target_date,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(userId, "Academic", 8.5, 9.0, 8.5, 7.5, 8.5, "2027-03-01", now);
  sql.prepare(`INSERT INTO workplace_scenarios (user_id,id,version,sha256,surface,role_lens,payload_json,provenance,created_at)
    VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(userId, `sc-${userId}`, "1", `sha-${userId}`, "standup", "backend", JSON.stringify({ id: `sc-${userId}` }), "original", iso);
  sql.prepare(`INSERT INTO workplace_assignments (user_id,scenario_id,scenario_version,week_key,state,created_at)
    VALUES (?,?,?,?,?,?)`)
    .run(userId, `sc-${userId}`, "1", "2026-W49", "assigned", iso);
  sql.prepare(`INSERT INTO review_jobs (id,user_id,day,submission_key,request_hash,revision,snapshot,created_at)
    VALUES (?,?,?,?,?,?,?,?)`)
    .run(jobId, userId, 1, `sub-${userId}`, "h".repeat(64), 1, JSON.stringify({}), iso);
  sql.prepare(`INSERT INTO review_tasks (id,review_job_id,user_id,kind,attempt_id,day,attempt_revision,recording_id,stage,state,lease_until,next_at,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(`task-${userId}`, jobId, userId, "workplace", `att-${userId}`, 1, 1, `rec-${userId}`, "explain", "completed", 0, now, now, now);
  sql.prepare(`INSERT INTO consent_events (user_id,version,purpose,at,ip_hash) VALUES (?,?,?,?,?)`)
    .run(userId, "voice-processing-v2", "voice", now, "h1");
}

test("G2 DSR drill: export includes all IELTS + Workplace tables; delete erases tenant completely, keeps global catalog & other tenant, and is idempotent", async () => {
  const { sql, db } = makeDb();
  const bucket = new DrillBucket();

  // Seed shared global catalog that MUST NOT be deleted by a learner DSR delete.
  sql.prepare(`INSERT INTO workplace_scenarios_global (id,version,sha256,surface,role_lens,level,payload_json,provenance,created_at)
    VALUES (?,?,?,?,?,?,?,?,?)`)
    .run("standup-backend", "1", "sha-global", "standup", "backend", "foundation", "{\"id\":\"standup-backend\"}", "original", "2026-12-01T00:00:00.000Z");

  seedLearner(sql, "learner-alpha");
  seedLearner(sql, "learner-beta");
  bucket.seed("workplace/learner-alpha/wp-1.webm", "alpha-wp-audio");
  bucket.seed("speaking/learner-alpha/sp-1.webm", "alpha-sp-audio");
  bucket.seed("workplace/learner-beta/wp-1.webm", "beta-wp-audio");

  // Step 1: Export learner-alpha
  const exported = await exportDsr(db, bucket, "learner-alpha");
  assert.equal(exported.format, DSR_EXPORT_FORMAT);
  assert.equal(exported.userId, "learner-alpha");
  assert.equal(exported.tables.workplace_profile.length, 1);
  assert.equal(exported.tables.learner_goals.length, 1);
  assert.equal(exported.tables.workplace_scenarios.length, 1);
  assert.equal(exported.tables.learner_states.length, 1);
  assert.deepEqual(exported.r2.speaking.map(o => o.key), ["speaking/learner-alpha/sp-1.webm"]);
  assert.deepEqual(exported.r2.workplace.map(o => o.key), ["workplace/learner-alpha/wp-1.webm"]);

  // Step 2: Delete learner-alpha
  const firstDelete = await runDsrDelete(db, bucket, "learner-alpha", "dsr-job-alpha-1", "learner-alpha");
  assert.equal(firstDelete.status, "done");

  for (const tbl of ["learner_states", "workplace_profile", "learner_goals", "workplace_scenarios", "workplace_assignments", "review_tasks", "consent_events"]) {
    const leftAlpha = sql.prepare(`SELECT COUNT(*) AS n FROM ${tbl} WHERE user_id=?`).get("learner-alpha").n;
    const leftBeta = sql.prepare(`SELECT COUNT(*) AS n FROM ${tbl} WHERE user_id=?`).get("learner-beta").n;
    assert.equal(leftAlpha, 0, `${tbl} has 0 rows remaining for learner-alpha`);
    assert.equal(leftBeta, 1, `${tbl} preserves learner-beta untouched`);
  }

  const alphaTomb = sql.prepare("SELECT status,email_normalized,display_name,revocation_epoch FROM users WHERE user_id=?").get("learner-alpha");
  assert.equal(alphaTomb.status, "revoked", "users row tombstoned as revoked");
  assert.equal(alphaTomb.email_normalized, null, "email cleared on tombstone");
  assert.equal(alphaTomb.display_name, null, "display_name cleared on tombstone");
  assert.ok(alphaTomb.revocation_epoch >= 1, "revocation_epoch bumped");

  assert.deepEqual(bucket.keys(), ["workplace/learner-beta/wp-1.webm"], "only learner-alpha R2 objects removed");
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM workplace_scenarios_global").get().n, 1, "global catalog preserved");

  // Step 3: Idempotent re-run of same jobId succeeds without deleting anything extra
  const replayDelete = await runDsrDelete(db, bucket, "learner-alpha", "dsr-job-alpha-1", "learner-alpha");
  assert.equal(replayDelete.status, "done");
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM users WHERE user_id=?").get("learner-beta").n, 1);
});
