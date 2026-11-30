// V2 workplace scenario contract: shape validation, content-addressing, and
// canonical stability. Pure module — only external behavior is asserted.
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

const { parseScenario, scenarioSha, canonicalJson, isSurface, isRoleLens } = await import("../lib/workplace/scenario.ts");

function validInput(overrides = {}) {
  return {
    id: "standup-fullstack",
    version: "v1",
    surface: "standup",
    roleLens: "fullstack",
    situation: { zh: "明早用英语做 30 秒站会。", en: "Give a 30-second standup in English tomorrow." },
    phraseBank: [["Yesterday I wrapped up …", "昨天我完成了…"]],
    collocations: [["wrap up", "完成"]],
    registerLadders: [{ direct: "I need help.", softened: "I could use a hand.", diplomatic: "Would anyone have a few minutes?" }],
    tasks: [{ kind: "spoken-turn", brief: "Yesterday / today / blocker.", timeLimitSec: 30 }],
    successCriteria: ["昨日进展用完成时态", "blocker 说明影响与所需帮助"],
    rubricRef: "workplace-standup-v1",
    provenance: "original",
    ...overrides,
  };
}

test("a valid scenario parses and carries a 64-hex content SHA", async () => {
  const scenario = await parseScenario(validInput());
  assert.match(scenario.sha256, /^[0-9a-f]{64}$/);
  assert.equal(scenario.surface, "standup");
  assert.equal(scenario.tasks[0].kind, "spoken-turn");
});

test("SHA is canonical: object key order does not change it", async () => {
  const a = await scenarioSha(validInput());
  const reordered = validInput();
  // Rebuild with keys in a different insertion order.
  const shuffled = {};
  for (const k of Object.keys(reordered).reverse()) shuffled[k] = reordered[k];
  const b = await scenarioSha(shuffled);
  assert.equal(a, b);
});

test("SHA excludes the sha256 field (content-addressed, self-consistent)", async () => {
  const scenario = await parseScenario(validInput());
  const recomputed = await scenarioSha(scenario); // includes sha256 field, must be stripped
  assert.equal(recomputed, scenario.sha256);
});

test("different content yields a different SHA", async () => {
  const a = await scenarioSha(validInput());
  const b = await scenarioSha(validInput({ rubricRef: "workplace-standup-v2" }));
  assert.notEqual(a, b);
});

test("canonicalJson sorts keys recursively", () => {
  assert.equal(canonicalJson({ b: 1, a: { d: 2, c: 3 } }), '{"a":{"c":3,"d":2},"b":1}');
  assert.equal(canonicalJson([3, 1, 2]), "[3,1,2]"); // arrays keep order
});

test("invalid surface is rejected", async () => {
  await assert.rejects(() => parseScenario(validInput({ surface: "not-a-surface" })));
});

test("a scenario must have at least one task and one success criterion", async () => {
  await assert.rejects(() => parseScenario(validInput({ tasks: [] })));
  await assert.rejects(() => parseScenario(validInput({ successCriteria: [] })));
});

test("clarify-mcq requires exactly three choices", async () => {
  await assert.rejects(() => parseScenario(validInput({
    tasks: [{ kind: "clarify-mcq", prompt: "Which clarifies the requirement?", choices: ["a", "b"], answer: 0, why: "x" }],
  })));
  const ok = await parseScenario(validInput({
    tasks: [{ kind: "clarify-mcq", prompt: "Which clarifies?", choices: ["a", "b", "c"], answer: 1, why: "b 最精确" }],
  }));
  assert.deepEqual(ok.tasks[0].choices, ["a", "b", "c"]);
});

test("written-artifact carries genre and word range", async () => {
  const ok = await parseScenario(validInput({
    tasks: [{ kind: "written-artifact", genre: "status-update", brief: "Done/Next/Blocked", wordRange: [60, 100], structureHints: ["Done", "Next", "Blocked"] }],
  }));
  assert.equal(ok.tasks[0].genre, "status-update");
  assert.deepEqual(ok.tasks[0].wordRange, [60, 100]);
});

test("provenance must be original or synthetic (no scraped material)", async () => {
  await assert.rejects(() => parseScenario(validInput({ provenance: "scraped" })));
});

test("surface and role-lens guards", () => {
  assert.equal(isSurface("standup"), true);
  assert.equal(isSurface("kickoff"), true); // lifecycle event (owner decision 2026-11-30)
  assert.equal(isSurface("test-case-review"), true); // dev-cycle meetings
  assert.equal(isSurface("weekly-sync"), true);
  assert.equal(isSurface("retro"), true);
  assert.equal(isSurface("interview"), true); // valid but deferred
  assert.equal(isSurface("nope"), false);
  assert.equal(isRoleLens("fullstack"), true);
  assert.equal(isRoleLens("pm"), true);
  assert.equal(isRoleLens("ceo"), false);
});

// Conversation simulation contract (owner request 2026-11-30).
function convTask(overrides = {}) {
  return {
    kind: "conversation", title: "模拟会议",
    roles: [{ key: "frontend", label: "前端" }, { key: "qa", label: "测试" }],
    turns: [
      { kind: "counterpart", role: "frontend", en: "When is the freeze?", zh: "何时冻结？", intent: "问日期" },
      { kind: "learner", brief: "Commit to week 1.", timeLimitSec: 45, focus: ["日期承诺"] },
      { kind: "counterpart", role: "qa", en: "How do we test it?", zh: "怎么测？", intent: "问可测性" },
      { kind: "learner", brief: "Explain staging drills.", timeLimitSec: 30, focus: ["演练"] },
    ],
    ...overrides,
  };
}

test("conversation task parses with a multi-role scripted cast", async () => {
  const s = await parseScenario(validInput({ tasks: [convTask()] }));
  const t = s.tasks[0];
  assert.equal(t.kind, "conversation");
  assert.equal(t.roles.length, 2);
  assert.equal(t.turns.filter(x => x.kind === "learner").length, 2);
});

test("conversation rejects single-role, learner-first, over-long, and off-cast scripts", async () => {
  const single = convTask({ turns: [
    { kind: "counterpart", role: "frontend", en: "When?", zh: "何时？", intent: "问" },
    { kind: "learner", brief: "Week 1.", timeLimitSec: 30, focus: ["日期"] },
    { kind: "counterpart", role: "frontend", en: "Sure?", zh: "确定？", intent: "追问" },
  ]});
  await assert.rejects(() => parseScenario(validInput({ tasks: [single] })));
  const learnerFirst = convTask({ turns: [
    { kind: "learner", brief: "Open.", timeLimitSec: 30, focus: ["开场"] },
    ...convTask().turns.slice(1),
  ]});
  await assert.rejects(() => parseScenario(validInput({ tasks: [learnerFirst] })));
  const tooMany = convTask({ turns: [
    ...convTask().turns,
    { kind: "counterpart", role: "qa", en: "More?", zh: "还有？", intent: "追问" },
    { kind: "learner", brief: "More.", timeLimitSec: 30, focus: ["x"] },
    { kind: "counterpart", role: "frontend", en: "More?", zh: "还有？", intent: "追问" },
    { kind: "learner", brief: "More.", timeLimitSec: 30, focus: ["x"] },
    { kind: "counterpart", role: "qa", en: "More?", zh: "还有？", intent: "追问" },
    { kind: "learner", brief: "More.", timeLimitSec: 30, focus: ["x"] },
  ]});
  await assert.rejects(() => parseScenario(validInput({ tasks: [tooMany] })));
  const offCast = convTask({ turns: convTask().turns.map(x => x.kind === "counterpart" ? { ...x, role: "ceo" } : x) });
  await assert.rejects(() => parseScenario(validInput({ tasks: [offCast] })));
});

// Realistic meeting simulation contract (owner correction 2026-11-30).
function meetingTask(overrides = {}) {
  return {
    kind: "meeting", title: "站会", setting: "每日站会",
    roles: [{ key: "pm", label: "PM" }, { key: "backend", label: "后端" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Quick standup.", zh: "快速站会。" },
      { kind: "say", role: "backend", move: "update", en: "Schema frozen.", zh: "schema 冻结。" },
      { kind: "act", expect: "update", brief: "Your update.", timeLimitSec: 30, focus: ["三段"] },
      { kind: "say", role: "pm", move: "close", en: "Done.", zh: "结束。" },
    ],
    ...overrides,
  };
}

test("meeting task parses with open/close bookends and a learner act", async () => {
  const s = await parseScenario(validInput({ tasks: [meetingTask()] }));
  const t = s.tasks[0];
  assert.equal(t.kind, "meeting");
  assert.equal(t.turns[0].move, "open");
  assert.equal(t.turns[t.turns.length - 1].move, "close");
});

test("meeting rejects missing bookends, no act, single role, and unpaired Q&A", async () => {
  const noOpen = meetingTask({ turns: meetingTask().turns.slice(1) });
  await assert.rejects(() => parseScenario(validInput({ tasks: [noOpen] })));
  const noClose = meetingTask({ turns: meetingTask().turns.slice(0, -1) });
  await assert.rejects(() => parseScenario(validInput({ tasks: [noClose] })));
  const noAct = meetingTask({ turns: [
    { kind: "say", role: "pm", move: "open", en: "Hi.", zh: "嗨。" },
    { kind: "say", role: "backend", move: "update", en: "Done.", zh: "完成。" },
    { kind: "say", role: "pm", move: "close", en: "Bye.", zh: "再见。" },
  ]});
  await assert.rejects(() => parseScenario(validInput({ tasks: [noAct] })));
  const singleRole = meetingTask({ turns: meetingTask().turns.map(x => x.kind === "say" ? { ...x, role: "pm" } : x) });
  await assert.rejects(() => parseScenario(validInput({ tasks: [singleRole] })));
  // question to learner not followed by an answer act
  const unpaired = meetingTask({ turns: [
    { kind: "say", role: "pm", move: "open", en: "Hi.", zh: "嗨。" },
    { kind: "say", role: "pm", move: "question", to: "learner", en: "Status?", zh: "状态？" },
    { kind: "say", role: "backend", move: "update", en: "Done.", zh: "完成。" },
    { kind: "act", expect: "update", brief: "Update.", timeLimitSec: 30, focus: ["x"] },
    { kind: "say", role: "pm", move: "close", en: "Bye.", zh: "再见。" },
  ]});
  await assert.rejects(() => parseScenario(validInput({ tasks: [unpaired] })));
  // learner ask not followed by a scripted answer
  const askUnpaired = meetingTask({ turns: [
    { kind: "say", role: "pm", move: "open", en: "Hi.", zh: "嗨。" },
    { kind: "act", expect: "ask", to: "pm", brief: "Ask.", timeLimitSec: 30, focus: ["x"] },
    { kind: "say", role: "backend", move: "update", en: "Done.", zh: "完成。" },
    { kind: "say", role: "pm", move: "close", en: "Bye.", zh: "再见。" },
  ]});
  await assert.rejects(() => parseScenario(validInput({ tasks: [askUnpaired] })));
});

test("meeting accepts bidirectional Q&A (question→answer act, ask→answer say)", async () => {
  const t = meetingTask({ turns: [
    { kind: "say", role: "pm", move: "open", en: "Hi.", zh: "嗨。" },
    { kind: "say", role: "pm", move: "question", to: "learner", en: "Risk?", zh: "风险？" },
    { kind: "act", expect: "answer", brief: "Answer.", timeLimitSec: 30, focus: ["x"] },
    { kind: "act", expect: "ask", to: "backend", brief: "Ask.", timeLimitSec: 30, focus: ["y"] },
    { kind: "say", role: "backend", move: "answer", to: "learner", en: "Yes.", zh: "是。" },
    { kind: "say", role: "pm", move: "close", en: "Bye.", zh: "再见。" },
  ]});
  const s = await parseScenario(validInput({ tasks: [t] }));
  assert.equal(s.tasks[0].turns.filter(x => x.kind === "act").length, 2);
});
