/**
 * Phase 2 synchronous drill assessment orchestrator (Five-Gate Contract).
 *
 * Executes strictly in order:
 *  1. Caller already authenticated active tenant + CSRF (`requireUserScope`)
 *  2. Entitlement: `hasEntitlement(db, userId, "pronunciation_drill_api")`
 *  3. Incremental Consent: `assertPurposeConsent(db, userId, "pronunciation-drill-azure", "drill-azure-v1")`
 *  4. WAV Validation (<= 15s, <= 500KB, 16kHz mono PCM, non-silence) + Server-side ReferenceText lookup
 *  5. Short-window rate limit + Drill daily quota (isolated from user_cost_ledger.paused)
 *     + Global cost ledger reserve -> Azure REST call (with circuit breaker)
 *     -> refundCost on ANY failure -> persist drill_assessments & update pronunciation_targets
 *     -> discard raw WAV bytes (Zero-Storage Default).
 */
import { and, eq } from "drizzle-orm";
import { type DrizzleD1Database } from "drizzle-orm/d1";
import type * as schema from "@/db/schema";
import { drillAssessments, pronunciationTargets, teacherFeedback } from "@/db/schema";
import { validateWav16kMono } from "@/app/pronunciation-audio";
import { hasEntitlement } from "./entitlement";
import {
  ConsentError,
  DRILL_AZURE_CONSENT_DISCLOSURE,
  DRILL_AZURE_CONSENT_PURPOSE,
  DRILL_AZURE_CONSENT_VERSION,
  assertPurposeConsent,
} from "./consent";
import { QuotaError, checkDrillQuota, refundDrillQuota, rateLimit } from "./quota";
import { cnyToMicroCny, refundCost, reserveCost, utcDay } from "./cost-ledger";
import {
  AzureAssessmentError,
  type AzureAssessmentResult,
  callAzurePronunciationAssessment,
  computeAzureMicroCny,
  isAzureCircuitOpen,
  recordAzureCircuitFailure,
  recordAzureCircuitSuccess,
  resolveAzureConfig,
} from "./azure-pronunciation";
import {
  canonicalPairKey,
  getDiagnosticSentence,
  getHvptItem,
  normalizeArpabet,
} from "./phoneme-inventory";
import { computePriorityScore, type TargetStage } from "./pronunciation-targets";

export type AssessSourceKind = "catalog" | "diagnostic" | "drill";

export const GLOBAL_DAILY_CAP_MICRO_CNY = cnyToMicroCny(20.0);
export const DRILL_RATE_LIMIT_PER_MIN = 10;
const DRILL_RATE_WINDOW_MS = 60_000;

export interface DrillAssessInput {
  userId: string;
  sourceKind: AssessSourceKind;
  itemId: string;
  wavBytes: Uint8Array;
  env: Record<string, unknown>;
  now?: number;
  fetchImpl?: typeof fetch;
  startedAt?: number;
}

export type DrillAssessOutcome =
  | {
      ok: true;
      status: 200;
      assessmentId: string;
      referenceText: string;
      targetKey: string;
      audioMs: number;
      costMicroCny: number;
      result: AzureAssessmentResult;
      seededTargets: string[];
      timings?: Record<string, number>;
    }
  | {
      ok: false;
      status: 400 | 403 | 429 | 503;
      error: string;
      message: string;
      degradedMode?: "self_listen_only";
      consentDisclosure?: typeof DRILL_AZURE_CONSENT_DISCLOSURE;
      retryAfter?: number;
    };

export type AssessDb = DrizzleD1Database<typeof schema> & {
  $client: Parameters<typeof checkDrillQuota>[0];
};

/**
 * Server-side trusted ReferenceText resolver (closes P1-1: never trust
 * arbitrary client-supplied referenceText to prevent free-proxy abuse).
 */
export async function resolveReferenceText(
  db: AssessDb,
  userId: string,
  sourceKind: AssessSourceKind,
  itemId: string,
): Promise<{ referenceText: string; targetKey: string } | null> {
  if (sourceKind === "catalog") {
    const found = getHvptItem(itemId);
    if (!found) return null;
    return { referenceText: found.item.sentence, targetKey: found.group.pairKey };
  }
  if (sourceKind === "diagnostic") {
    const diag = getDiagnosticSentence(itemId);
    if (!diag) return null;
    return { referenceText: diag.sentence, targetKey: diag.focusPairs[0] ?? "DIAG:ALL" };
  }
  if (sourceKind === "drill") {
    // Format: `<feedbackId>:<drillIndex>`
    const sep = itemId.lastIndexOf(":");
    if (sep <= 0) return null;
    const feedbackId = itemId.slice(0, sep);
    const drillIdx = Number(itemId.slice(sep + 1));
    if (!Number.isInteger(drillIdx) || drillIdx < 0 || drillIdx > 10) return null;
    const row = await db
      .select({ analysisJson: teacherFeedback.analysisJson })
      .from(teacherFeedback)
      .where(and(eq(teacherFeedback.userId, userId), eq(teacherFeedback.id, feedbackId)))
      .get();
    const drills = (
      row?.analysisJson as { scorecard?: { drills?: Array<{ improved?: string }> } } | null
    )?.scorecard?.drills;
    const sentence = drills?.[drillIdx]?.improved?.trim();
    if (!sentence || sentence.length > 300) return null;
    return { referenceText: sentence, targetKey: "DRILL:CONTEXT" };
  }
  return null;
}

/** Gates 2-3: entitlement + incremental consent. Returns a failure outcome or null. */
export async function gateDrillAccess(
  db: AssessDb,
  input: { userId: string },
): Promise<Extract<DrillAssessOutcome, { ok: false }> | null> {
  // Gate 2: Per-tenant entitlement (Default Deny).
  const entitled = await hasEntitlement(db, input.userId, "pronunciation_drill_api");
  if (!entitled) {
    return {
      ok: false as const,
      status: 403,
      error: "feature_not_entitled",
      message: "当前账号尚未开通 AI 同步发音评测权限，已保留本地回听与语调曲线对比。",
      degradedMode: "self_listen_only",
    };
  }

  // Gate 3: Purpose-scoped incremental consent (never alters global v2).
  try {
    await assertPurposeConsent(
      db,
      input.userId,
      DRILL_AZURE_CONSENT_PURPOSE,
      DRILL_AZURE_CONSENT_VERSION,
    );
  } catch (error) {
    if (error instanceof ConsentError) {
      return {
        ok: false,
        status: 403,
        error: error.code,
        message: error.message,
        consentDisclosure: DRILL_AZURE_CONSENT_DISCLOSURE,
      };
    }
    throw error;
  }

  return null;
}

export type DrillTargetGate =
  | { ok: true; resolved: { referenceText: string; targetKey: string }; azureConfig: ReturnType<typeof resolveAzureConfig> }
  | { ok: false; outcome: Extract<DrillAssessOutcome, { ok: false }> };

/** Gates 4b-5a: server-side reference text, Azure config, circuit breaker, burst rate limit. */
export async function gateDrillTarget(
  db: AssessDb,
  input: { userId: string; sourceKind: AssessSourceKind; itemId: string; env: Record<string, unknown> },
  now: number,
): Promise<DrillTargetGate> {
  const d1 = db.$client;
  const fail = (outcome: Extract<DrillAssessOutcome, { ok: false }>): DrillTargetGate => ({ ok: false, outcome });
  // Gate 4b: Server-side ReferenceText lookup (no client-supplied free text).
  const resolved = await resolveReferenceText(db, input.userId, input.sourceKind, input.itemId);
  if (!resolved) {
    return fail({
      ok: false,
      status: 400,
      error: "unknown_assessment_item",
      message: "未找到对应的练习句目，请刷新后重试。",
    });
  }

  // Preflight Azure config & circuit breaker BEFORE reserving quota/cost.
  let azureConfig;
  try {
    azureConfig = resolveAzureConfig(input.env);
  } catch (error) {
    const code = error instanceof AzureAssessmentError ? error.code : "azure_unavailable";
    const msg = error instanceof Error ? error.message : "评测服务暂不可用。";
    return fail({ ok: false, status: 503, error: code, message: msg, degradedMode: "self_listen_only" });
  }

  if (await isAzureCircuitOpen(d1, now)) {
    return fail({
      ok: false,
      status: 503,
      error: "azure_circuit_open",
      message: "云端评测服务短暂繁忙，已自动切换为本地回听与语调曲线对比。",
      degradedMode: "self_listen_only",
    });
  }

  // Gate 5a: Short-window burst rate limit.
  const allowed = await rateLimit(
    d1,
    `drill:${input.userId}`,
    DRILL_RATE_LIMIT_PER_MIN,
    DRILL_RATE_WINDOW_MS,
    now,
  );
  if (!allowed) {
    return fail({
      ok: false,
      status: 429,
      error: "rate_limited",
      message: "操作过于频繁，请稍候 1 分钟后再试。",
      degradedMode: "self_listen_only",
      retryAfter: 60,
    });
  }

  return { ok: true, resolved, azureConfig };
}

/** Persist a successful assessment and seed/advance pronunciation targets. */
export async function persistDrillSuccess(
  db: AssessDb,
  input: { userId: string; sourceKind: AssessSourceKind; itemId: string },
  resolved: { referenceText: string; targetKey: string },
  result: AzureAssessmentResult,
  audioMs: number,
  costMicroCny: number,
  now: number,
): Promise<{ assessmentId: string; seededTargets: string[] }> {
  // Persist structured assessment (Zero-Storage Default: WAV bytes are never stored).
  const assessmentId = crypto.randomUUID();
  await db
    .insert(drillAssessments)
    .values({
      id: assessmentId,
      userId: input.userId,
      targetKey: resolved.targetKey,
      sourceKind: input.sourceKind,
      itemId: input.itemId,
      engine: "azure_pa_v1",
      locale: "en-US",
      accuracyScore: result.accuracyScore,
      prosodyScore: result.prosodyScore,
      phonemesJson: {
        status: result.status,
        fluencyScore: result.fluencyScore,
        completenessScore: result.completenessScore,
        pronScore: result.pronScore,
        words: result.words,
      },
      audioMs: audioMs,
      costMicroCny,
      createdAt: now,
    })
    .run();

  // Auto-seed detected weak phoneme pairs into `pronunciation_targets` (IPA -> ARPABET).
  const seededTargets: string[] = [];
  const seenPairs = new Set<string>();
  for (const weak of result.weakPairs) {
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
          eq(pronunciationTargets.userId, input.userId),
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
        userId: input.userId,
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

  // Advance target drillPassCount when a catalog drill passes >= 80 accuracy.
  if (input.sourceKind === "catalog" && result.accuracyScore >= 80) {
    const parts = resolved.targetKey.split(":");
    if (parts.length === 2) {
      const [exp, act] = parts;
      const existing = await db
        .select()
        .from(pronunciationTargets)
        .where(
          and(
            eq(pronunciationTargets.userId, input.userId),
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
              eq(pronunciationTargets.userId, input.userId),
              eq(pronunciationTargets.expected, exp),
              eq(pronunciationTargets.actual, act),
            ),
          )
          .run();
      }
    }
  }

  return { assessmentId, seededTargets };
}

export async function runDrillAssessment(
  db: AssessDb,
  input: DrillAssessInput,
): Promise<DrillAssessOutcome> {
  const now = input.now ?? Date.now();
  const d1 = db.$client;

  const accessFail = await gateDrillAccess(db, input);
  if (accessFail) return accessFail;

  // Gate 4a: WAV format, duration (0.3s - 15s), size (<= 500KB), non-silence.
  const wavCheck = validateWav16kMono(input.wavBytes);
  if (!wavCheck.ok || !wavCheck.durationMs) {
    return {
      ok: false,
      status: 400,
      error: wavCheck.error ?? "invalid_wav",
      message:
        wavCheck.error === "audio_near_silence"
          ? "未检测到清晰人声，请靠近麦克风重试（本次未扣除配额）。"
          : "音频格式或时长不符合要求（需 16kHz 单声道 WAV，0.3–15 秒，≤500KB）。",
    };
  }

  const target = await gateDrillTarget(db, input, now);
  if (!target.ok) return target.outcome;
  const { resolved, azureConfig } = target;

  // Gate 5b: Drill-specific daily quota (isolated from user_cost_ledger.paused).
  try {
    await checkDrillQuota(d1, input.userId, wavCheck.durationMs, now);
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

  // Gate 5c: Reserve micro-CNY cost against global daily cap (refunded on any failure).
  const day = utcDay(now);
  const costMicroCny = computeAzureMicroCny(wavCheck.durationMs);
  const reserved = await reserveCost(
    d1,
    input.userId,
    day,
    costMicroCny,
    GLOBAL_DAILY_CAP_MICRO_CNY,
    now,
  );
  if (!reserved.reserved) {
    return {
      ok: false,
      status: 429,
      error: "daily_cost_cap_reached",
      message: "今日账号总模型预算已达上限，已切换为本地回听与语调曲线对比。",
      degradedMode: "self_listen_only",
    };
  }

  // Execute Azure call; refund cost and record circuit failure on any error.
  let result: AzureAssessmentResult;
  const tStart = (input as { startedAt?: number }).startedAt ?? Date.now();
  const tAzure0 = Date.now();
  const trace: { ttfbMs?: number; bodyMs?: number } = {};
  try {
    result = await callAzurePronunciationAssessment(
      azureConfig,
      resolved.referenceText,
      input.wavBytes,
      input.fetchImpl,
      trace,
    );
    await recordAzureCircuitSuccess(d1, now);
  } catch (error) {
    await refundCost(d1, input.userId, day, costMicroCny, now);
    await refundDrillQuota(d1, input.userId, wavCheck.durationMs, now);
    const errCode = error instanceof AzureAssessmentError ? error.code : "azure_unknown_error";
    const retryable = error instanceof AzureAssessmentError ? error.retryable : true;
    if (retryable) {
      await recordAzureCircuitFailure(d1, errCode, now);
    }
    return {
      ok: false,
      status: 503,
      error: errCode,
      message:
        error instanceof Error
          ? error.message
          : "云端发音评测暂时不可用，本次未扣费，已切换为本地对照模式。",
      degradedMode: "self_listen_only",
    };
  }

  const tAzure1 = Date.now();
  const { assessmentId, seededTargets } = await persistDrillSuccess(
    db, input, resolved, result, wavCheck.durationMs, costMicroCny, now,
  );

  return {
    ok: true,
    status: 200,
    assessmentId,
    referenceText: resolved.referenceText,
    targetKey: resolved.targetKey,
    audioMs: wavCheck.durationMs,
    costMicroCny,
    result,
    seededTargets,
    timings: {
      preAzureMs: tAzure0 - tStart,
      azureTotalMs: tAzure1 - tAzure0,
      azureTtfbMs: trace.ttfbMs ?? -1,
      azureBodyMs: trace.bodyMs ?? -1,
      persistMs: Date.now() - tAzure1,
      serverTotalMs: Date.now() - tStart,
    },
  };
}
