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
// Full role matrix (owner direction 2026-11-30): every surface ships its full
// role participation set — all seven roles for standup / kickoff /
// requirement-clarify / weekly-sync / async-message / retro; six for
// design-critique / triage / postmortem; five engineering lenses for
// code-review / test-case-review / debug-help / demo. Roles participate where
// they contribute real domain content (PM-project has no code/design/test lane;
// PM-product has no incident/postmortem lane). interview stays deferred.
import type { Level, ScenarioInput, Surface } from "../scenario";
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
import { kickoffProjectManager } from "./kickoff-project-manager";
import { kickoffProductManager } from "./kickoff-product-manager";
import { requirementClarifyFrontend } from "./requirement-clarify-frontend";
import { requirementClarifyBackend } from "./requirement-clarify-backend";
import { requirementClarifyDevops } from "./requirement-clarify-devops";
import { requirementClarifyProjectManager } from "./requirement-clarify-project-manager";
import { testCaseReviewFullstack } from "./test-case-review-fullstack";
import { testCaseReviewFrontend } from "./test-case-review-frontend";
import { testCaseReviewDevops } from "./test-case-review-devops";
import { codeReviewFullstack } from "./code-review-fullstack";
import { codeReviewQa } from "./code-review-qa";
import { codeReviewDevops } from "./code-review-devops";
import { weeklySyncFrontend } from "./weekly-sync-frontend";
import { weeklySyncBackend } from "./weekly-sync-backend";
import { weeklySyncQa } from "./weekly-sync-qa";
import { weeklySyncDevops } from "./weekly-sync-devops";
import { weeklySyncProductManager } from "./weekly-sync-product-manager";
import { debugHelpFullstack } from "./debug-help-fullstack";
import { debugHelpFrontend } from "./debug-help-frontend";
import { debugHelpQa } from "./debug-help-qa";
import { debugHelpDevops } from "./debug-help-devops";
import { triageFullstack } from "./triage-fullstack";
import { triageFrontend } from "./triage-frontend";
import { triageBackend } from "./triage-backend";
import { triageDevops } from "./triage-devops";
import { triageProductManager } from "./triage-product-manager";
import { asyncMessageFullstack } from "./async-message-fullstack";
import { asyncMessageFrontend } from "./async-message-frontend";
import { asyncMessageBackend } from "./async-message-backend";
import { asyncMessageQa } from "./async-message-qa";
import { asyncMessageProductManager } from "./async-message-product-manager";
import { retroFullstack } from "./retro-fullstack";
import { retroFrontend } from "./retro-frontend";
import { retroBackend } from "./retro-backend";
import { retroDevops } from "./retro-devops";
import { retroProductManager } from "./retro-product-manager";
import { demoFullstack } from "./demo-fullstack";
import { demoFrontend } from "./demo-frontend";
import { demoBackend } from "./demo-backend";
import { demoDevops } from "./demo-devops";
import { postmortemFullstack } from "./postmortem-fullstack";
import { postmortemFrontend } from "./postmortem-frontend";
import { postmortemQa } from "./postmortem-qa";
import { postmortemProjectManager } from "./postmortem-project-manager";
import { phaseCPacks } from "./phase-c-packs";
import { starterPacks } from "./starter-packs";
import { managerPacks } from "./manager-packs";
import { jobSearchPacks } from "./job-search-packs";
import { devopsAiPacks } from "./devops-ai-packs";
import {
  EDITORIAL_REVIEW_MANIFEST,
  filterApprovedGatedScenarios,
  isScenarioApprovedForCatalog,
} from "./review-manifest";
import { meetingScripts } from "./meetings";

// Base packs as authored (base v1). The meeting layer (meetings.ts) owns EVERY
// meeting script — including the three former flagships, unified in review
// phase 4 (P2-B) — and the published version of each meeting-bearing pack
// (single version strategy). async-message packs are solo async writing: no
// meeting, version stays in the pack file. Composition appends the meeting and
// sets the version; content SHA is unchanged by the phase-4 migration.
const basePacks: ScenarioInput[] = [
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
  kickoffProjectManager,
  kickoffProductManager,
  requirementClarifyFrontend,
  requirementClarifyBackend,
  requirementClarifyDevops,
  requirementClarifyProjectManager,
  testCaseReviewFullstack,
  testCaseReviewFrontend,
  testCaseReviewDevops,
  codeReviewFullstack,
  codeReviewQa,
  codeReviewDevops,
  weeklySyncFrontend,
  weeklySyncBackend,
  weeklySyncQa,
  weeklySyncDevops,
  weeklySyncProductManager,
  debugHelpFullstack,
  debugHelpFrontend,
  debugHelpQa,
  debugHelpDevops,
  triageFullstack,
  triageFrontend,
  triageBackend,
  triageDevops,
  triageProductManager,
  asyncMessageFullstack,
  asyncMessageFrontend,
  asyncMessageBackend,
  asyncMessageQa,
  asyncMessageProductManager,
  retroFullstack,
  retroFrontend,
  retroBackend,
  retroDevops,
  retroProductManager,
  demoFullstack,
  demoFrontend,
  demoBackend,
  demoDevops,
  postmortemFullstack,
  postmortemFrontend,
  postmortemQa,
  postmortemProjectManager,
  ...phaseCPacks,
];

// Difficulty gradient (design review P1-B): one documented rubric, applied per
// surface so every role journey runs foundation → working → advanced.
// - foundation: predictable solo output on a fixed structure (30s standup
//   update, async note) — the learner controls the whole turn.
// - working: evidence-based review and clarification with register control
//   (code/test/design-adjacent critique, triage, debugging, sync, demo, retro,
//   customer discovery, facilitation, dependency sync, metric storytelling).
// - advanced: high-stakes multi-party negotiation under ambiguity (kickoff
//   commitments, design critique trade-offs, incident postmortem, escalation,
//   stakeholder pushback, release go/no-go gate).
export const SURFACE_LEVEL: Record<Surface, Level> = {
  standup: "foundation",
  "async-message": "foundation",
  "code-review": "working",
  "debug-help": "working",
  triage: "working",
  "requirement-clarify": "working",
  "test-case-review": "working",
  "weekly-sync": "working",
  demo: "working",
  retro: "working",
  "customer-discovery": "working",
  facilitation: "working",
  "dependency-sync": "working",
  "metric-storytelling": "working",
  kickoff: "advanced",
  "design-critique": "advanced",
  postmortem: "advanced",
  escalation: "advanced",
  "stakeholder-pushback": "advanced",
  "release-gate": "advanced",
  interview: "advanced",
  // V3 P1 surfaces (D2 manager, D3 job-search, E1 on-call handoff)
  "one-on-one": "working",
  "performance-conversation": "working",
  "stakeholder-update": "working",
  "self-intro": "foundation",
  "interview-recruiter-screen": "foundation",
  "interview-behavioral": "working",
  "interview-technical-explain": "advanced",
  "offer-negotiation": "working",
  handoff: "working",
};

export const workplaceContent: ScenarioInput[] = basePacks.map(p => {
  const m = meetingScripts[p.id];
  const withLevel = { ...p, level: SURFACE_LEVEL[p.surface] };
  return m ? { ...withLevel, version: m.version, tasks: [...withLevel.tasks, m.task] } : withLevel;
});

/** V3 D2/D3/E1 editorial gate: only base 99 + D1 starter + reviewed packs enter the catalog. */
export const gatedDraftPacks: ScenarioInput[] = [...managerPacks, ...jobSearchPacks, ...devopsAiPacks];
export const authoredWorkplaceContent: ScenarioInput[] = [...workplaceContent, ...starterPacks, ...gatedDraftPacks];
export const seedableWorkplaceContent: ScenarioInput[] = [
  ...workplaceContent,
  ...starterPacks,
  ...filterApprovedGatedScenarios(gatedDraftPacks),
];

export {
  starterPacks,
  managerPacks,
  jobSearchPacks,
  devopsAiPacks,
  EDITORIAL_REVIEW_MANIFEST,
  filterApprovedGatedScenarios,
  isScenarioApprovedForCatalog,
};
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
  kickoffProjectManager,
  kickoffProductManager,
  requirementClarifyFrontend,
  requirementClarifyBackend,
  requirementClarifyDevops,
  requirementClarifyProjectManager,
  testCaseReviewFullstack,
  testCaseReviewFrontend,
  testCaseReviewDevops,
  codeReviewFullstack,
  codeReviewQa,
  codeReviewDevops,
  weeklySyncFrontend,
  weeklySyncBackend,
  weeklySyncQa,
  weeklySyncDevops,
  weeklySyncProductManager,
  debugHelpFullstack,
  debugHelpFrontend,
  debugHelpQa,
  debugHelpDevops,
  triageFullstack,
  triageFrontend,
  triageBackend,
  triageDevops,
  triageProductManager,
  asyncMessageFullstack,
  asyncMessageFrontend,
  asyncMessageBackend,
  asyncMessageQa,
  asyncMessageProductManager,
  retroFullstack,
  retroFrontend,
  retroBackend,
  retroDevops,
  retroProductManager,
  demoFullstack,
  demoFrontend,
  demoBackend,
  demoDevops,
  postmortemFullstack,
  postmortemFrontend,
  postmortemQa,
  postmortemProjectManager,
};
