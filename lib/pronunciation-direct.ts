/**
 * Phase C0 + C1: Control-plane orchestrator for direct browser -> Azure Speech SDK
 * pronunciation assessments, closing review items R1–R7:
 *  - R1: Frontend buffers PCM locally and calls `reserve` BEFORE pushing any audio to Azure.
 *  - R3: `drill_sessions` is tenant-scoped (`user_id` on every query) with lazy 120s expiry (no cross-tenant cron).
 *  - R4: 7-min STS token cache, isolated `drill_token:${userId}` (20/min) rate limit, and `audioMs` floor from Azure Duration.
 *  - R6: `abort` reports retryable Azure failures into `executor_circuit_state`; `settle` resets on success via Plan A.
 *  - Reuses Plan A's single-batch atomic idempotent settlement + `REVIEW_QUEUE` fallback.
 */
import { MIN_DRILL_SECONDS } from "@/app/pronunciation-audio";
import {
  AZURE_LOCALE,
  AzureAssessmentError,
  type AzureAssessmentResult,
  computeAzureMicroCny,
  isAzureCircuitOpen,
  parseAzureAssessmentResponse,
  recordAzureCircuitFailure,
  resolveAzureConfig,
} from "./azure-pronunciation";
import { issueAzureStsToken } from "./azure-sts";
import { refundCost, reserveCost, utcDay } from "./cost-ledger";
import {
  type AssessDb,
  type AssessSourceKind,
  type DrillAssessOutcome,
  GLOBAL_DAILY_CAP_MICRO_CNY,
  gateDrillAccess,
  gateDrillTarget,
  resolveReferenceText,
} from "./pronunciation-assess";
import {
  type AtomicD1,
  computeSeededTargets,
  persistAndSettleDrillAtomically,
  scheduleAsyncDrillPersist,
} from "./pronunciation-async-settle";
import { STREAM_MAX_MS } from "./pronunciation-stream";
import { QuotaError, checkDrillQuota, rateLimit, refundDrillQuota } from "./quota";

export const DRILL_TOKEN_RATE_LIMIT_PER_MIN = 20;
const DRILL_TOKEN_WINDOW_MS = 60_000;
export const DIRECT_SESSION_TTL_MS = 120_000;

export type DirectAbortReason =
  | "azure_timeout"
  | "azure_network_error"
  | "azure_service_error"
  | "azure_no_match"
  | "user_cancelled"
  | "sdk_load_failed";

const RETRYABLE_ABORT_REASONS = new Set<DirectAbortReason>([
  "azure_timeout",
  "azure_network_error",
  "azure_service_error",
]);

export type DrillTokenOutcome =
  | {
      ok: true;
      status: 200;
      token: string;
      region: string;
      expiresAt: number;
      locale: typeof AZURE_LOCALE;
      cached: boolean;
      referenceText?: string;
      targetKey?: string;
    }
  | Extract<DrillAssessOutcome, { ok: false }>;

export async function issueDrillToken(
  db: AssessDb,
  input: {
    userId: string;
    env: Record<string, unknown>;
    sourceKind?: AssessSourceKind;
    itemId?: string;
    now?: number;
    fetchImpl?: typeof fetch;
  },
): Promise<DrillTokenOutcome> {
  const now = input.now ?? Date.now();
  const d1 = db.$client;

  const accessFail = await gateDrillAccess(db, input);
  if (accessFail) return accessFail;

  let azureConfig;
  try {
    azureConfig = resolveAzureConfig(input.env);
  } catch (error) {
    const code = error instanceof AzureAssessmentError ? error.code : "azure_unavailable";
    const msg = error instanceof Error ? error.message : "评测服务暂不可用。";
    return { ok: false, status: 503, error: code, message: msg, degradedMode: "self_listen_only" };
  }

  if (await isAzureCircuitOpen(d1, now)) {
    return {
      ok: false,
      status: 503,
      error: "azure_circuit_open",
      message: "云端评测服务短暂繁忙，已自动切换为本地回听与语调曲线对比。",
      degradedMode: "self_listen_only",
    };
  }

  // R4: isolated lightweight rate limit for token issuance (never consumes 10/min drill bucket).
  const allowed = await rateLimit(
    d1,
    `drill_token:${input.userId}`,
    DRILL_TOKEN_RATE_LIMIT_PER_MIN,
    DRILL_TOKEN_WINDOW_MS,
    now,
  );
  if (!allowed) {
    return {
      ok: false,
      status: 429,
      error: "token_rate_limited",
      message: "获取评测凭证过于频繁，请稍候再试。",
      degradedMode: "self_listen_only",
      retryAfter: 60,
    };
  }

  let resolved: { referenceText: string; targetKey: string } | null = null;
  if (input.sourceKind && input.itemId) {
    resolved = await resolveReferenceText(db, input.userId, input.sourceKind, input.itemId);
    if (!resolved) {
      return {
        ok: false,
        status: 400,
        error: "unknown_assessment_item",
        message: "未找到对应的练习句目，请刷新后重试。",
      };
    }
  }

  try {
    const issued = await issueAzureStsToken(azureConfig, input.fetchImpl, now);
    return {
      ok: true,
      status: 200,
      token: issued.token,
      region: issued.region,
      expiresAt: issued.expiresAt,
      locale: AZURE_LOCALE,
      cached: issued.cached,
      ...(resolved ? { referenceText: resolved.referenceText, targetKey: resolved.targetKey } : {}),
    };
  } catch (error) {
    const errCode = error instanceof AzureAssessmentError ? error.code : "azure_sts_failed";
    const retryable = error instanceof AzureAssessmentError ? error.retryable : true;
    if (retryable) await recordAzureCircuitFailure(d1, errCode, now);
    return {
      ok: false,
      status: 503,
      error: errCode,
      message: error instanceof Error ? error.message : "获取短时评测凭证失败。",
      degradedMode: "self_listen_only",
    };
  }
}

export type DirectReserveOutcome =
  | {
      ok: true;
      status: 200;
      sessionId: string;
      referenceText: string;
      targetKey: string;
      reservedMs: number;
      utcDay: string;
    }
  | Extract<DrillAssessOutcome, { ok: false }>;

/**
 * R1: Called ONLY after local browser VAD detects real speech, and BEFORE any
 * PCM bytes are pushed to Azure. Enforces all 5 gates and reserves 15s quota + cost.
 */
export async function reserveDirectDrillSession(
  db: AssessDb,
  input: {
    userId: string;
    sourceKind: AssessSourceKind;
    itemId: string;
    env: Record<string, unknown>;
    now?: number;
  },
): Promise<DirectReserveOutcome> {
  const now = input.now ?? Date.now();
  const d1 = db.$client;
  const ledger = d1 as unknown as Parameters<typeof reserveCost>[0];

  const accessFail = await gateDrillAccess(db, input);
  if (accessFail) return accessFail;

  const target = await gateDrillTarget(db, input, now);
  if (!target.ok) return target.outcome;
  const { resolved } = target;

  try {
    await checkDrillQuota(d1, input.userId, STREAM_MAX_MS, now);
  } catch (error) {
    if (error instanceof QuotaError) {
      return {
        ok: false,
        status: 429,
        error: error.code,
        message: error.message,
        degradedMode: "self_listen_only",
        retryAfter: error.retryAfter,
      };
    }
    throw error;
  }

  const day = utcDay(now);
  const maxCost = computeAzureMicroCny(STREAM_MAX_MS);
  const reserved = await reserveCost(ledger, input.userId, day, maxCost, GLOBAL_DAILY_CAP_MICRO_CNY, now);
  if (!reserved.reserved) {
    await refundDrillQuota(d1, input.userId, STREAM_MAX_MS, now);
    return {
      ok: false,
      status: 429,
      error: "daily_cost_cap_reached",
      message: "今日账号总模型预算已达上限，已切换为本地回听与语调曲线对比。",
      degradedMode: "self_listen_only",
    };
  }

  const sessionId = crypto.randomUUID();
  await d1
    .prepare(
      `INSERT INTO drill_sessions (
        id, user_id, utc_day, source_kind, item_id, target_key, reference_text,
        reserved_ms, reserved_cost_micro_cny, status, created_at
      ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'reserved', ?10)`,
    )
    .bind(
      sessionId,
      input.userId,
      day,
      input.sourceKind,
      input.itemId,
      resolved.targetKey,
      resolved.referenceText,
      STREAM_MAX_MS,
      maxCost,
      now,
    )
    .run();

  return {
    ok: true,
    status: 200,
    sessionId,
    referenceText: resolved.referenceText,
    targetKey: resolved.targetKey,
    reservedMs: STREAM_MAX_MS,
    utcDay: day,
  };
}

type SessionRow = {
  id: string;
  user_id: string;
  utc_day: string;
  source_kind: AssessSourceKind;
  item_id: string;
  target_key: string;
  reference_text: string;
  reserved_ms: number;
  reserved_cost_micro_cny: number;
  status: string;
  created_at: number;
};

export type DirectSettleOutcome =
  | {
      ok: true;
      status: 200;
      assessmentId: string;
      alreadySettled: boolean;
      audioMs: number;
      costMicroCny: number;
      result: AzureAssessmentResult;
      seededTargets: string[];
    }
  | { ok: false; status: 400 | 404 | 409 | 410; error: string; message: string };

/**
 * Settles a reserved direct SDK session down to actual duration and persists via
 * Plan A's single-batch atomic idempotent helper + REVIEW_QUEUE fallback.
 */
export async function settleDirectDrillSession(
  db: AssessDb,
  input: {
    userId: string;
    sessionId: string;
    audioMs: number;
    rawAzureResult: Record<string, unknown>;
    azureRequestId?: string | null;
    now?: number;
    asyncPersist?: {
      ctx: { waitUntil(p: Promise<unknown>): void };
      reviewQueue?: { send(msg: unknown): Promise<unknown> } | null;
    };
  },
): Promise<DirectSettleOutcome> {
  const now = input.now ?? Date.now();
  const d1 = db.$client as unknown as AtomicD1;

  const session = await d1
    .prepare(
      `SELECT id, user_id, utc_day, source_kind, item_id, target_key, reference_text,
              reserved_ms, reserved_cost_micro_cny, status, created_at
       FROM drill_sessions
       WHERE id = ?1 AND user_id = ?2`,
    )
    .bind(input.sessionId, input.userId)
    .first<SessionRow>();

  if (!session) {
    return { ok: false, status: 404, error: "session_not_found", message: "未找到对应的纠音会话。" };
  }

  let parsed: AzureAssessmentResult;
  try {
    parsed = parseAzureAssessmentResponse(input.rawAzureResult as Parameters<typeof parseAzureAssessmentResponse>[0]);
  } catch (error) {
    const code = error instanceof AzureAssessmentError ? error.code : "invalid_azure_result";
    return {
      ok: false,
      status: 400,
      error: code,
      message: error instanceof Error ? error.message : "评测结果格式无效。",
    };
  }

  if (session.status === "settled") {
    return {
      ok: true,
      status: 200,
      assessmentId: session.id,
      alreadySettled: true,
      audioMs: Math.min(session.reserved_ms, Math.max(0, Math.round(input.audioMs))),
      costMicroCny: computeAzureMicroCny(Math.min(session.reserved_ms, Math.max(0, Math.round(input.audioMs)))),
      result: parsed,
      seededTargets: computeSeededTargets(parsed),
    };
  }

  if (session.status !== "reserved") {
    return {
      ok: false,
      status: 409,
      error: "session_not_reserved",
      message: `会话状态为 ${session.status}，无法重复结算。`,
    };
  }

  // R3: lazy 120s expiry (keeps 15s reservation to prevent abuse, avoids cross-tenant cron).
  if (now - Number(session.created_at) > DIRECT_SESSION_TTL_MS) {
    await d1
      .prepare(
        `UPDATE drill_sessions SET status = 'expired', resolved_at = ?1
         WHERE id = ?2 AND user_id = ?3 AND status = 'reserved'`,
      )
      .bind(now, session.id, input.userId)
      .run();
    return { ok: false, status: 410, error: "session_expired", message: "本次纠音会话已超时，无法退差结算。" };
  }

  // R4: enforce audioMs floor from Azure JSON `Duration` (100ns ticks) + MIN_DRILL_SECONDS
  // so a malicious client cannot forge `audioMs = 1` to reclaim 14s of quota.
  const rawDurationTicks = Number((input.rawAzureResult as { Duration?: unknown }).Duration ?? 0);
  const azureDurationMs = Number.isFinite(rawDurationTicks) && rawDurationTicks > 0
    ? Math.round(rawDurationTicks / 10_000)
    : 0;
  const reportedMs = Number.isFinite(input.audioMs) ? Math.round(input.audioMs) : 0;
  const effectiveAudioMs = Math.min(
    Number(session.reserved_ms),
    Math.max(MIN_DRILL_SECONDS * 1000, reportedMs, azureDurationMs),
  );
  const actualCost = computeAzureMicroCny(effectiveAudioMs);
  const seededTargets = computeSeededTargets(parsed);

  const settlePayload = {
    assessmentId: session.id,
    userId: input.userId,
    utcDay: session.utc_day,
    sourceKind: session.source_kind,
    itemId: session.item_id,
    targetKey: session.target_key,
    reservedMs: Number(session.reserved_ms),
    actualAudioMs: effectiveAudioMs,
    reservedCostMicroCny: Number(session.reserved_cost_micro_cny),
    actualCostMicroCny: actualCost,
    createdAt: Number(session.created_at),
    result: parsed,
    directSession: true,
    azureRequestId: input.azureRequestId ?? null,
  };

  let alreadySettled = false;
  if (input.asyncPersist) {
    scheduleAsyncDrillPersist(
      input.asyncPersist.ctx,
      {
        d1,
        db,
        reviewQueue: input.asyncPersist.reviewQueue ?? null,
        now: () => now,
      },
      settlePayload,
    );
  } else {
    const out = await persistAndSettleDrillAtomically(d1, db, settlePayload, now);
    alreadySettled = out.alreadySettled;
  }

  return {
    ok: true,
    status: 200,
    assessmentId: session.id,
    alreadySettled,
    audioMs: effectiveAudioMs,
    costMicroCny: actualCost,
    result: parsed,
    seededTargets,
  };
}

export type DirectAbortOutcome =
  | { ok: true; status: 200; sessionId: string; refunded: boolean }
  | { ok: false; status: 404 | 410; error: string; message: string };

/**
 * Idempotently aborts a reserved direct session and refunds 15s quota + cost
 * on the locked `utc_day` ONLY when the `reserved -> aborted` CAS wins.
 * R6: records circuit breaker failure on retryable Azure upstream errors.
 */
export async function abortDirectDrillSession(
  db: AssessDb,
  input: {
    userId: string;
    sessionId: string;
    reason?: DirectAbortReason;
    now?: number;
  },
): Promise<DirectAbortOutcome> {
  const now = input.now ?? Date.now();
  const d1 = db.$client as unknown as AtomicD1;

  const session = await d1
    .prepare(
      `SELECT id, user_id, utc_day, reserved_ms, reserved_cost_micro_cny, status, created_at
       FROM drill_sessions
       WHERE id = ?1 AND user_id = ?2`,
    )
    .bind(input.sessionId, input.userId)
    .first<SessionRow>();

  if (!session) {
    return { ok: false, status: 404, error: "session_not_found", message: "未找到对应的纠音会话。" };
  }
  if (session.status === "aborted") {
    return { ok: true, status: 200, sessionId: session.id, refunded: false };
  }
  if (session.status !== "reserved") {
    return { ok: true, status: 200, sessionId: session.id, refunded: false };
  }

  if (now - Number(session.created_at) > DIRECT_SESSION_TTL_MS) {
    await d1
      .prepare(
        `UPDATE drill_sessions SET status = 'expired', resolved_at = ?1
         WHERE id = ?2 AND user_id = ?3 AND status = 'reserved'`,
      )
      .bind(now, session.id, input.userId)
      .run();
    return { ok: false, status: 410, error: "session_expired", message: "本次纠音会话已超时，无法退款。" };
  }

  // Atomic single-batch CAS: refund quota & cost ONLY while session is still `reserved`.
  const results = await d1.batch([
    d1
      .prepare(
        `UPDATE user_usage_daily
         SET drill_calls = MAX(0, drill_calls - 1),
             drill_audio_ms = MAX(0, drill_audio_ms - ?1),
             updated_at = ?2
         WHERE user_id = ?3 AND utc_day = ?4
           AND EXISTS (
             SELECT 1 FROM drill_sessions
             WHERE id = ?5 AND user_id = ?3 AND status = 'reserved'
           )`,
      )
      .bind(Number(session.reserved_ms), now, input.userId, session.utc_day, session.id),
    d1
      .prepare(
        `UPDATE user_cost_ledger
         SET spent_micro_cny = MAX(0, spent_micro_cny - ?1),
             updated_at = ?2
         WHERE user_id = ?3 AND utc_day = ?4
           AND EXISTS (
             SELECT 1 FROM drill_sessions
             WHERE id = ?5 AND user_id = ?3 AND status = 'reserved'
           )`,
      )
      .bind(Number(session.reserved_cost_micro_cny), now, input.userId, session.utc_day, session.id),
    d1
      .prepare(
        `UPDATE drill_sessions
         SET status = 'aborted', resolved_at = ?1
         WHERE id = ?2 AND user_id = ?3 AND status = 'reserved'`,
      )
      .bind(now, session.id, input.userId),
  ]);

  const casChanges = Number(results[2]?.meta?.changes ?? 0);
  const refunded = casChanges > 0;

  if (refunded && input.reason && RETRYABLE_ABORT_REASONS.has(input.reason)) {
    try {
      await recordAzureCircuitFailure(d1, input.reason, now);
    } catch {
      // Best-effort circuit recording; never fail the refund response.
    }
  }

  return { ok: true, status: 200, sessionId: session.id, refunded };
}
