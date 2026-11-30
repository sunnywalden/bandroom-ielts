// V2 full role matrix — product manager lens × async message. Original: a
// stakeholder update — outcomes not activities, one metric, one decision,
// plain language, deadline.
import type { ScenarioInput } from "../scenario";

export const asyncMessageProductManager: ScenarioInput = {
  id: "async-message-product-manager",
  version: "v1",
  surface: "async-message",
  roleLens: "product-manager",
  situation: {
    zh: "你是产品经理，给非技术 stakeholder 发异步周报。原则：讲结果不讲活动（「导出上线，工单降 35%」而非「开了 8 个会」）、一个关键指标带对比、一个需要对方做的决定（批准下季度范围）带截止、全程无术语。三段以内可扫读，链接放细节，不让高管在长文里找重点。",
    en: "Async update to non-technical stakeholders: outcomes, not activities — 'export shipped, tickets down 35%', not 'eight meetings'. One metric with comparison, one decision needed (next-quarter scope approval) with a deadline, zero jargon. Three scannable paragraphs, details behind a link, the ask impossible to miss.",
  },
  phraseBank: [
    ["Outcome: … (before → after)", "结果：…（之前→之后）"],
    ["The number that matters: …", "关键数字：…"],
    ["Decision needed from you: … by …", "需要您决定：…，…前"],
    ["Details: [link]", "细节：[链接]"],
  ],
  collocations: [
    ["outcome update", "结果型更新"],
    ["plain language", "无术语表达"],
    ["stakeholder ask", "对干系人的请求"],
  ],
  registerLadders: [
    {
      direct: "We did a lot this week. See the doc for everything.",
      softened: "Here's what shipped and the one decision I need from you.",
      diplomatic: "**Outcome**: department export shipped Tuesday; support tickets down 35% week-over-week (14 → 9). **Next**: custom reports scoping. **Decision needed**: approve the read-only-template MVP for next quarter by Friday so engineering can plan — one reply is enough. Details and metrics: [link].",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds, dictate the stakeholder update: outcome with before/after number, what's next, the decision ask with deadline, jargon-free.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the stakeholder message: outcome + metric comparison, next step, decision ask + deadline, details link; no jargon, three short blocks.",
      wordRange: [40, 80],
      structureHints: ["Outcome + number", "Next", "Decision + deadline", "Link"],
    },
  ],
  successCriteria: [
    "讲结果与数字，不讲活动",
    "一个决定请求带截止",
    "无术语，非技术可读",
    "短而可扫读，细节进链接",
  ],
  rubricRef: "workplace-async-message-v1",
  provenance: "original",
};
