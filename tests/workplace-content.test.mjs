// V2 authored scenario content: every pack must pass the contract, be original/
// synthetic, and carry task-success criteria (never IELTS band wording).
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

const root = pathToFileURL(process.cwd() + "/");
const mock = source => ({ url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return mock("export const env={}");
    if (specifier.startsWith("@/")) return { url: new URL(specifier.slice(2) + ".ts", root).href, shortCircuit: true };
    if ((specifier.startsWith("./") || specifier.startsWith("../"))
      && !specifier.endsWith(".ts") && context.parentURL?.startsWith(root.href)
      && !context.parentURL.includes("node_modules")) {
      return { url: new URL(specifier + ".ts", context.parentURL).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const { workplaceContent } = await import("../lib/workplace/content/index.ts");
const { meetingScripts } = await import("../lib/workplace/content/meetings.ts");
const { phaseCPacks } = await import("../lib/workplace/content/phase-c-packs.ts");
const { standupFrontend } = await import("../lib/workplace/content/standup-frontend.ts");
const { kickoffBackend } = await import("../lib/workplace/content/kickoff-backend.ts");
const { designCritiqueBackend } = await import("../lib/workplace/content/design-critique-backend.ts");
const { parseScenario } = await import("../lib/workplace/scenario.ts");

test("registry ships the full role matrix (99 packs, unique, id = surface-role)", () => {
  assert.equal(workplaceContent.length, 99);
  const ids = workplaceContent.map(s => s.id);
  assert.equal(new Set(ids).size, 99, "duplicate pack ids");
  for (const s of workplaceContent) assert.equal(s.id, `${s.surface}-${s.roleLens}`, s.id);
});

// Owner direction 2026-11-30 + UX Phase C2 expansion (2026-12-01):
// roles participate where they contribute real domain content across 13 core
// lifecycle surfaces + 7 high-leverage role-depth surfaces (99 packs total).
const ALL_SEVEN = ["backend", "devops", "frontend", "fullstack", "product-manager", "project-manager", "qa"];
const ENG_FIVE = ["backend", "devops", "frontend", "fullstack", "qa"];
const PARTICIPATION = {
  standup: ALL_SEVEN,
  kickoff: ALL_SEVEN,
  "requirement-clarify": ALL_SEVEN,
  "weekly-sync": ALL_SEVEN,
  "async-message": ALL_SEVEN,
  retro: ALL_SEVEN,
  "design-critique": ["backend", "devops", "frontend", "fullstack", "product-manager", "qa"],
  triage: ["backend", "devops", "frontend", "fullstack", "product-manager", "qa"],
  postmortem: ["backend", "devops", "frontend", "fullstack", "project-manager", "qa"],
  "code-review": ENG_FIVE,
  "test-case-review": ENG_FIVE,
  "debug-help": ENG_FIVE,
  demo: ["backend", "devops", "frontend", "fullstack", "product-manager"],
  // Phase C2 high-leverage role-depth surfaces (+19 packs)
  escalation: ["backend", "devops", "project-manager", "qa"],
  "stakeholder-pushback": ["backend", "frontend", "fullstack", "product-manager", "project-manager"],
  "release-gate": ["devops", "fullstack", "product-manager", "project-manager", "qa"],
  "customer-discovery": ["frontend", "product-manager"],
  facilitation: ["project-manager"],
  "dependency-sync": ["project-manager"],
  "metric-storytelling": ["product-manager"],
};

test("every surface ships exactly its full role participation set", () => {
  const surfaces = new Set(workplaceContent.map(s => s.surface));
  assert.deepEqual([...surfaces].sort(), Object.keys(PARTICIPATION).sort());
  for (const [surface, lenses] of Object.entries(PARTICIPATION)) {
    const got = workplaceContent.filter(s => s.surface === surface).map(s => s.roleLens).sort();
    assert.deepEqual(got, lenses, surface);
  }
});

test("seven switchable roles meet Phase C2 depth targets (Dev=15, QA=14, PdM=13, PM=12)", () => {
  const expected = {
    frontend: 15, backend: 15, fullstack: 15, devops: 15,
    qa: 14, "product-manager": 13, "project-manager": 12,
  };
  for (const [role, want] of Object.entries(expected)) {
    const count = workplaceContent.filter(s => s.roleLens === role).length;
    assert.equal(count, want, `${role} expected ${want} packs, got ${count}`);
  }
  const pmWriting = workplaceContent.filter(s => s.roleLens === "project-manager" && s.tasks.some(t => t.kind === "written-artifact")).length;
  assert.ok(pmWriting >= 8, `PM writing expected >=8, got ${pmWriting}`);
  const qaSignoff = workplaceContent.find(s => s.id === "release-gate-qa");
  assert.ok(qaSignoff?.tasks.some(t => t.kind === "written-artifact" && t.genre === "release-signoff"), "QA release-signoff genre");
});

test("content covers the product-development lifecycle surfaces", () => {
  const lifecycle = [
    "kickoff", "requirement-clarify", "design-critique", "test-case-review",
    "standup", "weekly-sync", "code-review", "debug-help", "triage",
    "async-message", "demo", "postmortem", "retro",
  ];
  const surfaces = new Set(workplaceContent.map(s => s.surface));
  for (const surface of lifecycle) assert.ok(surfaces.has(surface), surface);
});

test("every authored scenario passes the contract and is content-addressed", async () => {
  for (const input of workplaceContent) {
    const scenario = await parseScenario(input);
    assert.match(scenario.sha256, /^[0-9a-f]{64}$/, input.id);
    assert.ok(["original", "synthetic"].includes(scenario.provenance), input.id);
    assert.ok(scenario.successCriteria.length >= 1, input.id);
    assert.ok(scenario.tasks.length >= 1, input.id);
  }
});

test("role lenses target technical engineers first (fullstack + qa)", () => {
  const lenses = new Set(workplaceContent.map(s => s.roleLens));
  assert.ok(lenses.has("fullstack"));
  assert.ok(lenses.has("qa"));
});

test("success criteria never use IELTS band wording", () => {
  for (const s of workplaceContent) {
    for (const c of s.successCriteria) {
      assert.ok(!/band|雅思|总分|分数/i.test(c), `${s.id}: ${c}`);
    }
  }
});

test("triage pack includes a bug-report ticket and an evidence-based MCQ", async () => {
  const triage = await parseScenario(workplaceContent.find(s => s.id === "triage-qa"));
  const genres = triage.tasks.filter(t => t.kind === "written-artifact").map(t => t.genre);
  assert.ok(genres.includes("ticket"));
  const mcq = triage.tasks.find(t => t.kind === "clarify-mcq");
  assert.equal(mcq.answer, 1); // the evidence-based justification
  assert.equal(mcq.choices.length, 3);
});

test("kickoff covers all seven lenses, each with a spoken proposal turn", () => {
  const kickoffs = workplaceContent.filter(s => s.surface === "kickoff");
  assert.deepEqual(kickoffs.map(s => s.roleLens).sort(), ALL_SEVEN);
  for (const s of kickoffs) {
    assert.ok(s.tasks.some(t => t.kind === "spoken-turn"), s.id);
    assert.equal(s.rubricRef, "workplace-kickoff-v1", s.id);
  }
});

test("standup covers all seven switchable roles", () => {
  const roles = workplaceContent.filter(s => s.surface === "standup").map(s => s.roleLens).sort();
  assert.deepEqual(roles, ["backend", "devops", "frontend", "fullstack", "product-manager", "project-manager", "qa"]);
});

test("every pack's rubricRef matches its surface convention", () => {
  for (const s of workplaceContent) {
    assert.equal(s.rubricRef, `workplace-${s.surface}-v1`, s.id);
  }
});

test("each scenario's register ladders have all three rungs", () => {
  for (const s of workplaceContent) {
    for (const l of s.registerLadders) {
      assert.ok(l.direct && l.softened && l.diplomatic, s.id);
    }
  }
});

test("all seven switchable roles carry dedicated multi-role conversation Q&A drills", () => {
  const convs = workplaceContent.filter(s => s.tasks.some(t => t.kind === "conversation"));
  assert.ok(convs.length >= 11, `expected >=11 conversation drills, got ${convs.length}`);
  const coveredRoles = new Set(convs.map(s => s.roleLens));
  for (const role of ALL_SEVEN) {
    assert.ok(coveredRoles.has(role), `${role} missing conversation Q&A drill`);
  }
  for (const s of convs) {
    const t = s.tasks.find(x => x.kind === "conversation");
    const speaking = new Set(t.turns.filter(x => x.kind === "counterpart").map(x => x.role));
    assert.ok(speaking.size >= 2, `${s.id} needs ≥2 counterpart roles`);
  }
});

test("every meeting runs a real flow with a learner Q&A exchange", () => {
  const meetings = workplaceContent.filter(s => s.tasks.some(t => t.kind === "meeting"));
  assert.equal(meetings.length, 92, `expected 92 meetings, got ${meetings.length}`);
  for (const s of meetings) {
    const t = s.tasks.find(x => x.kind === "meeting");
    assert.equal(t.turns[0].move, "open", s.id);
    assert.equal(t.turns[t.turns.length - 1].move, "close", s.id);
    assert.ok(new Set(t.turns.filter(x => x.kind === "say").map(x => x.role)).size >= 2, s.id);
    const acts = t.turns.filter(x => x.kind === "act");
    assert.ok(acts.length >= 1 && acts.length <= 4, s.id);
    const hasQA = t.turns.some((x, i) =>
      (x.kind === "say" && x.move === "question" && x.to === "learner" && t.turns[i + 1]?.kind === "act") ||
      (x.kind === "act" && x.expect === "ask" && t.turns[i + 1]?.kind === "say" && t.turns[i + 1].move === "answer"));
    assert.ok(hasQA, `${s.id} needs a learner Q&A exchange`);
  }
});

// Phase C1 permanent content quality gates: rich realistic spoken turns & active questioning.
test("Phase C1 quality gates: meetings average >=40 words/say and >=50% include learner act/ask", () => {
  const meetings = workplaceContent.filter(s => s.tasks.some(t => t.kind === "meeting"));
  let sayWords = 0, sayCount = 0, withAsk = 0;
  for (const s of meetings) {
    const t = s.tasks.find(x => x.kind === "meeting");
    if (t.turns.some(x => x.kind === "act" && x.expect === "ask")) withAsk++;
    for (const turn of t.turns) {
      if (turn.kind !== "say") continue;
      sayWords += turn.en.trim().split(/\s+/).length;
      sayCount++;
    }
  }
  const avgWords = sayWords / sayCount;
  const askRatio = withAsk / meetings.length;
  assert.ok(avgWords >= 40, `avg words/say dropped to ${avgWords.toFixed(2)} (< 40)`);
  assert.ok(askRatio >= 0.5, `act/ask coverage dropped to ${(askRatio * 100).toFixed(1)}% (< 50%)`);
});

// Design review P1-B: difficulty gradient. Every pack carries a level from the
// documented surface rubric; each switchable role gets a foundation→advanced path.
test("every pack carries a valid difficulty level", () => {
  const levels = ["foundation", "working", "advanced"];
  for (const s of workplaceContent) assert.ok(levels.includes(s.level), `${s.id}: ${s.level}`);
  const count = lv => workplaceContent.filter(s => s.level === lv).length;
  assert.equal(count("foundation"), 14); // standup 7 + async-message 7
  assert.equal(count("working"), 52);
  assert.equal(count("advanced"), 33);
});

test("level rubric is surface-consistent and documented", async () => {
  const { SURFACE_LEVEL } = await import("../lib/workplace/content/index.ts");
  for (const s of workplaceContent) assert.equal(s.level, SURFACE_LEVEL[s.surface], s.id);
  assert.equal(SURFACE_LEVEL.standup, "foundation");
  assert.equal(SURFACE_LEVEL["code-review"], "working");
  assert.equal(SURFACE_LEVEL.kickoff, "advanced");
  assert.equal(SURFACE_LEVEL["release-gate"], "advanced");
});

test("every switchable role spans the full difficulty gradient", () => {
  const roles = ["frontend", "backend", "fullstack", "qa", "devops", "project-manager", "product-manager"];
  for (const role of roles) {
    const levels = new Set(workplaceContent.filter(s => s.roleLens === role).map(s => s.level));
    for (const lv of ["foundation", "working", "advanced"]) assert.ok(levels.has(lv), `${role} missing ${lv}`);
  }
});

const PHASE_C_IDS = new Set(phaseCPacks.map(p => p.id));

test("republish versions: 73 upgraded lifecycle meetings v7, 19 new Phase C packs v1, 7 solo async v2", () => {
  for (const s of workplaceContent) {
    if (s.surface === "async-message") assert.equal(s.version, "v2", s.id);
    else if (PHASE_C_IDS.has(s.id)) assert.equal(s.version, "v1", s.id);
    else assert.equal(s.version, "v7", s.id);
  }
});

test("meeting coherence lint: no handoff after learner act, no self-addressed role, learner questions ask", () => {
  const handoffRe = /\b(over to you|your turn|your update|you want to start|kick us off)\b/i;
  for (const s of workplaceContent) {
    const meeting = s.tasks.find(t => t.kind === "meeting");
    if (!meeting) continue;
    const turns = meeting.turns;
    for (let i = 0; i < turns.length; i++) {
      const turn = turns[i];
      if (turn.kind !== "say") continue;
      if (i > 0 && turns[i - 1].kind === "act") {
        assert.ok(!handoffRe.test(turn.en), `${s.id} turn ${i} hands off floor after learner already acted: ${turn.en}`);
      }
      if (turn.move === "question" && turn.to === "learner") {
        assert.ok(turn.en.includes("?"), `${s.id} turn ${i} learner-targeted question missing '?': ${turn.en}`);
      }
      const selfCallRe = new RegExp(`(?:^|[.?!—]\\s*|\\bAnd\\s+)${turn.role.replace("-", "[- ]")}(?:,\\s+(?:where|what|how|your|can|do|are|have)|\\s+[—–-])`, "i");
      assert.ok(!selfCallRe.test(turn.en), `${s.id} turn ${i} role "${turn.role}" addresses itself: ${turn.en}`);
    }
  }
});

test("meeting parity: every meeting-type surface ships a meeting for each role", () => {
  const soloAsync = new Set(["async-message"]); // solo async writing — not a meeting
  for (const s of workplaceContent) {
    const has = s.tasks.some(t => t.kind === "meeting");
    if (soloAsync.has(s.surface)) assert.ok(!has, `${s.id} should stay solo`);
    else assert.ok(has, `${s.id} missing meeting simulation`);
  }
});

// Review phase 4 (P2-B): single architecture — every meeting lives in the
// composition layer; no pack file embeds one. Single version strategy: the
// meeting layer owns the published version of every meeting-bearing pack.
test("all 92 meetings live in the composition layer, none embedded", () => {
  assert.equal(Object.keys(meetingScripts).length, 92);
  for (const base of [standupFrontend, kickoffBackend, designCritiqueBackend, ...phaseCPacks]) {
    assert.ok(!base.tasks.some(t => t.kind === "meeting"), `${base.id} still embeds a meeting`);
    assert.equal(base.version, "v1", `${base.id} base version`);
    const composed = workplaceContent.find(s => s.id === base.id);
    assert.ok(composed.tasks.some(t => t.kind === "meeting"), `${base.id} composed meeting`);
    assert.equal(composed.version, meetingScripts[base.id].version, base.id);
  }
  const meetingPacks = workplaceContent.filter(s => s.tasks.some(t => t.kind === "meeting"));
  assert.equal(meetingPacks.length, 92);
  for (const s of meetingPacks) {
    assert.ok(meetingScripts[s.id], `${s.id} missing from meeting layer`);
    assert.equal(s.version, meetingScripts[s.id].version, `${s.id} version not owned by meeting layer`);
  }
});

// Review phase 4 (P2-A): role journeys. Each role covers every lifecycle phase
// its participation matrix grants it; exclusions are the owner's role boundaries.
const PHASES = {
  requirement: ["kickoff", "requirement-clarify"],
  design: ["design-critique"],
  build: ["standup", "code-review", "debug-help", "async-message"],
  test: ["test-case-review", "triage"],
  release: ["weekly-sync", "demo", "postmortem"],
  retro: ["retro"],
};
test("every role journey covers its participated lifecycle phases", () => {
  const roles = ["frontend", "backend", "fullstack", "qa", "devops", "project-manager", "product-manager"];
  for (const role of roles) {
    const surfaces = new Set(workplaceContent.filter(s => s.roleLens === role).map(s => s.surface));
    for (const [phase, phaseSurfaces] of Object.entries(PHASES)) {
      const granted = phaseSurfaces.filter(sf => PARTICIPATION[sf].includes(role));
      const covered = granted.filter(sf => surfaces.has(sf));
      assert.deepEqual(covered, granted, `${role} ${phase}: journey gap`);
    }
  }
});

test("participation boundaries are the documented role exclusions", () => {
  // PM-project has no code/design/test-content lane; PM-product no incident lane;
  // QA does not demo. These are owner decisions, not gaps (ROLE-JOURNEY-AUDIT.md).
  const has = (role, surface) => workplaceContent.some(s => s.roleLens === role && s.surface === surface);
  for (const sf of ["design-critique", "code-review", "test-case-review", "debug-help", "demo"])
    assert.ok(!has("project-manager", sf), `project-manager unexpectedly in ${sf}`);
  assert.ok(!has("product-manager", "postmortem"));
  assert.ok(!has("qa", "demo"));
  assert.ok(has("project-manager", "postmortem"), "PM-project incident coordination");
  assert.ok(has("product-manager", "triage"), "PM-product bug prioritisation");
});

test("V3 P1 D1/D2/D3/E1 packs validate cleanly and obey Decision 4 editorial review gate", async () => {
  const {
    starterPacks,
    managerPacks,
    jobSearchPacks,
    devopsAiPacks,
    authoredWorkplaceContent,
    seedableWorkplaceContent,
    EDITORIAL_REVIEW_MANIFEST,
    isScenarioApprovedForCatalog,
  } = await import("../lib/workplace/content/index.ts");

  assert.equal(starterPacks.length, 8);
  assert.equal(managerPacks.length, 8);
  assert.equal(jobSearchPacks.length, 16);
  assert.equal(devopsAiPacks.length, 8);
  assert.equal(authoredWorkplaceContent.length, 99 + 8 + 8 + 16 + 8);

  // Unique IDs across all 139 authored packs.
  assert.equal(new Set(authoredWorkplaceContent.map(s => s.id)).size, authoredWorkplaceContent.length);

  // Every authored pack validates via parseScenario and obeys honesty word-bans.
  const banRe = /\b(?:ielts|band\s*[0-9]|cefr|c[12]|b[12]|a[12])\b|雅思|流利度打分/i;
  for (const input of authoredWorkplaceContent) {
    const parsed = await parseScenario(input);
    assert.ok(parsed.sha256.length === 64);
    const blob = [parsed.situation.zh, parsed.situation.en, ...parsed.successCriteria].join(" ");
    assert.ok(!banRe.test(blob), `${parsed.id} contains prohibited band/CEFR wording`);
  }

  // Starter packs: level === 'starter', estMinutes, meeting say avg <= 25 words.
  for (const s of starterPacks) {
    assert.equal(s.level, "starter");
    assert.ok(s.tags?.includes("starter"));
    const meeting = s.tasks.find(t => t.kind === "meeting");
    if (meeting) {
      const sayTurns = meeting.turns.filter(t => t.kind === "say");
      const avg = sayTurns.reduce((n, t) => n + t.en.trim().split(/\s+/).length, 0) / sayTurns.length;
      assert.ok(avg <= 25, `${s.id} starter meeting avg words ${avg.toFixed(1)} > 25`);
    }
  }

  // D2 manager packs + D3 job-seeker + E1 devops-ai: level-scaled meeting density & genre checks.
  for (const s of [...managerPacks, ...jobSearchPacks, ...devopsAiPacks]) {
    const meeting = s.tasks.find(t => t.kind === "meeting");
    if (meeting) {
      const sayTurns = meeting.turns.filter(t => t.kind === "say");
      const avg = sayTurns.reduce((n, t) => n + t.en.trim().split(/\s+/).length, 0) / sayTurns.length;
      if (s.level === "working") {
        assert.ok(avg >= 25 && avg <= 45, `${s.id} working meeting avg ${avg.toFixed(1)} outside 25..45`);
      } else if (s.level === "advanced") {
        assert.ok(avg >= 40, `${s.id} advanced meeting avg ${avg.toFixed(1)} < 40`);
      }
    }
  }

  const jobInterviewCount = jobSearchPacks.filter(s => !s.id.startsWith("job-writing-")).length;
  const jobWriting = jobSearchPacks.filter(s => s.id.startsWith("job-writing-"));
  assert.equal(jobInterviewCount, 10);
  assert.equal(jobWriting.length, 6);
  const genres = new Set(jobWriting.flatMap(s => s.tasks.filter(t => t.kind === "written-artifact").map(t => t.genre)));
  for (const g of ["resume-bullet", "cover-note", "linkedin-summary", "follow-up-email"]) {
    assert.ok(genres.has(g), `missing D3 writing genre ${g}`);
  }

  // Decision 4: D2/D3/E1 stay excluded from seedableWorkplaceContent without review records.
  assert.equal(Object.keys(EDITORIAL_REVIEW_MANIFEST).length, 0);
  assert.equal(seedableWorkplaceContent.length, 107);
  const seedIds = new Set(seedableWorkplaceContent.map(s => s.id));
  for (const gated of [...managerPacks, ...jobSearchPacks, ...devopsAiPacks]) {
    assert.equal(isScenarioApprovedForCatalog(gated.id), false);
    assert.equal(seedIds.has(gated.id), false, `${gated.id} leaked into seedable catalog without review`);
  }
});
