// V2 M2 — fullstack lens × requirement clarification. Original scenario: an
// ambiguous "export" ticket before sprint planning; ask precise questions and
// propose a scope split instead of silently guessing.
import type { ScenarioInput } from "../scenario";

export const requirementClarifyFullstack: ScenarioInput = {
  id: "requirement-clarify-fullstack",
  version: "v1",
  surface: "requirement-clarify",
  roleLens: "fullstack",
  situation: {
    zh: "你是全栈工程师。PM 的 ticket 只写「支持导出报表」，没写格式、数据范围、权限和量级。排期前你要澄清：问闭合式问题（CSV 还是 Excel？当前筛选结果还是全量？谁能导出？十万行怎么办？），并提议先做 MVP 切片、其余进 backlog，而不是自己猜着做。",
    en: "Before we commit this sprint — 'export reports' could mean a lot of things. CSV or Excel? Current filter or all data? Who's allowed to export, and what happens at 100k rows? Could we ship a CSV-of-current-filter MVP first?",
  },
  phraseBank: [
    ["Could you clarify whether … or …?", "能否澄清是…还是…？"],
    ["What's the expected volume …?", "预期量级是多少？"],
    ["Who should be able to …?", "谁应该能够…？"],
    ["Could we split this into … and …?", "我们能否把它拆成…和…？"],
    ["I'd propose we ship … first", "我建议先交付…"],
  ],
  collocations: [
    ["acceptance criteria", "验收标准"],
    ["scope split", "范围拆分"],
    ["MVP slice", "MVP 切片"],
    ["edge case", "边界情况"],
  ],
  registerLadders: [
    {
      direct: "This ticket is too vague to build.",
      softened: "I need a few details before I can estimate this ticket.",
      diplomatic: "To estimate this safely, could we pin down format, data scope, and permissions? I'd suggest a CSV-of-current-filter MVP this sprint and queue the rest — does that match what users need first?",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds with the PM, ask two closed clarification questions about the export ticket and propose an MVP split.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "prd-summary",
      brief: "Write the agreed-scope summary after clarification: MVP definition (format / scope / permission / volume limit), explicit non-goals for this sprint, and open questions parked in backlog.",
      wordRange: [80, 140],
      structureHints: ["MVP definition", "Non-goals this sprint", "Parked questions"],
    },
    {
      kind: "clarify-mcq",
      prompt: "Which question most reduces estimation risk for the export ticket?",
      choices: [
        "Do users like exports?",
        "Should the export include all rows or the current filter, and what's the largest expected row count?",
        "Can we do it by Friday?",
      ],
      answer: 1,
      why: "数据范围与量级直接决定架构（同步下载 vs 异步任务）与工期，是估算风险最大的未知；其余两项不约束实现。",
    },
  ],
  successCriteria: [
    "问题闭合、可回答（选项式而非开放抱怨）",
    "覆盖格式 / 范围 / 权限 / 量级中的关键未知",
    "提出 MVP 拆分与明确 non-goals",
    "不自行假设需求，澄清后再承诺",
  ],
  rubricRef: "workplace-requirement-clarify-v1",
  provenance: "original",
};
