// V2 dev-cycle meetings — QA lens × test case review (用例评审). Original:
// leading the review with coverage rationale (classes / boundaries / failure
// paths), risk-ranked trimming, and testability asks to dev.
import type { ScenarioInput } from "../scenario";

export const testCaseReviewQa: ScenarioInput = {
  id: "test-case-review-qa",
  version: "v1",
  surface: "test-case-review",
  roleLens: "qa",
  situation: {
    zh: "你是测试工程师，主持支付模块的用例评审。讲覆盖逻辑而不是念用例：等价类与边界（金额上下限、币种精度）、失败路径（超时、重复回调）、风险优先级（资金路径 P0）。开发质疑「用例太多」时，按风险裁剪并记录被裁项与 owner，同时向开发要可测性钩子（回调重放）。目标是覆盖共识与风险取舍，不是走过场签字。",
    en: "Case review — I'll walk the coverage rationale, not read every case: equivalence classes and boundaries on amount, failure paths (timeout, duplicate callback), P0 on the money path. If we trim, we trim by risk and log what we dropped with an owner — and I need a callback-replay hook from dev to drive the retry paths.",
  },
  phraseBank: [
    ["The coverage rationale is …", "覆盖逻辑是…"],
    ["These cases map to … (risk / boundary)", "这些用例对应…（风险/边界）"],
    ["If we trim, we trim by …", "如果要裁剪，按…来裁"],
    ["I need … to make … testable", "我需要…来让…可测"],
  ],
  collocations: [
    ["equivalence class", "等价类"],
    ["boundary value", "边界值"],
    ["risk-based prioritization", "基于风险的优先级"],
  ],
  registerLadders: [
    {
      direct: "All 60 cases are mandatory. No discussion.",
      softened: "The cases cover boundaries and failure paths; let's review the priority together.",
      diplomatic: "Rather than read all 60 cases, let me walk the coverage logic: boundaries on amount, duplicate-callback and timeout paths, P0 on the money path. If we trim for time, let's trim by risk and log what we dropped with an owner — and could dev add a replay hook so the timeout path is testable?",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds, open the case review: coverage rationale (classes / boundaries / failure paths), risk ranking, and what you need from dev to make the hard paths testable.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Dev says '60 cases is too many — cut half.' What's the strongest response?",
      choices: [
        "Fine, cut the last 30 so the meeting ends on time.",
        "Let's rank by risk: keep the money-path and failure cases, trim low-risk duplicates, and log what we dropped with an owner.",
        "QA decides coverage alone; dev shouldn't question the cases.",
      ],
      answer: 1,
      why: "用例评审的产出是覆盖共识与风险取舍：按风险裁剪并记录被裁项与责任人，既尊重工期又不丢资金路径。其余选项是放弃原则或拒绝协作。",
    },
  ],
  successCriteria: [
    "讲覆盖逻辑（等价类/边界/失败路径），不逐条念用例",
    "优先级与风险挂钩（资金路径 P0）",
    "裁剪有依据、有记录、有 owner",
    "向开发要可测性支持，而不是单方面摊派",
  ],
  rubricRef: "workplace-test-case-review-v1",
  provenance: "original",
};
