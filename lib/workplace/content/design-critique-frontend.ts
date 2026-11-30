// V2 M2 — frontend lens × design critique (design handoff review). Original
// scenario: raise feasibility / edge-case / accessibility concerns about a
// design spec without sounding dismissive of the designer's work.
import type { ScenarioInput } from "../scenario";

export const designCritiqueFrontend: ScenarioInput = {
  id: "design-critique-frontend",
  version: "v1",
  surface: "design-critique",
  roleLens: "frontend",
  situation: {
    zh: "你是前端工程师，在设计评审上看一份新结算页的 design spec。视觉很好，但有几个落地问题：移动端断点没定义、空状态缺失、一个动画在低端机上可能掉帧。你要把问题讲具体（哪个屏、哪个状态、什么后果），并给出替代方案，而不是说「这个做不了」。",
    en: "Design critique — the new checkout flow looks great. Before handoff, can you walk us through the mobile breakpoints, the empty states, and whether that entrance animation holds up on low-end devices?",
  },
  phraseBank: [
    ["The spec doesn't define … for …", "这份 spec 没有定义…在…的情况"],
    ["What should happen when …?", "当…时应该发生什么？"],
    ["On low-end devices this could …", "在低端设备上这可能会…"],
    ["Could we consider … instead?", "我们能否考虑改用…？"],
    ["I'd suggest we define … before handoff", "我建议交接前先定义…"],
  ],
  collocations: [
    ["define the breakpoints", "定义断点"],
    ["cover the empty state", "覆盖空状态"],
    ["drop frames", "掉帧"],
    ["before handoff", "在交接之前"],
  ],
  registerLadders: [
    {
      direct: "This animation won't work on cheap phones.",
      softened: "This animation might drop frames on low-end devices.",
      diplomatic: "I'm a little worried about frame rate on low-end devices — could we try a simpler fade there and keep the full animation on desktop?",
    },
    {
      direct: "You forgot the empty state.",
      softened: "I don't see an empty state in the spec.",
      diplomatic: "Could we add an empty state for first-time users? Otherwise the page will look broken when there are no saved cards.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds in the design review, raise one concrete gap in the spec (which screen, which state, what consequence) and propose an alternative.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "review-comment",
      brief: "Write a design-review comment on the checkout spec: acknowledge what works, list two concrete gaps (breakpoints / empty state / animation), and propose a fallback for each.",
      wordRange: [80, 140],
      structureHints: ["What works", "Gap 1 + consequence", "Gap 2 + consequence", "Proposed fallbacks"],
    },
    {
      kind: "clarify-mcq",
      prompt: "Which critique of the entrance animation is concrete and constructive?",
      choices: [
        "The animation is bad, please remove it.",
        "On a 2019 mid-range Android the 600ms spring animation drops to ~20fps in my profiling; could we use a 150ms fade below the `md` breakpoint?",
        "Designers never think about performance.",
      ],
      answer: 1,
      why: "具体的评审要带证据与替代方案：机型、帧率测量、断点条件与降级方案都清楚，对事不对人。其余两项是情绪化否定或对人的指责。",
    },
  ],
  successCriteria: [
    "问题定位具体（屏幕 / 状态 / 设备条件），不笼统",
    "说明后果（用户看到什么、性能影响），而非只说「做不了」",
    "每个问题附替代方案或降级建议",
    "先肯定可行的部分，语气协作而非否定",
  ],
  rubricRef: "workplace-design-critique-v1",
  provenance: "original",
};
