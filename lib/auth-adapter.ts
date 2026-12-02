// Self-hosted identity adapter (design rev2 §4.2). Cloudflare Access asserts
// identity with a signed JWT; the portable sites dev server keeps its loopback
// mock. Unknown or missing scopes are anonymous, never owner (fail-closed).
import { env as cloudflareEnv } from "cloudflare:workers";
import { headers } from "next/headers";
import { resolveTenantDetailed, splitList, type TenantDb } from "./tenant-identity";
import { bearerToken, resolvePatFromBinding, TOKEN_PREFIX } from "./pat";

export type AuthScope = "owner" | "learner" | "admin" | "breakglass" | "coach" | "coach-runner";
export type AuthUser = { userId: string; displayName: string; email: string; fullName: string | null };
export type AuthContext = {
  user: AuthUser | null;
  scope: AuthScope | null;
  identityType: "mock" | "access-jwt" | "pat" | null;
};

/**
 * V3 A2: why identity resolution ended where it did. `ok` is the only success
 * value; every other value is visible to the owning browser through the session
 * API and to route guards (see lib/route-guard.ts). The detailed reason is
 * internal; the public API maps it to stable HTTP status codes.
 */
export type AuthReason =
  | "ok"
  | "no_assertion"
  | "jwt_invalid"
  | "jwks_unavailable"
  | "misconfigured"
  | "not_allowed"
  | "pending_approval"
  | "suspended"
  | "identity_conflict"
  | "backend_unavailable";

export type AuthResolution = {
  context: AuthContext;
  reason: AuthReason;
  /** JWT exp in milliseconds when the identity came from an Access JWT. */
  expiresAt?: number;
  /** Internal only: never returned by the session API or logs unless peppered. */
  emailNormalized?: string;
};
export type AuthEnv = {
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_APP_AUD?: string;
  BANDROOM_OWNER_EMAIL?: string;
  BANDROOM_OWNER_USER_ID?: string;
  BANDROOM_RUNNER_CLIENT_ID?: string;
  BANDROOM_COACH_CLIENT_ID?: string;
  // Multi-tenant (rev2 §3.1). DB is the D1 binding; domains gate provisioning;
  // admin emails resolve to active admin tenants. Absent DB → non-owner
  // identities fail closed (anonymous), preserving single-owner behaviour.
  DB?: unknown;
  BANDROOM_ALLOWED_EMAIL_DOMAINS?: string;
  BANDROOM_ADMIN_EMAILS?: string;
  // MT-5 (S2.1): the loopback mock identity is DISABLED unless this deploy-time
  // flag is explicitly "1". Production configs never set it, so the mock path is
  // excluded by configuration rather than relying solely on NODE_ENV/Host (which
  // are not reliable in Workers). Defense-in-depth on top of the loopback check.
  BANDROOM_MOCK_AUTH?: string;
  // V3 A2/A3 rollout flags. Both default OFF; a deploy can dark-launch the code
  // and turn behaviour on only after A1 triage and a successful seed.
  BANDROOM_AUTH_REASON?: string;
  BANDROOM_ALLOWLIST_PROVISION?: string;
  // V3 A2 logging: only a peppered HMAC prefix of the email is ever logged.
  BANDROOM_LOG_PEPPER?: string;
};
export type ResolveAuthOptions = {
  now?: number;
  fetcher?: typeof fetch;
  production?: boolean;
};

type HeadersLike = { get(name: string): string | null };
type AccessClaims = {
  iss?: unknown; aud?: unknown; exp?: unknown; nbf?: unknown;
  email?: unknown; common_name?: unknown; sub?: unknown;
};
type JwksSnapshot = Map<string, JsonWebKey>;

const ACCESS_JWT_HEADER = "cf-access-jwt-assertion";
const USER_ID_HEADER = "oai-authenticated-user-id";
const USER_EMAIL_HEADER = "oai-authenticated-user-email";
const USER_FULL_NAME_HEADER = "oai-authenticated-user-full-name";
const USER_FULL_NAME_ENCODING_HEADER = "oai-authenticated-user-full-name-encoding";
const PERCENT_ENCODED_UTF8 = "percent-encoded-utf-8";

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const JWKS_TTL_MS = 60 * 60_000;
const jwksCache = new Map<string, { keys: JwksSnapshot; at: number }>();
const keyCache = new Map<string, Promise<CryptoKey>>();

function anonymous(): AuthContext {
  return { user: null, scope: null, identityType: null };
}

function productionBuild(): boolean {
  try {
    return typeof process !== "undefined" && process.env?.NODE_ENV === "production";
  } catch {
    return false;
  }
}

function loopbackHost(host: string | null): boolean {
  if (!host) return false;
  try {
    const hostname = new URL(`http://${host}`).hostname.replace(/^\[|\]$/g, "").toLowerCase();
    return hostname === "localhost" || hostname === "127.0.0.1"
      || hostname === "::1" || hostname === "::ffff:127.0.0.1";
  } catch {
    return false;
  }
}

function safeDecodeURIComponent(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

// Portable sites mock: the vite plugin injects oai-authenticated-* headers on
// loopback only. They are never trusted for a hosted/production request.
// MT-5 (S2.1): additionally requires the explicit deploy-time BANDROOM_MOCK_AUTH=1
// flag. Production omits the flag, so even a spoofed Host: localhost cannot mint
// a mock owner identity. The flag is a configuration exclusion, not a runtime guess.
function mockContext(requestHeaders: HeadersLike, production: boolean, mockAuthFlag?: string): AuthContext | null {
  if (mockAuthFlag !== "1") return null;
  if (production || !loopbackHost(requestHeaders.get("host"))) return null;
  const userId = requestHeaders.get(USER_ID_HEADER);
  const email = requestHeaders.get(USER_EMAIL_HEADER);
  if (!userId || !email) return null;
  const encodedFullName = requestHeaders.get(USER_FULL_NAME_HEADER);
  const fullName = encodedFullName
    && requestHeaders.get(USER_FULL_NAME_ENCODING_HEADER) === PERCENT_ENCODED_UTF8
    ? safeDecodeURIComponent(encodedFullName) : null;
  return {
    user: { userId, displayName: fullName ?? email, email, fullName },
    scope: "owner",
    identityType: "mock",
  };
}

function issuerFor(teamDomain: string): string | null {
  let value = teamDomain.trim();
  if (/^https:\/\//i.test(value)) value = value.slice(8);
  else if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return null;
  value = value.split(/[/?#]/)[0].trim();
  if (!value || !/^[A-Za-z0-9.-]+$/.test(value)) return null;
  return value.includes(".") ? `https://${value}` : `https://${value}.cloudflareaccess.com`;
}

function base64UrlBytes(value: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) throw new Error("invalid_base64url");
  const padded = value.replace(/-/g, "+").replace(/_/g, "/")
    + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function jsonPart<T>(value: string): T {
  return JSON.parse(decoder.decode(base64UrlBytes(value))) as T;
}

async function fetchJwks(issuer: string, fetcher: typeof fetch, refresh: boolean): Promise<JwksSnapshot> {
  if (!refresh) {
    const cached = jwksCache.get(issuer);
    if (cached && Date.now() - cached.at < JWKS_TTL_MS) return cached.keys;
  }
  const response = await fetcher(`${issuer}/cdn-cgi/access/certs`, {
    headers: { accept: "application/json" },
  });
  if (!response.ok) throw new Error("jwks_unavailable");
  const body = await response.json() as { keys?: unknown };
  const keys: JwksSnapshot = new Map();
  if (Array.isArray(body.keys)) {
    for (const item of body.keys) {
      if (!item || typeof item !== "object") continue;
      const jwk = item as JsonWebKey & { kid?: unknown; use?: unknown };
      if (typeof jwk.kid !== "string" || jwk.kty !== "RSA") continue;
      if (jwk.use !== undefined && jwk.use !== "sig") continue;
      keys.set(jwk.kid, jwk);
    }
  }
  jwksCache.set(issuer, { keys, at: Date.now() });
  return keys;
}

function audienceMatches(value: unknown, configured: string): boolean {
  const expected = configured.split(",").map(entry => entry.trim()).filter(Boolean);
  if (typeof value === "string") return expected.includes(value);
  if (Array.isArray(value)) return value.some(entry => typeof entry === "string" && expected.includes(entry));
  return false;
}

function serviceUser(userId: string, name: string): AuthUser {
  return { userId, displayName: name, email: "", fullName: null };
}

type IdentityResolution = {
  scope: AuthScope;
  user: AuthUser;
  reason: AuthReason;
  emailNormalized?: string;
};

// Identity resolution (rev2 §3.1). Service tokens and the env owner keep the
// existing single-owner behaviour during expansion; any other verified human
// identity is resolved/provisioned from the `users` table. Only an `active`
// tenant yields the learner scope; pending/suspended/revoked → a specific
// reason. DB failures propagate as backend_unavailable — fail-closed, and the
// env owner path does not depend on D1.
async function resolveIdentity(
  claims: AccessClaims,
  authEnv: AuthEnv,
): Promise<IdentityResolution> {
  const userId = authEnv.BANDROOM_OWNER_USER_ID?.trim();
  const commonName = typeof claims.common_name === "string" ? claims.common_name.trim() : "";
  const runner = authEnv.BANDROOM_RUNNER_CLIENT_ID?.trim();
  const coach = authEnv.BANDROOM_COACH_CLIENT_ID?.trim();
  if (runner && commonName === runner) {
    return userId
      ? { scope: "coach-runner", user: serviceUser(userId, commonName), reason: "ok" }
      : { scope: "coach-runner", user: serviceUser("", commonName), reason: "misconfigured", emailNormalized: undefined };
  }
  if (coach && commonName === coach) {
    return userId
      ? { scope: "coach", user: serviceUser(userId, commonName), reason: "ok" }
      : { scope: "coach", user: serviceUser("", commonName), reason: "misconfigured", emailNormalized: undefined };
  }
  const email = typeof claims.email === "string" ? claims.email.trim() : "";
  if (!email) {
    return { scope: "learner", user: serviceUser("", ""), reason: "jwt_invalid" };
  }
  const normalized = email.toLowerCase();
  const ownerEmail = authEnv.BANDROOM_OWNER_EMAIL?.trim();
  if (ownerEmail && normalized === ownerEmail.toLowerCase()) {
    if (!userId) {
      return { scope: "owner", user: serviceUser("", email), reason: "misconfigured", emailNormalized: normalized };
    }
    // H14: seed the owner's users row so the future lease validator (which
    // checks users.status/revocation_epoch) does not break the owner queue.
    // Best-effort: if DB is unavailable the env owner path still works.
    const db = (authEnv.DB ?? null) as TenantDb | null;
    if (db) {
      try {
        const now = Date.now();
        // F10: backfill owner consent so the MT-3 consent gate does not lock out
        // the operator. COALESCE preserves an existing grant/withdrawal — we never
        // overwrite a deliberate withdrawal on re-login.
        const consentVersion = (authEnv as { BANDROOM_CONSENT_VERSION?: string }).BANDROOM_CONSENT_VERSION?.trim()
          || "voice-processing-v1";
        await db.prepare(
          "INSERT INTO users (user_id, idp_iss, idp_sub, email_normalized, role, status, consent_version, consent_at, created_at, updated_at) " +
          "VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET status='active', " +
          "consent_version=COALESCE(users.consent_version, excluded.consent_version), " +
          "consent_at=COALESCE(users.consent_at, excluded.consent_at), updated_at=?",
        ).bind(userId, String(claims.iss ?? "env-owner"), String(claims.sub ?? userId),
          email.toLowerCase(), "admin", "active", consentVersion, now, now, now, now).run();
      } catch { /* best-effort seed; env owner auth does not depend on it */ }
    }
    return { scope: "owner", user: { userId, displayName: email, email, fullName: null }, reason: "ok", emailNormalized: normalized };
  }
  const iss = String(claims.iss ?? "").trim();
  const sub = String(claims.sub ?? "").trim();
  if (!iss || !sub) {
    return { scope: "learner", user: serviceUser("", email), reason: "jwt_invalid", emailNormalized: normalized };
  }
  const resolved = await resolveTenantDetailed(
    (authEnv.DB ?? null) as TenantDb | null,
    { idpIss: iss, idpSub: sub, email },
    {
      allowedDomains: splitList(authEnv.BANDROOM_ALLOWED_EMAIL_DOMAINS),
      adminEmails: splitList(authEnv.BANDROOM_ADMIN_EMAILS),
      allowlist: {
        enabled: authEnv.BANDROOM_ALLOWLIST_PROVISION?.trim() === "1",
        actor: "system",
      },
    },
    Date.now(),
  );
  if (resolved.reason !== "ok" || !resolved.tenant || resolved.tenant.status !== "active") {
    return {
      scope: "learner",
      user: serviceUser("", email),
      reason: resolved.reason,
      emailNormalized: normalized,
    };
  }
  // MT-2 (H18): admin role resolves to the admin scope (aggregate-only management),
  // not learner. Admins still own their own learner data via requireUserScope.
  const scope: AuthScope = resolved.tenant.role === "admin" ? "admin" : "learner";
  return {
    scope,
    user: { userId: resolved.tenant.userId, displayName: email, email, fullName: null },
    reason: "ok",
    emailNormalized: normalized,
  };
}

function resolution(context: AuthContext, reason: AuthReason): AuthResolution {
  return { context, reason };
}

async function accessJwtContext(
  assertion: string,
  authEnv: AuthEnv,
  options: ResolveAuthOptions,
): Promise<AuthResolution> {
  const team = authEnv.CF_ACCESS_TEAM_DOMAIN?.trim();
  const audience = authEnv.CF_ACCESS_APP_AUD?.trim();
  if (!team || !audience) return resolution(anonymous(), "misconfigured");
  const issuer = issuerFor(team);
  if (!issuer) return resolution(anonymous(), "misconfigured");

  const parts = assertion.split(".");
  if (parts.length !== 3 || parts.some(part => !part)) return resolution(anonymous(), "jwt_invalid");
  let header: { alg?: unknown; kid?: unknown };
  try {
    header = jsonPart(parts[0]);
  } catch {
    return resolution(anonymous(), "jwt_invalid");
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    return resolution(anonymous(), "jwt_invalid");
  }

  const now = options.now ?? Date.now();
  const fetcher = options.fetcher ?? fetch;
  let keys: JwksSnapshot;
  try {
    keys = await fetchJwks(issuer, fetcher, false);
    if (!keys.has(header.kid)) keys = await fetchJwks(issuer, fetcher, true);
  } catch {
    return resolution(anonymous(), "jwks_unavailable");
  }
  const jwk = keys.get(header.kid);
  if (!jwk) return resolution(anonymous(), "jwt_invalid");

  const cacheKey = `${issuer}#${header.kid}`;
  let keyPromise = keyCache.get(cacheKey);
  if (!keyPromise) {
    keyPromise = crypto.subtle.importKey(
      "jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"],
    );
    keyCache.set(cacheKey, keyPromise);
  }
  let key: CryptoKey;
  try {
    key = await keyPromise;
  } catch {
    keyCache.delete(cacheKey);
    return resolution(anonymous(), "jwt_invalid");
  }

  let signatureValid = false;
  try {
    signatureValid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5", key, base64UrlBytes(parts[2]) as BufferSource,
      encoder.encode(`${parts[0]}.${parts[1]}`),
    );
  } catch {
    return resolution(anonymous(), "jwt_invalid");
  }
  if (!signatureValid) return resolution(anonymous(), "jwt_invalid");

  let claims: AccessClaims;
  try {
    claims = jsonPart(parts[1]);
  } catch {
    return resolution(anonymous(), "jwt_invalid");
  }
  if (claims.iss !== issuer) return resolution(anonymous(), "jwt_invalid");
  if (!audienceMatches(claims.aud, audience)) return resolution(anonymous(), "jwt_invalid");
  const nowSeconds = Math.floor(now / 1000);
  if (typeof claims.exp !== "number" || !Number.isFinite(claims.exp) || claims.exp <= nowSeconds) {
    return resolution(anonymous(), "jwt_invalid");
  }
  if (claims.nbf !== undefined
    && (typeof claims.nbf !== "number" || !Number.isFinite(claims.nbf) || claims.nbf > nowSeconds)) {
    return resolution(anonymous(), "jwt_invalid");
  }

  let resolved: IdentityResolution;
  try {
    resolved = await resolveIdentity(claims, authEnv);
  } catch {
    return resolution(anonymous(), "backend_unavailable");
  }
  if (resolved.reason !== "ok") {
    return {
      context: { user: null, scope: null, identityType: null },
      reason: resolved.reason,
      emailNormalized: resolved.emailNormalized,
    };
  }
  return {
    context: { user: resolved.user, scope: resolved.scope, identityType: "access-jwt" },
    reason: "ok",
    expiresAt: typeof claims.exp === "number" ? claims.exp * 1000 : undefined,
    emailNormalized: resolved.emailNormalized,
  };
}

/** V3 A2: like resolveAuthContext, but carries the failure reason. */
export async function resolveAuthDetailed(
  requestHeaders: HeadersLike,
  authEnv: AuthEnv = {},
  options: ResolveAuthOptions = {},
): Promise<AuthResolution> {
  const production = options.production ?? productionBuild();
  const mock = mockContext(requestHeaders, production, authEnv.BANDROOM_MOCK_AUTH);
  if (mock) return resolution(mock, "ok");

  // MT-2: a PAT request carries `Authorization: Bearer brpat_...` and never a
  // CF Access JWT. Resolve it BEFORE the Access assertion. Any DB/validation
  // failure falls through to the normal auth path (fail-closed → anonymous).
  const pat = await patContext(requestHeaders, authEnv);
  if (pat) return resolution(pat, "ok");

  const assertion = requestHeaders.get(ACCESS_JWT_HEADER);
  if (!assertion) {
    const resolved = resolution(anonymous(), "no_assertion");
    await logAuthResolution(authEnv, resolved);
    return resolved;
  }
  try {
    const resolved = await accessJwtContext(assertion, authEnv, options);
    await logAuthResolution(authEnv, resolved);
    return resolved;
  } catch {
    const resolved = resolution(anonymous(), "backend_unavailable");
    await logAuthResolution(authEnv, resolved);
    return resolved;
  }
}

/** Pre-V3-compatible wrapper: callers that only need the context. */
export async function resolveAuthContext(
  requestHeaders: HeadersLike,
  authEnv: AuthEnv = {},
  options: ResolveAuthOptions = {},
): Promise<AuthContext> {
  return (await resolveAuthDetailed(requestHeaders, authEnv, options)).context;
}

/**
 * V3 A2 logging. Only runs when the rollout flag is on. The email is only ever
 * written as HMAC-SHA256(pepper, normalized) first 8 hex chars, and only when
 * a pepper is configured; otherwise the reason alone is logged. Never log a
 * plaintext email or an unsalted hash.
 */
async function logAuthResolution(authEnv: AuthEnv, resolved: AuthResolution): Promise<void> {
  if (authEnv.BANDROOM_AUTH_REASON?.trim() !== "1") return;
  const record: Record<string, unknown> = {
    event: "auth_resolution",
    reason: resolved.reason,
    identityType: resolved.context.identityType,
  };
  if (resolved.reason !== "ok" && resolved.emailNormalized) {
    record.emailHmacPrefix = await pepperPrefix(authEnv.BANDROOM_LOG_PEPPER, resolved.emailNormalized);
  }
  console.warn(JSON.stringify(record));
}

async function pepperPrefix(pepper: string | undefined, email: string): Promise<string | null> {
  const secret = pepper?.trim();
  if (!secret) return null;
  try {
    const key = await crypto.subtle.importKey(
      "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
    );
    const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(email));
    return Array.from(new Uint8Array(digest).slice(0, 4), byte => byte.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

// Personal access tokens are learner-scoped and bound to one tenant. A PAT can
// never resolve to owner/admin: connector access must not gain aggregate reach.
async function patContext(
  requestHeaders: HeadersLike,
  authEnv: AuthEnv,
): Promise<AuthContext | null> {
  const token = bearerToken(requestHeaders.get("authorization"));
  if (!token || !token.startsWith(TOKEN_PREFIX)) return null;
  try {
    const resolved = await resolvePatFromBinding(authEnv.DB ?? null, token);
    if (!resolved) return null;
    return {
      user: { userId: resolved.userId, displayName: "PAT", email: "", fullName: null },
      scope: "learner",
      identityType: "pat",
    };
  } catch {
    return null;
  }
}

export async function getAuthContext(): Promise<AuthContext> {
  return (await getAuthContextDetailed()).context;
}

/** V3 A2: server-side resolution that keeps the reason for guards and /api/session. */
export async function getAuthContextDetailed(): Promise<AuthResolution> {
  try {
    const requestHeaders = await headers();
    return await resolveAuthDetailed(requestHeaders, cloudflareEnv as AuthEnv);
  } catch {
    return { context: anonymous(), reason: "backend_unavailable" };
  }
}