// V2 workplace track — track gate (thin wrapper over the shared entitlement
// infrastructure). The workplace track is a feature in userEntitlements; the
// owner is entitled by deployment posture, everyone else default-deny until an
// explicit grant. Fail-closed. Used by both the API (requireWorkplace) and the
// UI (hasWorkplace) so the gate is enforced in two layers.
import { getTenantDb } from "@/db";
import { hasEntitlement } from "@/lib/entitlement";

export const WORKPLACE_FEATURE = "workplace" as const;

export async function hasWorkplace(userId: string): Promise<boolean> {
  if (!userId) return false;
  return hasEntitlement(getTenantDb(userId), userId, WORKPLACE_FEATURE);
}

/** Returns a 403 Response when the tenant lacks the workplace entitlement,
 *  else null. Mirrors the consentGate pattern used by /api/state. */
export async function requireWorkplace(userId: string): Promise<Response | null> {
  if (await hasWorkplace(userId)) return null;
  return new Response(JSON.stringify({ error: "workplace_not_entitled" }), {
    status: 403,
    headers: { "Content-Type": "application/json" },
  });
}
