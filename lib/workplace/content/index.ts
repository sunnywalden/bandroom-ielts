// V2 workplace scenario content registry — original/synthetic packs authored for
// the day-to-day communication of technical engineers and product/project roles.
// Seeded to a learner's catalog via publish_scenario.
// M1: full-stack×standup. M2: +qa×triage, then the lifecycle matrix across the
// seven switchable roles (frontend / backend / fullstack / qa / devops /
// project-manager / product-manager): requirement → design → build → test →
// release → retro.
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
};
