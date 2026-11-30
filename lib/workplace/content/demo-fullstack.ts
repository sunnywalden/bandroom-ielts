// V2 full role matrix — fullstack lens × demo. Original: demoing an
// end-to-end slice to stakeholders — story arc, live happy path plus one
// error path, metrics, and a scoped feedback ask.
import type { ScenarioInput } from "../scenario";

export const demoFullstack: ScenarioInput = {
  id: "demo-fullstack",
  version: "v1",
  surface: "demo",
  roleLens: "fullstack",
  situation: {
    zh: "你是全栈工程师，向 stakeholder demo 下单纵切。结构：30 秒问题背景 → 现场走 happy path（下单到回执）→ 故意演示一个错误路径（支付超时后的恢复）→ 一个数字（端到端 2.1s）→ 明确要的反馈（错误文案是否可理解）。不念功能清单，失败演示要提前演练过，反馈请求要具体到能回答。",
    en: "Demoing the order slice to stakeholders: 30 seconds of problem context, live happy path from order to receipt, one deliberately shown error path (payment timeout and recovery), one number (2.1s end to end), and a specific feedback ask — is the error wording understandable? A story, not a feature list; the failure path is rehearsed.",
  },
  phraseBank: [
    ["The problem in one line: …", "一句话问题：…"],
    ["Watch what happens when …", "看…时会发生什么"],
    ["The number to remember: …", "记住一个数字：…"],
    ["The feedback I need: …", "我需要的反馈：…"],
  ],
  collocations: [
    ["story arc", "叙事线"],
    ["error path demo", "错误路径演示"],
    ["scoped feedback ask", "限定范围的反馈请求"],
  ],
  registerLadders: [
    {
      direct: "Here are the twelve features we built. Any questions?",
      softened: "Let me walk the flow end to end and show one failure case.",
      diplomatic: "One line of context: enterprise customers couldn't export by department. Watch: order, payment, receipt — 2.1 seconds end to end. Now the interesting part — I'll kill the payment mid-flight: see the pending state and the recovery email. The feedback I need today: is that error wording clear to a non-engineer? Everything else is in the doc.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~60 seconds, run the demo narration: context line, happy-path walkthrough, the error-path moment, one metric, and the specific feedback ask.",
      timeLimitSec: 60,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why demo a rehearsed error path to stakeholders, not just the happy path?",
      choices: [
        "To show off debugging skills.",
        "Because trust comes from seeing how the product behaves when things go wrong — the recovery story is what stakeholders actually bet on.",
        "Errors make the demo more entertaining.",
      ],
      answer: 1,
      why: "stakeholder 的信心来自失败时的表现：恢复路径被看见，承诺才可信。其余是炫技或娱乐化。",
    },
  ],
  successCriteria: [
    "叙事线（问题→流程→结果），非功能清单",
    "错误路径演示过且讲清恢复",
    "一个可记住的数字",
    "反馈请求具体可回答",
  ],
  rubricRef: "workplace-demo-v1",
  provenance: "original",
};
