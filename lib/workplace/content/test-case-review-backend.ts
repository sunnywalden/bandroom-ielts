// V2 dev-cycle meetings — backend lens × test case review (用例评审). Original:
// the dev's contribution — internal failure paths QA can't see, and owned
// testability support (fixtures, replay hook) instead of just pointing gaps.
import type { ScenarioInput } from "../scenario";

export const testCaseReviewBackend: ScenarioInput = {
  id: "test-case-review-backend",
  version: "v1",
  surface: "test-case-review",
  roleLens: "backend",
  situation: {
    zh: "你是后端工程师，参加 QA 的支付回调用例评审。你的价值是补 QA 看不到的内部失败路径：部分成功（扣款成功但通知失败）、幂等键冲突、重试风暴；并给可测性支持（回调重放钩子、种子数据）。对漏掉的路径用「我来补 fixture」收尾并带日期，而不是只指出问题。",
    en: "Case review from the dev side — the cases miss internal failure paths: partial success (charged but the notification failed), idempotency-key collisions, retry storms. I'll own a callback-replay hook and seed fixtures this week so QA can actually drive those paths.",
  },
  phraseBank: [
    ["One path the cases don't cover yet: …", "用例还没覆盖的一条路径：…"],
    ["Internally, … can fail partially", "内部…可能部分失败"],
    ["I'll provide … (fixture / hook)", "我来提供…（fixture/钩子）"],
    ["That's testable if …", "如果…就可测"],
  ],
  collocations: [
    ["partial failure", "部分失败"],
    ["idempotency key", "幂等键"],
    ["callback replay", "回调重放"],
  ],
  registerLadders: [
    {
      direct: "These cases won't catch the real bugs. QA missed the internals.",
      softened: "A few internal failure paths aren't covered yet; I can help expose them.",
      diplomatic: "The coverage looks solid on the API surface. Two internal paths I'd add: partial success — charged but the notification fails — and idempotency-key collisions under retry. I'll own a callback-replay hook and seed fixtures by Friday so those paths are drivable, not theoretical.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds as the dev in case review: name one missing internal failure path, its impact, and the testability support you'll own with a date.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "review-comment",
      brief: "Write your case-review comment: the missing paths (partial failure, idempotency collision), why they matter, and the fixture/hook you commit to with a date.",
      wordRange: [50, 90],
      structureHints: ["Missing paths", "Impact", "Testability commitment + date"],
    },
  ],
  successCriteria: [
    "补的是内部失败路径，不是重复 QA 已覆盖项",
    "影响讲清（资金/一致性）",
    "可测性支持自己认领并带时间",
    "语气是补位协作，不是指责 QA",
  ],
  rubricRef: "workplace-test-case-review-v1",
  provenance: "original",
};
