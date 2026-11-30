// V2 M2 lifecycle matrix — frontend lens × daily standup. Original: a frontend
// engineer's 30-second update — progress against design, today's plan, and a
// concrete cross-team blocker with the ask attached.
import type { ScenarioInput } from "../scenario";

export const standupFrontend: ScenarioInput = {
  id: "standup-frontend",
  version: "v2",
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
