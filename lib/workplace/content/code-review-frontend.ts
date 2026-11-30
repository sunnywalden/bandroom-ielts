// V2 M2 — frontend lens × code review. Original scenario: request changes on a
// PR that introduces an accessibility regression and a duplicated component,
// with blame-free, actionable comments.
import type { ScenarioInput } from "../scenario";

export const codeReviewFrontend: ScenarioInput = {
  id: "code-review-frontend",
  version: "v1",
  surface: "code-review",
  roleLens: "frontend",
  situation: {
    zh: "你是前端工程师，在 review 一个同事的 PR：新的下拉菜单用 div 加 onClick 实现，键盘和读屏用户用不了；同时项目里已有可复用的 Menu 组件。你要写 request-changes 评论：指出问题、解释影响、给出复用路径，语气对事不对人，并区分阻塞项与可后续跟进项。",
    en: "Code review — the new dropdown works with a mouse, but I can't reach it with Tab or a screen reader. We also already have a Menu component; can we build on that instead?",
  },
  phraseBank: [
    ["This breaks … for … users", "这让…用户无法…"],
    ["Could we reuse … instead of …?", "我们能否复用…而不是…？"],
    ["Blocking: … / Nit: …", "阻塞项：… / 小建议：…"],
    ["Happy to pair on this if useful", "如果有用我可以一起结对改"],
    ["What do you think about …?", "你觉得…怎么样？"],
  ],
  collocations: [
    ["request changes", "请求修改"],
    ["keyboard accessible", "键盘可访问"],
    ["reuse an existing component", "复用现有组件"],
    ["follow-up ticket", "后续跟进工单"],
  ],
  registerLadders: [
    {
      direct: "You broke accessibility. Rewrite it.",
      softened: "This version isn't keyboard accessible, so I'd like us to fix it before merge.",
      diplomatic: "I noticed Tab never reaches the menu items — could we switch to the shared Menu component? It already handles focus and ARIA, and I'm happy to pair on it.",
    },
  ],
  tasks: [
    {
      kind: "written-artifact",
      genre: "review-comment",
      brief: "Write a request-changes PR comment: one blocking accessibility issue with user impact, one reuse suggestion, and one non-blocking nit clearly labelled.",
      wordRange: [80, 140],
      structureHints: ["Blocking issue + impact", "Reuse suggestion", "Nit (non-blocking)", "Offer to help"],
    },
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds, explain to the author why the div-based dropdown blocks merge and what you suggest instead.",
      timeLimitSec: 30,
    },
    {
      kind: "clarify-mcq",
      prompt: "Which review comment is actionable and blame-free?",
      choices: [
        "This is wrong. Did you even test it?",
        "The items aren't focusable (div + onClick), so keyboard users can't open the menu — could we use the shared Menu component which already manages focus?",
        "LGTM, ship it.",
      ],
      answer: 1,
      why: "可执行的评论 = 具体问题 + 用户影响 + 建议路径。第二项三者齐全且不指责人；第一项是质问，第三项放过了阻塞问题。",
    },
  ],
  successCriteria: [
    "阻塞项与非阻塞项明确区分",
    "问题描述含具体行为与受影响用户",
    "给出可执行建议（复用组件 / 修改方向）",
    "语气对事不对人，提供协助意愿",
  ],
  rubricRef: "workplace-code-review-v1",
  provenance: "original",
};
