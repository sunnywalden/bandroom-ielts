// Tenant identity resolution for multi-tenant soft isolation (rev2 §2.1/§3.1).
//
// Identity authority is the IdP (iss, sub) pair, not the mutable email. A
// first login from an allowed email domain provisions a `users` row with a
// new opaque UUID; default status is `pending` so an approval gate applies
// before the tenant is usable (rev2 Z-1). Deleted tenants keep a `revoked`
// tombstone, so a re-login can never mint a second tenant (rev2 S1).
//
// V3 A3 adds an email allowlist. It can create a row, or promote a `pending`
// row, but it never rewrites `suspended`/`revoked`, never binds a new
// `(iss, sub)` to an existing email, and grants only the `workplace` feature.
// The allowlist is opt-in (`BANDROOM_ALLOWLIST_PROVISION`); when disabled this
// module keeps the pre-V3 behaviour byte-for-byte.
//
// The env-owner fallback lives in lib/auth-adapter.ts (backward compatible
// during expansion); this module handles only DB-backed tenants. It is
// fail-closed: no DB, unknown domain, or non-active status yields null.

export type TenantRow = {
  user_id: string;
  role: string;
  status: string;
  email_normalized?: string | null;
  idp_iss?: string;
  idp_sub?: string;
};

export type TenantPolicy = {
  allowedDomains: string[]; // e.g. ["gmail.com","hotmail.com","outlook.com"]
  adminEmails: string[];    // exact admin emails (active immediately)
  /** V3 A3: allowlist provisioning is off unless the deploy flag enables it. */
  allowlist?: {
    enabled: boolean;
    /** Lifetime of a newly provisioned allowlist tenant; audit attribution. */
    actor?: string;
  };
};

export type TenantIdentity = { idpIss: string; idpSub: string; email: string };
export type ResolvedTenant = { userId: string; role: "learner" | "admin"; status: string };

/** Why a verified identity did or did not resolve to a tenant. */
export type TenantReason =
  | "ok"
  | "not_allowed"
  | "pending_approval"
  | "suspended"
  | "identity_conflict"
  | "backend_unavailable";

export type TenantResolution = { tenant: ResolvedTenant | null; reason: TenantReason };

export type TenantPrepared = {
  bind(...values: unknown[]): TenantPrepared;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
};
export type TenantDb = { prepare(sql: string): TenantPrepared };

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function splitList(value: string | undefined): string[] {
  return (value ?? "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
}

export function emailDomain(email: string): string {
  const at = email.lastIndexOf("@");
  return at < 0 ? "" : email.slice(at + 1).toLowerCase();
}

function asTenantRole(role: string): "learner" | "admin" {
  return role === "admin" ? "admin" : "learner";
}

type AllowlistEntry = { role: string; expires_at: number | null };

async function allowlistEntry(db: TenantDb, email: string, now: number): Promise<AllowlistEntry | null> {
  const row = await db
    .prepare("SELECT email_normalized, role, expires_at FROM access_allowlist WHERE email_normalized=?")
    .bind(email)
    .first<AllowlistEntry & { email_normalized: string }>();
  if (!row) return null;
  if (row.expires_at !== null && Number(row.expires_at) <= now) return null;
  return row;
}

/**
 * Grant only the workplace feature to a freshly provisioned/promoted tenant.
 * Raw SQL keeps this usable from the raw D1 binding the auth adapter holds.
 * The insert names user_id, which is the attributed-insert shape the tenant
 * tripwire accepts; this path runs before a tenant-scoped client exists.
 */
async function grantWorkplace(db: TenantDb, userId: string, grantedBy: string, now: number): Promise<void> {
  await db
    .prepare(
      "INSERT INTO user_entitlements (user_id, feature, granted_by, granted_at, revoked_at) " +
      "VALUES (?,?,?,?,NULL) ON CONFLICT(user_id, feature) DO UPDATE SET " +
      "granted_by=excluded.granted_by, granted_at=excluded.granted_at, revoked_at=NULL",
    )
    .bind(userId, "workplace", grantedBy, now)
    .run();
}

async function auditProvision(
  db: TenantDb, userId: string, actor: string, action: "allowlist_provision" | "allowlist_activate", now: number,
): Promise<void> {
  // Identity metadata only: no email, no learner content.
  await db
    .prepare(
      "INSERT INTO admin_audit (at, actor_user_id, action, target_user_id, reason, metadata_json) " +
      "VALUES (?,?,?,?,?,?)",
    )
    .bind(now, actor, action, userId, "access_allowlist", JSON.stringify({ source: "access_allowlist", feature: "workplace" }))
    .run();
}

/**
 * Resolve (or provision) the tenant for a verified human identity, keeping the
 * V3 reason classification. Never returns another tenant's row: the lookup is
 * keyed on the verified (iss, sub).
 */
export async function resolveTenantDetailed(
  db: TenantDb | null | undefined,
  identity: TenantIdentity,
  policy: TenantPolicy,
  now: number,
): Promise<TenantResolution> {
  if (!db) return { tenant: null, reason: "backend_unavailable" };
  const email = normalizeEmail(identity.email);
  const iss = identity.idpIss?.trim();
  const sub = identity.idpSub?.trim();
  if (!email || !iss || !sub) return { tenant: null, reason: "not_allowed" };

  const existing = await db
    .prepare("SELECT user_id, role, status, email_normalized FROM users WHERE idp_iss=? AND idp_sub=?")
    .bind(iss, sub)
    .first<TenantRow & { email_normalized?: string }>();

  if (existing) {
    // G15 (MT-2): email is a mutable verified attribute, not the identity key.
    // If the IdP reports a new email, update it best-effort. A unique conflict
    // (another tenant already uses that email) must NOT break login or mint a new
    // tenant — keep the stored email; surface the conflict via an explicit change API.
    if (existing.email_normalized && existing.email_normalized !== email) {
      try {
        await db.prepare("UPDATE users SET email_normalized=?, updated_at=? WHERE user_id=? AND email_normalized=?")
          .bind(email, now, existing.user_id, existing.email_normalized).run();
      } catch { /* email_in_use: keep stored email; do not fail login */ }
    }
    // F02 (V3): a tombstone or suspension is final for the allowlist. It must
    // never be rewritten by provisioning.
    if (existing.status === "suspended" || existing.status === "revoked") {
      return { tenant: null, reason: "suspended" };
    }
    if (existing.status === "pending" && policy.allowlist?.enabled) {
      const entry = await allowlistEntry(db, email, now);
      if (entry) {
        await db
          .prepare("UPDATE users SET status='active', updated_at=? WHERE user_id=? AND status='pending'")
          .bind(now, existing.user_id)
          .run();
        // A concurrent suspension/revocation must win over provisioning.
        const reread = await db
          .prepare("SELECT user_id, role, status FROM users WHERE user_id=?")
          .bind(existing.user_id)
          .first<TenantRow>();
        if (reread?.status === "active") {
          await grantWorkplace(db, existing.user_id, policy.allowlist.actor ?? "system", now);
          await auditProvision(db, existing.user_id, policy.allowlist.actor ?? "system", "allowlist_activate", now);
          return {
            tenant: { userId: reread.user_id, role: asTenantRole(reread.role), status: "active" },
            reason: "ok",
          };
        }
        if (reread && reread.status !== "active") {
          return { tenant: null, reason: reread.status === "pending" ? "pending_approval" : "suspended" };
        }
      }
      return { tenant: null, reason: "pending_approval" };
    }
    return {
      tenant: { userId: existing.user_id, role: asTenantRole(existing.role), status: existing.status },
      reason: existing.status === "active" ? "ok" : "pending_approval",
    };
  }

  // F01/F03 (V3): a new (iss, sub) must not be attached to an existing email.
  // Email is mutable and never the identity key.
  const emailRow = await db
    .prepare("SELECT user_id FROM users WHERE email_normalized=?")
    .bind(email)
    .first<{ user_id: string }>();
  if (emailRow) return { tenant: null, reason: "identity_conflict" };

  if (policy.allowlist?.enabled) {
    const entry = await allowlistEntry(db, email, now);
    if (entry) {
      const userId = crypto.randomUUID();
      const role: "learner" | "admin" = entry.role === "admin" ? "admin" : "learner";
      try {
        await db
          .prepare(
            "INSERT INTO users (user_id, idp_iss, idp_sub, email_normalized, role, status, created_at, updated_at) " +
            "VALUES (?,?,?,?,?,'active',?,?) ON CONFLICT(idp_iss, idp_sub) DO NOTHING",
          )
          .bind(userId, iss, sub, email, role, now, now)
          .run();
      } catch {
        // A concurrent insert or email collision: re-read by (iss, sub); if the
        // email belongs to another identity, classify it as a conflict.
        const saved = await db
          .prepare("SELECT user_id, role, status FROM users WHERE idp_iss=? AND idp_sub=?")
          .bind(iss, sub)
          .first<TenantRow>();
        if (saved) {
          return {
            tenant: { userId: saved.user_id, role: asTenantRole(saved.role), status: saved.status },
            reason: saved.status === "active" ? "ok" : saved.status === "pending" ? "pending_approval" : "suspended",
          };
        }
        return { tenant: null, reason: "identity_conflict" };
      }
      // Race-safe re-read: a concurrent first login may have won the INSERT.
      const saved = await db
        .prepare("SELECT user_id, role, status FROM users WHERE idp_iss=? AND idp_sub=?")
        .bind(iss, sub)
        .first<TenantRow>();
      if (!saved) return { tenant: null, reason: "backend_unavailable" };
      if (saved.status !== "active") {
        return { tenant: null, reason: saved.status === "pending" ? "pending_approval" : "suspended" };
      }
      // Auto-provisioning grants workplace only; it never writes consent and
      // never grants detector_self_listen / contrast_tts.
      await grantWorkplace(db, saved.user_id, policy.allowlist.actor ?? "system", now);
      await auditProvision(db, saved.user_id, policy.allowlist.actor ?? "system", "allowlist_provision", now);
      return {
        tenant: { userId: saved.user_id, role: asTenantRole(saved.role), status: "active" },
        reason: "ok",
      };
    }
  }

  // Provision only for allowed domains or explicit admin emails (pre-V3 path).
  const admins = policy.adminEmails.map(normalizeEmail);
  const isAdmin = admins.includes(email);
  const allowed = isAdmin || policy.allowedDomains.includes(emailDomain(email));
  if (!allowed) return { tenant: null, reason: "not_allowed" };

  const userId = crypto.randomUUID();
  const role: "learner" | "admin" = isAdmin ? "admin" : "learner";
  // Admins (owner) are active immediately; everyone else starts pending (Z-1).
  const status = isAdmin ? "active" : "pending";
  await db
    .prepare(
      "INSERT INTO users (user_id, idp_iss, idp_sub, email_normalized, role, status, created_at, updated_at) " +
      "VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(idp_iss, idp_sub) DO NOTHING",
    )
    .bind(userId, iss, sub, email, role, status, now, now)
    .run();

  // Race-safe re-read: a concurrent first login may have won the INSERT.
  const saved = await db
    .prepare("SELECT user_id, role, status FROM users WHERE idp_iss=? AND idp_sub=?")
    .bind(iss, sub)
    .first<TenantRow>();
  if (!saved) return { tenant: null, reason: "backend_unavailable" };
  return {
    tenant: { userId: saved.user_id, role: asTenantRole(saved.role), status: saved.status },
    reason: saved.status === "active" ? "ok" : saved.status === "pending" ? "pending_approval" : "suspended",
  };
}

/** Pre-V3-compatible wrapper: the tenant row or null. */
export async function resolveTenant(
  db: TenantDb | null | undefined,
  identity: TenantIdentity,
  policy: TenantPolicy,
  now: number,
): Promise<ResolvedTenant | null> {
  return (await resolveTenantDetailed(db, identity, policy, now)).tenant;
}

/** Scope is learner only for an active tenant; pending/suspended/revoked → null. */
export function scopeForTenant(tenant: ResolvedTenant | null): "learner" | null {
  return tenant && tenant.status === "active" ? "learner" : null;
}
