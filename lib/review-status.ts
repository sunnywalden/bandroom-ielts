// V3 C1: read-only review executor status. Tells the learner whether reviews
// are being processed, how many of their tasks are queued, and whether the
// local runner heartbeat is fresh — without claiming any task or writing state.
import { and, count, eq, inArray } from "drizzle-orm";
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
  queued: number;
  running: number;
  etaSeconds: number | null;
};

/**
 * ETA is deliberately coarse and honest: one queued text task ≈ 45 s, one
 * queued speaking task ≈ 75 s; a running task is treated as half remaining.
 * Offline (and no cloud executor) yields null, never a fabricated countdown.
 */
export function estimateEtaSeconds(input: {
  queuedText: number; queuedSpeaking: number; running: number; online: boolean;
}): number | null {
  if (!input.online) return null;
  const seconds = input.queuedText * 45 + input.queuedSpeaking * 75 + input.running * 30;
  return Math.max(0, Math.round(seconds));
}

export async function getReviewStatus(userId: string, now = Date.now()): Promise<ReviewStatus> {
  const db = getTenantDb(userId);
  const [queuedRows, runningRows] = await Promise.all([
    db.select({ kind: reviewTasks.kind, count: count() }).from(reviewTasks)
      .where(and(eq(reviewTasks.userId, userId), inArray(reviewTasks.state, ["queued", "retry_wait"])))
      .groupBy(reviewTasks.kind).all(),
    db.select({ count: count() }).from(reviewTasks)
      .where(and(eq(reviewTasks.userId, userId), eq(reviewTasks.state, "running"))).all(),
  ]);
  let queuedText = 0;
  let queuedSpeaking = 0;
  for (const row of queuedRows) {
    if (row.kind === "speaking") queuedSpeaking += Number(row.count);
    else queuedText += Number(row.count);
  }
  const queued = queuedText + queuedSpeaking;
  const running = Number(runningRows[0]?.count ?? 0);
  const executor = executorMode();
  const online = executor === "cloud" || executor === "hybrid" ? true
    : executor === "none" ? false
      : heartbeatOnline(await readServiceHeartbeat(reviewTaskDb()), now);
  return {
    executor,
    online,
    queued,
    running,
    etaSeconds: estimateEtaSeconds({ queuedText, queuedSpeaking, running, online }),
  };
}
