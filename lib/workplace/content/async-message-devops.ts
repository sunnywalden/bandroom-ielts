// V2 M2 — DevOps lens × async message. Original scenario: a release announcement
// plus change-freeze notice to an engineering-wide channel; scannable, dated,
// with impact and required actions.
import type { ScenarioInput } from "../scenario";

export const asyncMessageDevops: ScenarioInput = {
  id: "async-message-devops",
  version: "v1",
  surface: "async-message",
  roleLens: "devops",
  situation: {
    zh: "你是 DevOps 工程师，要在工程大群发异步公告：周四 22:00–23:00 发布平台升级，期间 CI 部署暂停；周五起进入 change freeze 直到周一。公告要可扫读：时间（含时区）、影响、需要大家做什么（周四前合并要发布的 PR、freeze 期间只走 hotfix 流程）、联系人。不写长篇背景。",
    en: "Heads-up, everyone: platform upgrade Thu 22:00–23:00 UTC — deploys pause during the window. Change freeze Fri–Mon; hotfixes via the on-call path only. Merge what you need shipped by Thu 20:00 UTC.",
  },
  phraseBank: [
    ["Heads-up: … on … (timezone)", "提醒：…将于…（时区）"],
    ["During this window, … will be paused", "在此窗口期间，…将暂停"],
    ["Please … before …", "请在…之前…"],
    ["Exceptions go through …", "例外走…流程"],
    ["Questions? Ping …", "有问题找…"],
  ],
  collocations: [
    ["change freeze", "变更冻结"],
    ["maintenance window", "维护窗口"],
    ["hotfix path", "hotfix 通道"],
    ["scannable announcement", "可扫读的公告"],
  ],
  registerLadders: [
    {
      direct: "Deploys are banned Thursday night. Deal with it.",
      softened: "Deploys will pause Thursday 22:00–23:00 UTC for the upgrade.",
      diplomatic: "To keep the upgrade safe, deploys pause Thu 22:00–23:00 UTC. If you have a must-ship change, merge by 20:00 UTC or use the hotfix path during the freeze — happy to help plan around it.",
    },
  ],
  tasks: [
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the channel announcement: what / when (with timezone) / impact / required actions / exception path / contact. Use short labelled lines, not paragraphs.",
      wordRange: [70, 120],
      structureHints: ["What + when (TZ)", "Impact", "Required actions + deadline", "Exception path", "Contact"],
    },
    {
      kind: "clarify-mcq",
      prompt: "Which announcement line prevents the most confusion?",
      choices: [
        "There will be some maintenance soon, please be careful.",
        "Deploys pause Thu 22:00–23:00 UTC; merge must-ship PRs by Thu 20:00 UTC; freeze Fri–Mon, hotfixes via on-call.",
        "The platform team is doing important work, thanks for understanding.",
      ],
      answer: 1,
      why: "异步公告的价值在于可执行：明确时间（含时区）、影响、行动与截止、例外通道。第二项齐全；其余只有模糊通知或情绪铺垫。",
    },
  ],
  successCriteria: [
    "时间带时区与明确窗口",
    "影响与所需行动分条可扫读",
    "给出例外通道与联系人",
    "无冗长背景，先结论后细节",
  ],
  rubricRef: "workplace-async-message-v1",
  provenance: "original",
};
