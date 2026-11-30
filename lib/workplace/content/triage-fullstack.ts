// V2 full role matrix — fullstack lens × triage. Original: a cross-layer bug
// report — reproduce, classify by user impact, route with evidence instead of
// ping-pong, own the seam investigation.
import type { ScenarioInput } from "../scenario";

export const triageFullstack: ScenarioInput = {
  id: "triage-fullstack",
  version: "v1",
  surface: "triage",
  roleLens: "fullstack",
  situation: {
    zh: "你是全栈工程师，triage 一个「支付后订单消失」的报告。你先复现（10 次中 2 次），定位到回调与订单写入的接缝，按用户影响定 sev-2（资金已扣、订单不可见），不纠结归谁。路由要带证据：前端日志 + 后端 trace 摘要、复现步骤、影响面；接缝部分自己认领调查，其余明确交后端，避免「不是我的问题」式乒乓。",
    en: "Triaging 'order disappears after payment' — repro'd 2 of 10, traced to the callback/order-write seam. Sev-2: money taken, order invisible. I'll own the seam investigation; the write-path fix routes to backend with the trace and repro attached. No ping-pong — the evidence decides the owner.",
  },
  phraseBank: [
    ["Repro'd … of …; the evidence shows …", "复现…次中…次；证据显示…"],
    ["Sev-… because … (user impact)", "定 sev-…，因为…（用户影响）"],
    ["I'll own …; … routes to …", "我认领…；…转给…"],
    ["Attached: … (repro / logs / trace)", "附上：…（复现/日志/trace）"],
  ],
  collocations: [
    ["user-impact severity", "按用户影响定级"],
    ["seam investigation", "接缝调查"],
    ["evidence-based routing", "按证据路由"],
  ],
  registerLadders: [
    {
      direct: "Not a frontend bug. Backend's problem.",
      softened: "This spans both layers; let's split it by evidence.",
      diplomatic: "Repro'd 2 of 10: payment succeeds, order vanishes — sev-2 because money is taken. The trace shows the callback landing before the write commits. I'll own the seam investigation today; the write-path fix goes to backend with repro and trace attached. Let's not bounce it — the evidence already says where each piece lives.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds of triage: state repro rate and severity with user impact, split ownership by evidence, and say what you own versus what you route with attachments.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "ticket",
      brief: "Write the triaged ticket: repro steps + rate, severity + user impact, evidence summary, ownership split (owned vs routed), and next check.",
      wordRange: [60, 110],
      structureHints: ["Repro + rate", "Severity + impact", "Evidence", "Ownership split + next check"],
    },
  ],
  successCriteria: [
    "先复现再定级，按用户影响",
    "跨层问题按证据拆分归属",
    "接缝自己认领，不乒乓",
    "路由带复现与日志附件",
  ],
  rubricRef: "workplace-triage-v1",
  provenance: "original",
};
