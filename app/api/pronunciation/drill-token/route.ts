import { env } from "cloudflare:workers";
import { getTenantDb } from "@/db";
import { requireUserScope } from "@/lib/route-guard";
import type { AssessSourceKind } from "@/lib/pronunciation-assess";
import { issueDrillToken } from "@/lib/pronunciation-direct";
import { crossOrigin, json } from "../../shared";

export const dynamic = "force-dynamic";

const ALLOWED_SOURCE_KINDS = new Set<AssessSourceKind>(["catalog", "diagnostic", "drill"]);

/**
 * Phase C0/C1: Issues a short-lived Azure Speech STS Authorization Token (7-min
 * Worker cache / 10-min Azure TTL) after enforcing entitlement + incremental
 * consent + circuit breaker + isolated 20/min token rate limit.
 */
export async function POST(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireUserScope({ write: true });
  if (auth instanceof Response) return auth;
  const userId = auth.user.userId;

  if (request.headers.get("X-Bandroom-Account") !== userId) {
    return json({ error: "refresh_account" }, 428);
  }

  let body: { sourceKind?: string; itemId?: string } = {};
  try {
    const text = await request.text();
    if (text.trim()) body = JSON.parse(text) as { sourceKind?: string; itemId?: string };
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const sourceKind = body.sourceKind && ALLOWED_SOURCE_KINDS.has(body.sourceKind as AssessSourceKind)
    ? (body.sourceKind as AssessSourceKind)
    : undefined;
  const itemId = typeof body.itemId === "string" ? body.itemId.trim().slice(0, 96) : undefined;

  const db = getTenantDb(userId);
  const outcome = await issueDrillToken(
    db as unknown as Parameters<typeof issueDrillToken>[0],
    {
      userId,
      env: env as unknown as Record<string, unknown>,
      ...(sourceKind && itemId ? { sourceKind, itemId } : {}),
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
    token: outcome.token,
    region: outcome.region,
    expiresAt: outcome.expiresAt,
    locale: outcome.locale,
    cached: outcome.cached,
    ...(outcome.referenceText ? { referenceText: outcome.referenceText, targetKey: outcome.targetKey } : {}),
  });
}
