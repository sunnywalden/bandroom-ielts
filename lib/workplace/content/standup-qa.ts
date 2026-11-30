// V2 M2 lifecycle matrix — QA lens × daily standup. Original: a test engineer's
// update — coverage progress, bug queue state, and an environment blocker that
// threatens the test entry date.
import type { ScenarioInput } from "../scenario";

export const standupQa: ScenarioInput = {
  id: "standup-qa",
  version: "v1",
  surface: "standup",
  roleLens: "qa",
  situation: {
    zh: "你是测试工程师，站会更新：昨天完成支付模块 24 条用例、执行 18 条，今天继续执行并回归 sev-2 修复；阻塞是 staging 环境昨晚起不稳定（部署失败两次），威胁周四的测试准入日期，需要 DevOps 今天修环境或给替代环境。用数字说话，把对准入日期的影响讲清。",
    en: "Standup — 24 cases written for payments, 18 executed; today I finish execution and regress the sev-2 fix. Blocked: staging failed two deploys last night and is unstable — that threatens Thursday's test entry, so I need DevOps to fix it or give me a fallback env today.",
  },
  phraseBank: [
    ["… cases written, … executed", "…条用例已写，…条已执行"],
    ["That puts … at risk", "这会让…面临风险"],
    ["I need … or a fallback …", "我需要…或一个替代…"],
    ["I'll re-check at …", "我会在…复核"],
  ],
  collocations: [
    ["test entry date", "测试准入日期"],
    ["regress a fix", "回归一个修复"],
    ["unstable environment", "不稳定的环境"],
  ],
  registerLadders: [
    {
      direct: "Staging is broken again. QA can't start Thursday.",
      softened: "Staging instability puts Thursday's test entry at risk.",
      diplomatic: "Staging failed two deploys last night; if it's not stable by tomorrow noon, Thursday's entry slips. Could DevOps fix it today, or point me at a fallback env so execution continues?",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Give your 30-second update with coverage numbers, the env blocker, its impact on the entry date, and the ask + re-check time.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the async standup note: coverage numbers, blocker with impact on the entry date, ask with owner, and re-check time.",
      wordRange: [40, 80],
      structureHints: ["Coverage numbers", "Blocker + impact", "Ask + owner", "Re-check time"],
    },
  ],
  successCriteria: [
    "覆盖与执行用数字表达",
    "阻塞关联到承诺日期（准入）",
    "请求带 owner 与复核时间",
    "语气对事，不指责环境维护者",
  ],
  rubricRef: "workplace-standup-v1",
  provenance: "original",
};
