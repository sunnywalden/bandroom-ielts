// V2 full role matrix — frontend lens × demo. Original: demoing a UI flow —
// user-story walkthrough, before/after, a11y and perf highlights, scoped ask.
import type { ScenarioInput } from "../scenario";

export const demoFrontend: ScenarioInput = {
  id: "demo-frontend",
  version: "v1",
  surface: "demo",
  roleLens: "frontend",
  situation: {
    zh: "你是前端工程师，demo 新结算页。用用户故事走（首次用户无卡 → 添加 → 支付），展示 before/after 对比（旧版 5 步新版 3 步），点出一个无障碍细节（键盘全程可操作）与一个性能数字（LCP 1.8s）。要的反馈限定在首次用户路径是否直观，不问「大家觉得怎么样」。演示环境提前检查，空状态是故意展示不是事故。",
    en: "Demoing the new checkout as a user story: first-time user with no cards, add, pay. Before/after — five steps down to three. One a11y highlight (fully keyboard-operable) and one number (LCP 1.8s). The ask is scoped: is the first-time path intuitive? The empty state you'll see is deliberate, not a bug; the demo env was checked this morning.",
  },
  phraseBank: [
    ["Let's follow … (user story)", "我们跟着…走（用户故事）"],
    ["Before: …; after: …", "之前：…；之后：…"],
    ["Notice … (a11y / perf detail)", "注意…（无障碍/性能细节）"],
    ["The question I'm asking: …", "我想问的具体问题：…"],
  ],
  collocations: [
    ["before/after", "前后对比"],
    ["keyboard-operable", "键盘可操作"],
    ["first-time path", "首次用户路径"],
  ],
  registerLadders: [
    {
      direct: "The new checkout is much better. Thoughts?",
      softened: "Let me walk the first-time user path and show the before/after.",
      diplomatic: "Follow a first-time user: no saved cards — that empty state is intentional — add one, pay. Five steps became three. Notice I never touch the mouse: fully keyboard-operable. LCP is 1.8 seconds on mid-range mobile. My one question: does this first-time path read intuitively, or where did you hesitate? That's the feedback I can act on.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds, narrate the UI demo: user-story walkthrough, before/after numbers, one a11y or perf highlight, and the scoped feedback question.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the demo follow-up note: what was shown (story + before/after), the highlights, the feedback question, and where to send answers by when.",
      wordRange: [40, 80],
      structureHints: ["What was shown", "Highlights", "Feedback question", "Reply channel + deadline"],
    },
  ],
  successCriteria: [
    "用户故事驱动，非页面巡览",
    "before/after 与一个硬数字",
    "反馈问题限定可回答",
    "演示状态可控（空状态是设计）",
  ],
  rubricRef: "workplace-demo-v1",
  provenance: "original",
};
