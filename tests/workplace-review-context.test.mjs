// V2 workplace frozen review context + IELTS zero-regression guard.
// The workplace branch is new; the IELTS reviewContext() must stay byte-identical.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

const root = pathToFileURL(process.cwd() + "/");
const mock = source => ({ url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return mock("export const env={}");
    if (specifier === "@/db") return mock("export function getDb(){return {}};export function getTenantDb(){return {}}");
    if (specifier.startsWith("@/")) return { url: new URL(specifier.slice(2) + ".ts", root).href, shortCircuit: true };
    if ((specifier.startsWith("./") || specifier.startsWith("../"))
      && !specifier.endsWith(".ts") && context.parentURL?.startsWith(root.href)
      && !context.parentURL.includes("node_modules")) {
      return { url: new URL(specifier + ".ts", context.parentURL).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const { workplaceReviewContext } = await import("../lib/workplace/review-context.ts");
const { reviewContext } = await import("../lib/review-context.ts");
const { parseScenario } = await import("../lib/workplace/scenario.ts");

const base = {
  id: "standup-fullstack", version: "v1", surface: "standup", roleLens: "fullstack",
  situation: { zh: "站会", en: "standup" },
  phraseBank: [["Yesterday I wrapped up …", "昨天我完成了…"]], collocations: [],
  registerLadders: [{ direct: "I need help.", softened: "I could use a hand.", diplomatic: "Would anyone have a few minutes?" }],
  tasks: [
    { kind: "spoken-turn", brief: "Yesterday / today / blocker.", timeLimitSec: 30 },
    { kind: "written-artifact", genre: "status-update", brief: "Done/Next/Blocked", wordRange: [60, 100], structureHints: ["Done", "Next", "Blocked"] },
    { kind: "clarify-mcq", prompt: "Which clarifies the requirement?", choices: ["a", "b", "c"], answer: 1, why: "b 最精确" },
  ],
  successCriteria: ["blocker 说明影响与所需帮助"], rubricRef: "workplace-standup-v1", provenance: "original",
};

test("spoken-turn context carries track, SHA, brief and time limit", async () => {
  const scenario = await parseScenario(base);
  const ctx = workplaceReviewContext(scenario, 0);
  assert.equal(ctx.contextKind, "workplace");
  assert.equal(ctx.scenarioSha256, scenario.sha256);
  assert.equal(ctx.surface, "standup");
  assert.equal(ctx.roleLens, "fullstack");
  assert.equal(ctx.taskKind, "spoken-turn");
  assert.equal(ctx.timeLimitSec, 30);
  assert.deepEqual(ctx.successCriteria, base.successCriteria);
  assert.equal(ctx.rubricRef, "workplace-standup-v1");
});

test("written-artifact context carries genre, word range and structure hints", async () => {
  const scenario = await parseScenario(base);
  const ctx = workplaceReviewContext(scenario, 1);
  assert.equal(ctx.genre, "status-update");
  assert.deepEqual(ctx.wordRange, [60, 100]);
  assert.deepEqual(ctx.structureHints, ["Done", "Next", "Blocked"]);
});

test("clarify-mcq context decodes the correct choice (mirrors IELTS option handling)", async () => {
  const scenario = await parseScenario(base);
  const ctx = workplaceReviewContext(scenario, 2);
  assert.deepEqual(ctx.correctChoice, { index: 1, letter: "B", text: "b" });
  assert.deepEqual(ctx.choices, ["a", "b", "c"]);
});

test("out-of-range task index throws (fail-closed)", async () => {
  const scenario = await parseScenario(base);
  assert.throws(() => workplaceReviewContext(scenario, 9), /workplace_task_index_out_of_range/);
});

// --- IELTS zero-regression guard: the existing branch must be unchanged. ---
const lesson = {
  theme: "The next role", speaking: "Describe a skill you learned at work.",
  followup: "When should staff specialise?", words: [], phrases: [], collocations: [],
  recall: ["prompt", "viable"], use: "Explain one reason.", audioTitle: "x", slug: "job-interview",
  listening: [], readingTitle: "x", passage: "a passage", reading: [], writing: "Write 90 words.", edit: "check",
};

test("IELTS speakingPart2 context is byte-identical (prompt only)", () => {
  const attempt = { id: "a", day: 12, field: "speakingPart2", index: 0, stage: "speak", title: "", kind: "subjective", response: "x", conditions: "", evidence: "" };
  assert.deepEqual(reviewContext(attempt, lesson), { prompt: lesson.speaking });
});

test("IELTS write context is byte-identical", () => {
  const attempt = { id: "a", day: 12, field: "writeOriginal", index: 0, stage: "write", title: "", kind: "subjective", response: "x", conditions: "", evidence: "" };
  assert.deepEqual(reviewContext(attempt, lesson), { prompt: lesson.writing, revisionGuidance: lesson.edit, fullEssay: false, sourcePassage: lesson.passage });
});

test("IELTS no-lesson context is byte-identical", () => {
  const attempt = { id: "a", day: 12, field: "writeOriginal", index: 0, stage: "write", title: "", kind: "subjective", response: "x", conditions: "", evidence: "" };
  assert.deepEqual(reviewContext(attempt, undefined), { scope: "Use only the available submitted evidence; full task context unavailable." });
});

// Conversation context: server-authoritative script slice per learner turn.
const convScenarioInput = {
  ...base,
  tasks: [{
    kind: "conversation", title: "模拟会议",
    roles: [{ key: "frontend", label: "前端" }, { key: "qa", label: "测试" }],
    turns: [
      { kind: "counterpart", role: "frontend", en: "When is the freeze?", zh: "何时冻结？", intent: "问日期" },
      { kind: "learner", brief: "Commit to week 1.", timeLimitSec: 45, focus: ["日期承诺"] },
      { kind: "counterpart", role: "qa", en: "How do we test it?", zh: "怎么测？", intent: "问可测性" },
      { kind: "learner", brief: "Explain staging drills.", timeLimitSec: 30, focus: ["演练"] },
    ],
  }],
};

test("conversation context slices history up to the learner turn", async () => {
  const scenario = await parseScenario(convScenarioInput);
  const ctx = workplaceReviewContext(scenario, 0, 3);
  assert.equal(ctx.taskKind, "conversation");
  assert.equal(ctx.conversation.learnerTurn.index, 3);
  assert.equal(ctx.conversation.learnerTurn.brief, "Explain staging drills.");
  assert.equal(ctx.conversation.history.length, 3); // turns 0,1,2 — not the turn under review
  assert.equal(ctx.conversation.history[2].role, "qa");
  assert.equal(ctx.conversation.roles.length, 2);
  assert.equal(ctx.timeLimitSec, 30);
});

test("conversation context fails closed without a learner turn index", async () => {
  const scenario = await parseScenario(convScenarioInput);
  assert.throws(() => workplaceReviewContext(scenario, 0), /turn_required/);
  assert.throws(() => workplaceReviewContext(scenario, 0, 0), /turn_not_learner/); // counterpart turn
  assert.throws(() => workplaceReviewContext(scenario, 0, 99), /turn_not_learner/);
});

// Meeting context: server-authoritative slice up to the learner act.
const meetingScenarioInput = {
  ...base,
  tasks: [{
    kind: "meeting", title: "站会", setting: "每日站会",
    roles: [{ key: "pm", label: "PM", voice: "Ethan" }, { key: "backend", label: "后端" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Quick standup.", zh: "快速站会。" },
      { kind: "say", role: "backend", move: "update", en: "Schema frozen.", zh: "schema 冻结。" },
      { kind: "act", expect: "update", brief: "Your update.", timeLimitSec: 30, focus: ["三段"] },
      { kind: "say", role: "pm", move: "close", en: "Done.", zh: "结束。" },
    ],
  }],
};

test("meeting context slices history up to the act and carries expect mode", async () => {
  const scenario = await parseScenario(meetingScenarioInput);
  const ctx = workplaceReviewContext(scenario, 0, 2);
  assert.equal(ctx.taskKind, "meeting");
  assert.equal(ctx.meeting.learnerAct.index, 2);
  assert.equal(ctx.meeting.learnerAct.expect, "update");
  assert.equal(ctx.meeting.history.length, 2);
  assert.equal(ctx.meeting.history[0].move, "open");
  assert.equal(ctx.meeting.roles[0].voice, "Ethan");
  assert.equal(ctx.meeting.setting, "每日站会");
});

test("meeting context fails closed without an act index", async () => {
  const scenario = await parseScenario(meetingScenarioInput);
  assert.throws(() => workplaceReviewContext(scenario, 0), /turn_required/);
  assert.throws(() => workplaceReviewContext(scenario, 0, 0), /turn_not_act/);
  assert.throws(() => workplaceReviewContext(scenario, 0, 99), /turn_not_act/);
});
