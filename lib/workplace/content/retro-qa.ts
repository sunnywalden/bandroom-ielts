// V2 dev-cycle meetings — QA lens × sprint/project retro (总结会). Original:
// contributing the quality view blamelessly — escaped defect, process root
// causes, one concrete proposed change, and an owned action with verification.
import type { ScenarioInput } from "../scenario";

export const retroQa: ScenarioInput = {
  id: "retro-qa",
  version: "v1",
  surface: "retro",
  roleLens: "qa",
  situation: {
    zh: "你是测试工程师，在迭代总结会上贡献质量视角：本迭代一个逃逸缺陷（支付重复回调未去重）。按 blameless 讲流程根因（用例评审没覆盖内部失败路径、准入时 staging 不稳压缩了执行时间），不指责任何人；提一个具体改进（用例评审加「内部失败路径」检查项），并认领自己的 action（下迭代前补回调重放 fixture），说明下次 retro 怎么验证。",
    en: "Retro from QA — one escaped defect: duplicate payment callbacks weren't deduplicated. Process root causes, not people: case review missed the internal failure path, and unstable staging at entry compressed execution. My proposal: an 'internal failure paths' checklist item in case review. My action: I'll own the callback-replay fixtures by next sprint, verified in the next retro.",
  },
  phraseBank: [
    ["The escaped defect was …; the process gap was …", "逃逸缺陷是…；流程缺口是…"],
    ["Not a person issue — the process allowed …", "不是人的问题——流程允许了…"],
    ["I propose we add … to …", "我提议在…中加入…"],
    ["My action: …, by …, verified by …", "我的行动项：…，…之前，用…验证"],
  ],
  collocations: [
    ["escaped defect", "逃逸缺陷"],
    ["process root cause", "流程根因"],
    ["checklist item", "检查项"],
  ],
  registerLadders: [
    {
      direct: "Dev shipped a duplicate-callback bug. They should have caught it.",
      softened: "The escaped defect shows a gap in our case review and entry stability.",
      diplomatic: "On the duplicate-callback escape: the process gap is ours collectively — case review didn't prompt for internal failure paths, and staging instability compressed execution. I propose a checklist item in case review, and I'll own the callback-replay fixtures by next sprint so the path is drivable — we can verify both in the next retro.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Contribute to the retro in ~45 seconds: the escaped defect, process root causes (not people), one proposed change, and your own owned action with a due date and verification.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "ticket",
      brief: "Write your retro action-item ticket: the process gap, the proposed checklist change, your fixture commitment with a due date, and how it's verified at the next retro.",
      wordRange: [50, 90],
      structureHints: ["Process gap", "Proposed change", "Own action + due", "Verification next retro"],
    },
  ],
  successCriteria: [
    "缺陷归因到流程，不归因到个人",
    "改进具体可落地（检查项/fixture）",
    "自己的 action 带到期与验证方式",
    "语气是共同担责，不是甩锅或自责表演",
  ],
  rubricRef: "workplace-retro-v1",
  provenance: "original",
};
