// V3 A3: email allowlist administration. The allowlist can create a tenant or
// promote a pending one (see lib/tenant-identity.ts); it never rebinds a new
// (iss, sub) to an existing email, never rewrites suspended/revoked rows, and
// only grants the `workplace` feature during provisioning.
//
// This module is the admin-facing CRUD surface. It is content-blind and stores
// identity metadata only. Every write appends to admin_audit.
import { asc, eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type * as schema from "@/db/schema";
import { accessAllowlist } from "@/db/schema";
import { logAdminAudit } from "./admin";

export type AllowlistDb = DrizzleD1Database<typeof schema>;

export type AllowlistEntry = {
  emailNormalized: string;
  role: "learner" | "admin";
  featuresJson: string;
  note: string | null;
  createdBy: string;
  createdAt: number;
  expiresAt: number | null;
};

export type AllowlistErrorCode = "invalid_email" | "invalid_role" | "invalid_expiry";

export class AllowlistError extends Error {
  code: AllowlistErrorCode;
  constructor(code: AllowlistErrorCode) {
    super(code);
    this.code = code;
  }
}

/** Trim + lowercase only. Deliberately no Gmail dot/plus folding (REVIEW F22). */
export function normalizeAllowlistEmail(value: unknown): string {
  if (typeof value !== "string") throw new AllowlistError("invalid_email");
  const email = value.trim().toLowerCase();
  if (!email || email.length > 320 || !email.includes("@") || email.startsWith("@") || email.endsWith("@")) {
    throw new AllowlistError("invalid_email");
  }
  return email;
}

function normalizeRole(value: unknown): "learner" | "admin" {
  if (value === undefined || value === null || value === "") return "learner";
  if (value === "learner" || value === "admin") return value;
  throw new AllowlistError("invalid_role");
}

function normalizeExpiry(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new AllowlistError("invalid_expiry");
  }
  return Math.round(value);
}

/** List every allowlist entry (identity metadata only). */
export async function listAllowlist(db: AllowlistDb): Promise<AllowlistEntry[]> {
  const rows = await db.select().from(accessAllowlist).orderBy(asc(accessAllowlist.createdAt)).all();
  return rows.map(row => ({
    emailNormalized: String(row.emailNormalized),
    role: row.role === "admin" ? "admin" : "learner",
    featuresJson: String(row.featuresJson),
    note: row.note ?? null,
    createdBy: String(row.createdBy),
    createdAt: Number(row.createdAt),
    expiresAt: row.expiresAt == null ? null : Number(row.expiresAt),
  }));
}

/**
 * Add or replace one allowlist entry. `role=admin` is only writable by an
 * owner scope; the API checks that before calling here.
 */
export async function upsertAllowlist(
  db: AllowlistDb,
  actorUserId: string,
  input: { email: unknown; role?: unknown; note?: string | null; expiresAt?: unknown },
): Promise<{ entry: AllowlistEntry; created: boolean }> {
  const email = normalizeAllowlistEmail(input.email);
  const role = normalizeRole(input.role);
  const expiresAt = normalizeExpiry(input.expiresAt);
  const note = typeof input.note === "string" ? input.note.trim().slice(0, 500) || null : null;
  const now = Date.now();
  const existing = await db.select({ emailNormalized: accessAllowlist.emailNormalized })
    .from(accessAllowlist).where(eq(accessAllowlist.emailNormalized, email)).get();
  await db.insert(accessAllowlist).values({
    emailNormalized: email,
    role,
    featuresJson: '["workplace"]',
    note,
    createdBy: actorUserId,
    createdAt: now,
    expiresAt,
  }).onConflictDoUpdate({
    target: accessAllowlist.emailNormalized,
    set: { role, note, createdBy: actorUserId, createdAt: now, expiresAt },
  }).run();
  await logAdminAudit(db, {
    actorUserId,
    action: existing ? "allowlist_update" : "allowlist_add",
    reason: "access_allowlist",
    metadata: { role, expiresAt },
  });
  return {
    entry: { emailNormalized: email, role, featuresJson: '["workplace"]', note, createdBy: actorUserId, createdAt: now, expiresAt },
    created: !existing,
  };
}

/** Remove one allowlist entry. Already-active tenants are NOT suspended. */
export async function removeAllowlist(
  db: AllowlistDb, actorUserId: string, emailInput: unknown,
): Promise<{ removed: boolean }> {
  const email = normalizeAllowlistEmail(emailInput);
  const row = await db.delete(accessAllowlist)
    .where(eq(accessAllowlist.emailNormalized, email))
    .returning({ emailNormalized: accessAllowlist.emailNormalized })
    .get();
  await logAdminAudit(db, {
    actorUserId,
    action: "allowlist_remove",
    reason: "access_allowlist",
    metadata: { removed: Boolean(row) },
  });
  return { removed: Boolean(row) };
}
