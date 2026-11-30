// V2 M2 — product manager lens × requirement clarification / prioritization.
// Original scenario: negotiate scope with an eng lead — explain the user
// problem, trade off options, and say no diplomatically with a revisit date.
import type { ScenarioInput } from "../scenario";

export const requirementClarifyProductManager: ScenarioInput = {
  id: "requirement-clarify-product-manager",
  version: "v1",
  surface: "requirement-clarify",
  roleLens: "product-manager",
  situation: {
    zh: "你是产品经理。工程 lead 说本季度做不了「自定义报表」，工程成本三个月。你要澄清与谈判：先讲用户问题与证据（多少客户要、丢单风险），再给选项（全量 / 只读模板 MVP / 延后），接受 MVP 或明确延后并给 revisit 日期。说 no 时给理由与替代，而不是压工期或画饼。",
    en: "I hear that custom reports is a quarter of engineering. The user problem is real — three enterprise deals ask for it. Could we do read-only templates as an MVP this quarter, and schedule the full builder for next quarter with a revisit date?",
  },
  phraseBank: [
    ["The user problem is …, evidenced by …", "用户问题是…，证据是…"],
    ["What would a smaller version look like?", "更小的版本会是什么样？"],
    ["If we can't do …, could we …?", "如果做不了…，我们能否…？"],
    ["Let's revisit this on …", "我们在…重新评估这件事"],
    ["I'd rather cut scope than the date", "我宁愿砍范围也不砍日期"],
  ],
  collocations: [
    ["prioritization trade-off", "优先级权衡"],
    ["scope negotiation", "范围谈判"],
    ["revisit date", "复评日期"],
    ["evidence-backed problem", "有证据支撑的问题"],
  ],
  registerLadders: [
    {
      direct: "We need this now. Make it fit.",
      softened: "This is important for the deals — can we find a way to fit it?",
      diplomatic: "Given the cost, could we ship read-only templates first to unblock the deals, and put the full builder on next quarter's plan with a revisit date? I'd rather cut scope than promise a date we can't hold.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds with the eng lead: state the user problem with one piece of evidence, offer a scoped-down option, and agree a revisit date for the rest.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "prd-summary",
      brief: "Write the negotiation outcome: problem + evidence, agreed MVP scope, explicit deferrals with revisit date, and what would change the priority.",
      wordRange: [80, 140],
      structureHints: ["Problem + evidence", "Agreed MVP", "Deferrals + revisit date", "Priority-change trigger"],
    },
    {
      kind: "clarify-mcq",
      prompt: "Which 'no' is diplomatic and useful?",
      choices: [
        "No, engineering is too slow this quarter.",
        "Not this quarter at full scope — here's a template MVP that covers the deal-blocking cases, and we'll revisit the builder on Jan 10 with usage data.",
        "Yes, we'll do everything, don't worry about the cost.",
      ],
      answer: 1,
      why: "有效的拒绝 = 理由 + 替代 + 复评条件。第二项三者齐全；第一项指责团队，第三项是无成本承诺，都会破坏信任。",
    },
  ],
  successCriteria: [
    "用户问题带证据（客户 / 丢单 / 数据）",
    "给出可选的缩小范围方案",
    "延后项带 revisit 日期或触发条件",
    "不压工期、不做无成本承诺",
  ],
  rubricRef: "workplace-requirement-clarify-v1",
  provenance: "original",
};
