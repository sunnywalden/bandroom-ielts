import { env } from "cloudflare:workers";
import { getTenantDb } from "@/db";
import { requireUserScope } from "@/lib/route-guard";
import type { AssessSourceKind } from "@/lib/pronunciation-assess";
import { reserveDirectDrillSession } from "@/lib/pronunciation-direct";
import { crossOrigin, json } from "../../../shared";

export const dynamic = "force-dynamic";

const ALLOWED_SOURCE_KINDS = new Set<AssessSourceKind>(["catalog", "diagnostic", "drill"]);

/**
 * Phase C1 (R1): Reserves 15s quota + cost and opens a `drill_sessions` row
 * strictly AFTER local VAD detects speech and BEFORE any audio reaches Azure.
 */
export async function POST(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireUserScope({ write: true });
  if (auth instanceof Response) return auth;
  const userId = auth.user.userId;

  if (request.headers.get("X-Bandroom-Account") !== userId) {
    return json({ error: "refresh_account" }, 428);
  }

  let body: { sourceKind?: string; itemId?: string };
  try {
    body = (await request.json()) as { sourceKind?: string; itemId?: string };
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const sourceKind = body.sourceKind as AssessSourceKind | undefined;
  const itemId = typeof body.itemId === "string" ? body.itemId.trim() : "";
  if (!sourceKind || !ALLOWED_SOURCE_KINDS.has(sourceKind) || !itemId || itemId.length > 96) {
    return json({ error: "invalid_assessment_target", message: "缺少有效的练习句目参数。" }, 400);
  }

  const db = getTenantDb(userId);
  const outcome = await reserveDirectDrillSession(
    db as unknown as Parameters<typeof reserveDirectDrillSession>[0],
    {
      userId,
      sourceKind,
      itemId,
      env: env as unknown as Record<string, unknown>,
    },
  );

  if (!outcome.ok) {
    const res = json(
      {
        error: outcome.error,
        message: outcome.message,
        ...(outcome.degradedMode ? { degradedMode: outcome.degradedMode } : {}),
        ...(outcome.consentDisclosure ? { consentDisclosure: outcome.consentDisclosure } : {}),
        ...(outcome.retryAfter ? { retryAfter: outcome.retryAfter } : {}),
      },
      outcome.status,
    );
    if (outcome.retryAfter) res.headers.set("Retry-After", String(outcome.retryAfter));
    return res;
  }

  return json({
    account: userId,
    sessionId: outcome.sessionId,
    referenceText: outcome.referenceText,
    targetKey: outcome.targetKey,
    reservedMs: outcome.reservedMs,
    utcDay: outcome.utcDay,
  });
}
