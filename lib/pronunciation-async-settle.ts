/**
 * Plan A: Off-critical-path atomic idempotent D1 persistence & settlement
 * for streaming pronunciation drills (`ctx.waitUntil` + `REVIEW_QUEUE` fallback).
 *
 * Guarantees:
 *  1. Single D1 `batch()` SQLite transaction inserts `drill_assessments` (initially
 *     `settled_at = NULL`), conditionally refunds `user_usage_daily.drill_audio_ms`
 *     and `user_cost_ledger.spent_micro_cny` ONLY while `settled_at IS NULL`, and
 *     stamps `settled_at` in the same transaction.
 *  2. Duplicate executions (waitUntil + REVIEW_QUEUE redelivery) are strict no-ops:
 *     never double-insert and never double-refund quota or cost.
 *  3. Locks `utcDay` at reservation time so settlements crossing UTC midnight
 *     always refund the exact reservation day.
 */
import { and, eq } from "drizzle-orm";
import { pronunciationTargets } from "@/db/schema";
import {
  type AzureAssessmentResult,
  recordAzureCircuitSuccess,
} from "./azure-pronunciation";
import { canonicalPairKey, normalizeArpabet } from "./phoneme-inventory";
import { computePriorityScore, type TargetStage } from "./pronunciation-targets";
import type { AssessDb, AssessSourceKind } from "./pronunciation-assess";

export const DRILL_SETTLE_QUEUE_KIND = "pronunciation_drill_settle_v1" as const;
export const DRILL_SETTLE_RETRY_DELAY_SECONDS = 30;

export interface DrillSettlePayload {
  assessmentId: string;
  userId: string;
  utcDay: string;
  sourceKind: AssessSourceKind;
  itemId: string;
  targetKey: string;
  reservedMs: number;
  actualAudioMs: number;
  reservedCostMicroCny: number;
  actualCostMicroCny: number;
  createdAt: number;
  result: AzureAssessmentResult;
  /** When true (Phase C direct SDK), also transitions `drill_sessions` reserved -> settled in the same batch. */
  directSession?: boolean;
  azureRequestId?: string | null;
}

export interface DrillSettleQueueMessage {
  kind: typeof DRILL_SETTLE_QUEUE_KIND;
  payload: DrillSettlePayload;
  enqueuedAt: string;
}

export function isDrillSettleQueueMessage(body: unknown): body is DrillSettleQueueMessage {
  return Boolean(
    body &&
      typeof body === "object" &&
      (body as { kind?: unknown }).kind === DRILL_SETTLE_QUEUE_KIND &&
      (body as { payload?: unknown }).payload &&
      typeof (body as { payload?: { assessmentId?: unknown } }).payload?.assessmentId === "string",
  );
}

/** Pure in-memory extraction of deduplicated ARPABET weak pairs for immediate WS response. */
export function computeSeededTargets(result: AzureAssessmentResult): string[] {
  const seededTargets: string[] = [];
  const seenPairs = new Set<string>();
  for (const weak of result.weakPairs) {
    const expected = normalizeArpabet(weak.expected);
    const actual = normalizeArpabet(weak.actual);
    if (!expected || !actual || expected === actual) continue;
    const key = canonicalPairKey(expected, actual);
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);
    seededTargets.push(key);
  }
  return seededTargets;
}

type BatchStatement = {
  run(): Promise<{ meta?: { changes?: number } }>;
};

export type AtomicD1 = {
  prepare(sql: string): {
    bind(...values: unknown[]): BatchStatement & {
      first<T = Record<string, unknown>>(): Promise<T | null>;
    };
  };
  batch(statements: BatchStatement[]): Promise<Array<{ meta?: { changes?: number } }>>;
};

export async function syncPronunciationTargets(
  db: AssessDb,
  p: DrillSettlePayload,
  now: number,
): Promise<string[]> {
  const seededTargets: string[] = [];
  const seenPairs = new Set<string>();
  for (const weak of p.result.weakPairs) {
    const expected = normalizeArpabet(weak.expected);
    const actual = normalizeArpabet(weak.actual);
    if (!expected || !actual || expected === actual) continue;
    const key = canonicalPairKey(expected, actual);
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);

    const existing = await db
      .select()
      .from(pronunciationTargets)
      .where(
        and(
          eq(pronunciationTargets.userId, p.userId),
          eq(pronunciationTargets.expected, expected),
          eq(pronunciationTargets.actual, actual),
        ),
      )
      .get();

    const priorityScore = computePriorityScore(
      expected,
      actual,
      existing ? 1 : 0,
      existing?.earAccuracy ?? null,
    );
    await db
      .insert(pronunciationTargets)
      .values({
        userId: p.userId,
        expected,
        actual,
        priorityScore,
        stage: existing?.stage ?? "ear_training",
        earAccuracy: existing?.earAccuracy ?? null,
        drillPassCount: existing?.drillPassCount ?? 0,
        source: existing?.source ?? "azure_baseline",
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          pronunciationTargets.userId,
          pronunciationTargets.expected,
          pronunciationTargets.actual,
        ],
        set: { priorityScore, updatedAt: now },
      })
      .run();
    seededTargets.push(key);
  }

  if (p.sourceKind === "catalog" && p.result.accuracyScore >= 80) {
    const parts = p.targetKey.split(":");
    if (parts.length === 2) {
      const [exp, act] = parts;
      const existing = await db
        .select()
        .from(pronunciationTargets)
        .where(
          and(
            eq(pronunciationTargets.userId, p.userId),
            eq(pronunciationTargets.expected, exp),
            eq(pronunciationTargets.actual, act),
          ),
        )
        .get();
      if (existing) {
        const nextPass = existing.drillPassCount + 1;
        const currentStage = existing.stage as TargetStage;
        const nextStage: TargetStage =
          nextPass >= 3 && (currentStage === "drilling" || currentStage === "articulation")
            ? "transfer"
            : currentStage;
        await db
          .update(pronunciationTargets)
          .set({ drillPassCount: nextPass, stage: nextStage, updatedAt: now })
          .where(
            and(
              eq(pronunciationTargets.userId, p.userId),
              eq(pronunciationTargets.expected, exp),
              eq(pronunciationTargets.actual, act),
            ),
          )
          .run();
      }
    }
  }

  return seededTargets;
}

/**
 * Atomically persist the assessment row and conditionally settle reserved quota
 * and cost ledger down to actual duration in a single D1 `batch()` transaction.
 */
export async function persistAndSettleDrillAtomically(
  d1: AtomicD1,
  db: AssessDb | null,
  p: DrillSettlePayload,
  now = Date.now(),
): Promise<{ alreadySettled: boolean }> {
  const refundMs = Math.max(0, Math.round(p.reservedMs) - Math.max(0, Math.round(p.actualAudioMs)));
  const refundMicroCny = Math.max(
    0,
    Math.round(p.reservedCostMicroCny) - Math.max(0, Math.round(p.actualCostMicroCny)),
  );
  const phonemesJson = JSON.stringify({
    status: p.result.status,
    fluencyScore: p.result.fluencyScore,
    completenessScore: p.result.completenessScore,
    pronScore: p.result.pronScore,
    words: p.result.words,
  });

  const stmts: BatchStatement[] = [
    d1
      .prepare(
        `INSERT INTO drill_assessments (
          id, user_id, target_key, source_kind, item_id, engine, locale,
          accuracy_score, prosody_score, phonemes_json, audio_ms, cost_micro_cny,
          created_at, settled_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, 'azure_pa_v1', 'en-US', ?6, ?7, ?8, ?9, ?10, ?11, NULL)
        ON CONFLICT(id) DO NOTHING`,
      )
      .bind(
        p.assessmentId,
        p.userId,
        p.targetKey,
        p.sourceKind,
        p.itemId,
        p.result.accuracyScore,
        p.result.prosodyScore,
        phonemesJson,
        p.actualAudioMs,
        p.actualCostMicroCny,
        p.createdAt,
      ),
  ];

  if (refundMs > 0) {
    stmts.push(
      d1
        .prepare(
          `UPDATE user_usage_daily
           SET drill_audio_ms = MAX(0, drill_audio_ms - ?1), updated_at = ?2
           WHERE user_id = ?3
             AND utc_day = ?4
             AND EXISTS (
               SELECT 1 FROM drill_assessments
               WHERE id = ?5 AND settled_at IS NULL
             )`,
        )
        .bind(refundMs, now, p.userId, p.utcDay, p.assessmentId),
    );
  }

  if (refundMicroCny > 0) {
    stmts.push(
      d1
        .prepare(
          `UPDATE user_cost_ledger
           SET spent_micro_cny = MAX(0, spent_micro_cny - ?1), updated_at = ?2
           WHERE user_id = ?3
             AND utc_day = ?4
             AND EXISTS (
               SELECT 1 FROM drill_assessments
               WHERE id = ?5 AND settled_at IS NULL
             )`,
        )
        .bind(refundMicroCny, now, p.userId, p.utcDay, p.assessmentId),
    );
  }

  stmts.push(
    d1
      .prepare(
        `UPDATE drill_assessments
         SET settled_at = ?1
         WHERE id = ?2 AND user_id = ?3 AND settled_at IS NULL`,
      )
      .bind(now, p.assessmentId, p.userId),
  );
  const markSettledIdx = stmts.length - 1;

  if (p.directSession) {
    stmts.push(
      d1
        .prepare(
          `UPDATE drill_sessions
           SET status = 'settled', azure_request_id = COALESCE(?1, azure_request_id), resolved_at = ?2
           WHERE id = ?3 AND user_id = ?4 AND status = 'reserved'`,
        )
        .bind(p.azureRequestId ?? null, now, p.assessmentId, p.userId),
    );
  }

  const results = await d1.batch(stmts);
  const markSettledRes = results[markSettledIdx];
  const alreadySettled = Number(markSettledRes?.meta?.changes ?? 0) === 0;

  if (!alreadySettled) {
    // Non-critical post-settlement updates: circuit health + target queue.
    try {
      await recordAzureCircuitSuccess(d1, now);
    } catch {
      // Circuit reset is best-effort; never fail an already-committed settlement.
    }
    if (db) {
      try {
        await syncPronunciationTargets(db, p, now);
      } catch {
        // Target queue seeding is best-effort; ledger & assessment row are already durable.
      }
    }
  }

  return { alreadySettled };
}

export interface AsyncPersistDeps {
  d1: AtomicD1;
  db?: AssessDb | null;
  reviewQueue?: { send(msg: unknown): Promise<unknown> } | null;
  now?: () => number;
}

/**
 * Registers background persistence on `ctx.waitUntil` BEFORE sending the WS frame.
 * Falls back to `REVIEW_QUEUE` if D1 throws a transient error.
 */
export function scheduleAsyncDrillPersist(
  ctx: { waitUntil(p: Promise<unknown>): void },
  deps: AsyncPersistDeps,
  payload: DrillSettlePayload,
): Promise<void> {
  const task = (async () => {
    try {
      await persistAndSettleDrillAtomically(deps.d1, deps.db ?? null, payload, deps.now?.() ?? Date.now());
    } catch (err) {
      console.error(
        JSON.stringify({
          event: "pronunciation_async_persist_failed",
          assessmentId: payload.assessmentId,
          userId: payload.userId,
          utcDay: payload.utcDay,
          error: err instanceof Error ? err.message : String(err),
        }),
      );
      if (deps.reviewQueue) {
        const msg: DrillSettleQueueMessage = {
          kind: DRILL_SETTLE_QUEUE_KIND,
          payload,
          enqueuedAt: new Date(deps.now?.() ?? Date.now()).toISOString(),
        };
        await deps.reviewQueue.send(msg);
      } else {
        throw err;
      }
    }
  })();

  ctx.waitUntil(task);
  return task;
}

export interface QueueMessageLike<T = unknown> {
  body: T;
  ack(): void;
  retry(options?: { delaySeconds?: number }): void;
}

export async function processDrillSettleQueueMessages(
  messages: ReadonlyArray<QueueMessageLike<DrillSettleQueueMessage>>,
  deps: { d1: AtomicD1; db?: AssessDb | null; now?: () => number },
): Promise<{ acked: number; retried: number }> {
  let acked = 0;
  let retried = 0;
  for (const msg of messages) {
    try {
      await persistAndSettleDrillAtomically(
        deps.d1,
        deps.db ?? null,
        msg.body.payload,
        deps.now?.() ?? Date.now(),
      );
      msg.ack();
      acked += 1;
    } catch (err) {
      console.warn(
        JSON.stringify({
          event: "pronunciation_queue_settle_retry",
          assessmentId: msg.body.payload.assessmentId,
          userId: msg.body.payload.userId,
          error: err instanceof Error ? err.message : String(err),
        }),
      );
      msg.retry({ delaySeconds: DRILL_SETTLE_RETRY_DELAY_SECONDS });
      retried += 1;
    }
  }
  return { acked, retried };
}
