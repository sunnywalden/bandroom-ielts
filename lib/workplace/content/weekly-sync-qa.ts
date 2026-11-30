// V2 full role matrix — QA lens × weekly sync. Original: the quality week —
// coverage/execution numbers, defect trend, entry-date risk, env stability ask.
import type { ScenarioInput } from "../scenario";

export const weeklySyncQa: ScenarioInput = {
  id: "weekly-sync-qa",
  version: "v1",
  surface: "weekly-sync",
  roleLens: "qa",
  situation: {
    zh: "你是测试工程师，在周会汇报质量周状态：用例 60 条写完、执行 41 条、通过率 92%，缺陷本周新增 8 关闭 6（净增 2，集中在支付回调）；下周完成执行并回归。风险是 staging 本周三次部署失败，威胁周四准入；请求 DevOps 周一前给稳定环境或替代环境，并约定周二复核。数字 + 趋势 + 带日期的请求。",
    en: "Quality week: 60 cases written, 41 executed, 92% pass; defects +8/-6, net +2 concentrated in payment callbacks. Next week: finish execution and regress. Risk: staging failed three deploys this week, threatening Thursday's entry — I need a stable or fallback env from DevOps by Monday, re-check Tuesday.",
  },
  phraseBank: [
    ["… written, … executed, …% pass", "…条写完，…条执行，通过率…%"],
    ["Defects: +… / -…, concentrated in …", "缺陷：新增…/关闭…，集中在…"],
    ["That puts … at risk", "这会让…面临风险"],
    ["I need … by …, re-check …", "需要…在…前，…复核"],
  ],
  collocations: [
    ["defect trend", "缺陷趋势"],
    ["test entry", "测试准入"],
    ["pass rate", "通过率"],
  ],
  registerLadders: [
    {
      direct: "Staging is broken again. QA can't hit Thursday.",
      softened: "Staging instability this week puts Thursday's entry at risk.",
      diplomatic: "Numbers: 41 of 60 executed, 92% pass, defects net +2 in callbacks. The risk to Thursday is staging — three failed deploys this week. Could DevOps give me a stable or fallback env by Monday? I'll re-check Tuesday noon and flag immediately if entry still looks at risk.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Give your ~45-second quality weekly: coverage and defect numbers with trend, next week, the entry-date risk, and the ask with owner, deadline, and re-check.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the async quality note: coverage + defect trend, next week, risk to entry, ask + owner + deadline + re-check.",
      wordRange: [40, 80],
      structureHints: ["Coverage + trend", "Next week", "Risk to entry", "Ask + re-check"],
    },
  ],
  successCriteria: [
    "覆盖与缺陷用数字与趋势表达",
    "风险关联承诺日期（准入）",
    "请求带 owner、截止与复核",
    "语气对事，不指责环境维护者",
  ],
  rubricRef: "workplace-weekly-sync-v1",
  provenance: "original",
};
