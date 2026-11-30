// V2 full role matrix — fullstack lens × postmortem. Original: the
// end-to-end incident review — cross-layer timeline, contributing causes
// (plural), and actions that span teams.
import type { ScenarioInput } from "../scenario";

export const postmortemFullstack: ScenarioInput = {
  id: "postmortem-fullstack",
  version: "v1",
  surface: "postmortem",
  roleLens: "fullstack",
  situation: {
    zh: "你是全栈工程师，主导一次「支付成功但订单丢失」事故的复盘。跨层时间线：回调重试策略变更（后端）× 前端超时缩短 × 监控只盯单层。讲 contributing causes（多因）而不是找单一 root cause 替罪羊；行动项跨团队：契约时序用例（QA+全栈）、回调幂等（后端）、端到端告警（DevOps），各带 owner 与到期。",
    en: "Leading the postmortem for 'paid but order lost': the cross-layer timeline — a backend retry-policy change, a shortened frontend timeout, monitoring that watched each layer alone. Contributing causes, plural, not a single scapegoat root cause. Actions span teams: seam timing cases (QA + fullstack), callback idempotency (backend), end-to-end alerting (DevOps) — each with an owner and a due date.",
  },
  phraseBank: [
    ["The timeline across layers: …", "跨层时间线：…"],
    ["Contributing causes: …, …, and …", "多因：…、…与…"],
    ["No single root cause; the system allowed …", "没有单一根因；系统允许了…"],
    ["Action …, owner …, due …", "行动…，owner…，到期…"],
  ],
  collocations: [
    ["contributing causes", "多因"],
    ["cross-layer timeline", "跨层时间线"],
    ["end-to-end alerting", "端到端告警"],
  ],
  registerLadders: [
    {
      direct: "Backend changed the retry policy and broke it. That's the root cause.",
      softened: "Several changes combined; let's map the timeline across layers.",
      diplomatic: "Timeline: retry policy changed Tuesday, frontend timeout shortened Thursday, and our alerts watched each layer separately — so the gap between them was invisible. Three contributing causes, no single villain. Actions: seam timing cases owned by QA and me, idempotency by backend, end-to-end alerting by DevOps — each with a date we check in two weeks.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~60 seconds: present the cross-layer timeline, name the contributing causes blamelessly, and assign the cross-team actions with owners and dates.",
      timeLimitSec: 60,
    },
    {
      kind: "written-artifact",
      genre: "postmortem",
      brief: "Write the postmortem summary: impact + duration, cross-layer timeline, contributing causes, actions with owners + dates, and the follow-up check.",
      wordRange: [80, 140],
      structureHints: ["Impact", "Timeline", "Contributing causes", "Actions + owners", "Follow-up"],
    },
  ],
  successCriteria: [
    "时间线跨层对齐，影响量化",
    "多因分析，不找单一替罪羊",
    "行动跨团队带 owner 与到期",
    "blameless 且闭环有复查",
  ],
  rubricRef: "workplace-postmortem-v1",
  provenance: "original",
};
