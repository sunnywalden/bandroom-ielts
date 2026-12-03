// V3 C2: Cloud review executor for the workplace track.
//
// Invariants enforced here (docs/v3/03-review-pipeline.md & REVIEW.md):
// - Queue messages carry `{ taskId, userId }`; the consumer reads the task ONLY
//   by `taskId` and verifies `row.userId === msg.userId` (never trusts msg userId
//   as authority, REVIEW F07).
// - Claims ONLY `context_kind = 'workplace'` (IELTS stays on the local runner,
//   REVIEW F09).
// - Claims atomic lease (`claimTaskById`, fence+1) BEFORE calling ASR or LLM.
// - Checks `(taskId, fence)` idempotency (`cloud_model_invoked`) so duplicate
//   queue deliveries never double-bill `reserveCost` (REVIEW F08).
// - Enforces BOTH `DEFAULT_QUOTAS` (`recordModelCall`) and daily ¥20 budget cap
//   (`reserveCost` with `cnyToMicroCny(20)`).
// - Permanent decode/missing-audio failures immediately move to `blocked`
//   (`retryable: false`); transient model errors move to `retry_wait` with
//   backoff + D1-backed 5-failure/60s circuit breaker.
// - Spoken cloud reviews transcribe via Workers AI `@cf/openai/whisper-large-v3-turbo`,
//   run Qwen text coach, validate `workplaceContentViolation` +
//   `workplaceCriteriaGaps`, and store `analysisTier: "transcript-only"`.
import { cnyToMicroCny, refundCost, reserveCost, utcDay, type CostLedgerDb } from "@/lib/cost-ledger";
import { QuotaError, quotaEnabled, recordModelCall } from "@/lib/quota";
import {
  claimTaskById,
  completeReviewTask,
  failReviewTask,
  getReviewTaskByIdCrossTenant,
  hasCloudModelInvocation,
  readJobSnapshot,
  readReviewReceipt,
  readServiceHeartbeat,
  readTenantProfileStartLevel,
  recordCloudModelInvocation,
  type ReviewTaskDb,
} from "@/lib/review-tasks";
import { heartbeatOnline } from "@/lib/review-status";
import { workplaceContentViolation, workplaceCriteriaGaps } from "@/lib/workplace/content-rules";
import { getHvptGroup } from "@/lib/phoneme-inventory";
import { buildCloudWorkplaceMessages } from "./prompts";

export const CLOUD_EXECUTOR_ID = "cloud-executor";
export const CLOUD_TEXT_ANALYSIS_VERSION = "cloud-text-v1";
export const CLOUD_SPOKEN_ANALYSIS_VERSION = "cloud-transcript-v1";
export const DAILY_BUDGET_CAP_MICRO_CNY = cnyToMicroCny(20);
export const TEXT_COST_MICRO_CNY = cnyToMicroCny(0.05);
export const SPOKEN_COST_MICRO_CNY = cnyToMicroCny(0.10);
// The local runner polls every few seconds and normally claims a spoken task
// within ~6 s. A long grace only delays the cloud fallback; 15 s still gives
// the runner a fair chance while cutting queue latency by 30 s.
export const HYBRID_SPOKEN_WAIT_MS = 15_000;
// Cloud consumers that arrive while the runner still owns the lease (or while
// a retry backoff is pending) are re-delivered at the due time instead of being
// acked into the daily safety net.
export const QUEUE_RETRY_FLOOR_MS = 1_000;
export const QUEUE_RETRY_CEILING_MS = 12 * 60 * 60_000;
export const CIRCUIT_BREAKER_THRESHOLD = 5;
export const CIRCUIT_BREAKER_COOLDOWN_MS = 60_000;
export const WHISPER_MODEL = "@cf/openai/whisper-large-v3-turbo";
export const DEFAULT_CLOUD_TEXT_MODEL = "qwen3.8-max";
export const DASHSCOPE_CHAT_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";

export type CloudExecutorMode = "local" | "cloud" | "hybrid" | "none";

export function cloudExecutorMode(env?: { BANDROOM_EXECUTOR?: string }): CloudExecutorMode {
  const value = env?.BANDROOM_EXECUTOR?.trim();
  if (value === "cloud") return "cloud";
  if (value === "hybrid") return "hybrid";
  if (value === "none") return "none";
  return "local";
}

export type QueueTaskMessage = {
  taskId: string;
  userId: string;
};

export type CloudExecutorEnv = {
  DB?: D1Database | ReviewTaskDb;
  BUCKET?: R2Bucket;
  AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> };
  DASHSCOPE_API_KEY?: string;
  BANDROOM_EXECUTOR?: string;
  BANDROOM_CLOUD_TEXT_MODEL?: string;
  BANDROOM_QUOTA_GATE?: string;
};

export type CloudAsrResult = { text: string };
export type CloudLlmOutput = { feedback: string; evidence: string; attempt: string };

export type CloudExecutorDeps = {
  now?: () => number;
  transcribe?: (bytes: Uint8Array, env: CloudExecutorEnv) => Promise<CloudAsrResult>;
  completeLlm?: (messages: { system: string; user: string }, env: CloudExecutorEnv) => Promise<CloudLlmOutput>;
};

export class CloudExecutorError extends Error {
  readonly code: string;
  readonly retryable: boolean;
  constructor(code: string, message: string, retryable: boolean) {
    super(message);
    this.name = "CloudExecutorError";
    this.code = code;
    this.retryable = retryable;
  }
}

export function arrayBufferToBase64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunk, bytes.length)));
  }
  return btoa(binary);
}

/** Basic container header check so obviously corrupt uploads fail immediately without hitting ASR. */
export function hasSupportedAudioHeader(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) return false;
  // WebM/Matroska EBML header: 1A 45 DF A3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return true;
  // MP4/M4A `ftyp` box at bytes 4..7
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) return true;
  // Ogg `OggS`
  if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) return true;
  // WAV `RIFF....WAVE`
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
    && bytes[8] === 0x57 && bytes[9] === 0x41 && bytes[10] === 0x56 && bytes[11] === 0x45) return true;
  // MP3 ID3 or frame sync
  if ((bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) return true;
  return false;
}

export async function allowCloudModelCall(db: ReviewTaskDb, name = "dashscope", now = Date.now()): Promise<boolean> {
  try {
    const row = await db.prepare("SELECT consecutive_failures AS failures, open_until AS openUntil FROM executor_circuit_state WHERE name=?")
      .bind(name).first<{ failures: number; openUntil: number | null }>();
    if (!row || row.openUntil == null) return true;
    if (now >= Number(row.openUntil)) {
      await db.prepare("UPDATE executor_circuit_state SET consecutive_failures=0, open_until=NULL, updated_at=? WHERE name=?")
        .bind(now, name).run();
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

/** Mark the provider as out of credit without opening the circuit breaker.
 * Repeated tasks still attempt (and fail closed) so recovery after a top-up is
 * immediate; the flag only makes the learner-facing status honest. */
export async function recordProviderArrears(db: ReviewTaskDb, now = Date.now()): Promise<void> {
  try {
    await db.prepare(
      "INSERT INTO executor_circuit_state(name, consecutive_failures, open_until, last_error, updated_at) VALUES ('dashscope',0,NULL,'model_provider_arrears',?) " +
      "ON CONFLICT(name) DO UPDATE SET last_error='model_provider_arrears', updated_at=excluded.updated_at",
    ).bind(now).run();
  } catch { /* ignore if pre-migration */ }
}

export async function recordCircuitSuccess(db: ReviewTaskDb, name = "dashscope", now = Date.now()): Promise<void> {
  try {
    await db.prepare(
      "INSERT INTO executor_circuit_state(name, consecutive_failures, open_until, last_error, updated_at) VALUES (?,0,NULL,NULL,?) " +
      "ON CONFLICT(name) DO UPDATE SET consecutive_failures=0, open_until=NULL, last_error=NULL, updated_at=excluded.updated_at",
    ).bind(name, now).run();
  } catch { /* ignore if pre-migration */ }
}

export async function recordCircuitFailure(
  db: ReviewTaskDb,
  code: string,
  name = "dashscope",
  now = Date.now(),
): Promise<{ failures: number; openUntil: number | null }> {
  try {
    const row = await db.prepare("SELECT consecutive_failures AS failures FROM executor_circuit_state WHERE name=?")
      .bind(name).first<{ failures: number }>();
    const next = Number(row?.failures ?? 0) + 1;
    const openUntil = next >= CIRCUIT_BREAKER_THRESHOLD ? now + CIRCUIT_BREAKER_COOLDOWN_MS : null;
    await db.prepare(
      "INSERT INTO executor_circuit_state(name, consecutive_failures, open_until, last_error, updated_at) VALUES (?,?,?,?,?) " +
      "ON CONFLICT(name) DO UPDATE SET consecutive_failures=excluded.consecutive_failures, open_until=excluded.open_until, last_error=excluded.last_error, updated_at=excluded.updated_at",
    ).bind(name, next, openUntil, code, now).run();
    return { failures: next, openUntil };
  } catch {
    return { failures: 1, openUntil: null };
  }
}

async function defaultTranscribe(bytes: Uint8Array, env: CloudExecutorEnv): Promise<CloudAsrResult> {
  if (!env.AI) throw new CloudExecutorError("cloud_asr_unavailable", "Workers AI binding missing", true);
  let out: unknown;
  try {
    out = await env.AI.run(WHISPER_MODEL, { audio: arrayBufferToBase64(bytes) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const permanent = /decode|invalid audio|corrupt|unsupported format|bad audio/i.test(msg);
    throw new CloudExecutorError(
      permanent ? "audio_decode_failed" : "asr_unavailable",
      msg,
      !permanent,
    );
  }
  const text = typeof (out as { text?: unknown })?.text === "string"
    ? (out as { text: string }).text.trim()
    : "";
  if (!text) throw new CloudExecutorError("empty_transcript", "ASR produced no text", false);
  return { text };
}

export function parseFeedbackJsonObject(raw: string): CloudLlmOutput {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  let obj: unknown;
  try {
    obj = JSON.parse(cleaned);
  } catch {
    throw new CloudExecutorError("model_bad_response", "model response is not valid JSON", true);
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new CloudExecutorError("model_bad_response", "model response is not a JSON object", true);
  }
  const rec = obj as Record<string, unknown>;
  if (typeof rec.feedback !== "string" || typeof rec.evidence !== "string" || typeof rec.attempt !== "string") {
    throw new CloudExecutorError("model_bad_response", "model JSON missing required string keys", true);
  }
  return {
    feedback: rec.feedback.trim(),
    evidence: rec.evidence.trim(),
    attempt: rec.attempt.trim(),
  };
}

async function defaultCompleteLlm(messages: { system: string; user: string }, env: CloudExecutorEnv): Promise<CloudLlmOutput> {
  const key = env.DASHSCOPE_API_KEY?.trim();
  if (!key) throw new CloudExecutorError("missing_api_key", "DASHSCOPE_API_KEY is not configured", true);
  const model = env.BANDROOM_CLOUD_TEXT_MODEL?.trim() || DEFAULT_CLOUD_TEXT_MODEL;
  let resp: Response;
  try {
    resp = await fetch(DASHSCOPE_CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: messages.system },
          { role: "user", content: messages.user },
        ],
        temperature: 0.2,
        reasoning_effort: "none",
        response_format: { type: "json_object" },
      }),
    });
  } catch (err) {
    throw new CloudExecutorError("model_transport_failed", err instanceof Error ? err.message : String(err), true);
  }
  if (resp.status === 429 || resp.status >= 500) {
    throw new CloudExecutorError("model_unavailable", `model HTTP ${resp.status}`, true);
  }
  if (!resp.ok) {
    // Surface the provider's own reason (code/message only, truncated) so a
    // quota/arrears problem is distinguishable from a transient failure and the
    // learner sees an honest state instead of "请稍候".
    let providerCode = "";
    let providerDetail = "";
    try {
      const raw = await resp.text();
      const parsed = JSON.parse(raw) as { error?: { code?: unknown; message?: unknown }; code?: unknown; message?: unknown };
      providerCode = String(parsed?.error?.code ?? parsed?.code ?? "");
      providerDetail = String(parsed?.error?.message ?? parsed?.message ?? "").replace(/\s+/g, " ").slice(0, 200);
    } catch { /* error body is advisory */ }
    if (resp.status === 401 || resp.status === 403) {
      throw new CloudExecutorError("model_auth_failed", `model auth HTTP ${resp.status}`, false);
    }
    if (/arrear|overdue|good standing|insufficient|balance/i.test(providerCode + " " + providerDetail)) {
      throw new CloudExecutorError(
        "model_provider_arrears",
        `model provider account requires payment${providerCode ? ` (${providerCode})` : ""}`,
        false,
      );
    }
    throw new CloudExecutorError(
      "model_request_rejected",
      `model HTTP ${resp.status}${providerCode ? ` (${providerCode})` : ""}${providerDetail ? `: ${providerDetail}` : ""}`,
      false,
    );
  }
  const body = await resp.json() as { choices?: Array<{ message?: { content?: unknown } }> };
  const content = body?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new CloudExecutorError("model_bad_response", "empty model message content", true);
  }
  return parseFeedbackJsonObject(content);
}

export type ProcessQueueOutcome =
  | "completed"
  | "duplicate"
  | "deferred_to_local"
  | "retry_later"
  | "skipped_mode"
  | "missing"
  | "user_mismatch"
  | "non_workplace"
  | "already_done"
  | "claim_skipped"
  | "failed_retryable"
  | "blocked";

export type ProcessQueueResult = {
  outcome: ProcessQueueOutcome;
  code?: string;
  /** For outcomes that should be re-delivered, how long to wait first. */
  retryAfterMs?: number;
};

function logReviewCompleted(taskId: string, tier: string, latencyMs: number) {
  console.log(JSON.stringify({ event: "review_completed", taskId, executor: "cloud", tier, latencyMs }));
}

function logReviewFailed(taskId: string, code: string, retryable: boolean) {
  console.warn(JSON.stringify({ event: "review_failed", taskId, executor: "cloud", code, retryable }));
}

export async function processWorkplaceQueueMessage(
  env: CloudExecutorEnv,
  message: QueueTaskMessage,
  deps: CloudExecutorDeps = {},
): Promise<ProcessQueueResult> {
  const nowFn = deps.now ?? (() => Date.now());
  const now = nowFn();
  if (!env.DB) return { outcome: "skipped_mode", code: "db_missing" };
  const db = env.DB as ReviewTaskDb;

  const mode = cloudExecutorMode(env);
  if (mode === "local" || mode === "none") {
    return { outcome: "skipped_mode" };
  }
  if (!message || typeof message.taskId !== "string" || typeof message.userId !== "string") {
    return { outcome: "missing", code: "invalid_message" };
  }

  // Always read the task row ONLY by taskId; verify ownership and contextKind.
  const row = await getReviewTaskByIdCrossTenant(db, message.taskId);
  if (!row) return { outcome: "missing" };
  if (row.userId !== message.userId) {
    logReviewFailed(row.id, "queue_user_mismatch", false);
    return { outcome: "user_mismatch", code: "queue_user_mismatch" };
  }
  if ((row.contextKind ?? "ielts") !== "workplace") {
    return { outcome: "non_workplace" };
  }
  if (row.state === "completed" || row.state === "blocked" || row.state === "needs_attention") {
    return { outcome: "already_done" };
  }
  const existingReceipt = await readReviewReceipt(db, row.userId, row.id);
  if (existingReceipt) return { outcome: "already_done" };

  // A live lease belongs to another executor (normally the local runner).
  // Do not steal it; re-deliver the message when the lease is due to expire so
  // a crashed runner is recovered without waiting for the daily sweep.
  if (row.state === "running" && row.leaseUntil != null && Number(row.leaseUntil) > now) {
    return { outcome: "retry_later", retryAfterMs: Number(row.leaseUntil) - now + QUEUE_RETRY_FLOOR_MS };
  }

  // A local-runner failure leaves a 5-minute backoff (failReviewTask default).
  // The cloud executor can take over immediately: the lease is already dead,
  // and fence+1 keeps the handoff atomic. This is what removes the user-visible
  // "后台暂时繁忙" multi-minute stall after a runner validation error.
  const claimedLocally = (row.claimedBy != null && row.claimedBy !== CLOUD_EXECUTOR_ID)
    || (row.claimedClientRunId != null && row.claimedClientRunId !== CLOUD_EXECUTOR_ID);
  const runnerFailure = row.state === "retry_wait"
    && Number(row.attempts) >= 1
    && claimedLocally
    && Boolean(row.lastError);
  if (!runnerFailure && (row.state === "queued" || row.state === "retry_wait") && Number(row.nextAt) > now) {
    return {
      outcome: "retry_later",
      retryAfterMs: Number(row.nextAt) - now + QUEUE_RETRY_FLOOR_MS,
    };
  }

  // Hybrid: if spoken task is still fresh and local runner heartbeat is online,
  // defer to the local runner for its acoustic analysis. A task the runner
  // already failed is never deferred again — that is the cloud fallback.
  if (!runnerFailure && mode === "hybrid" && row.kind === "speaking" && row.attempts === 0) {
    const hb = await readServiceHeartbeat(db);
    if (heartbeatOnline(hb, now) && now - row.createdAt < HYBRID_SPOKEN_WAIT_MS) {
      return { outcome: "deferred_to_local", retryAfterMs: HYBRID_SPOKEN_WAIT_MS };
    }
  }

  // Atomic lease claim BEFORE ASR, cost reservation, or LLM.
  const claimed = await claimTaskById(db, {
    taskId: row.id,
    now,
    clientRunId: CLOUD_EXECUTOR_ID,
    contextKind: "workplace",
    claimRunnerFailure: runnerFailure,
  });
  if (!claimed) {
    // Another delivery won the race; look again shortly rather than dropping
    // the message. The minute sweep remains the final safety net.
    return { outcome: "retry_later", retryAfterMs: 5_000 };
  }

  const startedAt = nowFn();
  const isSpeaking = claimed.kind === "speaking";
  const costMicro = isSpeaking ? SPOKEN_COST_MICRO_CNY : TEXT_COST_MICRO_CNY;
  const day = utcDay(startedAt);
  let costReserved = false;

  const fail = async (code: string, retryable: boolean, nextAt?: number): Promise<ProcessQueueResult> => {
    if (costReserved) {
      try { await refundCost(db as unknown as CostLedgerDb, claimed.userId, day, costMicro, nowFn()); } catch { /* best-effort refund */ }
    }
    const retryAt = retryable
      ? (nextAt ?? nowFn() + Math.min(300_000, 15_000 * (2 ** Math.max(0, claimed.attempts - 1))))
      : undefined;
    try {
      await failReviewTask(db, claimed.userId, {
        taskId: claimed.id,
        fence: claimed.fence,
        claimedBy: CLOUD_EXECUTOR_ID,
        code,
        retryable,
        nextAt: retryAt,
        now: nowFn(),
      });
    } catch { /* lease may have been superseded */ }
    logReviewFailed(claimed.id, code, retryable);
    return {
      outcome: retryable ? "failed_retryable" : "blocked",
      code,
      ...(retryAt !== undefined ? { retryAfterMs: retryAt - nowFn() } : {}),
    };
  };

  try {
    const snapshot = await readJobSnapshot(db, claimed.userId, claimed.reviewJobId);
    if (!snapshot) return await fail("snapshot_missing", false);
    const attemptObj = (snapshot.attempt ?? {}) as Record<string, unknown>;
    const contextObj = (snapshot.context ?? {}) as Record<string, unknown>;

    // Step 1: Audio read + ASR if speaking.
    let transcriptText = "";
    let recordingSha256: string | null = (snapshot.recording as { sha256?: string } | undefined)?.sha256 ?? null;
    if (isSpeaking) {
      if (!claimed.recordingId) return await fail("recording_missing", false);
      if (!env.BUCKET) return await fail("recordings_unavailable", true);
      const key = `workplace/${encodeURIComponent(claimed.userId)}/${claimed.recordingId}`;
      const object = await env.BUCKET.get(key);
      if (!object) return await fail("recording_not_found", false);
      const bytes = new Uint8Array(await object.arrayBuffer());
      if (!hasSupportedAudioHeader(bytes)) {
        return await fail("invalid_audio_format", false);
      }
      if (!recordingSha256) {
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        recordingSha256 = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
      }
      const transcribe = deps.transcribe ?? defaultTranscribe;
      const asr = await transcribe(bytes, env);
      transcriptText = asr.text;
    }

    // Step 2: Same-fence invocation guard (REVIEW F08) + Quota + ¥20 Cost Ledger + Circuit Breaker.
    const alreadyInvoked = await hasCloudModelInvocation(db, claimed.userId, claimed.id, claimed.fence);
    if (!alreadyInvoked) {
      if (quotaEnabled(env)) {
        try {
          await recordModelCall(db as unknown as Parameters<typeof recordModelCall>[0], claimed.userId, startedAt);
        } catch (err) {
          if (err instanceof QuotaError) return await fail("quota_exceeded", true, startedAt + err.retryAfter * 1000);
          throw err;
        }
      }
      const allowed = await allowCloudModelCall(db, "dashscope", startedAt);
      if (!allowed) {
        return await fail("model_circuit_open", true, startedAt + CIRCUIT_BREAKER_COOLDOWN_MS);
      }
      const res = await reserveCost(
        db as unknown as CostLedgerDb,
        claimed.userId,
        day,
        costMicro,
        DAILY_BUDGET_CAP_MICRO_CNY,
        startedAt,
      );
      if (!res.reserved) {
        return await fail("daily_budget_exceeded", true, startedAt + 3600_000);
      }
      costReserved = true;
      await recordCloudModelInvocation(db, claimed.userId, claimed.id, claimed.fence, startedAt);
    }

    // Step 3: Build prompts & invoke DashScope Qwen text model.
    const startLevel = await readTenantProfileStartLevel(db, claimed.userId);
    let targetPracticeWords: string[] = [];
    if (isSpeaking) {
      try {
        const rows = await db
          .prepare(
            "SELECT expected, actual FROM pronunciation_targets " +
              "WHERE user_id=? AND stage IN ('drilling','transfer') " +
              "ORDER BY priority_score DESC LIMIT 2",
          )
          .bind(claimed.userId)
          .all<{ expected: string; actual: string }>();
        const words = new Set<string>();
        for (const r of rows.results ?? []) {
          const grp = getHvptGroup(`${r.expected}:${r.actual}`);
          for (const item of grp?.items.slice(0, 3) ?? []) {
            words.add(item.target.word.toLowerCase());
            if (words.size >= 6) break;
          }
        }
        targetPracticeWords = [...words];
      } catch {
        // Pre-0021 fixtures may omit pronunciation_targets; fail open to empty.
        targetPracticeWords = [];
      }
    }
    const messages = buildCloudWorkplaceMessages({
      attemptId: claimed.attemptId,
      snapshot,
      transcriptText,
      isSpeaking,
      startLevel,
      targetPracticeWords,
    });
    const completeLlm = deps.completeLlm ?? defaultCompleteLlm;
    let out: CloudLlmOutput;
    try {
      out = await completeLlm(messages, env);
      await recordCircuitSuccess(db, "dashscope", nowFn());
    } catch (err) {
      if (err instanceof CloudExecutorError && err.retryable) {
        await recordCircuitFailure(db, err.code, "dashscope", nowFn());
      }
      throw err;
    }

    // Step 4: Validate attempt echo, honesty rules, and verbatim criteria coverage.
    if (out.attempt !== claimed.attemptId) {
      return await fail("attempt_mismatch", true);
    }
    if (!out.feedback || out.feedback.length > 6000 || !out.evidence || out.evidence.length > 2000) {
      return await fail("invalid_feedback_bounds", true);
    }
    const responseText = isSpeaking ? transcriptText : String(attemptObj.response ?? "");
    const violation = workplaceContentViolation({
      feedback: out.feedback,
      evidence: out.evidence,
      response: responseText,
      recordingId: claimed.recordingId ?? undefined,
    });
    if (violation) {
      return await fail(violation.code, true);
    }
    const isObjective = attemptObj.kind === "objective";
    if (!isObjective) {
      const criteria = Array.isArray(contextObj.successCriteria) ? contextObj.successCriteria.map(String) : [];
      const gaps = workplaceCriteriaGaps(out.feedback, criteria);
      if (gaps.length > 0) {
        return await fail("workplace_criteria_unaddressed", true);
      }
    }

    // Step 5: Complete atomically with fence + claimedBy + receipt.
    const tier = isSpeaking ? "transcript-only" : "text";
    const analysisVersion = isSpeaking ? CLOUD_SPOKEN_ANALYSIS_VERSION : CLOUD_TEXT_ANALYSIS_VERSION;
    const analysisPayload: Record<string, unknown> = isSpeaking
      ? { analysisTier: "transcript-only", executor: "cloud", transcriptText }
      : { analysisTier: "text", executor: "cloud" };

    const result = await completeReviewTask(db, claimed.userId, {
      taskId: claimed.id,
      fence: claimed.fence,
      claimedBy: CLOUD_EXECUTOR_ID,
      output: {
        feedback: out.feedback,
        evidence: out.evidence,
        attempt: out.attempt,
        analysisTier: tier,
      },
      feedback: {
        id: "fb:" + crypto.randomUUID(),
        day: claimed.day,
        stage: claimed.stage,
        attempt: claimed.attemptId,
        evidence: out.evidence,
        feedback: out.feedback,
        analysis: analysisPayload,
      },
      receipt: {
        recordingSha256,
        analysisVersion,
        payload: { executor: "cloud", analysisTier: tier },
      },
      now: nowFn(),
    });
    const latencyMs = Math.max(0, nowFn() - startedAt);
    logReviewCompleted(claimed.id, tier, latencyMs);
    return { outcome: result.duplicate ? "duplicate" : "completed" };
  } catch (err) {
    if (err instanceof CloudExecutorError) {
      if (err.code === "model_provider_arrears") await recordProviderArrears(db, nowFn());
      return await fail(err.code, err.retryable);
    }
    return await fail("cloud_executor_error", true);
  }
}

function retryDelaySeconds(ms: number | undefined): number {
  const bounded = Math.min(QUEUE_RETRY_CEILING_MS, Math.max(QUEUE_RETRY_FLOOR_MS, Number(ms ?? 15_000)));
  return Math.max(1, Math.round(bounded / 1000));
}

export async function processWorkplaceQueueBatch(
  batch: MessageBatch<QueueTaskMessage>,
  env: CloudExecutorEnv,
  deps: CloudExecutorDeps = {},
): Promise<void> {
  const mode = cloudExecutorMode(env);
  for (const msg of batch.messages) {
    const res = await processWorkplaceQueueMessage(env, msg.body, deps);
    if (res.outcome === "deferred_to_local" && mode === "hybrid") {
      msg.retry({ delaySeconds: retryDelaySeconds(res.retryAfterMs) });
    } else if (res.outcome === "retry_later") {
      msg.retry({ delaySeconds: retryDelaySeconds(res.retryAfterMs) });
    } else if (res.outcome === "failed_retryable") {
      msg.retry({ delaySeconds: retryDelaySeconds(res.retryAfterMs) });
    } else {
      msg.ack();
    }
  }
}
