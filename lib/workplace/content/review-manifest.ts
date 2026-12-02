// V3 Decision 4: Editorial Review Gate for D2 (engineering-manager),
// D3 (job-seeker), and E1 (devops AI/on-call) packs.
//
// Policy (`docs/v3/OPEN-DECISIONS.md` #4):
// Authoring may land in the repository, but D2, D3, and E1 packs MUST NOT be
// seeded into `workplace_scenarios_global` or shown to learners until an
// explicit editorial review record is recorded here (never invent a reviewer).
import type { ScenarioInput } from "../scenario";

export type EditorialReviewRecord = {
  status: "approved";
  reviewedBy: string;
  reviewedAt: string; // ISO YYYY-MM-DD
  notes?: string;
};

/**
 * Approved editorial sign-offs for gated V3 packs (D2 / D3 / E1).
 * Intentionally empty until an actual human reviewer signs off each pack ID.
 */
export const EDITORIAL_REVIEW_MANIFEST: Record<string, EditorialReviewRecord> = {};

export function isScenarioApprovedForCatalog(scenarioId: string): boolean {
  const rec = EDITORIAL_REVIEW_MANIFEST[scenarioId];
  return Boolean(
    rec
    && rec.status === "approved"
    && rec.reviewedBy.trim().length > 0
    && /^\d{4}-\d{2}-\d{2}$/.test(rec.reviewedAt),
  );
}

export function filterApprovedGatedScenarios(packs: readonly ScenarioInput[]): ScenarioInput[] {
  return packs.filter(pack => isScenarioApprovedForCatalog(pack.id));
}
