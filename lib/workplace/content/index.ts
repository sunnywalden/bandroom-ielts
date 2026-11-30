// V2 workplace scenario content registry — original/synthetic packs authored for
// the day-to-day communication of technical engineers and product/project roles.
// Seeded to a learner's catalog via publish_scenario.
// M1: full-stack×standup. M2: +qa×triage, then the lifecycle matrix across the
// seven switchable roles (frontend / backend / fullstack / qa / devops /
// project-manager / product-manager): requirement → design → build → test →
// release → retro. M2 continuation (owner decision 2026-11-30): +kickoff surface
// (five engineering lenses) and standup across all seven switchable roles.
// Dev-cycle meetings (owner direction 2026-11-30): +test-case-review (用例评审),
// weekly-sync (周会), retro (总结会) — two lenses each.
import type { ScenarioInput } from "../scenario";
import { standupFullstack } from "./standup-fullstack";
import { triageQa } from "./triage-qa";
import { requirementClarifyFullstack } from "./requirement-clarify-fullstack";
import { requirementClarifyQa } from "./requirement-clarify-qa";
import { requirementClarifyProductManager } from "./requirement-clarify-product-manager";
import { designCritiqueFrontend } from "./design-critique-frontend";
import { codeReviewFrontend } from "./code-review-frontend";
import { codeReviewBackend } from "./code-review-backend";
import { debugHelpBackend } from "./debug-help-backend";
import { postmortemBackend } from "./postmortem-backend";
import { postmortemDevops } from "./postmortem-devops";
import { asyncMessageDevops } from "./async-message-devops";
import { asyncMessageProjectManager } from "./async-message-project-manager";
import { standupProjectManager } from "./standup-project-manager";
import { demoProductManager } from "./demo-product-manager";
import { kickoffFrontend } from "./kickoff-frontend";
import { kickoffBackend } from "./kickoff-backend";
import { kickoffFullstack } from "./kickoff-fullstack";
import { kickoffQa } from "./kickoff-qa";
import { kickoffDevops } from "./kickoff-devops";
import { standupFrontend } from "./standup-frontend";
import { standupBackend } from "./standup-backend";
import { standupQa } from "./standup-qa";
import { standupDevops } from "./standup-devops";
import { standupProductManager } from "./standup-product-manager";
import { testCaseReviewQa } from "./test-case-review-qa";
import { testCaseReviewBackend } from "./test-case-review-backend";
import { weeklySyncProjectManager } from "./weekly-sync-project-manager";
import { weeklySyncFullstack } from "./weekly-sync-fullstack";
import { retroProjectManager } from "./retro-project-manager";
import { retroQa } from "./retro-qa";
import { designCritiqueBackend } from "./design-critique-backend";
import { designCritiqueFullstack } from "./design-critique-fullstack";
import { designCritiqueQa } from "./design-critique-qa";
import { designCritiqueDevops } from "./design-critique-devops";
import { designCritiqueProductManager } from "./design-critique-product-manager";

export const workplaceContent: ScenarioInput[] = [
  standupFullstack,
  triageQa,
  requirementClarifyFullstack,
  requirementClarifyQa,
  requirementClarifyProductManager,
  designCritiqueFrontend,
  codeReviewFrontend,
  codeReviewBackend,
  debugHelpBackend,
  postmortemBackend,
  postmortemDevops,
  asyncMessageDevops,
  asyncMessageProjectManager,
  standupProjectManager,
  demoProductManager,
  kickoffFrontend,
  kickoffBackend,
  kickoffFullstack,
  kickoffQa,
  kickoffDevops,
  standupFrontend,
  standupBackend,
  standupQa,
  standupDevops,
  standupProductManager,
  testCaseReviewQa,
  testCaseReviewBackend,
  weeklySyncProjectManager,
  weeklySyncFullstack,
  retroProjectManager,
  retroQa,
  designCritiqueBackend,
  designCritiqueFullstack,
  designCritiqueQa,
  designCritiqueDevops,
  designCritiqueProductManager,
];
export {
  standupFullstack,
  triageQa,
  requirementClarifyFullstack,
  requirementClarifyQa,
  requirementClarifyProductManager,
  designCritiqueFrontend,
  codeReviewFrontend,
  codeReviewBackend,
  debugHelpBackend,
  postmortemBackend,
  postmortemDevops,
  asyncMessageDevops,
  asyncMessageProjectManager,
  standupProjectManager,
  demoProductManager,
  kickoffFrontend,
  kickoffBackend,
  kickoffFullstack,
  kickoffQa,
  kickoffDevops,
  standupFrontend,
  standupBackend,
  standupQa,
  standupDevops,
  standupProductManager,
  testCaseReviewQa,
  testCaseReviewBackend,
  weeklySyncProjectManager,
  weeklySyncFullstack,
  retroProjectManager,
  retroQa,
  designCritiqueBackend,
  designCritiqueFullstack,
  designCritiqueQa,
  designCritiqueDevops,
  designCritiqueProductManager,
};
