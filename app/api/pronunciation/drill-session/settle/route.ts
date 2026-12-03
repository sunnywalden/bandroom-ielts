import { env } from "cloudflare:workers";
import { getTenantDb } from "@/db";
import { requireUserScope } from "@/lib/route-guard";
import { settleDirectDrillSession } from "@/lib/pronunciation-direct";
import { crossOrigin, json } from "../../../shared";

export const dynamic = "force-dynamic";

/**
 * Phase C1: Asynchronously settles a direct SDK session using Plan A's atomic
 * idempotent D1 persistence + REVIEW_QUEUE fallback.
 */
export async function POST(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireUserScope({ write: true });
  if (auth instanceof Response) return auth;
  const userId = auth.user.userId;

  if (request.headers.get("X-Bandroom-Account") !== userId) {
    return json({ error: "refresh_account" }, 428);
  }

  let body: {
    sessionId?: string;
    audioMs?: number;
    rawAzureResult?: Record<string, unknown>;
    azureRequestId?: string | null;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  if (!sessionId || !body.rawAzureResult || typeof body.rawAzureResult !== "object") {
    return json({ error: "invalid_settle_payload", message: "缺少有效的会话或评测结果。" }, 400);
  }

  const db = getTenantDb(userId);
  const outcome = await settleDirectDrillSession(
    db as unknown as Parameters<typeof settleDirectDrillSession>[0],
    {
      userId,
      sessionId,
      audioMs: Number(body.audioMs ?? 0),
      rawAzureResult: body.rawAzureResult,
      azureRequestId: typeof body.azureRequestId === "string" ? body.azureRequestId.slice(0, 128) : null,
    },
  );

  if (!outcome.ok) {
    return json({ error: outcome.error, message: outcome.message }, outcome.status);
  }

  return json({
    account: userId,
    assessmentId: outcome.assessmentId,
    alreadySettled: outcome.alreadySettled,
    audioMs: outcome.audioMs,
    costMicroCny: outcome.costMicroCny,
    result: outcome.result,
    seededTargets: outcome.seededTargets,
    reviewQueueBound: Boolean((env as unknown as Record<string, unknown>).REVIEW_QUEUE),
  });
}
