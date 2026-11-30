// V2 dev-cycle meetings — fullstack lens × weekly sync (周会). Original: the
// engineer's workstream week — demo-able result, next week's plan, one risk with
// a verification date and fallback, one ask with a time; not a commit log.
import type { ScenarioInput } from "../scenario";

export const weeklySyncFullstack: ScenarioInput = {
  id: "weekly-sync-fullstack",
  version: "v1",
  surface: "weekly-sync",
  roleLens: "fullstack",
  situation: {
    zh: "你是全栈工程师，在团队周会汇报本周工作流：已交付可 demo 的纵切（下单 happy path）、下周计划（错误路径 + 回执邮件）、一个风险（支付回调竞态，spike 周五出结果，若确认周一带修复选项）、一个请求（QA 下周二提前介入错误路径用例设计）。周报讲结果与风险，不讲 commit 流水；请求带时间点与收益。",
    en: "Weekly update from my workstream: the order happy-path slice is demo-able, next week is error paths and the receipt email. One risk: the callback race — spike results Friday, and if confirmed I bring a fix option Monday. One ask: QA joins error-path case design Tuesday so tests aren't bolted on at the end.",
  },
  phraseBank: [
    ["This week we shipped … (demo-able)", "本周交付了…（可 demo）"],
    ["Next week: …", "下周：…"],
    ["The risk is …; results land …", "风险是…；验证结果…出来"],
    ["My ask: … by …, so that …", "我的请求：…在…之前，以便…"],
  ],
  collocations: [
    ["demo-able slice", "可演示的纵切"],
    ["mitigation spike", "缓解验证"],
    ["early involvement", "提前介入"],
  ],
  registerLadders: [
    {
      direct: "I did a lot of commits this week. Next week more of the same.",
      softened: "The slice is demo-able; next week I finish error paths, with one risk tracked.",
      diplomatic: "This week the order happy path is demo-able — I'll show it in two minutes. Next week: error paths and the receipt email. The callback-race spike lands Friday; if it confirms the race, I'll bring a fix option Monday. Could QA join error-path case design Tuesday so we don't bolt tests on at the end?",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Give your ~45-second weekly workstream update: the shipped demo-able result, next week's plan, one risk with a verification date and fallback, one ask with a time and benefit.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Which weekly update line is decision-ready for the team?",
      choices: [
        "I worked on payments stuff this week, should be fine.",
        "Happy-path slice is demo-able; callback-race spike results Friday — if confirmed, I bring a fix option Monday; QA joins error-path design Tuesday.",
        "Here are my 47 commits from this week.",
      ],
      answer: 1,
      why: "周会汇报的价值是让团队能安排与决策：结果可验证、风险有验证日期与预案、请求带时间点。其余选项是模糊状态或 commit 流水，无法驱动任何安排。",
    },
  ],
  successCriteria: [
    "结果以可 demo / 可验证行为表达",
    "风险带验证日期与预案",
    "请求带具体时间点与收益",
    "讲结果与风险，不讲 commit 流水",
  ],
  rubricRef: "workplace-weekly-sync-v1",
  provenance: "original",
};
