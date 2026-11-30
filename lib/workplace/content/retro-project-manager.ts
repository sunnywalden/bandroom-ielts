// V2 dev-cycle meetings — project manager lens × sprint/project retro (总结会).
// Original: facilitating a blameless retro — data over anecdotes, write →
// cluster → vote, at most two owned actions checked at the next retro.
import type { ScenarioInput } from "../scenario";

export const retroProjectManager: ScenarioInput = {
  id: "retro-project-manager",
  version: "v1",
  surface: "retro",
  roleLens: "project-manager",
  situation: {
    zh: "你是项目经理，主持迭代总结会（retro）。规则先行：对事不对人（blameless）、用数据说话（本迭代 3 个逃逸缺陷、2 次发布顺延，都指向测试准入太晚）。流程：各自写 well / not-well → 聚类 → 投票，选最多 2 个 action，每个带 owner 与到期日，下次 retro 检查。目标是可执行的小改进闭环，不是批斗会或愿望清单。",
    en: "Sprint retro — ground rules first: blameless, data over anecdotes (three escaped defects, two slipped releases, both tracing to late test entry). Everyone writes well/not-well, we cluster, vote, and leave with at most two actions, each with an owner and a due date we check at the next retro.",
  },
  phraseBank: [
    ["Ground rule: blameless — process, not people", "规则：对事不对人——改流程，不指责人"],
    ["The data says …", "数据显示…"],
    ["Let's cluster these into …", "我们把这些聚成…"],
    ["Action: …, owner …, due …", "行动项：…，owner…，到期…"],
  ],
  collocations: [
    ["blameless retro", "无指责复盘"],
    ["action item", "行动项"],
    ["escaped defect", "逃逸缺陷"],
  ],
  registerLadders: [
    {
      direct: "The releases slipped because QA was slow. Let's list everyone's mistakes.",
      softened: "Let's review what went well and what didn't, and pick a few improvements.",
      diplomatic: "Ground rule: we're fixing process, not people. The data: three escaped defects and two slipped releases, both tracing to late test entry. Let's cluster the notes, vote, and leave with at most two actions — I'd propose staging stability and earlier QA entry, each with an owner and a due date we check next retro.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Open the retro in ~45 seconds: the blameless ground rule, the data, the flow (write → cluster → vote), and the cap of two owned actions with a next-retro check.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why cap the retro at two action items with owners and due dates?",
      choices: [
        "So the meeting ends quickly regardless of outcomes.",
        "Because a short owned list actually gets done and checked next retro; a long wish list diffuses responsibility and changes nothing.",
        "Two is the company-mandated number.",
      ],
      answer: 1,
      why: "retro 的产出是被执行的改进：少量、有 owner、有到期、下次检查，才能闭环；长愿望清单稀释责任，什么都改不了。其余选项把数量当形式或行政规定。",
    },
  ],
  successCriteria: [
    "blameless 规则先行，对事不对人",
    "用数据而非印象定位问题",
    "action 少而可执行（≤2，带 owner 与到期）",
    "闭环机制明确（下次 retro 检查）",
  ],
  rubricRef: "workplace-retro-v1",
  provenance: "original",
};
