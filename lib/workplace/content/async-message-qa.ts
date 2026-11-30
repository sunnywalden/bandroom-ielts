// V2 full role matrix — QA lens × async message. Original: an async quality
// report — numbers, risk to dates, ask with owner, escalation path; scannable.
import type { ScenarioInput } from "../scenario";

export const asyncMessageQa: ScenarioInput = {
  id: "async-message-qa",
  version: "v1",
  surface: "async-message",
  roleLens: "qa",
  situation: {
    zh: "你是测试工程师，在发布频道发异步质量报告：回归 128 条全绿、遗留 sev-3 两条（有 workaround）、staging 昨晚两次部署失败已恢复。结论要可决策：建议按期发布（sev-3 不阻塞），但请 DevOps 确认今早环境稳定、请 PM 确认两条遗留进下迭代。带数字、带 owner、带升级条件（若再失败则重评），不写模糊的「应该没问题」。",
    en: "Async quality report in the release channel: regression 128/128 green, two sev-3s with workarounds, staging recovered after two failed deploys. Recommendation: ship on time — sev-3s don't block. Asks: DevOps confirms env stability this morning, PM accepts the two deferrals. Escalation condition: another deploy failure reopens the call. Numbers, owners, no 'should be fine'.",
  },
  phraseBank: [
    ["Regression: …/… green; open: …", "回归：…/…绿；遗留：…"],
    ["Recommendation: … because …", "建议：…，因为…"],
    ["Ask: … (owner) by …", "请求：…（owner）…前"],
    ["Reopen if …", "若…则重评"],
  ],
  collocations: [
    ["quality report", "质量报告"],
    ["release recommendation", "发布建议"],
    ["escalation condition", "升级条件"],
  ],
  registerLadders: [
    {
      direct: "Tests pass. Ship it.",
      softened: "Quality looks good for release, with two tracked deferrals.",
      diplomatic: "**Quality report**: regression 128/128 green; two sev-3 open with workarounds; staging recovered. **Recommend ship on time** — sev-3s don't block. **Asks**: DevOps confirm env stability by 10am; PM accept the two deferrals into next sprint. **Reopen** if staging fails another deploy before the window. Details in the run.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds, dictate the quality report: numbers, recommendation with reason, two asks with owners and times, and the reopen condition.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the channel quality report: regression numbers + open items, recommendation, asks + owners + deadlines, reopen condition.",
      wordRange: [50, 100],
      structureHints: ["Numbers + open items", "Recommendation", "Asks + owners", "Reopen condition"],
    },
  ],
  successCriteria: [
    "结论可决策（建议 + 理由）",
    "数字齐全，遗留有 workaround",
    "请求带 owner 与时间",
    "升级条件明确，不模糊背书",
  ],
  rubricRef: "workplace-async-message-v1",
  provenance: "original",
};
