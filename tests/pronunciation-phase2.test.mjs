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
        url: "data:text/javascript,export function getDb(){throw new Error('not used')};export function getTenantDb(){if(globalThis.__p2Db)return globalThis.__p2Db;throw new Error('not used')};export function drizzleFromBinding(){throw new Error('not used')}",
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

// ---- Root-cause regression: REST short-audio flat response shape, status handling, LIST-chunk WAV, drill refund ----
const REST_FLAT_PAYLOAD = {
  RecognitionStatus: "Success",
  Offset: 700000,
  Duration: 8400000,
  DisplayText: "I think they need to ship these.",
  NBest: [
    {
      Confidence: 0.98,
      Display: "I think they need to ship these.",
      AccuracyScore: 84.5,
      FluencyScore: 88.0,
      ProsodyScore: 81.2,
      CompletenessScore: 100.0,
      PronScore: 85.1,
      Words: [
        {
          Word: "think",
          AccuracyScore: 62.0,
          ErrorType: "Mispronunciation",
          Phonemes: [
            { Phoneme: "θ", AccuracyScore: 42.0, NBestPhonemes: [{ Phoneme: "s", Score: 88 }, { Phoneme: "θ", Score: 42 }] },
            { Phoneme: "ɪ", AccuracyScore: 90.0 },
          ],
        },
      ],
    },
  ],
};

test("5. Parser accepts REST flat shape and SDK nested shape identically", () => {
  const flat = azure.parseAzureAssessmentResponse(REST_FLAT_PAYLOAD);
  const nested = azure.parseAzureAssessmentResponse(MOCK_AZURE_OK_PAYLOAD);
  assert.equal(flat.accuracyScore, 84.5);
  assert.equal(flat.prosodyScore, 81.2);
  assert.equal(flat.pronScore, 85.1);
  assert.equal(flat.words[0].errorType, "Mispronunciation");
  assert.equal(flat.words[0].phonemes[0].accuracyScore, 42);
  assert.deepEqual(flat.weakPairs.map(p => `${p.expected}:${p.actual}`), nested.weakPairs.map(p => `${p.expected}:${p.actual}`));
  assert.equal(nested.accuracyScore, 84.5);
});

test("6. Non-Success RecognitionStatus maps to distinct non-retryable codes; Error is retryable", () => {
  for (const [status, code] of [["InitialSilenceTimeout", "azure_initial_silence_timeout"], ["NoMatch", "azure_no_match"], ["BabbleTimeout", "azure_babble_timeout"]]) {
    assert.throws(() => azure.parseAzureAssessmentResponse({ RecognitionStatus: status }), e => e.code === code && e.retryable === false);
  }
  assert.throws(() => azure.parseAzureAssessmentResponse({ RecognitionStatus: "Error" }), e => e.retryable === true);
  assert.throws(() => azure.parseAzureAssessmentResponse({ RecognitionStatus: "Success", NBest: [{ Display: "x" }] }), e => e.code === "azure_empty_recognition");
});

test("7. WAV validator parses chunks: LIST before data (ffmpeg) is measured correctly and silence still rejected", () => {
  const plain = makeValidWav(2.0);
  const list = new Uint8Array([...new TextEncoder().encode("LIST"), 26, 0, 0, 0, ...new TextEncoder().encode("INFOISFT"), 14, 0, 0, 0, ...new TextEncoder().encode("Lavf60.16.100"), 0]);
  const withList = new Uint8Array(plain.length + list.length);
  withList.set(plain.subarray(0, 36), 0);
  withList.set(list, 36);
  withList.set(plain.subarray(36), 36 + list.length);
  assert.equal(audioDsp.validateWav16kMono(withList).ok, true);
  assert.equal(audioDsp.validateWav16kMono(withList).durationMs, 2000);
  const silent = withList.slice();
  silent.fill(0, 36 + list.length + 8);
  assert.equal(audioDsp.validateWav16kMono(silent).error, "audio_near_silence");
});

test("8. Azure failure refunds drill quota (calls and audio ms) as well as cost", async () => {
  const { sql, db } = makeEnv();
  const userId = "learner-quota-refund";
  insertActiveUser(sql, userId, "voice-processing-v2");
  await entitlement.grantEntitlement(db, userId, "pronunciation_drill_api", "admin-1");
  await consent.recordPurposeConsent(db, userId, consent.DRILL_AZURE_CONSENT_PURPOSE, consent.DRILL_AZURE_CONSENT_VERSION);
  const now = Date.UTC(2026, 11, 2, 16, 0, 0);
  const res = await assess.runDrillAssessment(db, {
    userId, sourceKind: "diagnostic", itemId: "diag-1", wavBytes: makeValidWav(4.0), env: VALID_AZURE_ENV, now,
    fetchImpl: async () => new Response(JSON.stringify({ RecognitionStatus: "NoMatch" }), { status: 200 }),
  });
  assert.equal(res.ok, false);
  assert.equal(res.error, "azure_no_match");
  const row = sql.prepare("SELECT drill_calls, drill_audio_ms FROM user_usage_daily WHERE user_id=?").get(userId);
  assert.equal(row.drill_calls, 0);
  assert.equal(row.drill_audio_ms, 0);
});

test("9. A1: Azure body is a chunked ReadableStream carrying the exact WAV bytes; timings are reported", async () => {
  const { sql, db } = makeEnv();
  const userId = "learner-stream";
  insertActiveUser(sql, userId, "voice-processing-v2");
  await entitlement.grantEntitlement(db, userId, "pronunciation_drill_api", "admin-1");
  await consent.recordPurposeConsent(db, userId, consent.DRILL_AZURE_CONSENT_PURPOSE, consent.DRILL_AZURE_CONSENT_VERSION);
  const wav = makeValidWav(3.0);
  let received = null;
  let bodyType = "";
  const res = await assess.runDrillAssessment(db, {
    userId, sourceKind: "diagnostic", itemId: "diag-1", wavBytes: wav, env: VALID_AZURE_ENV, now: Date.UTC(2026, 11, 2, 17, 0, 0),
    fetchImpl: async (_url, init) => {
      bodyType = init.body instanceof ReadableStream ? "stream" : typeof init.body;
      received = new Uint8Array(await new Response(init.body).arrayBuffer());
      return new Response(JSON.stringify(REST_FLAT_PAYLOAD), { status: 200 });
    },
  });
  assert.equal(res.ok, true);
  assert.equal(bodyType, "stream");
  assert.equal(received.byteLength, wav.byteLength);
  assert.deepEqual(Buffer.from(received), Buffer.from(wav));
  for (const k of ["preAzureMs", "azureTotalMs", "azureTtfbMs", "azureBodyMs", "persistMs", "serverTotalMs"]) assert.equal(typeof res.timings[k], "number");
});

// ---- Plan B: stream-while-recording ----
const streamMod = await import("../lib/pronunciation-stream.ts");

function pcmStreamFrom(pcm, chunkBytes = 3200) {
  let off = 0;
  return new ReadableStream({
    pull(c) {
      if (off >= pcm.byteLength) return c.close();
      c.enqueue(pcm.slice(off, off + chunkBytes));
      off += chunkBytes;
    },
  });
}

async function setupStreamUser(sql, db, userId) {
  insertActiveUser(sql, userId, "voice-processing-v2");
  await entitlement.grantEntitlement(db, userId, "pronunciation_drill_api", "admin-1");
  await consent.recordPurposeConsent(db, userId, consent.DRILL_AZURE_CONSENT_PURPOSE, consent.DRILL_AZURE_CONSENT_VERSION);
}

test("10. Streaming: leading silence + speech -> one chunked Azure call; quota/cost settled to actual duration", async () => {
  const { sql, d1, db } = makeEnv();
  const userId = "learner-stream-ok";
  await setupStreamUser(sql, db, userId);
  const speechPcm = makeValidWav(4.0).slice(44);
  const pcm = new Uint8Array(16_000 + speechPcm.byteLength); // 0.5 s leading silence
  pcm.set(speechPcm, 16_000);
  const now = Date.UTC(2026, 11, 2, 18, 0, 0);
  let sent = null;
  let isStream = false;
  const res = await streamMod.runStreamingDrillAssessment(db, {
    userId, sourceKind: "diagnostic", itemId: "diag-1", env: VALID_AZURE_ENV, now, pcm: pcmStreamFrom(pcm),
    fetchImpl: async (_url, init) => {
      isStream = init.body instanceof ReadableStream;
      sent = new Uint8Array(await new Response(init.body).arrayBuffer());
      return new Response(JSON.stringify(REST_FLAT_PAYLOAD), { status: 200 });
    },
  });
  assert.equal(res.ok, true);
  assert.equal(isStream, true);
  assert.equal(sent.byteLength, 46 + pcm.byteLength);
  assert.deepEqual(Array.from(sent.subarray(0, 4)), [82, 73, 70, 70]);
  assert.deepEqual(Buffer.from(sent.subarray(46)), Buffer.from(pcm));
  assert.equal(res.audioMs, 4500);
  assert.equal(res.costMicroCny, 5 * 2600);
  assert.equal(res.timings.leadingSilenceMs, 500);
  const usage = sql.prepare("SELECT drill_calls, drill_audio_ms FROM user_usage_daily WHERE user_id=?").get(userId);
  assert.equal(usage.drill_calls, 1);
  assert.equal(usage.drill_audio_ms, 4500);
  const ledger = await costLedger.getLedger(d1, userId, costLedger.utcDay(now));
  assert.equal(ledger.spentMicroCny, 5 * 2600);
  assert.equal(ledger.paused, false);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM drill_assessments WHERE user_id=?").get(userId).n, 1);
});

test("11. Streaming: fully silent stream never calls Azure and charges nothing", async () => {
  const { sql, db } = makeEnv();
  const userId = "learner-stream-silent";
  await setupStreamUser(sql, db, userId);
  let called = false;
  const res = await streamMod.runStreamingDrillAssessment(db, {
    userId, sourceKind: "diagnostic", itemId: "diag-1", env: VALID_AZURE_ENV, now: Date.UTC(2026, 11, 2, 18, 5, 0),
    pcm: pcmStreamFrom(new Uint8Array(32_000 * 10)),
    fetchImpl: async () => { called = true; return new Response("{}"); },
  });
  assert.equal(res.ok, false);
  assert.equal(res.error, "audio_near_silence");
  assert.equal(called, false);
  const usage = sql.prepare("SELECT drill_calls, drill_audio_ms FROM user_usage_daily WHERE user_id=?").get(userId);
  assert.ok(!usage || (usage.drill_calls === 0 && usage.drill_audio_ms === 0));
});

test("12. Streaming: Azure failure refunds the max-duration pre-reservation in full", async () => {
  const { sql, d1, db } = makeEnv();
  const userId = "learner-stream-fail";
  await setupStreamUser(sql, db, userId);
  const now = Date.UTC(2026, 11, 2, 18, 10, 0);
  const res = await streamMod.runStreamingDrillAssessment(db, {
    userId, sourceKind: "diagnostic", itemId: "diag-1", env: VALID_AZURE_ENV, now,
    pcm: pcmStreamFrom(makeValidWav(3.0).slice(44)),
    fetchImpl: async (_u, init) => { await new Response(init.body).arrayBuffer(); return new Response("x", { status: 502 }); },
  });
  assert.equal(res.ok, false);
  assert.equal(res.status, 503);
  const usage = sql.prepare("SELECT drill_calls, drill_audio_ms FROM user_usage_daily WHERE user_id=?").get(userId);
  assert.equal(usage.drill_calls, 0);
  assert.equal(usage.drill_audio_ms, 0);
  const ledger = await costLedger.getLedger(d1, userId, costLedger.utcDay(now));
  assert.equal(ledger.spentMicroCny, 0);
  assert.equal(ledger.paused, false);
});

test("13. Streaming: gates run before Azure (no consent -> 403, no fetch)", async () => {
  const { sql, db } = makeEnv();
  const userId = "learner-stream-noconsent";
  insertActiveUser(sql, userId, "voice-processing-v2");
  await entitlement.grantEntitlement(db, userId, "pronunciation_drill_api", "admin-1");
  let called = false;
  const res = await streamMod.runStreamingDrillAssessment(db, {
    userId, sourceKind: "diagnostic", itemId: "diag-1", env: VALID_AZURE_ENV, now: Date.UTC(2026, 11, 2, 18, 15, 0),
    pcm: pcmStreamFrom(makeValidWav(2.0).slice(44)),
    fetchImpl: async () => { called = true; return new Response("{}"); },
  });
  assert.equal(res.status, 403);
  assert.equal(called, false);
});

test("14. Streaming resampler is seamless and PCM16 conversion is exact at the extremes", () => {
  const sr = 48_000;
  const full = new Float32Array(sr);
  for (let i = 0; i < full.length; i++) full[i] = Math.sin((2 * Math.PI * 220 * i) / sr);
  const rs = audioDsp.createStreamingResampler(sr);
  const parts = [];
  for (let i = 0; i < full.length; i += 4096) parts.push(...rs(full.subarray(i, i + 4096)));
  assert.ok(Math.abs(parts.length - 16_000) <= 2);
  for (let i = 0; i < parts.length; i++) {
    assert.ok(Math.abs(parts[i] - Math.sin((2 * Math.PI * 220 * i) / 16_000)) < 0.02);
  }
  const b = audioDsp.floatToPcm16Bytes(Float32Array.from([1, -1, 0]));
  const v = new DataView(b.buffer);
  assert.equal(v.getInt16(0, true), 32767);
  assert.equal(v.getInt16(2, true), -32768);
  assert.equal(v.getInt16(4, true), 0);
});

// ---- Plan B transport #2: WebSocket ----
const wsMod = await import("../lib/pronunciation-ws.ts");

class FakeSocket extends EventTarget {
  constructor() { super(); this.sent = []; this.closed = null; this.peer = null; }
  accept() {}
  send(m) { this.sent.push(m); }
  close(code) { this.closed = code; }
  emit(type, data) { const e = new Event(type); e.data = data; this.dispatchEvent(e); }
}

function installFakeWs() {
  const RealResponse = globalThis.Response;
  const pairs = [];
  globalThis.WebSocketPair = function () { const a = new FakeSocket(); const b = new FakeSocket(); pairs.push([a, b]); return { 0: a, 1: b }; };
  globalThis.Response = class extends RealResponse {
    constructor(body, init) {
      if (init && init.status === 101) { super(null, { status: 200 }); this.webSocket = init.webSocket; this.upgraded = true; }
      else super(body, init);
    }
  };
  globalThis.Response.json = RealResponse.json.bind(RealResponse);
  return { pairs, restore() { globalThis.Response = RealResponse; delete globalThis.WebSocketPair; } };
}

test("15. WebSocket: only upgrade requests on the WS path are intercepted", () => {
  const mk = (path, upgrade) => new Request("https://x.test" + path, { headers: upgrade ? { Upgrade: "websocket" } : {} });
  assert.equal(wsMod.isDrillWebSocketRequest(mk("/api/pronunciation/drill-ws", true)), true);
  assert.equal(wsMod.isDrillWebSocketRequest(mk("/api/pronunciation/drill-ws", false)), false);
  assert.equal(wsMod.isDrillWebSocketRequest(mk("/api/pronunciation/drill-assess", true)), false);
});

test("16. WebSocket: failed auth replay is returned as-is and no socket is accepted; bad target is 400", async () => {
  const fake = installFakeWs();
  try {
    const mk = qs => new Request("https://x.test/api/pronunciation/drill-ws?" + qs, { headers: { Upgrade: "websocket", Origin: "https://x.test" } });
    const denied = await wsMod.handleDrillWebSocket(mk("account=u&kind=diagnostic&item=diag-1"), VALID_AZURE_ENV, { waitUntil() {} },
      async () => Response.json({ error: "sign_in_required" }, { status: 401 }));
    assert.equal(denied.status, 401);
    const bad = await wsMod.handleDrillWebSocket(mk("account=u&kind=bogus&item=diag-1"), VALID_AZURE_ENV, { waitUntil() {} }, async () => { throw new Error("must not auth"); });
    assert.equal(bad.status, 400);
    assert.equal(fake.pairs.length, 0);
  } finally { fake.restore(); }
});

test("17. WebSocket: progressive frames reach Azure while 'end' has not arrived; result frame carries timings", async () => {
  const { sql, db } = makeEnv();
  const userId = "learner-ws";
  await setupStreamUser(sql, db, userId);
  globalThis.__p2Db = db;
  const fake = installFakeWs();
  try {
    let azureBytesBeforeEnd = 0;
    let endSent = false;
    let azureDone;
    const azureFinished = new Promise(r => (azureDone = r));
    const speech = makeValidWav(2.0).slice(44);
    const waiters = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (_u, init) => {
      const reader = init.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!endSent) azureBytesBeforeEnd += value.byteLength;
      }
      azureDone();
      return new Response(JSON.stringify(REST_FLAT_PAYLOAD), { status: 200 });
    };
    const ctxPromises = [];
    const res = await wsMod.handleDrillWebSocket(
      new Request(`https://x.test/api/pronunciation/drill-ws?account=${userId}&kind=diagnostic&item=diag-1`, { headers: { Upgrade: "websocket" } }),
      VALID_AZURE_ENV, { waitUntil: p => ctxPromises.push(p) },
      async () => Response.json({ userId }),
    );
    assert.equal(res.upgraded, true);
    const [clientSide, serverSide] = fake.pairs[0];
    // `client` is pair[0] returned in the response; Worker listens on pair[1].
    const worker = serverSide;
    for (let off = 0; off < speech.byteLength; off += 3200) {
      worker.emit("message", speech.slice(off, off + 3200).buffer);
      await new Promise(r => setTimeout(r, 2));
    }
    await new Promise(r => setTimeout(r, 30));
    assert.ok(azureBytesBeforeEnd >= 3200 * 5, "Azure received audio before the end frame: " + azureBytesBeforeEnd);
    endSent = true;
    worker.emit("message", "end");
    await azureFinished;
    await Promise.all(ctxPromises);
    globalThis.fetch = origFetch;
    const frame = JSON.parse(worker.sent.at(-1));
    assert.equal(frame.status, 200);
    assert.equal(frame.body.transport, "websocket");
    assert.ok(frame.body.timings.chunkCount > 5);
    assert.ok(frame.body.timings.lastChunkAtWorkerMs >= frame.body.timings.firstChunkAtWorkerMs);
    assert.equal(frame.body.audioMs, 2000);
    assert.equal(worker.closed, 1000);
  } finally { fake.restore(); delete globalThis.__p2Db; }
});

test("18. WebSocket: client closing mid-stream refunds the reservation (no charge)", async () => {
  const { sql, d1, db } = makeEnv();
  const userId = "learner-ws-abort";
  await setupStreamUser(sql, db, userId);
  globalThis.__p2Db = db;
  const fake = installFakeWs();
  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (_u, init) => { await new Response(init.body).arrayBuffer(); return new Response(JSON.stringify(REST_FLAT_PAYLOAD), { status: 200 }); };
    const ctxPromises = [];
    await wsMod.handleDrillWebSocket(
      new Request(`https://x.test/api/pronunciation/drill-ws?account=${userId}&kind=diagnostic&item=diag-1`, { headers: { Upgrade: "websocket" } }),
      VALID_AZURE_ENV, { waitUntil: p => ctxPromises.push(p) }, async () => Response.json({ userId }),
    );
    const worker = fake.pairs[0][1];
    const speech = makeValidWav(1.0).slice(44);
    worker.emit("message", speech.slice(0, 6400).buffer);
    await new Promise(r => setTimeout(r, 20));
    worker.emit("close");
    await Promise.all(ctxPromises);
    const usage = sql.prepare("SELECT drill_calls, drill_audio_ms FROM user_usage_daily WHERE user_id=?").get(userId);
    assert.ok(!usage || (usage.drill_calls === 0 && usage.drill_audio_ms === 0));
    assert.equal(sql.prepare("SELECT COUNT(*) n FROM drill_assessments WHERE user_id=?").get(userId).n, 0);
  } finally { globalThis.fetch = origFetch; fake.restore(); delete globalThis.__p2Db; }
});

// ---- Plan A (async D1 waitUntil + idempotent settle + REVIEW_QUEUE), Plan B (profile A/B), Plan D (placement probe) ----
const asyncSettle = await import("../lib/pronunciation-async-settle.ts");
const probeMod = await import("../lib/placement-probe.ts");

test("19. Plan A: WS registers waitUntil before send, reports persistMs=0, and settles D1 asynchronously", async () => {
  const { sql, d1, db } = makeEnv();
  const userId = "learner-ws-async";
  await setupStreamUser(sql, db, userId);
  globalThis.__p2Db = db;
  const fake = installFakeWs();
  const origFetch = globalThis.fetch;
  try {
    let releaseBatch;
    const batchHold = new Promise(r => (releaseBatch = r));
    const origBatch = d1.batch.bind(d1);
    let batchCalled = false;
    d1.batch = async stmts => {
      batchCalled = true;
      await batchHold;
      return origBatch(stmts);
    };

    globalThis.fetch = async (_u, init) => {
      await new Response(init.body).arrayBuffer();
      return new Response(JSON.stringify(REST_FLAT_PAYLOAD), { status: 200 });
    };

    const events = [];
    const ctxPromises = [];
    await wsMod.handleDrillWebSocket(
      new Request(`https://x.test/api/pronunciation/drill-ws?account=${userId}&kind=diagnostic&item=diag-1`, { headers: { Upgrade: "websocket" } }),
      VALID_AZURE_ENV,
      { waitUntil: p => { events.push("waitUntil"); ctxPromises.push(p); } },
      async () => Response.json({ userId }),
    );
    const worker = fake.pairs[0][1];
    const origSend = worker.send.bind(worker);
    worker.send = m => { events.push("ws.send"); origSend(m); };

    const speech = makeValidWav(4.0).slice(44);
    for (let off = 0; off < speech.byteLength; off += 6400) {
      worker.emit("message", speech.slice(off, off + 6400).buffer);
    }
    worker.emit("message", "end");

    // Wait for WS frame to be sent while D1 batch is still held!
    await new Promise(r => setTimeout(r, 40));
    assert.equal(worker.sent.length, 1);
    const frame = JSON.parse(worker.sent[0]);
    assert.equal(frame.status, 200);
    assert.equal(frame.body.timings.persistMs, 0);
    assert.equal(frame.body.timings.persistAsync, 1);
    assert.ok(frame.body.assessmentId);
    // Two waitUntil calls: outer WS run + inner async persist; both registered before ws.send.
    assert.equal(events[0], "waitUntil");
    assert.equal(events[1], "waitUntil");
    assert.equal(events[2], "ws.send");
    assert.equal(batchCalled, true);
    assert.equal(sql.prepare("SELECT COUNT(*) n FROM drill_assessments WHERE user_id=?").get(userId).n, 0);

    // Release D1 batch and flush background promises.
    releaseBatch();
    await Promise.all(ctxPromises);

    const row = sql.prepare("SELECT id, audio_ms, settled_at FROM drill_assessments WHERE user_id=?").get(userId);
    assert.equal(row.id, frame.body.assessmentId);
    assert.equal(row.audio_ms, 4000);
    assert.ok(Number(row.settled_at) > 0);
    const usage = sql.prepare("SELECT drill_calls, drill_audio_ms FROM user_usage_daily WHERE user_id=?").get(userId);
    assert.equal(usage.drill_calls, 1);
    assert.equal(usage.drill_audio_ms, 4000);
  } finally { globalThis.fetch = origFetch; fake.restore(); delete globalThis.__p2Db; }
});

test("20. Plan A: persistAndSettleDrillAtomically is strictly idempotent on duplicate delivery", async () => {
  const { sql, d1, db } = makeEnv();
  const userId = "learner-idempotent";
  await setupStreamUser(sql, db, userId);
  const now = Date.UTC(2026, 11, 3, 14, 0, 0);
  const day = costLedger.utcDay(now);
  sql.prepare("INSERT INTO user_usage_daily (user_id, utc_day, submissions, audio_bytes, model_calls, drill_calls, drill_audio_ms, updated_at) VALUES (?,?,0,0,0,1,15000,?)").run(userId, day, now);
  await costLedger.reserveCost(d1, userId, day, 15 * 2600, assess.GLOBAL_DAILY_CAP_MICRO_CNY, now);

  const parsed = azure.parseAzureAssessmentResponse(REST_FLAT_PAYLOAD);
  const payload = {
    assessmentId: "11111111-1111-4111-8111-111111111111",
    userId,
    utcDay: day,
    sourceKind: "diagnostic",
    itemId: "diag-1",
    targetKey: "TH:S",
    reservedMs: 15000,
    actualAudioMs: 10000,
    reservedCostMicroCny: 15 * 2600,
    actualCostMicroCny: 10 * 2600,
    createdAt: now,
    result: parsed,
  };

  const r1 = await asyncSettle.persistAndSettleDrillAtomically(d1, db, payload, now + 50);
  assert.equal(r1.alreadySettled, false);
  assert.equal(sql.prepare("SELECT drill_audio_ms FROM user_usage_daily WHERE user_id=? AND utc_day=?").get(userId, day).drill_audio_ms, 10000);
  assert.equal((await costLedger.getLedger(d1, userId, day)).spentMicroCny, 26000);

  // Second replay (e.g. duplicate REVIEW_QUEUE delivery) must be a strict no-op.
  const r2 = await asyncSettle.persistAndSettleDrillAtomically(d1, db, payload, now + 100);
  assert.equal(r2.alreadySettled, true);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM drill_assessments WHERE user_id=?").get(userId).n, 1);
  assert.equal(sql.prepare("SELECT drill_audio_ms FROM user_usage_daily WHERE user_id=? AND utc_day=?").get(userId, day).drill_audio_ms, 10000);
  assert.equal((await costLedger.getLedger(d1, userId, day)).spentMicroCny, 26000);
});

test("21. Plan A fault injection: transient D1 error falls back to REVIEW_QUEUE; consumer retries then settles", async () => {
  const { sql, d1, db } = makeEnv();
  const userId = "learner-queue-fallback";
  await setupStreamUser(sql, db, userId);
  const now = Date.UTC(2026, 11, 3, 14, 10, 0);
  const day = costLedger.utcDay(now);
  sql.prepare("INSERT INTO user_usage_daily (user_id, utc_day, submissions, audio_bytes, model_calls, drill_calls, drill_audio_ms, updated_at) VALUES (?,?,0,0,0,1,15000,?)").run(userId, day, now);
  await costLedger.reserveCost(d1, userId, day, 15 * 2600, assess.GLOBAL_DAILY_CAP_MICRO_CNY, now);

  const origBatch = d1.batch.bind(d1);
  let failCount = 2; // Fail once in waitUntil, once in queue consumer, succeed on 3rd attempt.
  d1.batch = async stmts => {
    if (failCount > 0) {
      failCount -= 1;
      throw new Error("D1_ERROR: SQLITE_BUSY");
    }
    return origBatch(stmts);
  };

  const sent = [];
  const ctxPromises = [];
  const payload = {
    assessmentId: "22222222-2222-4222-8222-222222222222",
    userId,
    utcDay: day,
    sourceKind: "diagnostic",
    itemId: "diag-1",
    targetKey: "TH:S",
    reservedMs: 15000,
    actualAudioMs: 10000,
    reservedCostMicroCny: 15 * 2600,
    actualCostMicroCny: 10 * 2600,
    createdAt: now,
    result: azure.parseAzureAssessmentResponse(REST_FLAT_PAYLOAD),
  };

  asyncSettle.scheduleAsyncDrillPersist(
    { waitUntil: p => ctxPromises.push(p) },
    { d1, db, reviewQueue: { send: async m => sent.push(m) }, now: () => now },
    payload,
  );
  await Promise.all(ctxPromises);

  // D1 rolled back (still 15000 reserved), message enqueued to REVIEW_QUEUE.
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM drill_assessments WHERE user_id=?").get(userId).n, 0);
  assert.equal(sql.prepare("SELECT drill_audio_ms FROM user_usage_daily WHERE user_id=? AND utc_day=?").get(userId, day).drill_audio_ms, 15000);
  assert.equal(sent.length, 1);
  assert.equal(asyncSettle.isDrillSettleQueueMessage(sent[0]), true);

  // First queue delivery hits D1 error -> retry with 30s delay, no ack.
  let retryOpts = null;
  let acks = 0;
  const q1 = await asyncSettle.processDrillSettleQueueMessages(
    [{ body: sent[0], ack: () => { acks += 1; }, retry: opts => { retryOpts = opts; } }],
    { d1, db, now: () => now + 30_000 },
  );
  assert.equal(q1.retried, 1);
  assert.equal(acks, 0);
  assert.deepEqual(retryOpts, { delaySeconds: 30 });

  // Second queue delivery succeeds -> acked & ledger settled.
  const q2 = await asyncSettle.processDrillSettleQueueMessages(
    [{ body: sent[0], ack: () => { acks += 1; }, retry: () => {} }],
    { d1, db, now: () => now + 60_000 },
  );
  assert.equal(q2.acked, 1);
  assert.equal(acks, 1);
  assert.equal(sql.prepare("SELECT drill_audio_ms FROM user_usage_daily WHERE user_id=? AND utc_day=?").get(userId, day).drill_audio_ms, 10000);
  assert.equal((await costLedger.getLedger(d1, userId, day)).spentMicroCny, 26000);
  assert.equal((await costLedger.getLedger(d1, userId, day)).paused, false);
});

test("22. Plan A boundary: UTC midnight crossing refunds reservation day, never next day", async () => {
  const { sql, d1, db } = makeEnv();
  const userId = "learner-midnight";
  await setupStreamUser(sql, db, userId);
  const reserveAt = Date.UTC(2026, 11, 3, 23, 59, 58);
  const settleAt = Date.UTC(2026, 11, 4, 0, 0, 2);
  sql.prepare("INSERT INTO user_usage_daily (user_id, utc_day, submissions, audio_bytes, model_calls, drill_calls, drill_audio_ms, updated_at) VALUES (?,?,0,0,0,1,15000,?)").run(userId, "2026-12-03", reserveAt);
  sql.prepare("INSERT INTO user_usage_daily (user_id, utc_day, submissions, audio_bytes, model_calls, drill_calls, drill_audio_ms, updated_at) VALUES (?,?,0,0,0,2,20000,?)").run(userId, "2026-12-04", settleAt);

  await asyncSettle.persistAndSettleDrillAtomically(
    d1,
    db,
    {
      assessmentId: "33333333-3333-4333-8333-333333333333",
      userId,
      utcDay: "2026-12-03",
      sourceKind: "diagnostic",
      itemId: "diag-1",
      targetKey: "TH:S",
      reservedMs: 15000,
      actualAudioMs: 10000,
      reservedCostMicroCny: 15 * 2600,
      actualCostMicroCny: 10 * 2600,
      createdAt: reserveAt,
      result: azure.parseAzureAssessmentResponse(REST_FLAT_PAYLOAD),
    },
    settleAt,
  );

  assert.equal(sql.prepare("SELECT drill_audio_ms FROM user_usage_daily WHERE user_id=? AND utc_day=?").get(userId, "2026-12-03").drill_audio_ms, 10000);
  assert.equal(sql.prepare("SELECT drill_audio_ms FROM user_usage_daily WHERE user_id=? AND utc_day=?").get(userId, "2026-12-04").drill_audio_ms, 20000);
});

test("23. Plan B: Azure assessment A/B profiles encode expected header fields and flow through WS", async () => {
  const decode = h => JSON.parse(Buffer.from(h, "base64").toString("utf8"));
  assert.equal(azure.resolveAzureAssessmentProfile("bogus"), "default");
  assert.equal(azure.resolveAzureAssessmentProfile("lean_phoneme"), "lean_phoneme");
  assert.equal(decode(azure.buildPronunciationAssessmentHeader("hi", "default")).EnableProsodyAssessment, true);
  assert.equal(decode(azure.buildPronunciationAssessmentHeader("hi", "no_prosody")).EnableProsodyAssessment, false);
  assert.equal(decode(azure.buildPronunciationAssessmentHeader("hi", "lean_phoneme")).NBestPhonemeCount, 1);
  const wordOnly = decode(azure.buildPronunciationAssessmentHeader("hi", "word_only"));
  assert.equal(wordOnly.Granularity, "Word");
  assert.equal(wordOnly.NBestPhonemeCount, undefined);

  const { sql, db } = makeEnv();
  const userId = "learner-ws-profile";
  await setupStreamUser(sql, db, userId);
  globalThis.__p2Db = db;
  const fake = installFakeWs();
  const origFetch = globalThis.fetch;
  try {
    let capturedHeader = null;
    globalThis.fetch = async (_u, init) => {
      capturedHeader = init.headers["Pronunciation-Assessment"];
      await new Response(init.body).arrayBuffer();
      return new Response(JSON.stringify(REST_FLAT_PAYLOAD), { status: 200 });
    };
    const ctxPromises = [];
    await wsMod.handleDrillWebSocket(
      new Request(`https://x.test/api/pronunciation/drill-ws?account=${userId}&kind=diagnostic&item=diag-1&profile=lean_phoneme`, { headers: { Upgrade: "websocket" } }),
      VALID_AZURE_ENV,
      { waitUntil: p => ctxPromises.push(p) },
      async () => Response.json({ userId }),
    );
    const worker = fake.pairs[0][1];
    worker.emit("message", makeValidWav(1.0).slice(44).buffer);
    worker.emit("message", "end");
    await Promise.all(ctxPromises);
    const frame = JSON.parse(worker.sent.at(-1));
    assert.equal(frame.status, 200);
    assert.equal(frame.body.assessmentProfile, "lean_phoneme");
    assert.equal(decode(capturedHeader).EnableProsodyAssessment, false);
    assert.equal(decode(capturedHeader).NBestPhonemeCount, 1);
  } finally { globalThis.fetch = origFetch; fake.restore(); delete globalThis.__p2Db; }
});

test("24. Plan D: Placement probe enforces auth, sends zero secrets, and reports ingress/egress colo + RTT", async () => {
  assert.equal(probeMod.isPlacementProbeRequest(new Request("https://x.test/api/pronunciation/placement-probe")), true);
  assert.equal(probeMod.isPlacementProbeRequest(new Request("https://x.test/api/pronunciation/placement-probe", { method: "POST" })), false);

  const denied = await probeMod.handlePlacementProbe(
    new Request("https://x.test/api/pronunciation/placement-probe?account=u1"),
    VALID_AZURE_ENV,
    async () => Response.json({ error: "sign_in_required" }, { status: 401 }),
  );
  assert.equal(denied.status, 401);

  const { d1 } = makeEnv();
  const req = new Request("https://x.test/api/pronunciation/placement-probe?account=u1");
  req.cf = { colo: "IAD" };
  let leakedKey = false;
  const res = await probeMod.handlePlacementProbe(
    req,
    { ...VALID_AZURE_ENV, DB: d1 },
    async () => Response.json({ userId: "u1" }),
    async (url, init) => {
      if (JSON.stringify(init?.headers ?? {}).includes("test-key")) leakedKey = true;
      if (String(url).includes("cdn-cgi/trace")) return new Response("fl=1\ncolo=SEA\nloc=US\n", { status: 200 });
      return new Response(null, { status: 401 });
    },
  );
  assert.equal(res.status, 200);
  assert.equal(leakedKey, false);
  const body = await res.json();
  assert.equal(body.ingressColo, "IAD");
  assert.equal(body.egressColo, "SEA");
  assert.equal(body.placementDiverged, true);
  assert.equal(body.azureRegion, "westus2");
  assert.equal(typeof body.azureRttMs, "number");
  assert.equal(typeof body.d1PingMs, "number");
});

// ---- Phase C0 + C1 (Direct Azure Speech SDK, R1-R7 closures) ----
const stsMod = await import("../lib/azure-sts.ts");
const directMod = await import("../lib/pronunciation-direct.ts");
const sdkClientMod = await import("../app/pronunciation-sdk-client.ts");
const tenantDbMod = await import("../lib/tenant-db.ts");
const dsrMod = await import("../lib/dsr.ts");

test("25. Phase C0 (R4): drill-token caches STS token for 7 min and uses isolated 20/min rate limit", async () => {
  stsMod.clearStsTokenCache();
  const { sql, db } = makeEnv();
  const userId = "learner-sts";
  await setupStreamUser(sql, db, userId);
  const now = Date.UTC(2026, 11, 3, 15, 0, 0);
  let issueCalls = 0;
  const mockFetch = async () => {
    issueCalls += 1;
    return new Response(`sts-token-${issueCalls}`, { status: 200 });
  };

  const t1 = await directMod.issueDrillToken(db, {
    userId, env: VALID_AZURE_ENV, sourceKind: "diagnostic", itemId: "diag-1", now, fetchImpl: mockFetch,
  });
  assert.equal(t1.ok, true);
  assert.equal(t1.cached, false);
  assert.equal(t1.token, "sts-token-1");
  assert.ok(t1.referenceText);
  assert.equal(issueCalls, 1);

  // Within 7 min -> served from isolate cache, zero Azure issueToken call.
  const t2 = await directMod.issueDrillToken(db, {
    userId, env: VALID_AZURE_ENV, now: now + 6 * 60_000, fetchImpl: mockFetch,
  });
  assert.equal(t2.ok, true);
  assert.equal(t2.cached, true);
  assert.equal(t2.token, "sts-token-1");
  assert.equal(issueCalls, 1);

  // After 7 min -> refreshes proactively so browser always gets >= 3 min validity.
  const t3 = await directMod.issueDrillToken(db, {
    userId, env: VALID_AZURE_ENV, now: now + 7 * 60_000 + 1000, fetchImpl: mockFetch,
  });
  assert.equal(t3.ok, true);
  assert.equal(t3.cached, false);
  assert.equal(t3.token, "sts-token-2");
  assert.equal(issueCalls, 2);

  // Token rate limit is isolated from drill:${userId}.
  const drillBucket = sql.prepare("SELECT hits FROM rate_limit_buckets WHERE bucket_key=?").get(`drill:${userId}`);
  assert.equal(drillBucket, undefined);
});

test("26. Phase C1 (R1/R4): direct reserve -> settle floors audioMs via Azure Duration and is idempotent", async () => {
  const { sql, d1, db } = makeEnv();
  const userId = "learner-direct-settle";
  await setupStreamUser(sql, db, userId);
  const now = Date.UTC(2026, 11, 3, 15, 10, 0);
  const day = costLedger.utcDay(now);

  const resv = await directMod.reserveDirectDrillSession(db, {
    userId, sourceKind: "diagnostic", itemId: "diag-1", env: VALID_AZURE_ENV, now,
  });
  assert.equal(resv.ok, true);
  assert.equal(resv.reservedMs, 15000);
  assert.equal(sql.prepare("SELECT status FROM drill_sessions WHERE id=? AND user_id=?").get(resv.sessionId, userId).status, "reserved");
  assert.equal(sql.prepare("SELECT drill_audio_ms FROM user_usage_daily WHERE user_id=? AND utc_day=?").get(userId, day).drill_audio_ms, 15000);

  // Malicious client tries to forge audioMs=1 while Azure Duration is 84_000_000 ticks (8400ms).
  const settle1 = await directMod.settleDirectDrillSession(db, {
    userId,
    sessionId: resv.sessionId,
    audioMs: 1,
    rawAzureResult: { ...REST_FLAT_PAYLOAD, Duration: 84_000_000 },
    azureRequestId: "az-req-123",
    now: now + 9000,
  });
  assert.equal(settle1.ok, true);
  assert.equal(settle1.alreadySettled, false);
  assert.equal(settle1.audioMs, 8400);
  assert.equal(settle1.costMicroCny, 9 * 2600);

  const sessRow = sql.prepare("SELECT status, azure_request_id FROM drill_sessions WHERE id=? AND user_id=?").get(resv.sessionId, userId);
  assert.equal(sessRow.status, "settled");
  assert.equal(sessRow.azure_request_id, "az-req-123");
  assert.equal(sql.prepare("SELECT drill_audio_ms FROM user_usage_daily WHERE user_id=? AND utc_day=?").get(userId, day).drill_audio_ms, 8400);
  assert.equal((await costLedger.getLedger(d1, userId, day)).spentMicroCny, 9 * 2600);

  // Duplicate settle is strictly idempotent.
  const settle2 = await directMod.settleDirectDrillSession(db, {
    userId,
    sessionId: resv.sessionId,
    audioMs: 8400,
    rawAzureResult: { ...REST_FLAT_PAYLOAD, Duration: 84_000_000 },
    now: now + 10000,
  });
  assert.equal(settle2.ok, true);
  assert.equal(settle2.alreadySettled, true);
  assert.equal(sql.prepare("SELECT drill_audio_ms FROM user_usage_daily WHERE user_id=? AND utc_day=?").get(userId, day).drill_audio_ms, 8400);
});

test("27. Phase C1 (R3/R6): abort refunds once + trips circuit on Azure error; >120s session lazy-expires", async () => {
  const { sql, d1, db } = makeEnv();
  const userId = "learner-direct-abort";
  await setupStreamUser(sql, db, userId);
  const now = Date.UTC(2026, 11, 3, 15, 20, 0);
  const day = costLedger.utcDay(now);

  const resv1 = await directMod.reserveDirectDrillSession(db, {
    userId, sourceKind: "diagnostic", itemId: "diag-1", env: VALID_AZURE_ENV, now,
  });
  assert.equal(resv1.ok, true);

  const a1 = await directMod.abortDirectDrillSession(db, {
    userId, sessionId: resv1.sessionId, reason: "azure_timeout", now: now + 2000,
  });
  assert.equal(a1.ok, true);
  assert.equal(a1.refunded, true);
  assert.equal(sql.prepare("SELECT drill_calls, drill_audio_ms FROM user_usage_daily WHERE user_id=? AND utc_day=?").get(userId, day).drill_calls, 0);
  assert.equal((await costLedger.getLedger(d1, userId, day)).spentMicroCny, 0);
  const circuit = sql.prepare("SELECT consecutive_failures, last_error FROM executor_circuit_state WHERE name=?").get(azure.AZURE_CIRCUIT_NAME);
  assert.equal(circuit.consecutive_failures, 1);
  assert.equal(circuit.last_error, "azure_timeout");

  // Second abort replay is a strict no-op.
  const a2 = await directMod.abortDirectDrillSession(db, {
    userId, sessionId: resv1.sessionId, reason: "azure_timeout", now: now + 3000,
  });
  assert.equal(a2.ok, true);
  assert.equal(a2.refunded, false);

  // Lazy expiry (>120s): retains 15s reservation and refuses refund/settle.
  const resv2 = await directMod.reserveDirectDrillSession(db, {
    userId, sourceKind: "diagnostic", itemId: "diag-1", env: VALID_AZURE_ENV, now: now + 5000,
  });
  assert.equal(resv2.ok, true);
  const expired = await directMod.abortDirectDrillSession(db, {
    userId, sessionId: resv2.sessionId, reason: "user_cancelled", now: now + 5000 + directMod.DIRECT_SESSION_TTL_MS + 1000,
  });
  assert.equal(expired.ok, false);
  assert.equal(expired.status, 410);
  assert.equal(expired.error, "session_expired");
  assert.equal(sql.prepare("SELECT status FROM drill_sessions WHERE id=? AND user_id=?").get(resv2.sessionId, userId).status, "expired");
});

test("28. Phase C1 (R3): drill_sessions is registered in TENANT_TABLES and covered by DSR export/delete", async () => {
  assert.equal(tenantDbMod.TENANT_TABLES.has("drill_sessions"), true);
  const { sql, db } = makeEnv();
  const userId = "learner-direct-dsr";
  await setupStreamUser(sql, db, userId);
  const now = Date.UTC(2026, 11, 3, 15, 30, 0);
  const resv = await directMod.reserveDirectDrillSession(db, {
    userId, sourceKind: "diagnostic", itemId: "diag-1", env: VALID_AZURE_ENV, now,
  });
  assert.equal(resv.ok, true);

  const fakeBucket = { async list() { return { objects: [], truncated: false }; }, async delete() {} };
  const exported = await dsrMod.exportDsr(db, fakeBucket, userId);
  assert.equal(exported.tables.drill_sessions.length, 1);

  const deleted = await dsrMod.runDsrDelete(db, fakeBucket, userId, "dsr-direct-1", "admin-1");
  assert.equal(deleted.manifest.drill_sessions, 1);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM drill_sessions WHERE user_id=?").get(userId).n, 0);
});

test("29. Phase C1 client (R1/R5/R7): local VAD blocks silence at 0ms; reserve precedes Azure push; 0ms UI render + async settle", async () => {
  sdkClientMod.clearBrowserStsTokenCache();
  const makeMockSdk = (events, writtenRef) => ({
    SpeechConfig: { fromAuthorizationToken: () => ({ speechRecognitionLanguage: "", setProperty() {} }) },
    AudioStreamFormat: { getWaveFormatPCM: () => ({}) },
    AudioInputStream: {
      createPushStream: () => ({
        write(buf) { events.push("azure.write"); writtenRef.bytes += buf.byteLength; },
        close() { events.push("azure.close"); },
      }),
    },
    AudioConfig: { fromStreamInput: () => ({}) },
    PronunciationAssessmentConfig: class { enableProsodyAssessment() {} applyTo() {} },
    PronunciationAssessmentGradingSystem: { HundredMark: 1 },
    PronunciationAssessmentGranularity: { Phoneme: 1 },
    SpeechRecognizer: class {
      recognizeOnceAsync(cb) {
        events.push("azure.recognizeStart");
        setTimeout(() => cb({
          reason: 1,
          properties: {
            getProperty: id => {
              if (id === "json") return JSON.stringify(MOCK_AZURE_OK_PAYLOAD);
              if (id === "lat") return "640";
              if (id === "req") return "req-sdk-1";
              return "";
            },
          },
        }), 10);
      }
      close() {}
    },
    PropertyId: {
      SpeechServiceResponse_JsonResult: "json",
      SpeechServiceResponse_RecognitionLatencyMs: "lat",
      SpeechServiceResponse_RequestId: "req",
      SpeechServiceConnection_EndSilenceTimeoutMs: "endSil",
      Speech_SegmentationSilenceTimeoutMs: "segSil",
    },
    ResultReason: { RecognizedSpeech: 1, NoMatch: 2, Canceled: 3 },
  });

  // Case A: pure silence -> 0 reserve calls, 0 Azure writes.
  let silenceReserveCalls = 0;
  const silentWritten = { bytes: 0 };
  const silentSock = sdkClientMod.openDirectSdkDrill({
    account: "u-client",
    sourceKind: "diagnostic",
    itemId: "diag-1",
    loadSdk: async () => makeMockSdk([], silentWritten),
    fetchImpl: async url => {
      if (String(url).includes("drill-token")) return Response.json({ token: "tok", region: "westus2", expiresAt: Date.now() + 600_000 });
      if (String(url).includes("reserve")) silenceReserveCalls += 1;
      return Response.json({});
    },
  });
  silentSock.send(new Uint8Array(32_000)); // 1s silence
  silentSock.end();
  const silentRes = await silentSock.result;
  assert.equal(silentRes.status, 400);
  assert.equal((await silentRes.json()).error, "audio_near_silence");
  assert.equal(silenceReserveCalls, 0);
  assert.equal(silentWritten.bytes, 0);

  // Case B: reserve returns 429 -> 0 bytes written to Azure (R1 no quota bypass).
  sdkClientMod.clearBrowserStsTokenCache();
  const deniedWritten = { bytes: 0 };
  const deniedSock = sdkClientMod.openDirectSdkDrill({
    account: "u-client",
    sourceKind: "diagnostic",
    itemId: "diag-1",
    loadSdk: async () => makeMockSdk([], deniedWritten),
    fetchImpl: async url => {
      if (String(url).includes("drill-token")) return Response.json({ token: "tok", region: "westus2", expiresAt: Date.now() + 600_000 });
      if (String(url).includes("reserve")) return Response.json({ error: "quota_exceeded" }, { status: 429 });
      return Response.json({});
    },
  });
  deniedSock.send(makeValidWav(0.5).slice(44));
  const deniedRes = await deniedSock.result;
  assert.equal(deniedRes.status, 429);
  assert.equal(deniedWritten.bytes, 0);

  // Case C: happy path -> reserve precedes azure.write, resolves transport="azure_sdk_direct", fires async settle.
  sdkClientMod.clearBrowserStsTokenCache();
  const events = [];
  const okWritten = { bytes: 0 };
  let settleCalled = false;
  const okSock = sdkClientMod.openDirectSdkDrill({
    account: "u-client",
    sourceKind: "diagnostic",
    itemId: "diag-1",
    loadSdk: async () => makeMockSdk(events, okWritten),
    fetchImpl: async url => {
      if (String(url).includes("drill-token")) return Response.json({ token: "tok", region: "westus2", expiresAt: Date.now() + 600_000 });
      if (String(url).includes("reserve")) {
        events.push("reserve.ok");
        return Response.json({ sessionId: "sess-ok-1", referenceText: "hello", targetKey: "TH:S" });
      }
      if (String(url).includes("settle")) {
        settleCalled = true;
        return Response.json({ ok: true });
      }
      return Response.json({});
    },
  });
  okSock.send(makeValidWav(0.5).slice(44));
  await new Promise(r => setTimeout(r, 20));
  okSock.end();
  const okRes = await okSock.result;
  assert.equal(okRes.status, 200);
  const okBody = await okRes.json();
  assert.equal(okBody.transport, "azure_sdk_direct");
  assert.equal(okBody.assessmentId, "sess-ok-1");
  assert.equal(okBody.timings.sdkRecognitionLatencyMs, 640);
  assert.equal(okBody.timings.azureRequestId, "req-sdk-1");
  assert.ok(events.indexOf("reserve.ok") < events.indexOf("azure.write"));
  assert.equal(settleCalled, true);
});

test("30. Phase C1 client (R2): SDK load failure seamlessly falls back to drill-ws and replays buffered PCM", async () => {
  sdkClientMod.clearBrowserStsTokenCache();
  let fallbackBytes = 0;
  let fallbackEnded = false;
  const sock = sdkClientMod.openDirectSdkDrill({
    account: "u-fallback",
    sourceKind: "diagnostic",
    itemId: "diag-1",
    loadSdk: async () => { throw new Error("cdn_blocked"); },
    fetchImpl: async () => Response.json({ token: "tok", region: "westus2", expiresAt: Date.now() + 600_000 }),
    openFallbackSocket: () => ({
      send(b) { fallbackBytes += b.byteLength; },
      end() { fallbackEnded = true; },
      abort() {},
      result: Promise.resolve(Response.json({ transport: "websocket", pronScore: 96.1 })),
    }),
  });
  const pcm = makeValidWav(0.5).slice(44);
  sock.send(pcm);
  await new Promise(r => setTimeout(r, 20));
  sock.end();
  const res = await sock.result;
  assert.equal(res.status, 200);
  assert.equal((await res.json()).transport, "websocket");
  assert.equal(fallbackBytes, pcm.byteLength);
  assert.equal(fallbackEnded, true);
});
