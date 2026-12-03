/**
 * Phase 3: Contextual Transfer, Prompt Injection, `transfer -> mastered`
 * Recurrence Verification, and 3d/7d Spaced-Repetition Review Scheduling.
 *
 * Strictly multi-tenant: every query carries `user_id`.
 * Strictly honest: prompt injection uses PLAIN ENGLISH WORDS ONLY (never IPA,
 * phoneme notation, or uncalibrated pronunciation claims) so it complies 100%
 * with Bandroom's workplace and IELTS content-rule gates.
 */
import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { type DrizzleD1Database } from "drizzle-orm/d1";
import type * as schema from "@/db/schema";
import { drillAssessments, pronunciationTargets } from "@/db/schema";
import { canonicalPairKey, getHvptGroup } from "./phoneme-inventory";
import type { PronunciationTargetView, TargetStage } from "./pronunciation-targets";

const DAY_MS = 24 * 60 * 60 * 1000;
export const TRANSFER_REVIEW_DAYS = 3;
export const MASTERED_REVIEW_DAYS = 7;
export const MASTERY_MIN_SESSIONS = 2;
export const MASTERY_MIN_ACCURACY = 85;
export const MASTERY_MAX_RECURRENCE_PER_MIN = 0.5;

const SAFE_WORD_RE = /^[a-z]+(?:-[a-z]+)?$/;

type TransferDb = DrizzleD1Database<typeof schema>;

export interface PronunciationPromptContext {
  activePairs: string[];
  plainPracticeWords: string[];
}

export interface SpacedReviewItem {
  pairKey: string;
  titleZh: string;
  stage: TargetStage;
  intervalDays: number;
  nextReviewAt: number;
  dueNow: boolean;
}

export interface TransferVerificationInput {
  /** Distinct real speaking sessions observed after entering `transfer`. */
  contextualSessions: Array<{
    sessionId: string;
    at: number;
    /** Recurrence rate (candidates per speech minute) or null if unmeasured. */
    recurrencePerMin?: number | null;
    /** Contextual drill accuracy (0..100) from Azure PA or null. */
    accuracyScore?: number | null;
  }>;
  /** Baseline recurrence rate before training (optional). */
  baselineRecurrencePerMin?: number | null;
}

/**
 * Extract up to 6 plain-English practice words from a tenant's active
 * (`drilling` / `transfer`) pronunciation targets for safe prompt injection.
 * Never returns IPA symbols, slashes, or phoneme labels.
 */
export async function buildPronunciationPromptContext(
  db: TransferDb,
  userId: string,
): Promise<PronunciationPromptContext> {
  const rows = await db
    .select()
    .from(pronunciationTargets)
    .where(
      and(
        eq(pronunciationTargets.userId, userId),
        inArray(pronunciationTargets.stage, ["drilling", "transfer"]),
      ),
    )
    .orderBy(desc(pronunciationTargets.priorityScore))
    .limit(2)
    .all();

  const activePairs: string[] = [];
  const words = new Set<string>();
  for (const row of rows) {
    const key = canonicalPairKey(row.expected, row.actual);
    activePairs.push(key);
    const group = getHvptGroup(key);
    if (!group) continue;
    for (const item of group.items.slice(0, 3)) {
      const candidate = item.target.word.trim().toLowerCase();
      if (SAFE_WORD_RE.test(candidate)) words.add(candidate);
      if (words.size >= 6) break;
    }
    if (words.size >= 6) break;
  }

  return {
    activePairs,
    plainPracticeWords: [...words],
  };
}

/**
 * Pure decision function for `transfer -> mastered` promotion.
 * Requires >= 2 distinct contextual sessions after entering `transfer`, each
 * meeting either:
 *  - calibrated accuracy >= 85, OR
 *  - recurrence rate <= 0.5/min (or >= 30% drop from baseline).
 */
export function qualifiesForMastery(
  input: TransferVerificationInput,
  enteredTransferAt: number,
): { qualified: boolean; qualifyingSessions: number; reason: string } {
  const seen = new Set<string>();
  let qualifying = 0;

  for (const s of input.contextualSessions) {
    if (s.at < enteredTransferAt || seen.has(s.sessionId)) continue;
    seen.add(s.sessionId);

    const accPass =
      typeof s.accuracyScore === "number" &&
      Number.isFinite(s.accuracyScore) &&
      s.accuracyScore >= MASTERY_MIN_ACCURACY;

    const recPass =
      typeof s.recurrencePerMin === "number" &&
      Number.isFinite(s.recurrencePerMin) &&
      (s.recurrencePerMin <= MASTERY_MAX_RECURRENCE_PER_MIN ||
        (typeof input.baselineRecurrencePerMin === "number" &&
          input.baselineRecurrencePerMin > 0 &&
          s.recurrencePerMin <= input.baselineRecurrencePerMin * 0.7));

    if (accPass || recPass) qualifying++;
  }

  if (qualifying >= MASTERY_MIN_SESSIONS) {
    return {
      qualified: true,
      qualifyingSessions: qualifying,
      reason: `已在 ${qualifying} 次真实语境会话中稳定达标，晋升为已掌握。`,
    };
  }
  return {
    qualified: false,
    qualifyingSessions: qualifying,
    reason: `还需 ${MASTERY_MIN_SESSIONS - qualifying} 次真实语境复验达标后方可标记掌握。`,
  };
}

/**
 * Evaluate and promote a tenant's `transfer` target to `mastered` when
 * contextual evidence meets the non-degenerate 2-session threshold.
 */
export async function evaluateTransferMastery(
  db: TransferDb,
  userId: string,
  expected: string,
  actual: string,
  evidence?: TransferVerificationInput,
  now = Date.now(),
): Promise<{
  promoted: boolean;
  stage: TargetStage;
  qualifyingSessions: number;
  reason: string;
}> {
  const row = await db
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

  if (!row) {
    return {
      promoted: false,
      stage: "ear_training",
      qualifyingSessions: 0,
      reason: "未找到对应的纠音目标。",
    };
  }
  if (row.stage === "mastered") {
    return {
      promoted: false,
      stage: "mastered",
      qualifyingSessions: MASTERY_MIN_SESSIONS,
      reason: "该目标已处于掌握状态。",
    };
  }
  if (row.stage !== "transfer") {
    return {
      promoted: false,
      stage: row.stage as TargetStage,
      qualifyingSessions: 0,
      reason: "需先完成专项跟读进入语境复验（transfer）阶段。",
    };
  }

  let verificationInput = evidence;
  if (!verificationInput) {
    const targetKey = canonicalPairKey(expected, actual);
    const recentDrills = await db
      .select()
      .from(drillAssessments)
      .where(
        and(
          eq(drillAssessments.userId, userId),
          eq(drillAssessments.targetKey, targetKey),
          gte(drillAssessments.createdAt, row.updatedAt),
        ),
      )
      .orderBy(desc(drillAssessments.createdAt))
      .limit(10)
      .all();
    verificationInput = {
      contextualSessions: recentDrills.map(d => ({
        sessionId: d.id,
        at: d.createdAt,
        accuracyScore: d.accuracyScore,
      })),
    };
  }

  const check = qualifiesForMastery(verificationInput, row.updatedAt);
  if (check.qualified) {
    await db
      .update(pronunciationTargets)
      .set({ stage: "mastered", updatedAt: now })
      .where(
        and(
          eq(pronunciationTargets.userId, userId),
          eq(pronunciationTargets.expected, expected),
          eq(pronunciationTargets.actual, actual),
        ),
      )
      .run();
    return {
      promoted: true,
      stage: "mastered",
      qualifyingSessions: check.qualifyingSessions,
      reason: check.reason,
    };
  }

  return {
    promoted: false,
    stage: "transfer",
    qualifyingSessions: check.qualifyingSessions,
    reason: check.reason,
  };
}

/**
 * Compute 3-day (`transfer`) and 7-day (`mastered`) spaced-repetition review
 * reminders for a tenant's pronunciation targets.
 */
export function computeSpacedReviewSchedule(
  targets: readonly PronunciationTargetView[],
  now = Date.now(),
): SpacedReviewItem[] {
  const schedule: SpacedReviewItem[] = [];
  for (const t of targets) {
    if (t.stage !== "transfer" && t.stage !== "mastered") continue;
    const intervalDays = t.stage === "transfer" ? TRANSFER_REVIEW_DAYS : MASTERED_REVIEW_DAYS;
    const nextReviewAt = t.updatedAt + intervalDays * DAY_MS;
    schedule.push({
      pairKey: t.pairKey,
      titleZh: t.titleZh,
      stage: t.stage,
      intervalDays,
      nextReviewAt,
      dueNow: now >= nextReviewAt,
    });
  }
  return schedule.sort((a, b) => a.nextReviewAt - b.nextReviewAt);
}
