// V2 M2 lifecycle matrix — fullstack lens × project kickoff. Original: owning
// an end-to-end vertical slice at mobilization — slice definition, demo-able
// milestones, and the cross-layer risks only a fullstack owner sees.
import type { ScenarioInput } from "../scenario";

export const kickoffFullstack: ScenarioInput = {
  id: "kickoff-fullstack",
  version: "v1",
  surface: "kickoff",
  roleLens: "fullstack",
  situation: {
    zh: "项目动员会，你作为全栈认领一条端到端纵切（下单 → 支付 → 回执）。提案：按可 demo 的纵切排里程碑（第一周末走通 happy path，第二周补错误路径与回执邮件），并指出只有跨层视角才看得见的风险（支付回调与前端状态机的时序竞态）。动员会上把纵切边界与里程碑变成共识。",
    en: "Kickoff — I'll own the order→payment→receipt slice end to end. Milestones as demo-able slices: happy path by end of week 1, error paths and receipt email in week 2. One cross-layer risk to log: the race between the payment callback and the frontend state machine.",
  },
  phraseBank: [
    ["I'll own … end to end", "我端到端认领…"],
    ["Milestone 1 is demo-able: …", "里程碑 1 可 demo：…"],
    ["The cross-layer risk is …", "跨层风险是…"],
    ["Slice boundary: … in, … out", "纵切边界：…在内，…在外"],
  ],
  collocations: [
    ["vertical slice", "纵向切片"],
    ["happy path", "主路径"],
    ["state-machine race", "状态机竞态"],
  ],
  registerLadders: [
    {
      direct: "I'll do everything myself, don't worry about layers.",
      softened: "I can own the slice across layers, with demo-able milestones.",
      diplomatic: "Owning the slice end to end lets us demo real progress weekly. I'd log the callback/state-machine race now with a spike in week 1, so the cross-layer risk has an owner before it becomes an incident.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds at kickoff: define your slice boundary, two demo-able milestones, and one cross-layer risk with a mitigation spike.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "prd-summary",
      brief: "Write the slice ownership section of the minutes: boundary (in/out), milestone demos with dates, cross-layer risk + spike owner.",
      wordRange: [70, 120],
      structureHints: ["Slice boundary", "Milestone demos + dates", "Cross-layer risk + spike"],
    },
  ],
  successCriteria: [
    "纵切边界明确（in / out）",
    "里程碑以可 demo 行为定义",
    "跨层风险带验证动作（spike）",
    "认领语气是承诺加透明，不是大包大揽",
  ],
  rubricRef: "workplace-kickoff-v1",
  provenance: "original",
};
