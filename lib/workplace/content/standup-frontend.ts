// V2 M2 lifecycle matrix — frontend lens × daily standup. Original: a frontend
// engineer's 30-second update — progress against design, today's plan, and a
// concrete cross-team blocker with the ask attached.
import type { ScenarioInput } from "../scenario";

export const standupFrontend: ScenarioInput = {
  id: "standup-frontend",
  version: "v6",
  surface: "standup",
  roleLens: "frontend",
  situation: {
    zh: "你是前端工程师，在每日站会做 30 秒更新：昨天完成结算页组件并对齐了设计稿，今天接支付 API，阻塞是后端契约还没定（字段名未冻结），需要后端今天给 mock 或冻结 schema。按「昨天 / 今天 / 阻塞 + 请求」结构，不讲实现细节。",
    en: "Standup — yesterday I finished the checkout components against the design; today I wire the payments API. Blocked: the response contract isn't frozen, so I need a mock or a frozen schema from backend today.",
  },
  phraseBank: [
    ["Yesterday I …; today I …", "昨天我…；今天我…"],
    ["I'm blocked on …", "我被…阻塞"],
    ["I need … from … by …", "我需要…在…之前提供…"],
    ["No other blockers", "没有其他阻塞"],
  ],
  collocations: [
    ["freeze the contract", "冻结契约"],
    ["against the design", "对齐设计稿"],
    ["cross-team blocker", "跨团队阻塞"],
  ],
  registerLadders: [
    {
      direct: "Backend hasn't given me the schema. I can't work.",
      softened: "I'm blocked until the payments schema is frozen.",
      diplomatic: "I can keep building against a mock today — could backend freeze the field names by 3pm so I don't rework the wiring tomorrow?",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Give your 30-second standup update: yesterday / today / one blocker with a specific ask and deadline.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the same update as an async standup note for the channel: three labelled lines (done / next / blocked+ask), no implementation detail.",
      wordRange: [40, 80],
      structureHints: ["Done", "Next", "Blocked + ask + deadline"],
    },
    {
      kind: "conversation",
      title: "站会追问：阻塞与请求",
      roles: [
        { key: "backend", label: "后端工程师" },
        { key: "pm", label: "项目经理" },
      ],
      turns: [
        {
          kind: "counterpart", role: "backend",
          en: "You said you're blocked on the schema — which fields exactly? I can freeze those today.",
          zh: "你说被 schema 阻塞——具体哪几个字段？我今天就能冻。",
          intent: "把模糊阻塞追问成具体字段",
        },
        {
          kind: "learner",
          brief: "Name the exact unfrozen fields, the mock you need, and the 3pm deadline.",
          timeLimitSec: 30,
          focus: ["具体字段", "mock 请求", "3pm 截止"],
        },
        {
          kind: "counterpart", role: "pm",
          en: "If the schema slips, does the checkout milestone slip? Give me options, not just problems.",
          zh: "schema 延的话，结算页里程碑会延吗？给我选项，别只抛问题。",
          intent: "升级风险并要求带选项",
        },
        {
          kind: "learner",
          brief: "State the impact and two options (mock-first vs re-sequence) with your recommendation.",
          timeLimitSec: 45,
          focus: ["影响讲清", "两个选项", "推荐与理由"],
        },
      ],
    },
    {
      kind: "meeting",
      title: "每日站会 · 结算页冲刺",
      setting: "冲刺第 8 天每日站会，PM 主持，后端 / 测试 / 前端依次更新，穿插提问。你是前端。",
      roles: [
        { key: "pm", label: "项目经理", voice: "Ryan" },
        { key: "backend", label: "后端工程师", voice: "Jennifer" },
        { key: "qa", label: "测试工程师", voice: "Katerina" },
      ],
      turns: [
        { kind: "say", role: "pm", move: "open",
          en: "Quick standup — checkout sprint, day eight. Around the room: yesterday, today, blockers. Thirty seconds each, and let's flag anything that needs a decision. Backend, start us off.",
          zh: "快速站会——结算页冲刺第八天。挨个来：昨天、今天、阻塞。每人三十秒，需要决定的事标出来。后端先来。" },
        { kind: "say", role: "backend", move: "update",
          en: "Yesterday I froze the payments schema and shipped the mock, so frontend should be unblocked on types. Today I finish the refund endpoint. No blockers from my side.",
          zh: "昨天我冻结了支付 schema、给了 mock，前端类型应该不卡了。今天完成退款端点。我这边没阻塞。" },
        { kind: "say", role: "qa", move: "update",
          en: "Twenty-four cases written for payments, eighteen executed, all green so far. Today I finish execution. My blocker is staging — it failed two deploys last night and it's still shaky.",
          zh: "支付用例写了二十四条，执行十八条，目前全绿。今天跑完。我的阻塞是 staging——昨晚两次部署失败，现在还不稳。" },
        { kind: "say", role: "qa", move: "question", to: "backend",
          en: "Backend, is the staging instability your deploy or the platform? I need to know for Thursday's test entry — if it's not stable I can't start on time.",
          zh: "后端，staging 不稳是你的部署还是平台？我周四测试准入需要知道——不稳定我就没法准时开始。" },
        { kind: "say", role: "backend", move: "answer", to: "qa",
          en: "It's the platform image-pull timeout, not my change — DevOps is on it. I'll confirm by noon so you can plan around it.",
          zh: "是平台镜像拉取超时，不是我的改动——DevOps 在跟。我中午前确认，你好围着排。" },
        { kind: "act", expect: "update",
          brief: "Give your 30-second frontend update: yesterday / today / one blocker with a specific ask and deadline.",
          timeLimitSec: 30, focus: ["昨天/今天/阻塞", "请求带时间"] },
        { kind: "say", role: "pm", move: "question", to: "learner",
          en: "Frontend, if the schema mock slips, does the checkout milestone slip? Give me options, not just problems — I need to know what we can do.",
          zh: "前端，要是 schema mock 延了，结算页里程碑会延吗？给我选项，别只抛问题——我要知道我们能做什么。" },
        { kind: "act", expect: "answer",
          brief: "State the impact and two options (mock-first vs re-sequence) with your recommendation.",
          timeLimitSec: 45, focus: ["影响讲清", "两个选项", "推荐与理由"] },
        { kind: "say", role: "pm", move: "close",
          en: "Good. I'll log the staging risk and the mock decision, and we'll keep an eye on the entry date. Same time tomorrow — let's get to it.",
          zh: "好。我记下 staging 风险和 mock 决定，准入日期持续盯着。明天同一时间——开工。" },
      ],
    },
  ],
  successCriteria: [
    "昨天 / 今天 / 阻塞三段清晰",
    "阻塞带具体请求与时间",
    "30 秒内讲完，无实现细节",
    "进展对照计划或设计，而非流水账",
  ],
  rubricRef: "workplace-standup-v1",
  provenance: "original",
};
