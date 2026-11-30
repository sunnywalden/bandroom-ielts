// V2 full role matrix — backend lens × requirement clarification. Original:
// an ambiguous "real-time sync" ask — closed questions on latency, conflict,
// and volume that expose a cheaper polling MVP.
import type { ScenarioInput } from "../scenario";

export const requirementClarifyBackend: ScenarioInput = {
  id: "requirement-clarify-backend",
  version: "v1",
  surface: "requirement-clarify",
  roleLens: "backend",
  situation: {
    zh: "你是后端工程师。需求写「多端实时同步」，但没定义可接受延迟、冲突如何解决、并发量级。你要用闭合式问题暴露真实需求（秒级还是分钟级可接受？冲突以谁为准？峰值多少设备同时在线？），并指出若分钟级可接受，轮询 + 版本号比 WebSocket 便宜一个量级，提议先做简单方案，而不是默认上最重的架构。",
    en: "'Real-time sync' needs numbers before architecture: is seconds or minutes acceptable, who wins a conflict, and how many devices at peak? If minutes is fine, polling with a version token is an order of magnitude cheaper than WebSockets — could we start there?",
  },
  phraseBank: [
    ["What latency is actually acceptable: … or …?", "实际可接受的延迟是…还是…？"],
    ["When … conflicts, which wins?", "…冲突时以谁为准？"],
    ["What's the peak …?", "峰值…是多少？"],
    ["If … is acceptable, … is cheaper because …", "如果…可接受，…更便宜，因为…"],
  ],
  collocations: [
    ["acceptable latency", "可接受延迟"],
    ["conflict resolution", "冲突解决"],
    ["version token", "版本号"],
  ],
  registerLadders: [
    {
      direct: "Real-time means WebSockets. That's a quarter of work.",
      softened: "The latency and conflict rules decide the architecture; we need them defined.",
      diplomatic: "Before we price this: is seconds-level latency a hard need, or is a minute fine? Who wins when two devices edit offline? If a minute is acceptable, polling with a version token covers it at a fraction of the cost — I'd propose that MVP and revisit push only if the numbers demand it.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds at refinement: ask two closed questions that decide the architecture (latency floor, conflict rule) and propose the cheaper alternative with its condition.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "review-comment",
      brief: "Write your refinement comment: the two undefined parameters (latency, conflict), why they decide cost, and the cheaper MVP you propose with its revisit condition.",
      wordRange: [60, 110],
      structureHints: ["Undefined parameters", "Why they decide cost", "Cheaper MVP + condition"],
    },
  ],
  successCriteria: [
    "用数字问题暴露真实需求（延迟/冲突/量级）",
    "给更省的替代方案及其成立条件",
    "不默认最重架构，也不直接拒绝",
    "把架构决定讲成需求问题，不是技术偏好",
  ],
  rubricRef: "workplace-requirement-clarify-v1",
  provenance: "original",
};
