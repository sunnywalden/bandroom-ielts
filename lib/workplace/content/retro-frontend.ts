// V2 full role matrix — frontend lens × retro. Original: design-handoff
// rework cluster — propose token freeze plus early component review, own it.
import type { ScenarioInput } from "../scenario";

export const retroFrontend: ScenarioInput = {
  id: "retro-frontend",
  version: "v1",
  surface: "retro",
  roleLens: "frontend",
  situation: {
    zh: "你是前端工程师，在总结会上贡献：本迭代返工工时约 3 人日，全部来自设计交接后 token 与组件规格变更。blameless 归因流程——设计冻结没有明确时点，前端按未冻结 spec 开工。提议两条：token 冻结日进里程碑、组件开发前 30 分钟设计-前端对齐会；认领与设计师定流程，下迭代用返工工时验证。",
    en: "Retro from frontend: about three person-days of rework, all from token and spec changes after handoff. Process cause: no explicit design-freeze point, so we build against a moving spec. Two proposals — a token-freeze date in the milestones, and a 30-minute design/frontend alignment before component work. I'll own the process with design; we verify by rework hours next retro.",
  },
  phraseBank: [
    ["… person-days of rework, all from …", "…人日返工，全部来自…"],
    ["The process gap is …", "流程缺口是…"],
    ["I propose … and …", "我提议…与…"],
    ["I'll own … with …; verify by …", "我与…认领…；用…验证"],
  ],
  collocations: [
    ["design freeze", "设计冻结"],
    ["rework hours", "返工工时"],
    ["handoff alignment", "交接对齐"],
  ],
  registerLadders: [
    {
      direct: "Design keeps changing specs after handoff. That's the problem.",
      softened: "Post-handoff changes caused most of our rework; the freeze point needs defining.",
      diplomatic: "Three person-days of rework this sprint, all post-handoff spec changes. The gap is process: we have no freeze point, so components start against a moving target. I'd propose a token-freeze milestone and a 30-minute alignment before component work — I'll set it up with design this week, and we check rework hours next retro to see if it worked.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: quantify the rework, name the blameless process gap, propose the two process changes, and claim the action with its verification.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "ticket",
      brief: "Write your retro action ticket: rework data, process gap, the two proposed changes, owner + due, and the verification metric for next retro.",
      wordRange: [50, 90],
      structureHints: ["Rework data", "Process gap", "Changes + owner + due", "Verification"],
    },
  ],
  successCriteria: [
    "返工量化，归因流程不指责设计",
    "提议是可执行流程（冻结日/对齐会）",
    "行动认领带到期与验证",
    "语气共同改进，不甩锅",
  ],
  rubricRef: "workplace-retro-v1",
  provenance: "original",
};
