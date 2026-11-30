// V2 M2 lifecycle matrix — frontend lens × project kickoff. Original: the
// frontend workstream proposal at mobilization — plan, dependencies (design
// system, API mocks), and feasibility risks raised before commitments harden.
import type { ScenarioInput } from "../scenario";

export const kickoffFrontend: ScenarioInput = {
  id: "kickoff-frontend",
  version: "v1",
  surface: "kickoff",
  roleLens: "frontend",
  situation: {
    zh: "项目动员会，你是前端代表。你要讲清前端工作流计划（组件 → 页面 → 联调 → 无障碍与性能验收）、两个硬依赖（设计系统 token 冻结、后端 API mock 先行），并在承诺硬化前提出可行性风险（结算页动画在低端机的降级方案）。动员会的目标是让依赖与风险进纪要，而不是表决心。",
    en: "Kickoff — frontend workstream: components, pages, integration, then a11y and perf acceptance. Two hard dependencies: frozen design tokens and API mocks first. One feasibility risk to log now: the checkout animation needs a low-end fallback.",
  },
  phraseBank: [
    ["Our workstream is … in … order", "我们的工作流按…顺序"],
    ["We depend on … before …", "在…之前我们依赖…"],
    ["I'd like to log a risk: …", "我想登记一个风险：…"],
    ["Acceptance for us means …", "对我们的验收意味着…"],
  ],
  collocations: [
    ["workstream plan", "工作流计划"],
    ["hard dependency", "硬依赖"],
    ["feasibility risk", "可行性风险"],
  ],
  registerLadders: [
    {
      direct: "We can't start until design and backend deliver everything.",
      softened: "We need frozen tokens and mocks before integration starts.",
      diplomatic: "To hit the milestone we need two things logged today: design tokens frozen by week 1, and API mocks before integration. I'd also log the low-end animation fallback as a risk with an owner, so it's a decision, not a surprise.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds at kickoff: state your workstream order, two hard dependencies with dates, and one feasibility risk to log with an owner.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "prd-summary",
      brief: "Write the frontend section of the kickoff minutes: workstream order, dependencies with needed-by dates, logged risk + owner, acceptance definition.",
      wordRange: [70, 120],
      structureHints: ["Workstream order", "Dependencies + dates", "Risk + owner", "Acceptance definition"],
    },
  ],
  successCriteria: [
    "工作流有顺序与验收定义",
    "依赖带 needed-by 日期并进纪要",
    "风险在承诺前登记并带 owner",
    "语言是协作对齐，不是表决心或抱怨",
  ],
  rubricRef: "workplace-kickoff-v1",
  provenance: "original",
};
