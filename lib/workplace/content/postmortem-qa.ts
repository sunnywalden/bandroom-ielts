// V2 full role matrix — QA lens × postmortem. Original: an escaped-defect
// incident — why tests missed it (process), the detection gap, and checklist
// plus regression-gate actions.
import type { ScenarioInput } from "../scenario";

export const postmortemQa: ScenarioInput = {
  id: "postmortem-qa",
  version: "v1",
  surface: "postmortem",
  roleLens: "qa",
  situation: {
    zh: "你是测试工程师，复盘「重复支付回调致重复扣款」逃逸缺陷事故。诚实回答「为什么测试没拦住」：用例评审没覆盖内部失败路径、回归只跑 happy path、staging 数据量不足。不辩护也不自我鞭挞，讲流程缺口；行动：用例评审加内部路径检查项（与开发）、回归含失败注入（自己认领）、生产对账告警（后端）。影响按受影响交易数量化。",
    en: "Postmortem for the duplicate-charge escape: honestly, why didn't tests catch it? Case review never prompted internal failure paths, regression ran happy paths only, and staging data was too thin. Process gaps, not excuses or self-flagellation. Actions: an internal-paths checklist in case review (with dev), failure injection in regression (mine), production reconciliation alerting (backend). Impact in affected transactions.",
  },
  phraseBank: [
    ["Why tests missed it: …", "测试为什么没拦住：…"],
    ["The process gap was …, not …", "流程缺口是…，不是…"],
    ["I own …; … owns …", "我认领…；…认领…"],
    ["Impact: … transactions", "影响：…笔交易"],
  ],
  collocations: [
    ["escaped defect", "逃逸缺陷"],
    ["failure injection", "失败注入"],
    ["reconciliation alerting", "对账告警"],
  ],
  registerLadders: [
    {
      direct: "QA can't test everything. This was inevitable.",
      softened: "The escape traces to three process gaps we can close.",
      diplomatic: "142 duplicate charges before reconciliation caught it. Why we missed it: no internal-paths prompt in case review, happy-path-only regression, staging data too thin to surface the race. Process gaps, not people failures. I'll own failure injection in regression; dev and I add the checklist; backend owns reconciliation alerting. Dates in the doc, checked in two weeks.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: quantify impact, answer why-tests-missed-it with process gaps, and assign the three actions including your own.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "postmortem",
      brief: "Write the QA postmortem section: impact, the three process gaps behind the escape, actions with owners + dates, and the verification check.",
      wordRange: [70, 120],
      structureHints: ["Impact", "Process gaps", "Actions + owners", "Verification"],
    },
  ],
  successCriteria: [
    "诚实回答为什么没拦住，不辩护",
    "归因流程缺口，不自我鞭挞",
    "行动含自己的份额与跨团队",
    "影响量化，闭环有复查",
  ],
  rubricRef: "workplace-postmortem-v1",
  provenance: "original",
};
