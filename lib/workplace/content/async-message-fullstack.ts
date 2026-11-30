// V2 full role matrix — fullstack lens × async message. Original: a
// decision-request to a cross-team channel — context link, options with a
// recommendation, deadline, no meeting needed.
import type { ScenarioInput } from "../scenario";

export const asyncMessageFullstack: ScenarioInput = {
  id: "async-message-fullstack",
  version: "v1",
  surface: "async-message",
  roleLens: "fullstack",
  situation: {
    zh: "你是全栈工程师，要在跨团队频道发一条异步决定请求：支付回调契约要加字段，前后端都受影响。消息要让人不开会就能拍板：一句话背景 + 文档链接、两个选项各带代价、你的推荐与理由、回复截止（周四 EOD）与不回复的默认。结构可扫读（加粗标签），不写长段落叙事，也不 @所有人 制造噪音。",
    en: "Async decision request to the cross-team channel: the callback contract needs a new field, touching both layers. One-line context plus the doc link, two options with costs, my recommendation and why, reply-by Thursday EOD, and the default if silence. Scannable labels, no meeting required, no @channel noise.",
  },
  phraseBank: [
    ["Context: … (link)", "背景：…（链接）"],
    ["Option A: …, cost …; Option B: …", "选项 A：…，代价…；选项 B：…"],
    ["I recommend … because …", "我推荐…，因为…"],
    ["Reply by …; default is …", "…前回复；默认…"],
  ],
  collocations: [
    ["decision request", "决定请求"],
    ["reply-by deadline", "回复截止"],
    ["default on silence", "沉默默认"],
  ],
  registerLadders: [
    {
      direct: "We need to talk about the callback contract. Meeting?",
      softened: "The callback contract needs a decision; here are the options.",
      diplomatic: "**Decision needed**: add `departmentId` to the payment callback. Context: [doc]. **A**: add now, both teams patch this sprint (~2d each). **B**: version the contract, migrate next sprint (~1w total). **Recommend A** — the export MVP blocks on it. **Reply by Thu EOD**; silence = A, and I'll start the patch Friday.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds, dictate the async message: context + link, two options with costs, recommendation + reason, deadline and default.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the channel message with labelled lines: decision needed, context link, options + costs, recommendation, reply-by + default.",
      wordRange: [50, 100],
      structureHints: ["Decision needed", "Context link", "Options + costs", "Recommendation", "Reply-by + default"],
    },
  ],
  successCriteria: [
    "不开会即可拍板（信息自足）",
    "选项带代价，推荐带理由",
    "截止与沉默默认明确",
    "可扫读结构，不 @所有人",
  ],
  rubricRef: "workplace-async-message-v1",
  provenance: "original",
};
