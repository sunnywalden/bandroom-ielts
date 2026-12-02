// V2 workplace track — scenario catalog + assignment repository (IO boundary).
//
// Per-user published scenarios mirror teacher_lessons: every row carries user_id
// and is accessed through getTenantDb so the tenant tripwire applies. Content is
// content-addressed; readScenario verifies the stored SHA against the payload so
// a frozen snapshot's scenarioSha256 reference is trustworthy.
import { and, eq } from "drizzle-orm";
import { getTenantDb } from "@/db";
import { workplaceAssignments, workplaceScenarios } from "@/db/schema";
import { compareVersions, globalCatalogEnabled, listGlobalScenarios, readGlobalScenario } from "./global-catalog";
import { scenarioSha, type WorkplaceScenario } from "./scenario";

/** Publish a validated scenario to a target user. Idempotent per (user,id,version). */
export async function publishScenario(userId: string, scenario: WorkplaceScenario): Promise<{ published: boolean }> {
  const db = getTenantDb(userId);
  const row = await db.insert(workplaceScenarios)
    .values({
      userId,
      id: scenario.id,
      version: scenario.version,
      sha256: scenario.sha256,
      surface: scenario.surface,
      roleLens: scenario.roleLens,
      payload: scenario,
      provenance: scenario.provenance,
      createdAt: new Date().toISOString(),
    })
    .onConflictDoNothing()
    .returning({ id: workplaceScenarios.id })
    .get();
  return { published: Boolean(row) };
}

/**
 * V3 B1: read a published scenario and verify its content SHA.
 *
 * - With an explicit version the read is exact; it never drifts to a newer seed.
 * - Without one, the user's highest version wins.
 * - If the user owns the id (even a corrupt row), the global table is NOT used:
 *   a tampered private row must fail closed, not fall through to global content.
 * - If the user has no row for this id/version, the global table fills the gap,
 *   also with a SHA check. Global fallback is off unless BANDROOM_GLOBAL_CATALOG=1.
 */
export async function readScenario(userId: string, id: string, version?: string): Promise<WorkplaceScenario | null> {
  const db = getTenantDb(userId);
  const where = version
    ? and(eq(workplaceScenarios.userId, userId), eq(workplaceScenarios.id, id), eq(workplaceScenarios.version, version))
    : and(eq(workplaceScenarios.userId, userId), eq(workplaceScenarios.id, id));
  const rows = await db.select({ payload: workplaceScenarios.payload, sha256: workplaceScenarios.sha256 })
    .from(workplaceScenarios).where(where).all();
  if (rows.length > 0) {
    const row = version
      ? rows[0]
      : rows.reduce((best, current) =>
          compareVersions(current.payload.version, best.payload.version) > 0 ? current : best);
    const recomputed = await scenarioSha(row.payload);
    if (recomputed !== row.sha256 || recomputed !== row.payload.sha256) return null;
    return row.payload;
  }
  if (!globalCatalogEnabled()) return null;
  return readGlobalScenario(id, version);
}

/**
 * List a user's published scenarios (catalog browse).
 *
 * Flag off: byte-for-byte the pre-V3 behaviour (all user rows).
 * Flag on: one highest user version per id, plus global scenarios only for ids
 * the user has none of. Both sides verify the SHA on the browse path; a corrupt
 * row is dropped rather than displayed.
 */
export async function listCatalog(userId: string, surface?: string): Promise<WorkplaceScenario[]> {
  return (await listCatalogWithMeta(userId, surface)).scenarios;
}

/**
 * Catalog browse with the provenance counts the UI uses to distinguish "no
 * content yet" from "not loaded". Per-user and global counts are distinct.
 */
export async function listCatalogWithMeta(
  userId: string, surface?: string,
): Promise<{ scenarios: WorkplaceScenario[]; source: { global: number; user: number } }> {
  const db = getTenantDb(userId);
  const where = surface
    ? and(eq(workplaceScenarios.userId, userId), eq(workplaceScenarios.surface, surface))
    : eq(workplaceScenarios.userId, userId);
  const rows = await db.select({ payload: workplaceScenarios.payload, sha256: workplaceScenarios.sha256 })
    .from(workplaceScenarios).where(where).all();
  if (!globalCatalogEnabled()) {
    return { scenarios: rows.map(r => r.payload), source: { global: 0, user: rows.length } };
  }

  const byId = new Map<string, WorkplaceScenario>();
  for (const row of rows) {
    const recomputed = await scenarioSha(row.payload);
    if (recomputed !== row.sha256 || recomputed !== row.payload.sha256) continue;
    const current = byId.get(row.payload.id);
    if (!current || compareVersions(row.payload.version, current.version) > 0) byId.set(row.payload.id, row.payload);
  }
  const userCount = byId.size;
  let globalCount = 0;
  for (const scenario of await listGlobalScenarios(surface)) {
    if (!byId.has(scenario.id)) {
      byId.set(scenario.id, scenario);
      globalCount += 1;
    }
  }
  return { scenarios: [...byId.values()], source: { global: globalCount, user: userCount } };
}

/** Assign a scenario to a user's weekly rehearsal pack. Idempotent. */
export async function assignScenario(userId: string, scenarioId: string, scenarioVersion: string, weekKey: string): Promise<{ assigned: boolean }> {
  const db = getTenantDb(userId);
  const row = await db.insert(workplaceAssignments)
    .values({ userId, scenarioId, scenarioVersion, weekKey, state: "assigned", createdAt: new Date().toISOString() })
    .onConflictDoNothing()
    .returning({ scenarioId: workplaceAssignments.scenarioId })
    .get();
  return { assigned: Boolean(row) };
}

export async function listAssignments(userId: string, weekKey?: string) {
  const db = getTenantDb(userId);
  const where = weekKey
    ? and(eq(workplaceAssignments.userId, userId), eq(workplaceAssignments.weekKey, weekKey))
    : eq(workplaceAssignments.userId, userId);
  return db.select().from(workplaceAssignments).where(where).all();
}
