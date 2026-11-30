// V2 M2 lifecycle matrix — product manager lens × daily standup. Original: a
// PM's standup is decisions and risks, not task lists — a scope question, a
// metric signal, and the sign-off needed today.
import type { ScenarioInput } from "../scenario";

export const standupProductManager: ScenarioInput = {
  id: "standup-product-manager",
  version: "v1",
  surface: "standup",
  roleLens: "product-manager",
  situation: {
    zh: "你是产品经理，参加工程站会。你的更新不是任务清单而是决定与风险：昨天看了激活漏斗，新引导页转化 +6%；今天要把「自定义报表」的范围问题定下来（MVP 还是延后），阻塞是 stakeholder 还没签核 MVP 范围，需要今天下班前答复，否则工程排期空转。讲信号、决定、请求。",
    en: "Standup — from my side: activation funnel shows +6% on the new onboarding. Today I need the custom-reports scope decision locked; blocked on stakeholder sign-off of the MVP scope, needed by EOD or engineering planning stalls.",
  },
  phraseBank: [
    ["From my side: … (signal)", "从我这边：…（信号）"],
    ["The decision we need today is …", "今天需要定的决定是…"],
    ["I'm waiting on … sign-off", "我在等…签核"],
    ["If it slips, … stalls", "如果延后，…会空转"],
  ],
  collocations: [
    ["activation funnel", "激活漏斗"],
    ["scope sign-off", "范围签核"],
    ["planning stalls", "排期空转"],
  ],
  registerLadders: [
    {
      direct: "Stakeholders never answer. Planning is blocked.",
      softened: "Planning is blocked until the MVP scope is signed off.",
      diplomatic: "One decision unblocks planning today: the custom-reports MVP scope. I've sent the one-pager — could I get sign-off by EOD? If not, I'll propose we plan the MVP and park the rest.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Give your 30-second PM standup: one metric signal, the decision needed today, the sign-off blocker and its consequence.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the async note for the channel: signal with number, decision needed, sign-off ask with deadline, fallback proposal.",
      wordRange: [40, 80],
      structureHints: ["Signal + number", "Decision needed", "Ask + deadline", "Fallback"],
    },
  ],
  successCriteria: [
    "更新是信号 / 决定 / 风险，而非任务流水",
    "指标带数字与含义",
    "请求带截止与空转后果",
    "给 fallback，不把团队悬置",
  ],
  rubricRef: "workplace-standup-v1",
  provenance: "original",
};
