// V2 M2 lifecycle matrix — backend lens × project kickoff. Original: the
// backend workstream proposal — contract-first milestones, data migration
// plan, and the compatibility commitment to consumers.
import type { ScenarioInput } from "../scenario";

export const kickoffBackend: ScenarioInput = {
  id: "kickoff-backend",
  version: "v6",
  surface: "kickoff",
  roleLens: "backend",
  situation: {
    zh: "项目动员会，你是后端代表。提案：contract-first（第一周冻结 API 契约并给 mock，再实现）、数据迁移分两步（additive 先行、清理后置一个弃用窗口）、对下游承诺不 breaking。要在动员会上把「契约冻结日」和「迁移窗口」变成跨团队共识的日期，而不是会后再扯皮。",
    en: "Kickoff — backend proposes contract-first: freeze the API and ship mocks in week 1, implement after. Migration in two steps: additive now, cleanup after a deprecation window. We commit to no breaking changes for the three consumers; let's lock the freeze date and migration window today.",
  },
  phraseBank: [
    ["We propose …-first", "我们提议…优先"],
    ["We commit to …", "我们承诺…"],
    ["Let's lock … (date) today", "我们今天把…（日期）定下来"],
    ["Cleanup happens after …", "清理在…之后进行"],
  ],
  collocations: [
    ["contract-first", "契约优先"],
    ["deprecation window", "弃用窗口"],
    ["additive migration", "增量迁移"],
  ],
  registerLadders: [
    {
      direct: "We'll rename fields whenever we need to. Consumers adapt.",
      softened: "We'll avoid breaking changes and plan migration windows.",
      diplomatic: "Our commitment: no breaking changes for existing consumers. Additive migration now, cleanup after a deprecation window we agree today — could we lock the contract freeze for week 1 so frontend can start against mocks?",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds at kickoff: propose contract-first order, the two-step migration, the no-breaking commitment, and ask to lock two dates.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why lock the contract-freeze date at kickoff rather than later?",
      choices: [
        "So backend can change the contract freely after the meeting.",
        "Because frontend and QA plan against the frozen contract; a late freeze reworks their plans and the milestone.",
        "Dates look good in minutes.",
      ],
      answer: 1,
      why: "契约是跨团队计划的锚：冻结日决定前端 mock 联调与 QA 用例设计的起点，晚冻结 = 下游返工。其余选项误解契约作用。",
    },
    {
      kind: "conversation",
      title: "动员会交锋：契约冻结与迁移窗口",
      roles: [
        { key: "frontend-lead", label: "前端负责人" },
        { key: "qa-lead", label: "测试负责人" },
        { key: "pm", label: "项目经理" },
      ],
      turns: [
        {
          kind: "counterpart", role: "frontend-lead",
          en: "We can't start wiring until the contract is frozen. When exactly do we get mocks?",
          zh: "契约不冻结我们没法接线。mock 到底什么时候给？",
          intent: "逼问契约冻结的具体日期",
        },
        {
          kind: "learner",
          brief: "Commit to the week-1 freeze and mocks, and tie the date to frontend's start.",
          timeLimitSec: 45,
          focus: ["contract-first 顺序", "冻结日承诺", "关联前端起点"],
        },
        {
          kind: "counterpart", role: "qa-lead",
          en: "A two-minute table lock on migration day worries me. How do we test around it?",
          zh: "迁移当天锁表两分钟，我不放心。这怎么测？",
          intent: "质询迁移风险的可测性",
        },
        {
          kind: "learner",
          brief: "Present the two-step migration, the off-peak window, and what QA can drive in staging.",
          timeLimitSec: 45,
          focus: ["两步迁移", "低峰窗口", "staging 可驱动"],
        },
        {
          kind: "counterpart", role: "pm",
          en: "Both dates affect my milestones. Can we lock them today, in this room?",
          zh: "这两个日期都影响我的里程碑。今天能当场定下来吗？",
          intent: "求当场共识而非会后扯皮",
        },
        {
          kind: "learner",
          brief: "Lock the freeze date and migration window today; restate the no-breaking commitment.",
          timeLimitSec: 30,
          focus: ["当场定日期", "兼容承诺"],
        },
      ],
    },
    {
      kind: "meeting",
      title: "项目动员会 · 导出平台",
      setting: "导出平台动员会，PM 主持，产品讲问题、前端讲依赖，你代表后端提案并参与问答。",
      roles: [
        { key: "pm", label: "项目经理", voice: "Ryan" },
        { key: "pm-product", label: "产品经理", voice: "Katerina" },
        { key: "frontend-lead", label: "前端负责人", voice: "Jennifer" },
        { key: "qa-lead", label: "测试负责人", voice: "Kiki" },
      ],
      turns: [
        { kind: "say", role: "pm", move: "open",
          en: "Kickoff for the export platform. Goal: agree the plan, dates, and owners today. Product first to frame the problem, then each workstream. Let's leave with commitments, not just discussion.",
          zh: "导出平台动员会。目标：今天定计划、日期、owner。产品先框定问题，然后各工作流。我们离开时要有承诺，不只是讨论。" },
        { kind: "say", role: "pm-product", move: "update",
          en: "The problem: enterprise customers can't export by department, and we've lost three deals over it. The MVP is CSV by department; themes and advanced filters are explicitly out for now.",
          zh: "问题：企业客户没法按部门导出，我们为此丢了三个单。MVP 是按部门 CSV；主题和高级筛选明确先不做。" },
        { kind: "say", role: "frontend-lead", move: "update",
          en: "Frontend needs frozen tokens and API mocks before integration, but we can start components in week one against the mocks. So backend, the freeze timing matters to us.",
          zh: "前端联调前需要冻结 token 和 API mock，但第一周可以对着 mock 先做组件。所以后端，冻结时机对我们很重要。" },
        { kind: "act", expect: "update",
          brief: "Propose contract-first: week-1 freeze plus mocks, the two-step migration, and the no-breaking commitment.",
          timeLimitSec: 45, focus: ["contract-first", "两步迁移", "兼容承诺"] },
        { kind: "say", role: "qa-lead", move: "question", to: "learner",
          en: "Backend, how do we test the migration lock without touching production data? I need that drivable in staging, not a risk we discover on release day.",
          zh: "后端，迁移锁表怎么测又不碰生产数据？我要在 staging 可驱动，不是发布日才发现的风险。" },
        { kind: "act", expect: "answer",
          brief: "Explain the staging rehearsal with resettable data and the off-peak window.",
          timeLimitSec: 45, focus: ["staging 演练", "可重置数据", "低峰窗口"] },
        { kind: "act", expect: "ask", to: "pm",
          brief: "Ask the PM to lock the contract-freeze date today so downstream teams can plan.",
          timeLimitSec: 30, focus: ["请求定日期", "说明下游影响"] },
        { kind: "say", role: "pm", move: "answer", to: "learner",
          en: "Agreed — freeze is end of week one, I'll log it. The migration window we'll set after the DBA review, so we're not guessing at the lock impact.",
          zh: "同意——冻结定在第一周末，我记下。迁移窗口等 DBA 评审后定，这样锁表影响不是猜的。" },
        { kind: "say", role: "pm", move: "close",
          en: "Plan agreed: freeze week one, demo week two, release week four. Owners in the minutes, escalation path clear. Let's build.",
          zh: "计划达成：第一周冻结、第二周 demo、第四周发布。owner 进纪要，升级路径清楚。开干。" },
      ],
    },
  ],
  successCriteria: [
    "顺序提案清晰（contract-first / 两步迁移）",
    "对下游的兼容承诺明确",
    "关键日期当场求共识",
    "把依赖讲成别人的计划输入",
  ],
  rubricRef: "workplace-kickoff-v1",
  provenance: "original",
};
