// V2 full role matrix — frontend lens × weekly sync. Original: the frontend
// workstream week — component progress against design, a11y audit numbers,
// token-drift risk, and a dated freeze ask.
import type { ScenarioInput } from "../scenario";

export const weeklySyncFrontend: ScenarioInput = {
  id: "weekly-sync-frontend",
  version: "v1",
  surface: "weekly-sync",
  roleLens: "frontend",
  situation: {
    zh: "你是前端工程师，在周会汇报：本周完成结算页 12 个组件中的 9 个、无障碍审计修掉 7 个问题中的 5 个；下周接支付 API 与收尾审计。风险是设计 token 还在变（本周改了两次间距），再变就要返工；请求设计在下周二前冻结 token。讲数字、风险与带日期的请求，不讲组件流水账。",
    en: "Frontend week: 9 of 12 checkout components done, 5 of 7 a11y issues fixed; next week is payments wiring and the audit close-out. Risk: design tokens changed twice this week — more churn means rework. Ask: token freeze by Tuesday so the last three components land once.",
  },
  phraseBank: [
    ["… of … done; … of … fixed", "…个中…个完成；…个中…个修复"],
    ["Next week: …", "下周：…"],
    ["The risk is …; more churn means …", "风险是…；再变意味着…"],
    ["My ask: … by …", "我的请求：…在…之前"],
  ],
  collocations: [
    ["a11y audit", "无障碍审计"],
    ["token freeze", "token 冻结"],
    ["design churn", "设计变动"],
  ],
  registerLadders: [
    {
      direct: "Design keeps changing things. I can't finish.",
      softened: "Token changes this week put the remaining components at risk of rework.",
      diplomatic: "Numbers: 9 of 12 components, 5 of 7 a11y fixes. Next week is payments wiring. The risk is token churn — two spacing changes this week — so could design freeze tokens by Tuesday? Then the last three components land once instead of twice.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Give your ~45-second frontend weekly: progress numbers against plan, next week, the churn risk with its rework consequence, and the dated freeze ask.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the async weekly note: progress numbers, next week, risk + consequence, ask + deadline.",
      wordRange: [40, 80],
      structureHints: ["Progress numbers", "Next week", "Risk + consequence", "Ask + deadline"],
    },
  ],
  successCriteria: [
    "进展用数字对照计划",
    "风险讲清返工后果",
    "请求带日期与收益",
    "不念组件流水账",
  ],
  rubricRef: "workplace-weekly-sync-v1",
  provenance: "original",
};
