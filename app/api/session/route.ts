import { getTenantDb } from "@/db";
import { getAuthContextDetailed } from "@/lib/auth-adapter";
import { maskEmail } from "@/lib/admin";
import { consentStatus } from "@/lib/consent";
import { hasEntitlement } from "@/lib/entitlement";
import { json } from "../shared";

export const dynamic = "force-dynamic";

export type SessionState =
  | "ok"
  | "login_required"
  | "not_allowed"
  | "pending_approval"
  | "suspended"
  | "identity_conflict"
  | "service_unavailable";

function stateFor(reason: string): SessionState {
  switch (reason) {
    case "ok": return "ok";
    case "not_allowed": return "not_allowed";
    case "pending_approval": return "pending_approval";
    case "suspended": return "suspended";
    case "identity_conflict": return "identity_conflict";
    case "misconfigured":
    case "jwks_unavailable":
    case "backend_unavailable": return "service_unavailable";
    default: return "login_required";
  }
}

/**
 * V3 A4: the AuthGate data source.
 *
 * Unauthenticated/denied responses carry only `state` + `reason`; never
 * directory counts, entitlements or an email. Authenticated responses add the
 * masked email, role, entitlements, consent snapshot and JWT expiry so the
 * learner shell can warn before the session expires. `json()` already sets
 * `Cache-Control: private, no-store`.
 */
export async function GET() {
  const resolution = await getAuthContextDetailed();
  const state = stateFor(resolution.reason);
  if (state !== "ok" || !resolution.context.user) {
    return json({ state, reason: resolution.reason });
  }
  const user = resolution.context.user;
  const scope = resolution.context.scope;
  const role = scope === "owner" || scope === "admin" ? "admin" : "learner";
  try {
    const db = getTenantDb(user.userId);
    const [workplace, detectorSelfListen, contrastTts, consent] = await Promise.all([
      hasEntitlement(db, user.userId, "workplace"),
      hasEntitlement(db, user.userId, "detector_self_listen"),
      hasEntitlement(db, user.userId, "contrast_tts"),
      consentStatus(db, user.userId),
    ]);
    return json({
      state,
      reason: "ok",
      user: { emailMasked: maskEmail(user.email), role },
      entitlements: { workplace, detectorSelfListen, contrastTts },
      consent,
      expiresAt: resolution.expiresAt ?? null,
    });
  } catch {
    return json({ state: "service_unavailable", reason: "backend_unavailable" });
  }
}
