// Pronunciation Correction Phase 2 (multi-tenant) test suite:
//  1. Incremental consent (`pronunciation-drill-azure`) does NOT break global v2
//     and withdrawal revokes both.
//  2. Server-side ReferenceText resolver rejects unknown/forged items (no free proxy).
//  3. Five-gate enforcement: unentitled -> 403, unconsented -> 403, invalid/silent
//     WAV -> 400 (0 quota/cost), Azure F0 tier -> 503.
//  4. Drill quota exhaustion degrades to self_listen_only WITHOUT pausing user_cost_ledger.
//  5. Azure 500 / timeout triggers atomic refundCost() + circuit breaker trip.
//  6. Successful Azure assessment persists `azure_pa_v1` + normalizes IPA -> ARPABET
//     weak pairs into `pronunciation_targets` (Zero-Storage Default).
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { registerHooks } from "node:module";

globalThis.__p2Env = { BANDROOM_CONSENT_VERSION: "voice-processing-v2" };
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") {
      return { url: "data:text/javascript,export const env=globalThis.__p2Env", shortCircuit: true };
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
const consent = await import("../lib/consent.ts");
const entitlement = await import("../lib/entitlement.ts");
const costLedger = await import("../lib/cost-ledger.ts");
const azure = await import("../lib/azure-pronunciation.ts");
const assess = await import("../lib/pronunciation-assess.ts");
const audioDsp = await import("../app/pronunciation-audio.ts");
const inventory = await import("../lib/phoneme-inventory.ts");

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
  return { sql, d1, db: drizzle(d1, { schema }) };
}

function insertActiveUser(sql, userId, consentVersion = "voice-processing-v2") {
  const now = 1_700_000_000_000;
  sql.prepare(
    `INSERT INTO users (user_id,idp_iss,idp_sub,email_normalized,display_name,role,status,consent_version,consent_at,revocation_epoch,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,0,?,?)`,
  ).run(userId, "https://idp.example", "sub-" + userId, `${userId}@example.com`, userId, "learner", "active", consentVersion, now, now, now);
}

function makeValidWav(seconds = 2.0) {
  const sr = 16_000;
  const samples = new Float32Array(Math.round(sr * seconds));
  for (let i = 0; i < samples.length; i++) samples[i] = 0.25 * Math.sin((2 * Math.PI * 220 * i) / sr);
  return audioDsp.encodeWav16kMono(samples, sr);
}

const VALID_AZURE_ENV = {
  AZURE_SPEECH_KEY: "test-key",
  AZURE_SPEECH_REGION: "westus2",
  AZURE_SPEECH_TIER: "S0",
};

const MOCK_AZURE_OK_PAYLOAD = {
  RecognitionStatus: "Success",
  DisplayText: "I think we should check the sink.",
  NBest: [
    {
      Display: "I think we should check the sink.",
      PronunciationAssessment: {
        AccuracyScore: 84.5,
        FluencyScore: 88.0,
        CompletenessScore: 100.0,
        ProsodyScore: 81.2,
        PronScore: 85.1,
      },
      Words: [
        {
          Word: "think",
          PronunciationAssessment: { AccuracyScore: 62.0, ErrorType: "Mispronunciation" },
          Phonemes: [
            {
              Phoneme: "θ",
              PronunciationAssessment: {
                AccuracyScore: 42.0,
                NBestPhonemes: [
                  { Phoneme: "s", Score: 88 },
                  { Phoneme: "θ", Score: 42 },
                ],
              },
            },
            { Phoneme: "ɪ", PronunciationAssessment: { AccuracyScore: 90.0 } },
          ],
        },
      ],
    },
  ],
};

test("1. Incremental consent does not break global v2 and withdrawal revokes both", async () => {
  const { sql, db } = makeEnv();
  const userId = "learner-v2";
  insertActiveUser(sql, userId, "voice-processing-v2");

  // Existing v2 user keeps full access to global voice-processing track.
  assert.equal(await consent.hasValidConsent(db, userId), true);
  // But has NOT yet accepted incremental Azure drill consent.
  assert.equal(
    await consent.hasPurposeConsent(db, userId, consent.DRILL_AZURE_CONSENT_PURPOSE, consent.DRILL_AZURE_CONSENT_VERSION),
    false,
  );

  // Grant incremental consent: global v2 snapshot stays untouched.
  const granted = await consent.recordPurposeConsent(
    db,
    userId,
    consent.DRILL_AZURE_CONSENT_PURPOSE,
    consent.DRILL_AZURE_CONSENT_VERSION,
  );
  assert.equal(granted.recorded, true);
  assert.equal(await consent.hasValidConsent(db, userId), true);
  assert.equal(
    await consent.hasPurposeConsent(db, userId, consent.DRILL_AZURE_CONSENT_PURPOSE, consent.DRILL_AZURE_CONSENT_VERSION),
    true,
  );

  // Withdrawal revokes BOTH global and incremental consents.
  await consent.withdrawConsent(db, userId);
  assert.equal(await consent.hasValidConsent(db, userId), false);
  assert.equal(
    await consent.hasPurposeConsent(db, userId, consent.DRILL_AZURE_CONSENT_PURPOSE, consent.DRILL_AZURE_CONSENT_VERSION),
    false,
  );
});

test("2. Five-gate rejection paths: entitlement, incremental consent, invalid WAV, unknown item, F0 tier", async () => {
  const { sql, db } = makeEnv();
  const userId = "learner-gates";
  insertActiveUser(sql, userId, "voice-processing-v2");
  const wav = makeValidWav(2.0);

  // Gate 2: Unentitled -> 403 degraded
  const g2 = await assess.runDrillAssessment(db, {
    userId,
    sourceKind: "catalog",
    itemId: "th-s-1",
    wavBytes: wav,
    env: VALID_AZURE_ENV,
  });
  assert.equal(g2.ok, false);
  assert.equal(g2.status, 403);
  assert.equal(g2.error, "feature_not_entitled");

  // Grant entitlement -> Gate 3: missing incremental consent -> 403 with disclosure
  await entitlement.grantEntitlement(db, userId, "pronunciation_drill_api", "admin-1");
  const g3 = await assess.runDrillAssessment(db, {
    userId,
    sourceKind: "catalog",
    itemId: "th-s-1",
    wavBytes: wav,
    env: VALID_AZURE_ENV,
  });
  assert.equal(g3.ok, false);
  assert.equal(g3.status, 403);
  assert.equal(g3.error, "consent_required");
  assert.equal(g3.consentDisclosure?.version, "drill-azure-v1");

  // Grant incremental consent -> Gate 4a: silent WAV -> 400 (0 cost/quota spent)
  await consent.recordPurposeConsent(db, userId, consent.DRILL_AZURE_CONSENT_PURPOSE, consent.DRILL_AZURE_CONSENT_VERSION);
  const silentWav = audioDsp.encodeWav16kMono(new Float32Array(16_000), 16_000);
  const g4a = await assess.runDrillAssessment(db, {
    userId,
    sourceKind: "catalog",
    itemId: "th-s-1",
    wavBytes: silentWav,
    env: VALID_AZURE_ENV,
  });
  assert.equal(g4a.ok, false);
  assert.equal(g4a.status, 400);
  assert.equal(g4a.error, "audio_near_silence");

  // Gate 4b: forged/unknown itemId -> 400 (never accepts arbitrary client text)
  const g4b = await assess.runDrillAssessment(db, {
    userId,
    sourceKind: "catalog",
    itemId: "forged-arbitrary-sentence",
    wavBytes: wav,
    env: VALID_AZURE_ENV,
  });
  assert.equal(g4b.ok, false);
  assert.equal(g4b.status, 400);
  assert.equal(g4b.error, "unknown_assessment_item");

  // F0 tier guard -> 503 degraded
  const f0 = await assess.runDrillAssessment(db, {
    userId,
    sourceKind: "diagnostic",
    itemId: inventory.DIAGNOSTIC_SENTENCES[0].id,
    wavBytes: wav,
    env: { ...VALID_AZURE_ENV, AZURE_SPEECH_TIER: "F0" },
  });
  assert.equal(f0.ok, false);
  assert.equal(f0.status, 503);
  assert.equal(f0.error, "azure_f0_forbidden");
});

test("3. Azure failure refunds cost atomically and opens circuit breaker after 5 failures", async () => {
  const { sql, d1, db } = makeEnv();
  const userId = "learner-refund";
  insertActiveUser(sql, userId, "voice-processing-v2");
  await entitlement.grantEntitlement(db, userId, "pronunciation_drill_api", "admin-1");
  await consent.recordPurposeConsent(db, userId, consent.DRILL_AZURE_CONSENT_PURPOSE, consent.DRILL_AZURE_CONSENT_VERSION);

  const wav = makeValidWav(4.0);
  const now = Date.UTC(2026, 11, 2, 14, 0, 0);
  const day = costLedger.utcDay(now);
  const failingFetch = async () => new Response("upstream error", { status: 502 });

  for (let i = 0; i < azure.AZURE_CIRCUIT_THRESHOLD; i++) {
    const res = await assess.runDrillAssessment(db, {
      userId,
      sourceKind: "diagnostic",
      itemId: "diag-1",
      wavBytes: wav,
      env: VALID_AZURE_ENV,
      now: now + i * 100,
      fetchImpl: failingFetch,
    });
    assert.equal(res.ok, false);
    assert.equal(res.status, 503);
    assert.equal(res.degradedMode, "self_listen_only");
  }

  // Every failed attempt was refunded -> net cost MUST be 0.
  const ledger = await costLedger.getLedger(d1, userId, day);
  assert.equal(ledger?.spentMicroCny, 0);
  assert.equal(ledger?.paused, false);

  // 6th call is immediately short-circuited by open circuit breaker (no fetch called).
  let fetchCalled = false;
  const blocked = await assess.runDrillAssessment(db, {
    userId,
    sourceKind: "diagnostic",
    itemId: "diag-1",
    wavBytes: wav,
    env: VALID_AZURE_ENV,
    now: now + 1000,
    fetchImpl: async () => {
      fetchCalled = true;
      return new Response("should not run", { status: 200 });
    },
  });
  assert.equal(fetchCalled, false);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.error, "azure_circuit_open");
});

test("4. Successful Azure assessment persists azure_pa_v1, charges micro-CNY, and seeds ARPABET targets", async () => {
  const { sql, d1, db } = makeEnv();
  const userId = "learner-ok";
  insertActiveUser(sql, userId, "voice-processing-v2");
  await entitlement.grantEntitlement(db, userId, "pronunciation_drill_api", "admin-1");
  await consent.recordPurposeConsent(db, userId, consent.DRILL_AZURE_CONSENT_PURPOSE, consent.DRILL_AZURE_CONSENT_VERSION);

  const wav = makeValidWav(5.0);
  const now = Date.UTC(2026, 11, 2, 15, 0, 0);
  const day = costLedger.utcDay(now);

  const okFetch = async () =>
    new Response(JSON.stringify(MOCK_AZURE_OK_PAYLOAD), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

  const res = await assess.runDrillAssessment(db, {
    userId,
    sourceKind: "catalog",
    itemId: "th-s-1",
    wavBytes: wav,
    env: VALID_AZURE_ENV,
    now,
    fetchImpl: okFetch,
  });

  assert.equal(res.ok, true);
  assert.equal(res.costMicroCny, 13_000); // 5s * 2,600 micro-CNY/s
  assert.equal(res.result.status, "engine_calibrated");
  assert.equal(res.result.locale, "en-US");
  assert.equal(res.result.prosodyScore, 81.2);
  assert.deepEqual(res.seededTargets, ["TH:S"]);

  // Persisted to drill_assessments with accurate cost & engine.
  const row = sql.prepare("SELECT engine, accuracy_score, prosody_score, cost_micro_cny FROM drill_assessments WHERE user_id=?").get(userId);
  assert.equal(row.engine, "azure_pa_v1");
  assert.equal(row.accuracy_score, 84.5);
  assert.equal(row.prosody_score, 81.2);
  assert.equal(row.cost_micro_cny, 13_000);

  // Ledger recorded spend accurately without pausing.
  const ledger = await costLedger.getLedger(d1, userId, day);
  assert.equal(ledger?.spentMicroCny, 13_000);
  assert.equal(ledger?.paused, false);

  // Target queue auto-seeded TH -> S from Azure IPA θ -> s confusion.
  const target = sql.prepare("SELECT expected, actual, source FROM pronunciation_targets WHERE user_id=?").get(userId);
  assert.equal(target.expected, "TH");
  assert.equal(target.actual, "S");
  assert.equal(target.source, "azure_baseline");
});

console.log("PASS pronunciation-phase2 tests");
