/**
 * Multi-tenant pronunciation target queue, HVPT ear-training progression, and
 * Phase 1 drill assessment persistence.
 *
 * Every query is strictly tenant-scoped via `getTenantDb(userId)` (or an
 * injected tenant-scoped Drizzle client in tests) so the runtime tripwire
 * (`assertTenantPredicate`) checks every SQL statement.
 */
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getTenantDb } from "@/db";
import {
  drillAssessments,
  hvptAttempts,
  personalCalibration,
  pronunciationTargets,
} from "@/db/schema";
import {
  HVPT_CATALOG,
  canonicalPairKey,
  getHvptGroup,
  getHvptItem,
  intelligibilityWeightFor,
  normalizeArpabet,
} from "./phoneme-inventory";

export const TARGET_STAGES = [
  "ear_training",
  "articulation",
  "drilling",
  "transfer",
  "mastered",
] as const;
export type TargetStage = (typeof TARGET_STAGES)[number];

export const TARGET_SOURCES = [
  "hvpt_baseline",
  "azure_baseline",
  "self_listen",
] as const;
export type TargetSource = (typeof TARGET_SOURCES)[number];

export const HVPT_PASS_ACCURACY = 0.8;
export const HVPT_MIN_TRIALS_TO_UNLOCK = 5;

export interface PronunciationTargetView {
  expected: string;
  actual: string;
  pairKey: string;
  priorityScore: number;
  stage: TargetStage;
  earAccuracy: number | null;
  drillPassCount: number;
  source: TargetSource;
  confirmedCount: number;
  updatedAt: number;
  titleZh: string;
  contrastTipZh: string;
}

export const hvptAttemptInputSchema = z.strictObject({
  pairKey: z.string().min(3).max(24),
  stimulusId: z.string().min(1).max(64),
  chosen: z.enum(["target", "contrast"]),
  correct: z.boolean(),
  latencyMs: z.number().int().min(0).max(120_000).optional(),
  fromDiagnostic: z.boolean().optional(),
});

export const targetPatchSchema = z.strictObject({
  expected: z.string().min(1).max(12),
  actual: z.string().min(1).max(12),
  stage: z.enum(TARGET_STAGES).optional(),
  source: z.enum(TARGET_SOURCES).optional(),
});

export const localDrillAssessmentSchema = z.strictObject({
  targetKey: z.string().min(3).max(24),
  sourceKind: z.enum(["catalog", "drill"]),
  itemId: z.string().min(1).max(64),
  audioMs: z.number().int().min(300).max(15_000),
  passedSelfCheck: z.boolean(),
  f0Summary: z
    .strictObject({
      voicedFrames: z.number().int().min(0),
      medianHz: z.number().positive().nullable(),
      rangeSemitones: z.number().min(0).max(48).nullable(),
    })
    .optional(),
});

type TenantDb = ReturnType<typeof getTenantDb>;

function dbFor(userId: string, injected?: TenantDb): TenantDb {
  return injected ?? getTenantDb(userId);
}

export function computePriorityScore(
  expected: string,
  actual: string,
  confirmedCount: number,
  earAccuracy: number | null,
): number {
  const baseWeight = intelligibilityWeightFor(expected, actual);
  const confirmBoost = 1 + Math.min(confirmedCount, 10) * 0.25;
  const earBoost =
    earAccuracy === null ? 1.0 : earAccuracy < HVPT_PASS_ACCURACY ? 1.35 : 0.85;
  return Number((baseWeight * confirmBoost * earBoost).toFixed(3));
}

/**
 * List a tenant's pronunciation target queue, merging explicit targets with any
 * confirmed `personal_calibration` rows and sorting by priorityScore DESC.
 */
export async function listPronunciationTargets(
  userId: string,
  injectedDb?: TenantDb,
): Promise<{
  topTwo: PronunciationTargetView[];
  all: PronunciationTargetView[];
  needsOnboarding: boolean;
}> {
  const db = dbFor(userId, injectedDb);

  const [storedTargets, calibrationRows] = await Promise.all([
    db
      .select()
      .from(pronunciationTargets)
      .where(eq(pronunciationTargets.userId, userId))
      .all(),
    db
      .select()
      .from(personalCalibration)
      .where(eq(personalCalibration.userId, userId))
      .all(),
  ]);

  const confirmedByPair = new Map<string, number>();
  for (const row of calibrationRows) {
    if (row.state === "SUPPRESSED" || row.expected === row.actual) continue;
    const key = canonicalPairKey(row.expected, row.actual);
    confirmedByPair.set(key, (confirmedByPair.get(key) ?? 0) + row.nConfirmed);
  }

  const merged = new Map<string, PronunciationTargetView>();

  for (const row of storedTargets) {
    const expected = normalizeArpabet(row.expected);
    const actual = normalizeArpabet(row.actual);
    const pairKey = canonicalPairKey(expected, actual);
    const confirmedCount = confirmedByPair.get(pairKey) ?? 0;
    const catalog = getHvptGroup(pairKey);
    const priorityScore = computePriorityScore(
      expected,
      actual,
      confirmedCount,
      row.earAccuracy ?? null,
    );
    merged.set(pairKey, {
      expected,
      actual,
      pairKey,
      priorityScore,
      stage: (TARGET_STAGES.includes(row.stage as TargetStage)
        ? row.stage
        : "ear_training") as TargetStage,
      earAccuracy: row.earAccuracy ?? null,
      drillPassCount: row.drillPassCount,
      source: (TARGET_SOURCES.includes(row.source as TargetSource)
        ? row.source
        : "hvpt_baseline") as TargetSource,
      confirmedCount,
      updatedAt: row.updatedAt,
      titleZh: catalog?.titleZh ?? `${expected} → ${actual}`,
      contrastTipZh:
        catalog?.contrastTipZh ??
        "先慢速听辨目标音与替代音的差异，再对照口腔剖面图跟读。",
    });
  }

  // Auto-surface confirmed self-listen categories even if not yet in pronunciation_targets.
  for (const row of calibrationRows) {
    if (row.state === "SUPPRESSED" || row.nConfirmed <= 0 || row.expected === row.actual) {
      continue;
    }
    const expected = normalizeArpabet(row.expected);
    const actual = normalizeArpabet(row.actual);
    const pairKey = canonicalPairKey(expected, actual);
    if (merged.has(pairKey)) continue;
    const catalog = getHvptGroup(pairKey);
    merged.set(pairKey, {
      expected,
      actual,
      pairKey,
      priorityScore: computePriorityScore(expected, actual, row.nConfirmed, null),
      stage: "ear_training",
      earAccuracy: null,
      drillPassCount: 0,
      source: "self_listen",
      confirmedCount: row.nConfirmed,
      updatedAt: row.updatedAt,
      titleZh: catalog?.titleZh ?? `${expected} → ${actual}`,
      contrastTipZh:
        catalog?.contrastTipZh ??
        "先慢速听辨目标音与替代音的差异，再对照口腔剖面图跟读。",
    });
  }

  const all = [...merged.values()].sort(
    (a, b) => b.priorityScore - a.priorityScore || b.updatedAt - a.updatedAt,
  );
  const active = all.filter(item => item.stage !== "mastered");
  const topTwo = active.slice(0, 2);

  return {
    topTwo,
    all,
    needsOnboarding: all.length === 0,
  };
}

/**
 * Create or advance a pronunciation target for the authenticated tenant.
 */
export async function upsertPronunciationTarget(
  userId: string,
  input: z.infer<typeof targetPatchSchema>,
  injectedDb?: TenantDb,
  now = Date.now(),
): Promise<PronunciationTargetView> {
  const db = dbFor(userId, injectedDb);
  const expected = normalizeArpabet(input.expected);
  const actual = normalizeArpabet(input.actual);
  if (expected === actual) {
    throw new Error("invalid_target_pair");
  }
  const pairKey = canonicalPairKey(expected, actual);
  const existing = await db
    .select()
    .from(pronunciationTargets)
    .where(
      and(
        eq(pronunciationTargets.userId, userId),
        eq(pronunciationTargets.expected, expected),
        eq(pronunciationTargets.actual, actual),
      ),
    )
    .get();

  const stage: TargetStage = input.stage ?? (existing?.stage as TargetStage) ?? "ear_training";
  const source: TargetSource = input.source ?? (existing?.source as TargetSource) ?? "hvpt_baseline";
  const earAccuracy = existing?.earAccuracy ?? null;
  const drillPassCount = existing?.drillPassCount ?? 0;
  const priorityScore = computePriorityScore(expected, actual, 0, earAccuracy);

  await db
    .insert(pronunciationTargets)
    .values({
      userId,
      expected,
      actual,
      priorityScore,
      stage,
      earAccuracy,
      drillPassCount,
      source,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [
        pronunciationTargets.userId,
        pronunciationTargets.expected,
        pronunciationTargets.actual,
      ],
      set: {
        stage,
        priorityScore,
        updatedAt: now,
      },
    })
    .run();

  const catalog = getHvptGroup(pairKey);
  return {
    expected,
    actual,
    pairKey,
    priorityScore,
    stage,
    earAccuracy,
    drillPassCount,
    source,
    confirmedCount: 0,
    updatedAt: now,
    titleZh: catalog?.titleZh ?? `${expected} → ${actual}`,
    contrastTipZh:
      catalog?.contrastTipZh ??
      "先慢速听辨目标音与替代音的差异，再对照口腔剖面图跟读。",
  };
}

/**
 * Record an HVPT ear-training trial, compute rolling accuracy over the recent
 * window, and auto-seed or advance `pronunciation_targets`:
 *  - Diagnostic miss or rolling accuracy < 80% -> seeds/keeps `ear_training`
 *  - Rolling accuracy >= 80% over >= 5 trials -> unlocks `articulation`
 */
export async function recordHvptAttempt(
  userId: string,
  input: z.infer<typeof hvptAttemptInputSchema>,
  injectedDb?: TenantDb,
  now = Date.now(),
): Promise<{
  id: string;
  pairKey: string;
  rollingAccuracy: number;
  trialsCount: number;
  unlockedArticulation: boolean;
  seededTarget: boolean;
}> {
  const db = dbFor(userId, injectedDb);
  const group = getHvptGroup(input.pairKey);
  if (!group) {
    throw new Error("unknown_hvpt_pair");
  }
  const matchedItem = getHvptItem(input.stimulusId);
  if (!matchedItem || matchedItem.group.pairKey !== group.pairKey) {
    throw new Error("unknown_hvpt_stimulus");
  }

  const id = crypto.randomUUID();
  await db
    .insert(hvptAttempts)
    .values({
      id,
      userId,
      pairKey: group.pairKey,
      stimulusId: input.stimulusId,
      chosen: input.chosen,
      correct: input.correct,
      latencyMs: input.latencyMs ?? null,
      createdAt: now,
    })
    .run();

  const recent = await db
    .select({ correct: hvptAttempts.correct })
    .from(hvptAttempts)
    .where(
      and(
        eq(hvptAttempts.userId, userId),
        eq(hvptAttempts.pairKey, group.pairKey),
      ),
    )
    .orderBy(desc(hvptAttempts.createdAt))
    .limit(10)
    .all();

  const trialsCount = recent.length;
  const correctCount = recent.filter(row => Boolean(row.correct)).length;
  const rollingAccuracy = trialsCount > 0 ? Number((correctCount / trialsCount).toFixed(4)) : 0;
  const unlockedArticulation =
    trialsCount >= HVPT_MIN_TRIALS_TO_UNLOCK && rollingAccuracy >= HVPT_PASS_ACCURACY;

  const existing = await db
    .select()
    .from(pronunciationTargets)
    .where(
      and(
        eq(pronunciationTargets.userId, userId),
        eq(pronunciationTargets.expected, group.expected),
        eq(pronunciationTargets.actual, group.actual),
      ),
    )
    .get();

  let seededTarget = false;
  const shouldSeed = !existing && (!input.correct || rollingAccuracy < HVPT_PASS_ACCURACY || !input.fromDiagnostic);

  if (existing || shouldSeed) {
    seededTarget = !existing;
    const currentStage = (existing?.stage as TargetStage | undefined) ?? "ear_training";
    const nextStage: TargetStage =
      unlockedArticulation && currentStage === "ear_training"
        ? "articulation"
        : currentStage;
    const priorityScore = computePriorityScore(
      group.expected,
      group.actual,
      0,
      rollingAccuracy,
    );
    await db
      .insert(pronunciationTargets)
      .values({
        userId,
        expected: group.expected,
        actual: group.actual,
        priorityScore,
        stage: nextStage,
        earAccuracy: rollingAccuracy,
        drillPassCount: existing?.drillPassCount ?? 0,
        source: existing?.source ?? "hvpt_baseline",
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          pronunciationTargets.userId,
          pronunciationTargets.expected,
          pronunciationTargets.actual,
        ],
        set: {
          earAccuracy: rollingAccuracy,
          stage: nextStage,
          priorityScore,
          updatedAt: now,
        },
      })
      .run();
  }

  return {
    id,
    pairKey: group.pairKey,
    rollingAccuracy,
    trialsCount,
    unlockedArticulation,
    seededTarget,
  };
}

/**
 * Record a Phase 1 local self-listen + F0 visual-reference drill check.
 * Never invents numeric pronunciation scores (`accuracyScore` and `prosodyScore`
 * remain null for `self_listen_only`).
 */
export async function recordLocalDrillAssessment(
  userId: string,
  input: z.infer<typeof localDrillAssessmentSchema>,
  injectedDb?: TenantDb,
  now = Date.now(),
): Promise<{
  id: string;
  engine: "self_listen_only";
  status: "visual_reference";
  drillPassCount: number;
  stage: TargetStage;
}> {
  const db = dbFor(userId, injectedDb);
  const group = getHvptGroup(input.targetKey);
  if (!group) {
    throw new Error("unknown_target_key");
  }
  if (input.sourceKind === "catalog") {
    const matched = getHvptItem(input.itemId);
    if (!matched || matched.group.pairKey !== group.pairKey) {
      throw new Error("unknown_catalog_item");
    }
  }

  const id = crypto.randomUUID();
  await db
    .insert(drillAssessments)
    .values({
      id,
      userId,
      targetKey: group.pairKey,
      sourceKind: input.sourceKind,
      itemId: input.itemId,
      engine: "self_listen_only",
      locale: "en-US",
      accuracyScore: null,
      prosodyScore: null,
      phonemesJson: {
        status: "visual_reference",
        passedSelfCheck: input.passedSelfCheck,
        ...(input.f0Summary ? { f0Summary: input.f0Summary } : {}),
      },
      audioMs: input.audioMs,
      costMicroCny: 0,
      createdAt: now,
    })
    .run();

  const existing = await db
    .select()
    .from(pronunciationTargets)
    .where(
      and(
        eq(pronunciationTargets.userId, userId),
        eq(pronunciationTargets.expected, group.expected),
        eq(pronunciationTargets.actual, group.actual),
      ),
    )
    .get();

  const nextPassCount = (existing?.drillPassCount ?? 0) + (input.passedSelfCheck ? 1 : 0);
  const currentStage = (existing?.stage as TargetStage | undefined) ?? "drilling";
  const nextStage: TargetStage =
    nextPassCount >= 3 && (currentStage === "drilling" || currentStage === "articulation")
      ? "transfer"
      : currentStage === "articulation"
        ? "drilling"
        : currentStage;
  const priorityScore = computePriorityScore(
    group.expected,
    group.actual,
    0,
    existing?.earAccuracy ?? null,
  );

  await db
    .insert(pronunciationTargets)
    .values({
      userId,
      expected: group.expected,
      actual: group.actual,
      priorityScore,
      stage: nextStage,
      earAccuracy: existing?.earAccuracy ?? null,
      drillPassCount: nextPassCount,
      source: existing?.source ?? "hvpt_baseline",
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [
        pronunciationTargets.userId,
        pronunciationTargets.expected,
        pronunciationTargets.actual,
      ],
      set: {
        drillPassCount: nextPassCount,
        stage: nextStage,
        priorityScore,
        updatedAt: now,
      },
    })
    .run();

  return {
    id,
    engine: "self_listen_only",
    status: "visual_reference",
    drillPassCount: nextPassCount,
    stage: nextStage,
  };
}

export function listCatalogSummary() {
  return HVPT_CATALOG.map(group => ({
    pairKey: group.pairKey,
    expected: group.expected,
    actual: group.actual,
    titleZh: group.titleZh,
    intelligibilityWeight: group.intelligibilityWeight,
    inOnboardingDiagnostic: group.inOnboardingDiagnostic,
    contrastTipZh: group.contrastTipZh,
    items: group.items,
  }));
}
