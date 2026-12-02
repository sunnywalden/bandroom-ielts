// V3 B1: global read-only workplace scenario catalog.
//
// `workplace_scenarios_global` has no user_id: it is shared configuration, not
// tenant data. It must never enter TENANT_TABLES, the tenant tripwire, or the
// DSR export/deletion. The per-user `workplace_scenarios` rows still win for
// any id a user owns; the global table only fills ids the user has none of.
//
// This module is the only unscoped reader/writer of the global table; it is on
// the reviewed getDb allowlist (scripts/tenant-db-allowlist.mjs) for that
// reason. Content is content-addressed: every read recomputes the SHA and fails
// closed on mismatch, same as the per-user path.
import { eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { workplaceScenariosGlobal } from "@/db/schema";
import { scenarioSha, type WorkplaceScenario } from "./scenario";

export function globalCatalogEnabled(): boolean {
  return (env as { BANDROOM_GLOBAL_CATALOG?: string }).BANDROOM_GLOBAL_CATALOG?.trim() === "1";
}

export function compareVersions(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true });
}

function highestById(rows: WorkplaceScenario[]): WorkplaceScenario[] {
  const byId = new Map<string, WorkplaceScenario>();
  for (const row of rows) {
    const current = byId.get(row.id);
    if (!current || compareVersions(row.version, current.version) > 0) byId.set(row.id, row);
  }
  return [...byId.values()];
}

async function verified(payload: WorkplaceScenario, storedSha: string): Promise<WorkplaceScenario | null> {
  const recomputed = await scenarioSha(payload);
  if (recomputed !== storedSha || recomputed !== payload.sha256) return null;
  return payload;
}

/** All global scenarios, one per id (highest version). Verifies every SHA. */
export async function listGlobalScenarios(surface?: string): Promise<WorkplaceScenario[]> {
  const db = getDb();
  const rows = surface
    ? await db.select({ payload: workplaceScenariosGlobal.payload, sha256: workplaceScenariosGlobal.sha256 })
      .from(workplaceScenariosGlobal).where(eq(workplaceScenariosGlobal.surface, surface)).all()
    : await db.select({ payload: workplaceScenariosGlobal.payload, sha256: workplaceScenariosGlobal.sha256 })
      .from(workplaceScenariosGlobal).all();
  const verifiedRows: WorkplaceScenario[] = [];
  for (const row of rows) {
    const payload = await verified(row.payload, row.sha256);
    if (payload) verifiedRows.push(payload);
  }
  return highestById(verifiedRows);
}

/**
 * Read one global scenario. With an explicit version the read is exact; without
 * one it returns the highest version. A SHA mismatch fails closed.
 */
export async function readGlobalScenario(id: string, version?: string): Promise<WorkplaceScenario | null> {
  const db = getDb();
  const rows = await db.select({ payload: workplaceScenariosGlobal.payload, sha256: workplaceScenariosGlobal.sha256 })
    .from(workplaceScenariosGlobal)
    .where(eq(workplaceScenariosGlobal.id, id)).all();
  const wanted = version
    ? rows.find(row => row.payload.version === version)
    : rows.reduce<typeof rows[number] | undefined>((best, row) =>
        !best || compareVersions(row.payload.version, best.payload.version) > 0 ? row : best, undefined);
  if (!wanted) return null;
  return verified(wanted.payload, wanted.sha256);
}

/** True when this SHA is already stored under a DIFFERENT id. */
export async function shaCollision(id: string, sha256: string): Promise<boolean> {
  const db = getDb();
  const row = await db.select({ id: workplaceScenariosGlobal.id, version: workplaceScenariosGlobal.version })
    .from(workplaceScenariosGlobal).where(eq(workplaceScenariosGlobal.sha256, sha256)).get();
  return Boolean(row && row.id !== id);
}

export type SeedResult = {
  inserted: number;
  existing: number;
  failed: Array<{ id: string; version: string; reason: string }>;
};

/**
 * Idempotent seed of the registry into the global table. Existing
 * (id, version) rows with the same SHA are already present; a SHA owned by a
 * different id is a validation failure rather than a silent skip. Inserted
 * rows are never updated: content changes require a version bump.
 */
export async function seedGlobalScenarios(
  scenarios: WorkplaceScenario[],
  now = new Date().toISOString(),
): Promise<SeedResult> {
  const db = getDb();
  const result: SeedResult = { inserted: 0, existing: 0, failed: [] };
  for (const scenario of scenarios) {
    if (await shaCollision(scenario.id, scenario.sha256)) {
      result.failed.push({ id: scenario.id, version: scenario.version, reason: "sha_collision" });
      continue;
    }
    try {
      const row = await db.insert(workplaceScenariosGlobal).values({
        id: scenario.id,
        version: scenario.version,
        sha256: scenario.sha256,
        surface: scenario.surface,
        roleLens: scenario.roleLens,
        level: scenario.level ?? null,
        payload: scenario,
        provenance: scenario.provenance,
        createdAt: now,
      }).onConflictDoNothing().returning({ id: workplaceScenariosGlobal.id }).get();
      if (row) result.inserted += 1;
      else result.existing += 1;
    } catch {
      // A different (id, version) already owns this SHA; never silently skip it.
      result.failed.push({ id: scenario.id, version: scenario.version, reason: "sha_version_conflict" });
    }
  }
  return result;
}
