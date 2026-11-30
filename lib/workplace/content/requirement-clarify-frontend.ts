// V2 full role matrix — frontend lens × requirement clarification. Original:
// an ambiguous "responsive dashboard" story — closed questions on breakpoints,
// degradation, and data density, plus an MVP slice proposal.
import type { ScenarioInput } from "../scenario";

export const requirementClarifyFrontend: ScenarioInput = {
  id: "requirement-clarify-frontend",
  version: "v1",
  surface: "requirement-clarify",
  roleLens: "frontend",
  situation: {
    zh: "你是前端工程师。故事只写「仪表盘要响应式」，没定义哪些断点、小屏上哪些组件降级、表格在手机上怎么呈现。排期前你要问闭合式问题（支持到 320px 还是 375px？图表在小屏是简化还是横滑？表格转卡片还是隐藏次要列？），并提议先做移动只读 MVP、编辑能力后置，而不是自己猜着做。",
    en: "Before we commit — 'responsive dashboard' could mean a lot. Down to 320px or 375px? Do charts simplify or scroll on small screens, and does the table become cards or drop columns? Could we ship a read-only mobile MVP first and keep editing on desktop?",
  },
  phraseBank: [
    ["Could you clarify whether … or …?", "能否澄清是…还是…？"],
    ["On small screens, should … or …?", "小屏上应该…还是…？"],
    ["Which … is must-have for launch?", "哪个…是上线必须？"],
    ["Could we ship … first and … later?", "能否先做…，…后置？"],
  ],
  collocations: [
    ["breakpoint support", "断点支持"],
    ["graceful degradation", "优雅降级"],
    ["read-only MVP", "只读 MVP"],
  ],
  registerLadders: [
    {
      direct: "This story is too vague to build responsively.",
      softened: "We need the breakpoints and small-screen behavior defined before estimating.",
      diplomatic: "Two decisions would make this estimable: the smallest supported width — 320 or 375 — and what degrades there, charts simplified or scrolling, table as cards or fewer columns. Could we launch read-only mobile first? Editing on a phone is a separate design problem we shouldn't absorb silently.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds at refinement: ask two closed questions that unblock estimation (breakpoint floor, small-screen behavior) and propose an MVP split.",
      timeLimitSec: 30,
    },
    {
      kind: "clarify-mcq",
      prompt: "Which clarification moves 'responsive dashboard' toward estimable?",
      choices: [
        "Can you make it look nice on mobile?",
        "What's the smallest supported width, and at that width do charts simplify or scroll and does the table become cards or drop columns?",
        "Responsive is a standard requirement, just build it.",
      ],
      answer: 1,
      why: "可估的前提是边界闭合：最小宽度与每类组件的降级行为定了，工作量才确定。其余是开放愿望或把模糊当默认。",
    },
  ],
  successCriteria: [
    "问题是闭合式（选项明确），可当场回答",
    "聚焦影响工作量的边界（断点/降级）",
    "提议 MVP 拆分而非全盘承接",
    "不替 PM 决定，也不沉默猜测",
  ],
  rubricRef: "workplace-requirement-clarify-v1",
  provenance: "original",
};
