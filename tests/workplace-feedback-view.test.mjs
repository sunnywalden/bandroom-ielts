// V2 Phase A — unit tests for workplace feedback parsing, sorting, and stage status.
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

const {
  parseWorkplaceFeedback,
  recordingIdFromEvidence,
  sortTierScenarios,
  stageStatusLabel,
} = await import("../app/workplace/feedback-view.ts");
const { summarizeWorkplaceProgress } = await import("../app/workplace/workplace-types.ts");

const REAL_PROD_FEEDBACK = `一、评估

任务成功对照

进展与计划简洁对照
观察到。学习者用 "The payment schema freezes end of day today" 交代了冻结时间点，并用 "I'll ship the mock by 3 .m." 给出了今日交付计划，两句完成对照，符合站会简洁要求。

风险提前暴露并量化影响
部分观察。学习者提到 "So front end can keep wiring without rework"，点出了不交付 mock 会导致返工的风险，但未量化具体影响（例如耗时或阻塞范围）。

带上需要的决定与责任人
观察到。学习者以 "I'll ship the mock" 明确了责任人是自己，并以 "by 3 .m." 给出了时间承诺，无需额外决定即可推进。

不展开实现细节
本次未观察。本次回答中出现了底层锁表细节说明。

总体判断：学习者完成了核心承诺；未发现可核实的音素错误。
二、精确引文

"The payment schema freezes end of day today and I'll ship the mock by 3 .m. So front end can keep wiring without rework."
三、建议改写

Softened:
"The payment schema will be frozen by end of day today, and I'm planning to ship the mock by 3 p.m."

Diplomatic:
"Just a heads-up: the payment schema freezes end of day today. Does that timing work for you?"
四、修改原因

1. 已校准韵律证据显示本次提交总时长 7.92 秒，停顿次数为 0。
2. 语气上当前版本偏 direct。
五、下一步

练习在承诺与目的之间插入一个短停顿：朗读 "I'll ship the mock by 3 p.m. [停顿] so frontend can keep wiring"。
六、建议自听对比（非错误断言）：
1. 在 1.71 秒处的 end，可对比标准读音自听判断。
2. 在 3.77 秒处的 mock，可对比标准读音自听判断。
七、你的发音画像（建议性质）：
音素断言门当前关闭（无类别达到 Wilson 95% 下界 0.70）。
【T1 可靠性披露】本次停顿检测阈值倍数 1.60（来源：default_insufficient_labels）。`;

const CRITERIA = [
  "进展与计划简洁对照",
  "风险提前暴露并量化影响",
  "带上需要的决定与责任人",
  "不展开实现细节",
];

test("parseWorkplaceFeedback extracts three-state criteria, self-listen timestamps, next step, and disclosures", () => {
  const parsed = parseWorkplaceFeedback(REAL_PROD_FEEDBACK, CRITERIA);
  assert.equal(parsed.structured, true);
  assert.equal(parsed.criteria.length, 4);
  assert.equal(parsed.criteria[0].state, "observed");
  assert.equal(parsed.criteria[1].state, "partial");
  assert.equal(parsed.criteria[2].state, "observed");
  assert.equal(parsed.criteria[3].state, "unobserved");
  assert.ok(parsed.criteria[1].detail.includes("未量化具体影响"));
  assert.ok(parsed.overall.includes("未发现可核实的音素错误"));
  assert.ok(parsed.quote.includes("The payment schema freezes end of day today"));
  assert.ok(parsed.rewrites.includes("Diplomatic:"));
  assert.ok(parsed.reasons.includes("7.92 秒"));
  assert.ok(parsed.nextStep.includes("3 p.m. [停顿]"));
  assert.deepEqual(
    parsed.selfListen.map(p => ({ sec: p.sec, word: p.word })),
    [{ sec: 1.71, word: "end" }, { sec: 3.77, word: "mock" }],
  );
  assert.equal(parsed.disclosures.length, 2);
  assert.ok(parsed.disclosures[0].includes("Wilson 95%"));
  assert.ok(parsed.disclosures[1].includes("T1 可靠性披露"));
});

test("parseWorkplaceFeedback falls back cleanly for short unstructured MCQ explanations", () => {
  const parsed = parseWorkplaceFeedback("选 B 正确：提前暴露风险换取决策余量。", CRITERIA);
  assert.equal(parsed.structured, false);
  assert.equal(parsed.selfListen.length, 0);
  assert.equal(parsed.disclosures.length, 0);
});

test("recordingIdFromEvidence extracts UUID from grounded audio evidence", () => {
  assert.equal(
    recordingIdFromEvidence("录音 82e1c56f-bbfd-43e0-8788-063055175766；已校准韵律证据：总时长 7.92 秒"),
    "82e1c56f-bbfd-43e0-8788-063055175766",
  );
  assert.equal(recordingIdFromEvidence("text only evidence"), null);
});

test("sortTierScenarios orders daily surfaces by priority instead of alphabetical ID", () => {
  const dailyOrder = ["standup", "code-review", "debug-help", "async-message"];
  const unsorted = [
    { id: "async-message-backend", surface: "async-message", roleLens: "backend", level: "foundation" },
    { id: "debug-help-backend", surface: "debug-help", roleLens: "backend", level: "working" },
    { id: "standup-frontend", surface: "standup", roleLens: "frontend", level: "foundation" },
    { id: "code-review-backend", surface: "code-review", roleLens: "backend", level: "working" },
  ];
  const sorted = sortTierScenarios(unsorted, dailyOrder);
  assert.deepEqual(sorted.map(s => s.surface), ["standup", "code-review", "debug-help", "async-message"]);
});

test("stageStatusLabel returns human-readable Chinese status across stages", () => {
  assert.ok(stageStatusLabel("queued").includes("评审队列"));
  assert.ok(stageStatusLabel("running", "acoustic", "speaking").includes("分析声学与节奏"));
  assert.ok(stageStatusLabel("running", "explain", "text").includes("对照任务标准"));
  assert.ok(stageStatusLabel("done").includes("已完成"));
  assert.ok(stageStatusLabel("blocked", null, "speaking", "model_provider_arrears").includes("额度不足"));
  assert.ok(stageStatusLabel("blocked", null, "speaking", "model_auth_failed").includes("凭证"));
  assert.ok(stageStatusLabel("blocked", null, "speaking", "invalid_audio_format").includes("重新录制"));
});

test("summarizeWorkplaceProgress aggregates observable attempts and subjective readiness honestly", () => {
  const summary = summarizeWorkplaceProgress({
    recentAttempts: [
      { attemptId: "a1", scenarioId: "standup-backend", surface: "standup", roleLens: "backend", taskIndex: 0, criteriaSummary: { observed: 3, partial: 1, unobserved: 0 }, at: "2026-12-01T01:00:00Z" },
      { attemptId: "a2", scenarioId: "triage-qa", surface: "triage", roleLens: "qa", taskIndex: 0, criteriaSummary: { observed: 2, partial: 1, unobserved: 1 }, at: "2026-12-01T02:00:00Z" },
    ],
    phrasebook: [{ id: "p1", en: "Quick heads-up", zh: "提前同步", scenarioId: "standup-backend", surface: "standup", roleLens: "backend", savedAt: "2026-12-01T00:00:00Z" }],
    readiness: [
      { attemptId: "a1", scenarioId: "standup-backend", surface: "standup", roleLens: "backend", level: "ready", at: "2026-12-01T01:05:00Z" },
      { attemptId: "a2", scenarioId: "triage-qa", surface: "triage", roleLens: "qa", level: "not_ready", at: "2026-12-01T02:05:00Z" },
    ],
  });
  assert.equal(summary.totalAttempts, 2);
  assert.equal(summary.uniqueSurfaces, 2);
  assert.equal(summary.phrasebookCount, 1);
  assert.equal(summary.readinessCount, 2);
  assert.equal(summary.readyOrNotesCount, 1);
  assert.equal(summary.bySurface[0].surface, "triage");
  assert.equal(summary.bySurface[0].latestReadiness, "not_ready");
  assert.equal(summary.bySurface[1].observed, 3);
});

test("parseWorkplaceFeedback handles transcript-only feedback omitting sections 6 and 7 cleanly", () => {
  const criteria = ["用一句话说明延迟原因", "给出明确的新时间点"];
  const raw = [
    "（一）任务成功标准观察",
    "- 用一句话说明延迟原因：已观察到 — 清楚说明了接口限流导致的阻塞。",
    "- 给出明确的新时间点：部分观察到 — 提到了今天下午，但缺少具体时间。",
    "（二）原文精准引用",
    "\"The payment webhook is throttled so we will finish it this afternoon.\"",
    "（三）更地道的团队替代表达（2-3 句）",
    "\"The payment webhook hit rate limits, so I am aiming for 4 PM SGT to wrap this up.\"",
    "（四）为什么这样更好",
    "把抽象的“下午”换成明确时刻，减少跨时区追问。",
    "（五）下一步只练这一件事",
    "重练结尾一句：\"I'll post an update by 4 PM SGT.\"",
  ].join("\n");
  const parsed = parseWorkplaceFeedback(raw, criteria);
  assert.equal(parsed.structured, true);
  assert.equal(parsed.criteria.length, 2);
  assert.equal(parsed.criteria[0].state, "observed");
  assert.equal(parsed.criteria[1].state, "partial");
  assert.equal(parsed.selfListen.length, 0);
  assert.equal(parsed.disclosures.length, 0);
});
