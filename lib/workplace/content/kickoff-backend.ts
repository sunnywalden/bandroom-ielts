// V2 M2 lifecycle matrix — backend lens × project kickoff. Original: the
// backend workstream proposal — contract-first milestones, data migration
// plan, and the compatibility commitment to consumers.
import type { ScenarioInput } from "../scenario";

export const kickoffBackend: ScenarioInput = {
  id: "kickoff-backend",
  version: "v1",
  surface: "kickoff",
  roleLens: "backend",
  situation: {
    zh: "项目动员会，你是后端代表。提案：contract-first（第一周冻结 API 契约并给 mock，再实现）、数据迁移分两步（additive 先行、清理后置一个弃用窗口）、对下游承诺不 breaking。要在动员会上把「契约冻结日」和「迁移窗口」变成跨团队共识的日期，而不是会后再扯皮。",
    en: "Kickoff — backend proposes contract-first: freeze the API and ship mocks in week 1, implement after. Migration in two steps: additive now, cleanup after a deprecation window. We commit to no breaking changes for the three consumers; let's lock the freeze date and migration window today.",
  },
  phraseBank: [
    ["We propose …-first", "我们提议…优先"],
    ["We commit to …", "我们承诺…"],
    ["Let's lock … (date) today", "我们今天把…（日期）定下来"],
    ["Cleanup happens after …", "清理在…之后进行"],
  ],
  collocations: [
    ["contract-first", "契约优先"],
    ["deprecation window", "弃用窗口"],
    ["additive migration", "增量迁移"],
  ],
  registerLadders: [
    {
      direct: "We'll rename fields whenever we need to. Consumers adapt.",
      softened: "We'll avoid breaking changes and plan migration windows.",
      diplomatic: "Our commitment: no breaking changes for existing consumers. Additive migration now, cleanup after a deprecation window we agree today — could we lock the contract freeze for week 1 so frontend can start against mocks?",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds at kickoff: propose contract-first order, the two-step migration, the no-breaking commitment, and ask to lock two dates.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why lock the contract-freeze date at kickoff rather than later?",
      choices: [
        "So backend can change the contract freely after the meeting.",
        "Because frontend and QA plan against the frozen contract; a late freeze reworks their plans and the milestone.",
        "Dates look good in minutes.",
      ],
      answer: 1,
      why: "契约是跨团队计划的锚：冻结日决定前端 mock 联调与 QA 用例设计的起点，晚冻结 = 下游返工。其余选项误解契约作用。",
    },
  ],
  successCriteria: [
    "顺序提案清晰（contract-first / 两步迁移）",
    "对下游的兼容承诺明确",
    "关键日期当场求共识",
    "把依赖讲成别人的计划输入",
  ],
  rubricRef: "workplace-kickoff-v1",
  provenance: "original",
};
