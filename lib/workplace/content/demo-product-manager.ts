// V2 M2 — product manager lens × feature demo. Original scenario: demo a new
// feature to stakeholders and handle a hard question about a missing capability
// honestly — acknowledge, frame, commit to a follow-up.
import type { ScenarioInput } from "../scenario";

export const demoProductManager: ScenarioInput = {
  id: "demo-product-manager",
  version: "v1",
  surface: "demo",
  roleLens: "product-manager",
  situation: {
    zh: "你是产品经理，向 stakeholders demo 新的审批流功能。有人问：「能支持多级审批吗？」——现在不能。你要诚实承认缺口、说明当前版本解决什么、给出后续计划或调研承诺，而不是含糊其辞或当场承诺。demo 叙事按「问题 → 走一遍流程 → 价值 → 已知边界」组织。",
    en: "Demo — here's the approval flow solving the stuck-in-inbox problem. Multi-level approval isn't in this release; single-level covers 80% of current workflows. We're scoping multi-level next quarter and I'll share the plan by Friday.",
  },
  phraseBank: [
    ["Let me walk you through …", "我带大家走一遍…"],
    ["The problem this solves is …", "它解决的问题是…"],
    ["That's not in this release; today it …", "这个版本还没有；目前它…"],
    ["What we can commit to is …", "我们能承诺的是…"],
    ["Known limitation: …", "已知边界：…"],
  ],
  collocations: [
    ["walk through the flow", "走一遍流程"],
    ["known limitation", "已知边界"],
    ["follow-up commitment", "后续承诺"],
    ["stakeholder question", "stakeholder 提问"],
  ],
  registerLadders: [
    {
      direct: "No, we didn't build that. Next question.",
      softened: "Multi-level approval isn't in this release.",
      diplomatic: "Good question — multi-level isn't in this release; single-level covers most current workflows. We're scoping it next quarter, and I'll send the plan by Friday so you can hold us to it.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds, answer the multi-level question live: acknowledge the gap, state what this release covers, and commit to a dated follow-up.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "A stakeholder asks for a capability you don't have. Best response?",
      choices: [
        "It's basically supported in most cases.",
        "Not in this release — here's what is covered, why, and when we'll share the scoping plan for the rest.",
        "Sure, we can add it next sprint, no problem.",
      ],
      answer: 1,
      why: "诚实 + 边界 + 可追责的后续承诺，保住信任。第一项含糊误导，第三项是无评估承诺，二者都会在之后反噬。",
    },
  ],
  successCriteria: [
    "demo 按问题 → 流程 → 价值 → 边界组织",
    "缺口直接承认，不含糊",
    "说明当前版本的覆盖与理由",
    "后续承诺带日期、可追责",
  ],
  rubricRef: "workplace-demo-v1",
  provenance: "original",
};
