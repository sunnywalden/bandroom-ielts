// Browser/API route authorization (design rev2 §4.2/§4.6). Only an owner
// session may use the learner-facing routes. Service tokens (coach,
// coach-runner) are confined to /mcp and the grant endpoints.
import * as authModule from "@/app/chatgpt-auth";
import type { ChatGPTUser } from "@/app/chatgpt-auth";
import { env } from "cloudflare:workers";
import type { AuthContext, AuthReason, AuthResolution } from "@/lib/auth-adapter";
import { json } from "@/app/api/shared";

type AuthModuleShape = {
  getAuthContext?: () => Promise<AuthContext>;
  getAuthContextDetailed?: () => Promise<AuthResolution>;
  getChatGPTUser?: () => Promise<ChatGPTUser | null>;
};
// Namespace access keeps the historical test doubles working: some suites mock
// @/app/chatgpt-auth with getChatGPTUser only. The real module always exports
// getAuthContext, so the legacy branch is unreachable in production.
const auth = authModule as unknown as AuthModuleShape;

export async function currentAuthContext(): Promise<AuthContext> {
  return (await currentAuthContextDetailed()).context;
}

/**
 * V3 A2: keep the resolution reason for guards and /api/session. Test doubles
 * that only provide getAuthContext keep the legacy shape (reason undefined),
 * so the pre-V3 uniform 401 behaviour is unchanged for them.
 */
export async function currentAuthContextDetailed(): Promise<AuthResolution> {
  if (typeof auth.getAuthContextDetailed === "function") return auth.getAuthContextDetailed();
  if (typeof auth.getAuthContext === "function") {
    return { context: await auth.getAuthContext(), reason: "ok" };
  }
  const user = typeof auth.getChatGPTUser === "function" ? await auth.getChatGPTUser() : null;
  return {
    context: { user, scope: user ? "owner" : null, identityType: user ? "mock" : null },
    reason: "ok",
  };
}

function authReasonMode(): boolean {
  return (env as { BANDROOM_AUTH_REASON?: string }).BANDROOM_AUTH_REASON?.trim() === "1";
}

/**
 * V3 A2 response mapping. Only `no_assertion` and `jwt_invalid` are 401; the
 * identity failures are 403 with a stable reason code; configuration/JWKS/DB
 * failures are 503. With the flag off this returns the legacy uniform 401.
 */
export function anonymousAuthResponse(context: AuthContext, reason?: AuthReason): Response {
  if (!authReasonMode() || !reason || reason === "ok") {
    return json({ error: "sign_in_required" }, 401);
  }
  switch (reason) {
    case "no_assertion":
    case "jwt_invalid":
      return json({ error: "sign_in_required", reason }, 401);
    case "not_allowed":
    case "pending_approval":
    case "suspended":
    case "identity_conflict":
      return json({ error: reason, reason }, 403);
    case "misconfigured":
    case "jwks_unavailable":
    case "backend_unavailable":
      return json({ error: "auth_unavailable", reason }, 503);
  }
  return json({ error: "sign_in_required" }, 401);
}

function requireAuthOrReason(context: AuthContext, reason?: AuthReason): Response | null {
  if (context.user) return null;
  return anonymousAuthResponse(context, reason);
}

export function readOnlyMode(): boolean {
  return (env as { BANDROOM_READONLY?: string }).BANDROOM_READONLY === "1";
}

export type OwnerScopeResult = { user: ChatGPTUser } | Response;

export function evaluateOwnerScope(
  context: AuthContext,
  options: { write?: boolean } = {},
  reason?: AuthReason,
): OwnerScopeResult {
  const denied = requireAuthOrReason(context, reason);
  if (denied) return denied;
  // Strict owner/admin gate. Cross-tenant and global operations (e.g.
  // /api/migrate) must keep this gate; do NOT widen it to learners.
  if (context.scope !== "owner") return json({ error: "owner_scope_required" }, 403);
  if (options.write && readOnlyMode()) return json({ error: "read_only" }, 403);
  return { user: context.user! };
}

export async function requireOwnerScope(
  options: { write?: boolean } = {},
): Promise<OwnerScopeResult> {
  const resolution = await currentAuthContextDetailed();
  return evaluateOwnerScope(resolution.context, options, resolution.reason);
}

// Distinct tenant guard (rev2 §3.1): authorises any ACTIVE tenant (owner or
// learner) to act on its OWN userId. It deliberately does not grant cross-tenant
// or global access — entity-level ownership is enforced because every caller
// scopes its queries/objects to context.user.userId (see app/api/state,
// audio, coach, backup, takeover). Do NOT use this for admin/global operations;
// those keep requireOwnerScope. Never let a request-supplied userId reach a query.
export function evaluateUserScope(
  context: AuthContext,
  options: { write?: boolean } = {},
  reason?: AuthReason,
): OwnerScopeResult {
  const denied = requireAuthOrReason(context, reason);
  if (denied) return denied;
  // MT-2: admin also owns its own learner data (own userId). breakglass is
  // read-only and target-bound — it must NOT pass the generic user guard for
  // writes; use evaluateBreakglassScope for read-only target access.
  if (context.scope !== "owner" && context.scope !== "learner" && context.scope !== "admin") {
    return json({ error: "owner_scope_required" }, 403);
  }
  if (options.write && readOnlyMode()) return json({ error: "read_only" }, 403);
  return { user: context.user! };
}

export async function requireUserScope(
  options: { write?: boolean } = {},
): Promise<OwnerScopeResult> {
  const resolution = await currentAuthContextDetailed();
  return evaluateUserScope(resolution.context, options, resolution.reason);
}

// MT-2 (S10.1): admin management gate. Only owner or admin may reach the
// /api/admin/* aggregate routes. Admin is content-blind by default; cross-tenant
// content requires an explicit break-glass grant (evaluateBreakglassScope).
export function evaluateAdminScope(
  context: AuthContext,
  options: { write?: boolean } = {},
  reason?: AuthReason,
): OwnerScopeResult {
  const denied = requireAuthOrReason(context, reason);
  if (denied) return denied;
  if (context.scope !== "owner" && context.scope !== "admin") {
    return json({ error: "admin_scope_required" }, 403);
  }
  // Security review: admin writes must honour read-only mirror mode, parity
  // with evaluateUserScope. Mutating admin routes pass {write:true}.
  if (options.write && readOnlyMode()) return json({ error: "read_only" }, 403);
  return { user: context.user! };
}

export async function requireAdminScope(
  options: { write?: boolean } = {},
): Promise<OwnerScopeResult> {
  const resolution = await currentAuthContextDetailed();
  return evaluateAdminScope(resolution.context, options, resolution.reason);
}

// MT-2 (S10.1): break-glass is a distinct READ-ONLY, target-bound scope. It is
// rejected on every write/global route. The grant {targetUid, ops, exp, reason}
// is validated per request and audited synchronously before content returns.
// This function only authorises the scope shape; the grant check + audit live
// in lib/breakglass.ts and are enforced by the admin read route.
export function evaluateBreakglassScope(
  context: AuthContext,
  options: { write?: boolean } = {},
  reason?: AuthReason,
): OwnerScopeResult {
  const denied = requireAuthOrReason(context, reason);
  if (denied) return denied;
  if (context.scope !== "breakglass") return json({ error: "breakglass_scope_required" }, 403);
  if (options.write) return json({ error: "breakglass_read_only" }, 403);
  if (readOnlyMode()) return json({ error: "read_only" }, 403);
  return { user: context.user! };
}

// Grant routes must be reached on the configured canonical origin. A request
// routed by Host: *.workers.dev (or any other host) is refused even with a
// valid HMAC grant.
export function isCanonicalOrigin(request: Request): boolean {
  const configured = (env as { BANDROOM_PUBLIC_ORIGIN?: string }).BANDROOM_PUBLIC_ORIGIN?.trim();
  if (!configured) return false;
  let expected: URL;
  try {
    expected = new URL(configured);
  } catch {
    return false;
  }
  if (expected.protocol !== "https:" && expected.protocol !== "http:") return false;
  let actual: URL;
  try {
    actual = new URL(request.url);
  } catch {
    return false;
  }
  if (actual.protocol !== expected.protocol) return false;
  const host = (request.headers.get("host") ?? actual.host).toLowerCase();
  if (host !== expected.host.toLowerCase() || actual.host.toLowerCase() !== expected.host.toLowerCase()) {
    return false;
  }
  let hostname: string;
  try {
    hostname = new URL(`${expected.protocol}//${host}`).hostname.toLowerCase();
  } catch {
    return false;
  }
  return hostname !== "workers.dev" && !hostname.endsWith(".workers.dev");
}