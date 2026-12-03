// V3 C1: read-only review executor status. Tells the learner whether reviews
// are being processed, how many of their tasks are queued, and whether the
// local runner heartbeat is fresh — without claiming any task or writing state.
import { and, count, eq, inArray, min } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getTenantDb } from "@/db";
import { reviewTasks } from "@/db/schema";
import { readServiceHeartbeat, reviewTaskDb } from "./review-tasks";

export type ExecutorMode = "local" | "cloud" | "hybrid" | "none";

export type ServiceHeartbeat = {
  startedAt: number | null;
  lastSuccessAt: number | null;
  nextExpectedAt: number | null;
  status: string;
};

/** A heartbeat is stale after this long past its promised next run. */
export const HEARTBEAT_GRACE_MS = 15 * 60_000;

export function executorMode(): ExecutorMode {
  const value = (env as { BANDROOM_EXECUTOR?: string }).BANDROOM_EXECUTOR?.trim();
  if (value === "cloud") return "cloud";
  if (value === "hybrid") return "hybrid";
  if (value === "none") return "none";
  return "local";
}

/** Freshness check for the optional local runner heartbeat. */
export function heartbeatOnline(heartbeat: ServiceHeartbeat | null, now = Date.now()): boolean {
  if (!heartbeat) return false;
  if (heartbeat.status === "stopped" || heartbeat.status === "failed") return false;
  if (heartbeat.nextExpectedAt != null) return now <= Number(heartbeat.nextExpectedAt) + HEARTBEAT_GRACE_MS;
  const last = heartbeat.lastSuccessAt ?? heartbeat.startedAt;
  return last != null && now - Number(last) <= HEARTBEAT_GRACE_MS;
}

export type ReviewStatus = {
  executor: ExecutorMode;
  online: boolean;
  /** The model provider rejected calls for non-payment (DashScope Arrearage). */
  providerArrears: boolean;
  queued: number;
  /** Queued tasks that are in a retry backoff (next_at in the future). */
  retrying: number;
  running: number;
  etaSeconds: number | null;
};

/** A provider arrears flag is shown while it is recent, even though the
 * executor heartbeat is still fresh. Ten minutes matches the recovery window
 * operators use; a successful model call clears the flag immediately. */
export const PROVIDER_ARREARS_WINDOW_MS = 10 * 60_000;

export async function readProviderArrears(now = Date.now()): Promise<boolean> {
  try {
    const row = await reviewTaskDb()
      .prepare("SELECT last_error AS lastError, updated_at AS updatedAt FROM executor_circuit_state WHERE name='dashscope'")
      .first<{ lastError: string | null; updatedAt: number }>();
    return Boolean(row?.lastError === "model_provider_arrears" && now - Number(row.updatedAt) <= PROVIDER_ARREARS_WINDOW_MS);
  } catch { return false; }
}

/**
 * ETA is deliberately coarse and honest: one queued text task ≈ 45 s, one
 * queued speaking task ≈ 75 s; a running task is treated as half remaining.
 * A retry backoff is added because the learner may otherwise see "2 minutes"
 * while the task is actually parked for five. Offline (and no cloud executor)
 * yields null, never a fabricated countdown.
 */
export function estimateEtaSeconds(input: {
  queuedText: number; queuedSpeaking: number; running: number; online: boolean;
  retryDelaySeconds?: number;
}): number | null {
  if (!input.online) return null;
  const delay = Math.max(0, Number(input.retryDelaySeconds ?? 0));
  const seconds = input.queuedText * 45 + input.queuedSpeaking * 75 + input.running * 30 + delay;
  return Math.max(0, Math.round(seconds));
}

export async function getReviewStatus(userId: string, now = Date.now()): Promise<ReviewStatus> {
  const db = getTenantDb(userId);
  const [queuedRows, runningRows, retryRows] = await Promise.all([
    db.select({ kind: reviewTasks.kind, count: count() }).from(reviewTasks)
      .where(and(eq(reviewTasks.userId, userId), inArray(reviewTasks.state, ["queued", "retry_wait"])))
      .groupBy(reviewTasks.kind).all(),
    db.select({ count: count() }).from(reviewTasks)
      .where(and(eq(reviewTasks.userId, userId), eq(reviewTasks.state, "running"))).all(),
    db.select({ count: count(), nextAt: min(reviewTasks.nextAt) }).from(reviewTasks)
      .where(and(eq(reviewTasks.userId, userId), eq(reviewTasks.state, "retry_wait"))).all(),
  ]);
  let queuedText = 0;
  let queuedSpeaking = 0;
  for (const row of queuedRows) {
    if (row.kind === "speaking") queuedSpeaking += Number(row.count);
    else queuedText += Number(row.count);
  }
  const queued = queuedText + queuedSpeaking;
  const running = Number(runningRows[0]?.count ?? 0);
  const retrying = Number(retryRows[0]?.count ?? 0);
  const earliestRetry = retryRows[0]?.nextAt == null ? null : Number(retryRows[0].nextAt);
  const retryDelaySeconds = earliestRetry === null ? 0 : Math.max(0, Math.ceil((earliestRetry - now) / 1000));
  const executor = executorMode();
  const online = executor === "cloud" || executor === "hybrid" ? true
    : executor === "none" ? false
      : heartbeatOnline(await readServiceHeartbeat(reviewTaskDb()), now);
  const providerArrears = await readProviderArrears(now);
  return {
    executor,
    online,
    providerArrears,
    queued,
    retrying,
    running,
    etaSeconds: estimateEtaSeconds({ queuedText, queuedSpeaking, running, online, retryDelaySeconds }),
  };
}
