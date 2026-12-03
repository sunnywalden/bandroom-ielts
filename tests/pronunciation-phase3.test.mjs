// Pronunciation Correction Phase 3 (multi-tenant) test suite:
//  1. Plain-English prompt context extraction (strictly tenant-scoped, zero IPA)
//  2. Workplace prompt injection obeys no-IPA / no-pronunciation-claim rules
//  3. `transfer -> mastered` promotion requires >=2 distinct post-transfer sessions
//  4. 3-day (`transfer`) and 7-day (`mastered`) spaced-repetition review schedule
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { registerHooks } from "node:module";

globalThis.__p3Env = {};
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") {
      return { url: "data:text/javascript,export const env=globalThis.__p3Env", shortCircuit: true };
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
const tenantDb = await import("../lib/tenant-db.ts");
const targets = await import("../lib/pronunciation-targets.ts");
const transfer = await import("../lib/pronunciation-transfer.ts");
const prompts = await import("../lib/executor/prompts.ts");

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
  return { sql, d1, scoped };
}

test("1. Prompt context extracts plain English target words only (tenant-scoped, zero IPA)", async () => {
  const { scoped } = makeEnv();
  const dbA = scoped("tenant-a");
  const dbB = scoped("tenant-b");

  await targets.upsertPronunciationTarget("tenant-a", { expected: "TH", actual: "S", stage: "transfer" }, dbA, 1000);
  await targets.upsertPronunciationTarget("tenant-b", { expected: "V", actual: "W", stage: "drilling" }, dbB, 1000);

  const ctxA = await transfer.buildPronunciationPromptContext(dbA, "tenant-a");
  const ctxB = await transfer.buildPronunciationPromptContext(dbB, "tenant-b");

  assert.deepEqual(ctxA.activePairs, ["TH:S"]);
  assert.ok(ctxA.plainPracticeWords.includes("think"));
  assert.ok(!ctxA.plainPracticeWords.includes("vest"));
  for (const w of [...ctxA.plainPracticeWords, ...ctxB.plainPracticeWords]) {
    assert.match(w, /^[a-z]+(?:-[a-z]+)?$/, "strictly plain English ASCII word");
  }

  // Workplace prompt injection carries plain words and never injects IPA slashes.
  const msg = prompts.buildCloudWorkplaceMessages({
    attemptId: "att-1",
    snapshot: { attempt: { day: 1, stage: "speak" }, context: { successCriteria: ["clarity"] } },
    transcriptText: "We need to review the release plan.",
    isSpeaking: true,
    targetPracticeWords: [...ctxA.plainPracticeWords, "/θ/", "bad;inject"],
  });
  assert.ok(msg.system.includes("think"));
  assert.ok(!msg.system.includes("/θ/"));
  assert.ok(!msg.system.includes("bad;inject"));
});

test("2. transfer -> mastered requires >=2 distinct post-transfer contextual sessions", async () => {
  const { scoped } = makeEnv();
  const userId = "tenant-mastery";
  const db = scoped(userId);
  const enteredAt = 10_000;

  await targets.upsertPronunciationTarget(userId, { expected: "TH", actual: "S", stage: "transfer" }, db, enteredAt);

  // Only 1 session -> stays in transfer.
  const one = await transfer.evaluateTransferMastery(
    db,
    userId,
    "TH",
    "S",
    {
      contextualSessions: [{ sessionId: "s1", at: enteredAt + 1000, recurrencePerMin: 0.2 }],
      baselineRecurrencePerMin: 1.2,
    },
    enteredAt + 2000,
  );
  assert.equal(one.promoted, false);
  assert.equal(one.stage, "transfer");
  assert.equal(one.qualifyingSessions, 1);

  // 2 distinct sessions with recurrence drop / accuracy >= 85 -> promotes to mastered!
  const two = await transfer.evaluateTransferMastery(
    db,
    userId,
    "TH",
    "S",
    {
      contextualSessions: [
        { sessionId: "s1", at: enteredAt + 1000, recurrencePerMin: 0.2 },
        { sessionId: "s2", at: enteredAt + 5000, accuracyScore: 88 },
      ],
      baselineRecurrencePerMin: 1.2,
    },
    enteredAt + 6000,
  );
  assert.equal(two.promoted, true);
  assert.equal(two.stage, "mastered");
  assert.equal(two.qualifyingSessions, 2);
});

test("3. Spaced-repetition review schedule sets 3d for transfer and 7d for mastered", () => {
  const base = Date.UTC(2026, 11, 1, 0, 0, 0);
  const dayMs = 24 * 60 * 60 * 1000;
  const schedule = transfer.computeSpacedReviewSchedule(
    [
      {
        expected: "TH", actual: "S", pairKey: "TH:S", priorityScore: 5, stage: "transfer",
        earAccuracy: 0.9, drillPassCount: 3, source: "hvpt_baseline", confirmedCount: 0,
        updatedAt: base, titleZh: "清咬舌 /θ/ vs /s/", contrastTipZh: "",
      },
      {
        expected: "V", actual: "W", pairKey: "V:W", priorityScore: 4, stage: "mastered",
        earAccuracy: 0.95, drillPassCount: 4, source: "azure_baseline", confirmedCount: 0,
        updatedAt: base, titleZh: "咬唇 /v/ vs /w/", contrastTipZh: "",
      },
    ],
    base + 4 * dayMs, // 4 days later: transfer (3d) is due, mastered (7d) is not yet due
  );

  assert.equal(schedule.length, 2);
  assert.equal(schedule[0].pairKey, "TH:S");
  assert.equal(schedule[0].intervalDays, 3);
  assert.equal(schedule[0].dueNow, true);
  assert.equal(schedule[1].pairKey, "V:W");
  assert.equal(schedule[1].intervalDays, 7);
  assert.equal(schedule[1].dueNow, false);
});

console.log("PASS pronunciation-phase3 tests");
