// V2 M2 — backend lens × code review. Original scenario: a PR renames a public
// API field without a deprecation path; review asks for contract-safe change
// management (versioning / dual-write / deprecation window).
import type { ScenarioInput } from "../scenario";

export const codeReviewBackend: ScenarioInput = {
  id: "code-review-backend",
  version: "v1",
  surface: "code-review",
  roleLens: "backend",
  situation: {
    zh: "你是后端工程师，review 一个把公共 API 响应字段 `user_name` 直接改名为 `displayName` 的 PR。下游有三个已知消费方。你要指出这是 breaking change，要求兼容路径（保留旧字段一个 deprecation 窗口或走版本化），并建议补契约测试。语气是保护系统，不是否决同事。",
    en: "Review — renaming `user_name` to `displayName` in the public response breaks three known consumers. Can we keep the old field for one deprecation window, or gate this behind v2, and add a contract test?",
  },
  phraseBank: [
    ["This is a breaking change for …", "这对…来说是 breaking change"],
    ["Could we keep … for a deprecation window?", "能否保留…一个弃用窗口？"],
    ["Downstream consumers include …", "下游消费方包括…"],
    ["Let's add a contract test for …", "我们给…加一个契约测试吧"],
    ["Safer path would be …", "更稳妥的路径是…"],
  ],
  collocations: [
    ["breaking change", "破坏性变更"],
    ["deprecation window", "弃用窗口"],
    ["contract test", "契约测试"],
    ["downstream consumer", "下游消费方"],
  ],
  registerLadders: [
    {
      direct: "You can't rename a public field. Revert this.",
      softened: "Renaming a public field breaks consumers, so we need a compatible path before merge.",
      diplomatic: "I like the cleaner name — could we ship it additively first (both fields, deprecation header), then remove `user_name` after the window? That keeps the three consumers green.",
    },
  ],
  tasks: [
    {
      kind: "written-artifact",
      genre: "review-comment",
      brief: "Write a review comment: identify the breaking change and affected consumers, propose a compatible rollout (dual field / versioning + deprecation window), and request a contract test.",
      wordRange: [80, 140],
      structureHints: ["Breaking change + consumers", "Compatible rollout proposal", "Deprecation window", "Contract test request"],
    },
    {
      kind: "clarify-mcq",
      prompt: "Which rollout keeps existing API consumers working?",
      choices: [
        "Rename the field now and email consumers to adapt quickly.",
        "Add `displayName` alongside `user_name`, mark the old field deprecated with a sunset date, remove it after the window.",
        "Rename it and add a try/catch in the client SDKs.",
      ],
      answer: 1,
      why: "兼容路径 =  additive 变更 + 明确弃用窗口。第二项让旧消费方继续工作并有迁移时间；第一项把成本转嫁下游，第三项掩盖而非解决契约破坏。",
    },
  ],
  successCriteria: [
    "识别 breaking change 并点名受影响消费方",
    "提出兼容路径（双字段 / 版本化 + 弃用窗口）",
    "要求契约测试防回归",
    "肯定改进意图，语气协作",
  ],
  rubricRef: "workplace-code-review-v1",
  provenance: "original",
};
