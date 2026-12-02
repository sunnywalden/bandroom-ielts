import { parseScenario } from "@/lib/workplace/scenario";
import { seedGlobalScenarios } from "@/lib/workplace/global-catalog";
import { seedableWorkplaceContent } from "@/lib/workplace/content";
import { requireAdminScope } from "@/lib/route-guard";
import { crossOrigin, json } from "../../shared";

export const dynamic = "force-dynamic";

/**
 * V3 B2: idempotently publish the in-repo scenario registry to the global
 * catalog. Admin-only, CSRF-guarded, and safe to re-run: identical
 * (id, version, sha256) rows are "existing"; a SHA owned by another id is
 * reported as a failure rather than silently skipped. Existing rows are never
 * updated — content changes require a version bump.
 */
export async function POST(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireAdminScope({ write: true });
  if (auth instanceof Response) return auth;

  try {
    const scenarios = await Promise.all(seedableWorkplaceContent.map(entry => parseScenario(entry)));
    const result = await seedGlobalScenarios(scenarios);
    return json({ count: scenarios.length, ...result });
  } catch (error) {
    return json({ error: "seed_failed", message: String(error) }, 500);
  }
}
