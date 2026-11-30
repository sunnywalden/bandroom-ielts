// V2 full role matrix — fullstack lens × retro. Original: contributing the
// cross-layer insight — seam defects cluster, propose a contract-test gate,
// own the action with verification.
import type { ScenarioInput } from "../scenario";

export const retroFullstack: ScenarioInput = {
  id: "retro-fullstack",
  version: "v1",
  surface: "retro",
  roleLens: "fullstack",
  situation: {
    zh: "你是全栈工程师，在总结会上贡献跨层视角：本迭代 5 个缺陷里 3 个在前后端接缝（字段可选性、回调时序、错误码映射）。按 blameless 讲流程根因——契约没有机器校验，靠人肉对齐。提议加契约测试门禁（schema 生成类型 + 回调时序用例），认领搭建，下迭代用「接缝缺陷数」验证改进是否生效。",
    en: "Retro from the fullstack view: three of five defects lived in the FE/BE seam — optionality, callback timing, error mapping. Process cause, not people: the contract has no machine check, only human alignment. I propose a contract-test gate (generated types plus timing cases), I'll build it, and we verify next retro by counting seam defects.",
  },
  phraseBank: [
    ["… of … defects clustered in …", "…个中…个缺陷集中在…"],
    ["The process gap is …, not …", "流程缺口是…，不是…"],
    ["I propose …; I'll own it", "我提议…；我来认领"],
    ["We verify by … next retro", "下次 retro 用…验证"],
  ],
  collocations: [
    ["seam defect", "接缝缺陷"],
    ["contract-test gate", "契约测试门禁"],
    ["verification metric", "验证指标"],
  ],
  registerLadders: [
    {
      direct: "Frontend and backend keep miscommunicating. Someone own the contract.",
      softened: "Most defects were in the seam; the contract needs a machine check.",
      diplomatic: "Pattern: three of five defects were seam issues — optionality, timing, error mapping. The process gap is that nothing machine-checks the contract; we align by hand and drift. I propose generated types plus callback-timing cases as a gate, I'll build it this sprint, and next retro we check whether seam defects actually dropped.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: present the defect cluster with numbers, the blameless process cause, your proposed gate, and the owned action with its verification metric.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why propose a verification metric (seam-defect count) with the retro action?",
      choices: [
        "To make the action look measurable in the notes.",
        "Because without a check the action is a wish — the metric tells the next retro whether the gate actually changed outcomes, so we keep or adjust it.",
        "Metrics are required by the retro template.",
      ],
      answer: 1,
      why: "行动项带验证指标才闭环：下次 retro 用数据决定保留或调整，否则改进只是愿望。其余是形式合规。",
    },
  ],
  successCriteria: [
    "用数据聚类缺陷，归因流程",
    "提议是结构性门禁而非提醒",
    "行动自己认领带验证指标",
    "语气共同担责，不指责任何层",
  ],
  rubricRef: "workplace-retro-v1",
  provenance: "original",
};
