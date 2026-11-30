// V2 M2 — project manager lens × standup. Original scenario: facilitate a
// cross-team standup — surface blockers, keep the timebox, turn status noise
// into decisions and owners.
import type { ScenarioInput } from "../scenario";

export const standupProjectManager: ScenarioInput = {
  id: "standup-project-manager",
  version: "v1",
  surface: "standup",
  roleLens: "project-manager",
  situation: {
    zh: "你是项目经理，主持跨团队站会（前端 / 后端 / QA）。有人开始讲实现细节、有人报「正常」但实际被依赖阻塞。你要把讨论拉回三件事：进展是否影响里程碑、阻塞是什么、需要谁在什么时候做什么。用中性问题引导（「这会影响周四的联调吗？」「需要谁解除阻塞？」），会后把决定写成 owner + 日期。",
    en: "Standup — let's keep it to three things: does anything shift the milestone, what's blocked, and who unblocks it by when. Details can go to a follow-up; I'll note owners and dates.",
  },
  phraseBank: [
    ["Does this affect … (milestone)?", "这会影响…（里程碑）吗？"],
    ["What do you need to move forward?", "你需要什么才能推进？"],
    ["Who can unblock this, by when?", "谁能解除这个阻塞，什么时候？"],
    ["Let's take the details to a follow-up", "细节我们会后单独聊"],
    ["I'll note … as owner, due …", "我记一下…为负责人，截止…"],
  ],
  collocations: [
    ["surface a blocker", "暴露阻塞"],
    ["keep the timebox", "守住时间盒"],
    ["cross-team dependency", "跨团队依赖"],
    ["owner and due date", "负责人与截止日"],
  ],
  registerLadders: [
    {
      direct: "Stop talking about details, we're over time.",
      softened: "Let's keep standup short — details can go to a follow-up.",
      diplomatic: "That sounds important but deeper than standup — could we grab ten minutes after with just the people involved? For now: does it block Thursday's integration?",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds, facilitate: redirect a detail-heavy update back to milestone impact, ask one blocker question, and assign an owner + date.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "A report says 'all normal' but their task depends on an API that isn't ready. Best facilitator move?",
      choices: [
        "Accept 'all normal' and move on.",
        "Ask: 'The payments API lands Wednesday — does your Thursday test start still hold, and what do you need if it slips?'",
        "Tell them to work harder so dependencies don't matter.",
      ],
      answer: 1,
      why: "主持人的价值是把隐藏依赖变成显式风险：用具体日期与后果提问，并准备预案。第一项放过风险，第三项不解决依赖。",
    },
  ],
  successCriteria: [
    "把细节讨论引导到会后，守住时间盒",
    "用里程碑 / 日期提问暴露隐藏阻塞",
    "每个阻塞落到 owner + 截止日",
    "语气中性协作，不公开施压",
  ],
  rubricRef: "workplace-standup-v1",
  provenance: "original",
};
