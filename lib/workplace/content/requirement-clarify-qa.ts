// V2 M2 — QA lens × requirement clarification. Original scenario: push an
// ambiguous story toward testable acceptance criteria (boundaries, error
// paths, observability) before development starts.
import type { ScenarioInput } from "../scenario";

export const requirementClarifyQa: ScenarioInput = {
  id: "requirement-clarify-qa",
  version: "v1",
  surface: "requirement-clarify",
  roleLens: "qa",
  situation: {
    zh: "你是测试工程师。故事写「上传失败时给用户提示」，但没定义哪些失败、提示什么、是否可重试、失败是否留痕。你要在 refinement 上把它推成可测试的验收标准：枚举失败类别（网络 / 格式 / 超限）、每类的期望行为与文案、重试与日志要求。用「我怎么测」的视角提问，而不是替 PM 写需求。",
    en: "Refinement — 'show an error when upload fails' isn't testable yet. Which failures: network, wrong format, over size? What should each show, can the user retry, and do we log it? Let's turn those into acceptance criteria.",
  },
  phraseBank: [
    ["How would we test …?", "我们怎么测试…？"],
    ["What's the expected behavior when …?", "当…时期望行为是什么？"],
    ["Should we distinguish … from …?", "我们要区分…和…吗？"],
    ["Could we write this as …?", "我们能否把它写成…？"],
    ["What should the user see / be able to do?", "用户应该看到什么 / 能做什么？"],
  ],
  collocations: [
    ["testable acceptance criteria", "可测试的验收标准"],
    ["error path", "错误路径"],
    ["retry affordance", "重试入口"],
    ["boundary value", "边界值"],
  ],
  registerLadders: [
    {
      direct: "This story is untestable. Rewrite it.",
      softened: "I can't write test cases from this story yet — the failure cases aren't defined.",
      diplomatic: "Could we enumerate the failure classes and the expected behavior for each? Then I can turn them straight into acceptance criteria and we'll know what 'done' means.",
    },
  ],
  tasks: [
    {
      kind: "written-artifact",
      genre: "ticket",
      brief: "Write the clarification as a ticket comment: three failure classes, expected user-visible behavior for each, retry / logging requirements, phrased as proposed acceptance criteria.",
      wordRange: [80, 140],
      structureHints: ["Failure classes", "Expected behavior per class", "Retry + logging", "Proposed acceptance criteria"],
    },
    {
      kind: "clarify-mcq",
      prompt: "Which acceptance criterion is testable?",
      choices: [
        "The upload error message should be friendly.",
        "When a file exceeds 10MB, upload is rejected before transfer, the user sees 'File too large (max 10MB)', and the event is logged with file size.",
        "Uploads should work well in most cases.",
      ],
      answer: 1,
      why: "可测试标准 = 触发条件 + 可观察行为 + 留痕。第二项三者可断言；「friendly」「work well」无法判定通过与否。",
    },
  ],
  successCriteria: [
    "枚举失败类别与边界条件",
    "每类给出可观察的期望行为",
    "以验收标准形式输出，可直接转测试用例",
    "提问视角是「怎么测」，不越位替 PM 决策",
  ],
  rubricRef: "workplace-requirement-clarify-v1",
  provenance: "original",
};
