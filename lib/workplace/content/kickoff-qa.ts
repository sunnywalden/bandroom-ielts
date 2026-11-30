// V2 M2 lifecycle matrix — QA lens × project kickoff. Original: the test
// strategy at mobilization — entry/exit criteria, environment and data needs,
// and shift-left asks (testability in acceptance criteria).
import type { ScenarioInput } from "../scenario";

export const kickoffQa: ScenarioInput = {
  id: "kickoff-qa",
  version: "v1",
  surface: "kickoff",
  roleLens: "qa",
  situation: {
    zh: "项目动员会，你是 QA 代表。讲测试策略：准入（契约冻结 + staging 稳定 + 种子数据）、准出（sev-1/2 清零、回归绿、性能基线达标）、环境需求（独立 staging + 可重置数据）。并提出 shift-left 请求：验收标准写成可测试形式、QA 参与需求评审。把「质量是准入准出条件」变成项目共识，而不是后期挡发布的人。",
    en: "Kickoff — test strategy: entry means frozen contract, stable staging, seed data; exit means zero sev-1/2, green regression, perf baseline met. I need a resettable staging env, and one shift-left ask: acceptance criteria written testably, with QA in requirement reviews.",
  },
  phraseBank: [
    ["Entry criteria: …", "准入标准：…"],
    ["Exit criteria: …", "准出标准：…"],
    ["We need … (environment / data)", "我们需要…（环境/数据）"],
    ["Shift-left ask: …", "左移请求：…"],
  ],
  collocations: [
    ["entry / exit criteria", "准入 / 准出标准"],
    ["seed data", "种子数据"],
    ["shift-left", "测试左移"],
  ],
  registerLadders: [
    {
      direct: "QA will block the release if tests aren't done. Be warned.",
      softened: "Release depends on agreed exit criteria being met.",
      diplomatic: "If we agree entry and exit criteria today, 'done' is objective and nobody is the bad guy at release time. I'd also join requirement reviews so criteria are testable from day one — that saves us rework later.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds at kickoff: state entry and exit criteria, one environment need, and the shift-left ask with its benefit.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "ticket",
      brief: "Write the QA strategy ticket from kickoff: entry criteria, exit criteria, env/data needs with owner, shift-left agreement.",
      wordRange: [70, 120],
      structureHints: ["Entry criteria", "Exit criteria", "Env/data + owner", "Shift-left agreement"],
    },
  ],
  successCriteria: [
    "准入准出客观可判定",
    "环境与数据需求带 owner",
    "左移请求讲清收益而非权力",
    "质量定位是共识条件，不是后期关卡威胁",
  ],
  rubricRef: "workplace-kickoff-v1",
  provenance: "original",
};
