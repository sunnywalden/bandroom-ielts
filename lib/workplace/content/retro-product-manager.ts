// V2 full role matrix — product manager lens × retro. Original: scope-churn
// cluster — propose change control with revisit dates, own the action blamelessly.
import type { ScenarioInput } from "../scenario";

export const retroProductManager: ScenarioInput = {
  id: "retro-product-manager",
  version: "v1",
  surface: "retro",
  roleLens: "product-manager",
  situation: {
    zh: "你是产品经理，在总结会上贡献：本迭代 3 次范围变更，2 次来自自己中途加需求，造成工程返工约 2 人日。blameless 先从自己开刀——变更没有走取舍流程，口头一说就进 sprint。提议：范围变更必须带选项与代价、进决定日志、被砍项给 revisit 日期；认领起草变更流程，下迭代用「未走流程的变更数 = 0」验证。",
    en: "Retro from product: three scope changes, two of them mine mid-sprint, costing about two person-days of rework. I'll start with myself — changes went in verbally, no trade-off process. Proposal: every scope change carries options and costs, lands in the decision log, and parked items get revisit dates. I'll draft the change flow; we verify with zero unprocessed changes next sprint.",
  },
  phraseBank: [
    ["… changes, … of them mine", "…次变更，…次来自我"],
    ["I'll start with my own …", "我先从自己的…开刀"],
    ["Every change must carry …", "每次变更必须带…"],
    ["Verify: … = 0 next sprint", "验证：下迭代…= 0"],
  ],
  collocations: [
    ["scope churn", "范围变动"],
    ["change control", "变更控制"],
    ["decision log", "决定日志"],
  ],
  registerLadders: [
    {
      direct: "Engineering should push back harder on my changes.",
      softened: "Scope churn caused rework; we need a change process, starting with mine.",
      diplomatic: "Three scope changes, two mine, about two person-days of rework — I'll own that first. The gap: changes went in verbally with no trade-off. I propose every change carries options and costs, goes in the decision log, and parked items get revisit dates so nothing dies silently. I'll draft the flow this week; next retro we check for zero unprocessed changes.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: quantify the churn including your own share, name the process gap blamelessly starting with yourself, propose change control, and own the draft with verification.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why does the PM opening with their own share of the churn matter for the retro?",
      choices: [
        "It shows humility and ends the discussion faster.",
        "Because blameless only works if the person with power models it first — otherwise the team reads the retro as blame-seeking and stops surfacing real causes.",
        "PMs should always take the blame for the team.",
      ],
      answer: 1,
      why: "blameless 需要权力方先示范：PM 先认自己的份额，团队才敢暴露真实根因；否则复盘变成找替罪羊。其余是表演或无原则担责。",
    },
  ],
  successCriteria: [
    "量化变更含自己的份额",
    "blameless 从权力方自身示范",
    "变更流程具体（选项/日志/revisit）",
    "行动认领带可测验证",
  ],
  rubricRef: "workplace-retro-v1",
  provenance: "original",
};
