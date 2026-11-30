// V2 M2 lifecycle matrix — backend lens × daily standup. Original: a backend
// engineer's update — endpoint progress, a migration risk flagged early, and
// the decision needed from the group.
import type { ScenarioInput } from "../scenario";

export const standupBackend: ScenarioInput = {
  id: "standup-backend",
  version: "v1",
  surface: "standup",
  roleLens: "backend",
  situation: {
    zh: "你是后端工程师，站会更新：昨天完成 orders 端点与契约测试，今天做数据迁移脚本；风险是迁移要锁表约 2 分钟，需要 DBA 评审窗口并决定低峰执行时间。把风险提前暴露并带上需要的决定，而不是等到迁移当天才说。",
    en: "Standup — orders endpoint and contract tests are done; today I write the migration. Flagging early: it locks the table ~2 minutes, so I need DBA review and a decision on the off-peak window.",
  },
  phraseBank: [
    ["… is done; … is next", "…已完成；接下来…"],
    ["Flagging a risk early: …", "提前暴露一个风险：…"],
    ["I need a decision on …", "我需要关于…的决定"],
    ["Impact would be …", "影响会是…"],
  ],
  collocations: [
    ["lock the table", "锁表"],
    ["off-peak window", "低峰窗口"],
    ["migration script", "迁移脚本"],
  ],
  registerLadders: [
    {
      direct: "The migration will lock the table. Someone approve it.",
      softened: "The migration needs a ~2-minute lock, so we should plan the window.",
      diplomatic: "Heads-up before I write it: the migration locks the table ~2 minutes. Could DBA review it today and could we pick the off-peak window now, so it's not a surprise on release day?",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Give your 30-second update with one early-flagged risk, its impact, and the decision you need from the group.",
      timeLimitSec: 30,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why flag the table-lock risk at standup rather than on migration day?",
      choices: [
        "To make the DBA look unprepared.",
        "So the window and review are decided while there is still slack, and downstream teams can plan around the lock.",
        "Standup is the only meeting where risks may be mentioned.",
      ],
      answer: 1,
      why: "站会的价值之一是提前暴露风险换取决策余量：窗口与评审现在定，下游可围绕锁表安排；其余选项是指责或错误流程观。",
    },
  ],
  successCriteria: [
    "进展与计划简洁对照",
    "风险提前暴露并量化影响",
    "带上需要的决定与责任人",
    "不展开实现细节",
  ],
  rubricRef: "workplace-standup-v1",
  provenance: "original",
};
