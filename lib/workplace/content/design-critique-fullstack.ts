// V2 dev-cycle reviews — fullstack lens × design critique (end-to-end flow).
// Original: the cross-layer seams only a fullstack view sees — async callback
// vs sync state machine, undefined failure paths, divergent receipt state.
import type { ScenarioInput } from "../scenario";

export const designCritiqueFullstack: ScenarioInput = {
  id: "design-critique-fullstack",
  version: "v1",
  surface: "design-critique",
  roleLens: "fullstack",
  situation: {
    zh: "你是全栈工程师，在端到端设计评审上看「下单 → 支付 → 回执」流程设计。每层单看都合理，但接缝有问题：支付回调是异步的，前端状态机却假设同步返回（超时后用户永远看转圈）；失败路径没定义用户看到什么；回执邮件与订单状态可能不一致。把跨层时序讲清（谁先谁后、失败时谁兜底），并提议第一周用一个纵切 spike 先验证接缝。",
    en: "End-to-end design review — each layer looks fine alone, but the seams break: the callback is async while the state machine assumes sync, failure paths show the user nothing, and the receipt can diverge from order state. Let's define the sequence and the reconciliation owner, and spike the seam in week 1.",
  },
  phraseBank: [
    ["Each layer works alone, but the seam …", "每层单看可行，但接缝…"],
    ["The sequence is …; if … fails, …", "时序是…；如果…失败，…"],
    ["Who owns … when …?", "…时谁负责…？"],
    ["Could we spike the seam first?", "我们能否先验证接缝？"],
  ],
  collocations: [
    ["cross-layer seam", "跨层接缝"],
    ["async callback", "异步回调"],
    ["failure path", "失败路径"],
  ],
  registerLadders: [
    {
      direct: "This flow is broken. Frontend and backend don't match.",
      softened: "The async callback and the frontend state machine need a defined sequence.",
      diplomatic: "The happy path reads well. The seam I'd resolve first: the callback is async, but the state machine assumes a sync result — under timeout the user sees a spinner forever. Could we define the pending/failed states and who reconciles them, and spike that seam in week 1 before the rest hardens?",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: name one cross-layer seam, the sequence that breaks it, the user-visible consequence, and your spike proposal with an owner.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "A design shows 'payment succeeds → show receipt'. What's the strongest cross-layer critique?",
      choices: [
        "The receipt page needs a nicer layout.",
        "The callback is async and can arrive late or twice — the design needs pending/duplicate states and a reconciliation owner, or users see a spinner forever or two receipts.",
        "Backend should make the callback synchronous.",
      ],
      answer: 1,
      why: "跨层评审的价值是发现单层看不到的时序与失败接缝：异步回调的迟到/重复需要状态定义与兜底负责人。其余是视觉意见，或把问题推回不现实的同步假设。",
    },
  ],
  successCriteria: [
    "指出的是跨层接缝，不是单层细节",
    "时序与失败后果讲清（用户看到什么）",
    "兜底有 owner，验证有 spike",
    "语气是补全设计，不是推翻设计",
  ],
  rubricRef: "workplace-design-critique-v1",
  provenance: "original",
};
