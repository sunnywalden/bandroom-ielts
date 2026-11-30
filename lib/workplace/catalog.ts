// V2 workplace track — scenario catalog + assignment repository (IO boundary).
//
// Per-user published scenarios mirror teacher_lessons: every row carries user_id
// and is accessed through getTenantDb so the tenant tripwire applies. Content is
// content-addressed; readScenario verifies the stored SHA against the payload so
// a frozen snapshot's scenarioSha256 reference is trustworthy.
import { and, eq } from "drizzle-orm";
import { getTenantDb } from "@/db";
import { workplaceAssignments, workplaceScenarios } from "@/db/schema";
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

/** Read a published scenario and verify its content SHA. Returns null if absent
 *  or if the stored content does not match its addressed SHA (fail-closed). */
export async function readScenario(userId: string, id: string, version?: string): Promise<WorkplaceScenario | null> {
  const db = getTenantDb(userId);
  const where = version
    ? and(eq(workplaceScenarios.userId, userId), eq(workplaceScenarios.id, id), eq(workplaceScenarios.version, version))
    : and(eq(workplaceScenarios.userId, userId), eq(workplaceScenarios.id, id));
  const rows = await db.select({ payload: workplaceScenarios.payload, sha256: workplaceScenarios.sha256 })
    .from(workplaceScenarios).where(where).all();
  const row = rows.at(-1);
  if (!row) return null;
  const recomputed = await scenarioSha(row.payload);
  if (recomputed !== row.sha256 || recomputed !== row.payload.sha256) return null;
  return row.payload;
}

/** List a user's published scenarios (catalog browse). */
export async function listCatalog(userId: string, surface?: string): Promise<WorkplaceScenario[]> {
  const db = getTenantDb(userId);
  const where = surface
    ? and(eq(workplaceScenarios.userId, userId), eq(workplaceScenarios.surface, surface))
    : eq(workplaceScenarios.userId, userId);
  const rows = await db.select({ payload: workplaceScenarios.payload }).from(workplaceScenarios).where(where).all();
  return rows.map(r => r.payload);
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
