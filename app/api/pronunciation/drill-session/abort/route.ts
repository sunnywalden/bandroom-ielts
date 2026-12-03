import { getTenantDb } from "@/db";
import { requireUserScope } from "@/lib/route-guard";
import { type DirectAbortReason, abortDirectDrillSession } from "@/lib/pronunciation-direct";
import { crossOrigin, json } from "../../../shared";

export const dynamic = "force-dynamic";

const ALLOWED_REASONS = new Set<DirectAbortReason>([
  "azure_timeout",
  "azure_network_error",
  "azure_service_error",
  "azure_no_match",
  "user_cancelled",
  "sdk_load_failed",
]);

/**
 * Phase C1 (R3/R6): Idempotently aborts a reserved direct SDK session and
 * refunds the 15s reservation on the locked utc_day; records Azure circuit
 * breaker failure on retryable upstream errors.
 */
export async function POST(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireUserScope({ write: true });
  if (auth instanceof Response) return auth;
  const userId = auth.user.userId;

  if (request.headers.get("X-Bandroom-Account") !== userId) {
    return json({ error: "refresh_account" }, 428);
  }

  let body: { sessionId?: string; reason?: string };
  try {
    body = (await request.json()) as { sessionId?: string; reason?: string };
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  if (!sessionId) {
    return json({ error: "invalid_session_id" }, 400);
  }
  const reason = body.reason && ALLOWED_REASONS.has(body.reason as DirectAbortReason)
    ? (body.reason as DirectAbortReason)
    : "user_cancelled";

  const db = getTenantDb(userId);
  const outcome = await abortDirectDrillSession(
    db as unknown as Parameters<typeof abortDirectDrillSession>[0],
    { userId, sessionId, reason },
  );

  if (!outcome.ok) {
    return json({ error: outcome.error, message: outcome.message }, outcome.status);
  }

  return json({
    account: userId,
    sessionId: outcome.sessionId,
    refunded: outcome.refunded,
  });
}
