/**
 * Plan B: stream-while-recording pronunciation assessment.
 *
 * The browser streams raw 16 kHz mono s16le PCM while the learner speaks. This
 * orchestrator runs the same gates as `runDrillAssessment` BEFORE any Azure
 * call, buffers the stream until a speech window is detected (a fully silent
 * stream never reaches Azure and is never charged), then pre-reserves quota and
 * cost at the maximum drill duration, forwards buffered + live PCM to Azure REST
 * short-audio with chunked transfer, and finally settles quota/cost down to the
 * actual duration (full refund on any failure). Raw audio is never stored.
 */
import { MAX_DRILL_SECONDS, MIN_DRILL_SECONDS } from "@/app/pronunciation-audio";
import { QuotaError, checkDrillQuota, refundDrillQuota, settleDrillAudioMs } from "./quota";
import { refundCost, reserveCost, utcDay } from "./cost-ledger";
import {
  AzureAssessmentError,
  type AzureAssessmentProfile,
  type AzureAssessmentResult,
  STREAMING_WAV_HEADER_16K_MONO,
  callAzurePronunciationAssessment,
  computeAzureMicroCny,
  recordAzureCircuitFailure,
  recordAzureCircuitSuccess,
  resolveAzureAssessmentProfile,
} from "./azure-pronunciation";
import {
  type AssessDb,
  type AssessSourceKind,
  type DrillAssessOutcome,
  GLOBAL_DAILY_CAP_MICRO_CNY,
  gateDrillAccess,
  gateDrillTarget,
  persistDrillSuccess,
} from "./pronunciation-assess";
import {
  type AtomicD1,
  computeSeededTargets,
  scheduleAsyncDrillPersist,
} from "./pronunciation-async-settle";

export const STREAM_SAMPLE_RATE = 16_000;
export const STREAM_BYTES_PER_MS = (STREAM_SAMPLE_RATE * 2) / 1000; // 32 bytes/ms
export const STREAM_MAX_MS = MAX_DRILL_SECONDS * 1000;
export const STREAM_MAX_BYTES = STREAM_MAX_MS * STREAM_BYTES_PER_MS;
/** Max recording + finalize headroom (not the 5 s whole-file timeout). */
export const STREAM_AZURE_TIMEOUT_MS = 20_000;
const SPEECH_WINDOW_BYTES = 100 * STREAM_BYTES_PER_MS; // 100 ms windows
const SPEECH_WINDOW_RMS = 0.01;
const SPEECH_WINDOW_PEAK = 0.02;

export interface StreamDrillInput {
  userId: string;
  sourceKind: AssessSourceKind;
  itemId: string;
  env: Record<string, unknown>;
  pcm: ReadableStream<Uint8Array>;
  startedAt?: number;
  now?: number;
  fetchImpl?: typeof fetch;
  profile?: AzureAssessmentProfile;
  asyncPersist?: {
    ctx: { waitUntil(p: Promise<unknown>): void };
    reviewQueue?: { send(msg: unknown): Promise<unknown> } | null;
  };
}

export type StreamDrillOutcome = DrillAssessOutcome & { timings?: Record<string, number> };

/** True when a 100 ms window of s16le PCM contains audible speech energy. */
export function windowHasSpeech(bytes: Uint8Array, offset: number, length: number): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, length);
  let sumSq = 0;
  let peak = 0;
  const n = Math.floor(length / 2);
  for (let i = 0; i < n; i++) {
    const v = view.getInt16(i * 2, true) / 32768;
    sumSq += v * v;
    const a = Math.abs(v);
    if (a > peak) peak = a;
  }
  return n > 0 && Math.sqrt(sumSq / n) >= SPEECH_WINDOW_RMS && peak >= SPEECH_WINDOW_PEAK;
}

export async function runStreamingDrillAssessment(
  db: AssessDb,
  input: StreamDrillInput,
): Promise<StreamDrillOutcome> {
  const startedAt = input.startedAt ?? Date.now();
  const now = input.now ?? Date.now();
  const d1 = db.$client;
  const ledger = d1 as unknown as Parameters<typeof reserveCost>[0];
  const reader = input.pcm.getReader();
  const cancel = () => reader.cancel().catch(() => {});

  const accessFail = await gateDrillAccess(db, input);
  if (accessFail) {
    cancel();
    return accessFail;
  }
  const target = await gateDrillTarget(db, input, now);
  if (!target.ok) {
    cancel();
    return target.outcome;
  }
  const { resolved, azureConfig } = target;
  const tGates = Date.now();

  // Phase 1: buffer until a speech window is seen (or the stream ends).
  const buffered: Uint8Array[] = [];
  let total = 0;
  let scanned = 0; // bytes already analysed (window-aligned)
  let pending = new Uint8Array(0); // un-analysed tail
  let speech = false;
  let ended = false;
  try {
    while (!speech) {
      const { done, value } = await reader.read();
      if (done) {
        ended = true;
        break;
      }
      if (!value || value.byteLength === 0) continue;
      buffered.push(value);
      total += value.byteLength;
      if (total > STREAM_MAX_BYTES) {
        cancel();
        return {
          ok: false,
          status: 400,
          error: "audio_too_long",
          message: "单条跟读超过 15 秒上限，请精简后重试（本次未扣除配额）。",
        };
      }
      const merged = new Uint8Array(pending.byteLength + value.byteLength);
      merged.set(pending, 0);
      merged.set(value, pending.byteLength);
      let off = 0;
      while (off + SPEECH_WINDOW_BYTES <= merged.byteLength) {
        if (windowHasSpeech(merged, off, SPEECH_WINDOW_BYTES)) {
          speech = true;
          break;
        }
        off += SPEECH_WINDOW_BYTES;
        scanned += SPEECH_WINDOW_BYTES;
      }
      pending = merged.slice(off);
    }
  } catch {
    return { ok: false, status: 400, error: "stream_aborted", message: "录音上传中断，本次未扣除配额。" };
  }
  if (!speech) {
    const ms = Math.floor(total / STREAM_BYTES_PER_MS);
    const tooShort = ms < MIN_DRILL_SECONDS * 1000;
    return {
      ok: false,
      status: 400,
      error: tooShort ? "audio_too_short" : "audio_near_silence",
      message: tooShort
        ? "录音时间太短（不足 0.3 秒），请完整读出后再停止（本次未扣除配额）。"
        : "未检测到清晰人声，请靠近麦克风重试（本次未扣除配额）。",
    };
  }
  const tSpeech = Date.now();

  // Phase 2: pre-reserve quota + cost at the maximum duration.
  try {
    await checkDrillQuota(d1, input.userId, STREAM_MAX_MS, now);
  } catch (error) {
    cancel();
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
    cancel();
    await refundDrillQuota(d1, input.userId, STREAM_MAX_MS, now);
    return {
      ok: false,
      status: 429,
      error: "daily_cost_cap_reached",
      message: "今日账号总模型预算已达上限，已切换为本地回听与语调曲线对比。",
      degradedMode: "self_listen_only",
    };
  }

  // Phase 3: forward header + buffered + live PCM to Azure with chunked transfer.
  let forwarded = 0;
  let clientAborted = false;
  let truncated = false;
  let tUploadEnd = 0;
  const queue = [STREAMING_WAV_HEADER_16K_MONO, ...buffered];
  forwarded = total;
  const azureBody = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const next = queue.shift();
      if (next) {
        controller.enqueue(next);
        return;
      }
      if (ended) {
        tUploadEnd ||= Date.now();
        controller.close();
        return;
      }
      try {
        const { done, value } = await reader.read();
        if (done) {
          ended = true;
          tUploadEnd = Date.now();
          controller.close();
          return;
        }
        if (!value || value.byteLength === 0) return;
        const room = STREAM_MAX_BYTES - forwarded;
        if (value.byteLength > room) {
          truncated = true;
          if (room > 0) controller.enqueue(value.subarray(0, room));
          forwarded += Math.max(0, room);
          ended = true;
          tUploadEnd = Date.now();
          cancel();
          controller.close();
          return;
        }
        forwarded += value.byteLength;
        controller.enqueue(value);
      } catch (error) {
        clientAborted = true;
        controller.error(error);
      }
    },
    cancel() {
      cancel();
    },
  });

  const profile = resolveAzureAssessmentProfile(input.profile, input.env);
  const trace: { ttfbMs?: number; bodyMs?: number } = {};
  const tAzure0 = Date.now();
  let result: AzureAssessmentResult;
  try {
    result = await callAzurePronunciationAssessment(
      azureConfig,
      resolved.referenceText,
      azureBody,
      input.fetchImpl,
      trace,
      STREAM_AZURE_TIMEOUT_MS,
      profile,
    );
    if (!input.asyncPersist) {
      await recordAzureCircuitSuccess(d1, now);
    }
  } catch (error) {
    await refundCost(ledger, input.userId, day, maxCost, now);
    await refundDrillQuota(d1, input.userId, STREAM_MAX_MS, now);
    if (clientAborted) {
      return { ok: false, status: 400, error: "stream_aborted", message: "录音上传中断，本次未扣除配额。" };
    }
    const errCode = error instanceof AzureAssessmentError ? error.code : "azure_unknown_error";
    const retryable = error instanceof AzureAssessmentError ? error.retryable : true;
    if (retryable) await recordAzureCircuitFailure(d1, errCode, now);
    return {
      ok: false,
      status: 503,
      error: errCode,
      message: error instanceof Error ? error.message : "云端发音评测暂时不可用，本次未扣费。",
      degradedMode: "self_listen_only",
    };
  }
  const tAzure1 = Date.now();
  if (!tUploadEnd) tUploadEnd = tAzure1;

  // Phase 4: settle quota/cost to the actual duration, then persist.
  const audioMs = Math.min(STREAM_MAX_MS, Math.round(forwarded / STREAM_BYTES_PER_MS));
  const actualCost = computeAzureMicroCny(audioMs);
  let assessmentId: string;
  let seededTargets: string[];
  let persistAsync = 0;

  if (input.asyncPersist) {
    // Plan A: schedule atomic idempotent persistence + settlement on ctx.waitUntil
    // BEFORE returning the WS frame so D1 latency (~190-230 ms) leaves the critical path.
    assessmentId = crypto.randomUUID();
    seededTargets = computeSeededTargets(result);
    persistAsync = 1;
    scheduleAsyncDrillPersist(
      input.asyncPersist.ctx,
      {
        d1: d1 as unknown as AtomicD1,
        db,
        reviewQueue: input.asyncPersist.reviewQueue ?? null,
        now: () => now,
      },
      {
        assessmentId,
        userId: input.userId,
        utcDay: day,
        sourceKind: input.sourceKind,
        itemId: input.itemId,
        targetKey: resolved.targetKey,
        reservedMs: STREAM_MAX_MS,
        actualAudioMs: audioMs,
        reservedCostMicroCny: maxCost,
        actualCostMicroCny: actualCost,
        createdAt: now,
        result,
      },
    );
  } else {
    await settleDrillAudioMs(d1, input.userId, STREAM_MAX_MS, audioMs, now);
    if (maxCost > actualCost) await refundCost(ledger, input.userId, day, maxCost - actualCost, now);
    const persisted = await persistDrillSuccess(
      db, input, resolved, result, audioMs, actualCost, now,
    );
    assessmentId = persisted.assessmentId;
    seededTargets = persisted.seededTargets;
  }

  const tDone = Date.now();
  return {
    ok: true,
    status: 200,
    assessmentId,
    referenceText: resolved.referenceText,
    targetKey: resolved.targetKey,
    audioMs,
    costMicroCny: actualCost,
    result,
    seededTargets,
    timings: {
      gatesMs: tGates - startedAt,
      speechDetectMs: tSpeech - startedAt,
      uploadEndMs: tUploadEnd - startedAt,
      azureOpenToResponseMs: tAzure1 - tAzure0,
      azureAfterUploadEndMs: tAzure1 - tUploadEnd,
      persistMs: persistAsync ? 0 : tDone - tAzure1,
      persistAsync,
      finalizeAfterUploadEndMs: tDone - tUploadEnd,
      serverTotalMs: tDone - startedAt,
      truncated: truncated ? 1 : 0,
      leadingSilenceMs: Math.round(scanned / STREAM_BYTES_PER_MS),
    },
  };
}
