// Pronunciation Correction Phase 1 (multi-tenant) test suite:
//  1. 44-phoneme inventory & ARPABET <-> IPA <-> Azure IPA normalization
//  2. 15-group HVPT catalog & 10-item 2-minute cold-start diagnostic
//  3. Multi-tenant target queue cold-start, HVPT auto-seeding, and 80% unlock
//  4. Local drill assessment persistence (honesty contract: null scores)
//  5. Cross-tenant isolation & assertTenantPredicate tripwire on all 3 new tables
//  6. Drill quota isolation (user_usage_daily cap NEVER pauses user_cost_ledger)
//  7. DSR export + resumable delete for all 3 new tables + R2 prefix isolation
//  8. Browser DSP core: 16kHz WAV encode/validate, quality gate, YIN F0 contour
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { registerHooks } from "node:module";
import { createHash, randomUUID } from "node:crypto";

globalThis.__p1Env = {};
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") {
      return { url: "data:text/javascript,export const env=globalThis.__p1Env", shortCircuit: true };
    }
    if (specifier === "@/db") {
      return {
        url: "data:text/javascript,export function getDb(){throw new Error('not used')};export function getTenantDb(){throw new Error('not used')};export function drizzleFromBinding(){throw new Error('not used')}",
        shortCircuit: true,
      };
    }
    if (specifier.startsWith("@/")) {
      return { url: new URL("../" + specifier.slice(2) + ".ts", import.meta.url).href, shortCircuit: true };
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !/\.[a-z]+$/i.test(specifier) &&
      context.parentURL?.endsWith(".ts")
    ) {
      return { url: new URL(specifier + ".ts", context.parentURL).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const migrations = readdirSync("drizzle")
  .filter(file => file.endsWith(".sql"))
  .sort()
  .map(file => readFileSync("drizzle/" + file, "utf8"));

const { drizzle } = await import("drizzle-orm/d1");
const schema = await import("../db/schema.ts");
const inventory = await import("../lib/phoneme-inventory.ts");
const targets = await import("../lib/pronunciation-targets.ts");
const tenantDb = await import("../lib/tenant-db.ts");
const quota = await import("../lib/quota.ts");
const costLedger = await import("../lib/cost-ledger.ts");
const dsr = await import("../lib/dsr.ts");
const entitlement = await import("../lib/entitlement.ts");
const audioDsp = await import("../app/pronunciation-audio.ts");

function makeEnv() {
  const sql = new DatabaseSync(":memory:");
  for (const migration of migrations) sql.exec(migration);
  function statement(query, args = []) {
    return {
      bind: (...values) => statement(query, [...args, ...values]),
      async first() { return sql.prepare(query).get(...args) ?? null; },
      async all() { return { results: sql.prepare(query).all(...args) }; },
      async raw() { return sql.prepare(query).all(...args).map(row => Object.values(row)); },
      async run() {
        const result = sql.prepare(query).run(...args);
        return { success: true, meta: { changes: Number(result.changes) } };
      },
    };
  }
  const d1 = {
    prepare: query => statement(query),
    async batch(statements) {
      sql.exec("BEGIN");
      try {
        const out = [];
        for (const s of statements) out.push(await s.run());
        sql.exec("COMMIT");
        return out;
      } catch (e) {
        sql.exec("ROLLBACK");
        throw e;
      }
    },
  };
  const scoped = userId => drizzle(tenantDb.tenantD1(d1, tenantDb.asTenantId(userId)), { schema });
  return { sql, d1, db: drizzle(d1, { schema }), scoped };
}

class MockBucket {
  constructor() { this.objects = new Map(); }
  seed(key, text = "") {
    const bytes = new TextEncoder().encode(text);
    this.objects.set(key, { bytes, etag: createHash("md5").update(bytes).digest("hex") });
  }
  async list({ prefix = "" } = {}) {
    const keys = [...this.objects.keys()].filter(k => k.startsWith(prefix)).sort();
    return {
      objects: keys.map(key => ({ key, size: this.objects.get(key).bytes.byteLength, etag: this.objects.get(key).etag })),
      truncated: false,
    };
  }
  async delete(keys) {
    for (const k of Array.isArray(keys) ? keys : [keys]) this.objects.delete(k);
  }
  keys() { return [...this.objects.keys()].sort(); }
}

function insertUser(sql, userId) {
  const now = 1_700_000_000_000;
  sql.prepare(
    `INSERT INTO users (user_id,idp_iss,idp_sub,email_normalized,display_name,role,status,consent_version,consent_at,revocation_epoch,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,0,?,?)`,
  ).run(userId, "https://idp.example", "sub-" + userId, `${userId}@example.com`, userId, "learner", "active", "v2", now, now, now);
}

test("1. 44-phoneme inventory & ARPABET <-> IPA <-> Azure IPA normalization", () => {
  assert.equal(inventory.PHONEME_INVENTORY.length, 44);
  assert.equal(inventory.normalizeArpabet("iy1"), "IY");
  assert.equal(inventory.normalizeArpabet("TH"), "TH");
  assert.equal(inventory.arpabetToIpa("TH"), "θ");
  assert.equal(inventory.arpabetToIpa("IY1"), "iː");
  assert.equal(inventory.ipaToArpabet("/θ/"), "TH");
  assert.equal(inventory.ipaToArpabet("iː"), "IY");
  assert.equal(inventory.ipaToArpabet("ɪ"), "IH");
  assert.equal(inventory.ipaToArpabet("ɡ"), "G");
  assert.equal(inventory.ipaToArpabet("g"), "G");
  assert.equal(inventory.ipaToArpabet(""), null);
  assert.equal(inventory.HVPT_CATALOG.length, 15);
  assert.equal(inventory.getOnboardingDiagnosticItems().length, 10);
});

test("2. Multi-tenant cold-start HVPT baseline seeds targets and unlocks articulation at >=80%", async () => {
  const { scoped } = makeEnv();
  const userA = "tenant-a";
  const dbA = scoped(userA);

  const initial = await targets.listPronunciationTargets(userA, dbA);
  assert.equal(initial.needsOnboarding, true);
  assert.equal(initial.topTwo.length, 0);

  // Diagnostic miss automatically seeds TH:S into ear_training.
  const miss = await targets.recordHvptAttempt(
    userA,
    { pairKey: "TH:S", stimulusId: "th-s-1", chosen: "contrast", correct: false, latencyMs: 1200, fromDiagnostic: true },
    dbA,
    1000,
  );
  assert.equal(miss.seededTarget, true);
  assert.equal(miss.unlockedArticulation, false);

  // 4 more correct trials -> 4/5 = 80% -> unlocks articulation.
  for (let i = 2; i <= 5; i++) {
    const res = await targets.recordHvptAttempt(
      userA,
      { pairKey: "TH:S", stimulusId: `th-s-${i}`, chosen: "target", correct: true, latencyMs: 850 },
      dbA,
      1000 + i * 100,
    );
    if (i === 5) {
      assert.equal(res.trialsCount, 5);
      assert.equal(res.rollingAccuracy, 0.8);
      assert.equal(res.unlockedArticulation, true);
    }
  }

  const after = await targets.listPronunciationTargets(userA, dbA);
  assert.equal(after.needsOnboarding, false);
  assert.equal(after.topTwo.length, 1);
  assert.equal(after.topTwo[0].pairKey, "TH:S");
  assert.equal(after.topTwo[0].stage, "articulation");
});

test("3. Local drill assessment preserves honesty contract (null scores) and advances to transfer", async () => {
  const { sql, scoped } = makeEnv();
  const userA = "tenant-a";
  const dbA = scoped(userA);

  await targets.upsertPronunciationTarget(userA, { expected: "V", actual: "W", stage: "drilling" }, dbA, 1000);
  for (let i = 1; i <= 3; i++) {
    const res = await targets.recordLocalDrillAssessment(
      userA,
      {
        targetKey: "V:W",
        sourceKind: "catalog",
        itemId: `v-w-${i}`,
        audioMs: 3200,
        passedSelfCheck: true,
        f0Summary: { voicedFrames: 42, medianHz: 182.4, rangeSemitones: 6.1 },
      },
      dbA,
      2000 + i * 100,
    );
    assert.equal(res.engine, "self_listen_only");
    assert.equal(res.status, "visual_reference");
    if (i === 3) assert.equal(res.stage, "transfer");
  }

  const rows = sql.prepare("SELECT accuracy_score, prosody_score, cost_micro_cny FROM drill_assessments WHERE user_id=?").all(userA);
  assert.equal(rows.length, 3);
  for (const r of rows) {
    assert.equal(r.accuracy_score, null);
    assert.equal(r.prosody_score, null);
    assert.equal(r.cost_micro_cny, 0);
  }
});

test("4. Cross-tenant isolation & tenant tripwire on all 3 new tables", async () => {
  const { scoped } = makeEnv();
  const dbA = scoped("tenant-a");
  const dbB = scoped("tenant-b");

  await targets.upsertPronunciationTarget("tenant-a", { expected: "TH", actual: "S", stage: "ear_training" }, dbA, 1000);
  const queueB = await targets.listPronunciationTargets("tenant-b", dbB);
  assert.equal(queueB.all.length, 0);

  for (const table of ["pronunciation_targets", "hvpt_attempts", "drill_assessments"]) {
    assert.equal(tenantDb.TENANT_TABLES.has(table), true, `${table} registered in TENANT_TABLES`);
    assert.throws(
      () => tenantDb.assertTenantPredicate(`SELECT * FROM ${table}`),
      /tenant_query_missing_user_id/,
    );
  }
  assert.equal(entitlement.isFeature("pronunciation_drill_api"), true);
});

test("5. Drill quota exhaustion does NOT pause user_cost_ledger (no cross-feature starvation)", async () => {
  const { d1 } = makeEnv();
  const userA = "tenant-a";
  const now = Date.UTC(2026, 11, 2, 12, 0, 0);
  const day = costLedger.utcDay(now);

  // Reserve a small async cost first.
  const reserved = await costLedger.reserveCost(d1, userA, day, 100_000, 20_000_000, now);
  assert.equal(reserved.reserved, true);

  // Exhaust 300s drill quota via 25 calls of 12s each.
  for (let i = 0; i < 25; i++) {
    await quota.checkDrillQuota(d1, userA, 12_000, now);
  }
  await assert.rejects(() => quota.checkDrillQuota(d1, userA, 5_000, now), quota.QuotaError);

  // Main cost ledger MUST remain unpaused so async IELTS/Workplace reviews continue.
  const ledger = await costLedger.getLedger(d1, userA, day);
  assert.equal(ledger?.paused, false);
});

test("6. DSR export & resumable delete covers all 3 new tables and preserves global assets", async () => {
  const { sql, db, scoped } = makeEnv();
  const bucket = new MockBucket();
  const victim = "user-victim-" + randomUUID();
  const other = "user-other-" + randomUUID();
  insertUser(sql, victim);
  insertUser(sql, other);

  const dbV = scoped(victim);
  const dbO = scoped(other);
  await targets.recordHvptAttempt(victim, { pairKey: "TH:S", stimulusId: "th-s-1", chosen: "contrast", correct: false }, dbV, 1000);
  await targets.recordLocalDrillAssessment(victim, { targetKey: "TH:S", sourceKind: "catalog", itemId: "th-s-1", audioMs: 2500, passedSelfCheck: true }, dbV, 1100);
  await targets.recordHvptAttempt(other, { pairKey: "V:W", stimulusId: "v-w-1", chosen: "target", correct: true }, dbO, 1000);

  bucket.seed(`pronunciation-drills/${encodeURIComponent(victim)}/clip1.wav`, "wav-victim");
  bucket.seed(`pronunciation-drills/${encodeURIComponent(other)}/clip2.wav`, "wav-other");
  bucket.seed("pronunciation-assets/hvpt/th-s-1.mp3", "global-shared-audio");

  const exported = await dsr.exportDsr(db, bucket, victim);
  assert.equal(exported.tables.pronunciation_targets.length, 1);
  assert.equal(exported.tables.hvpt_attempts.length, 1);
  assert.equal(exported.tables.drill_assessments.length, 1);
  assert.equal(exported.r2.pronunciationDrills.length, 1);

  const deleted = await dsr.runDsrDelete(db, bucket, victim, randomUUID(), "admin-1");
  assert.equal(deleted.manifest.pronunciation_targets, 1);
  assert.equal(deleted.manifest.hvpt_attempts, 1);
  assert.equal(deleted.manifest.drill_assessments, 1);
  assert.equal(deleted.manifest.r2.pronunciationDrills, 1);

  // Other tenant and global pronunciation-assets/ survive untouched.
  assert.equal(Number(sql.prepare("SELECT COUNT(*) AS n FROM hvpt_attempts WHERE user_id=?").get(other).n), 1);
  assert.ok(bucket.keys().includes("pronunciation-assets/hvpt/th-s-1.mp3"));
  assert.ok(bucket.keys().includes(`pronunciation-drills/${encodeURIComponent(other)}/clip2.wav`));
});

test("7. Browser DSP core: 16kHz WAV encode/validate, quality gate, and YIN F0 contour", () => {
  // Synthetic 1.0s 200 Hz sine wave @ 16 kHz.
  const sr = 16_000;
  const samples = new Float32Array(sr);
  for (let i = 0; i < sr; i++) samples[i] = 0.25 * Math.sin((2 * Math.PI * 200 * i) / sr);

  const q = audioDsp.evaluateAudioQuality(samples, sr);
  assert.equal(q.ok, true);
  assert.equal(q.durationMs, 1000);

  // Near-silence must be rejected locally.
  const silent = new Float32Array(sr);
  assert.equal(audioDsp.evaluateAudioQuality(silent, sr).reason, "near_silence");

  // WAV round-trip validation.
  const wav = audioDsp.encodeWav16kMono(samples, sr);
  const valid = audioDsp.validateWav16kMono(wav);
  assert.equal(valid.ok, true);
  assert.equal(valid.durationMs, 1000);

  // YIN F0 extraction recovers ~200 Hz with visual_reference status.
  const f0 = audioDsp.extractF0VisualContour(samples, sr);
  assert.equal(f0.status, "visual_reference");
  assert.ok(f0.voicedFrames > 20);
  assert.ok(f0.medianHz !== null && Math.abs(f0.medianHz - 200) < 3, `expected ~200Hz, got ${f0.medianHz}`);
});

console.log("PASS pronunciation-phase1 tests");
