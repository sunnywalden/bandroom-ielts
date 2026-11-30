// V2 full role matrix — fullstack lens × code review. Original: a PR touching
// both layers — FE types drift from BE schema; propose generated contracts,
// and separate blockers from nits.
import type { ScenarioInput } from "../scenario";

export const codeReviewFullstack: ScenarioInput = {
  id: "code-review-fullstack",
  version: "v1",
  surface: "code-review",
  roleLens: "fullstack",
  situation: {
    zh: "你是全栈工程师，评审一个同时改前后端的 PR。前端类型与后端 schema 已经漂移（可选字段在前端是必填），错误处理两层各写一套。你要把问题分级：契约漂移是 blocker（会在运行时炸），命名是 nit；并提议从 schema 生成前端类型，让漂移在编译期消失，而不是要求作者手工对齐两处。",
    en: "Reviewing a PR that touches both layers — the FE types already drift from the BE schema (an optional field is required client-side), and error handling is duplicated. The drift is a blocker, the naming is a nit; I'd generate the client types from the schema so drift fails at compile time instead of runtime.",
  },
  phraseBank: [
    ["Blocker: …; nit: …", "Blocker：…；nit：…"],
    ["These two layers disagree on …", "这两层在…上不一致"],
    ["Could we generate … from …?", "我们能否从…生成…？"],
    ["This will fail at runtime when …", "…时这会在运行时出错"],
  ],
  collocations: [
    ["contract drift", "契约漂移"],
    ["generated types", "生成类型"],
    ["blocker vs nit", "阻塞与微瑕"],
  ],
  registerLadders: [
    {
      direct: "This PR is inconsistent. Fix the types and the error handling.",
      softened: "The FE types and BE schema disagree; that's worth blocking on, the rest is minor.",
      diplomatic: "One blocker, rest nits: the client marks optional fields required, so this throws at runtime when the API omits them — I'd generate the types from the schema so the compiler catches drift for everyone. Naming and the duplicated error mapping I'd leave as follow-ups; happy to pair on the generator.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds of review feedback: separate the blocker from the nits, explain the runtime consequence of the drift, and propose the structural fix.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "review-comment",
      brief: "Write the review comment: blocker (drift + runtime consequence) with the generated-types proposal, nits listed as follow-ups, and an offer to pair.",
      wordRange: [60, 110],
      structureHints: ["Blocker + consequence", "Structural fix", "Nits as follow-ups", "Offer to pair"],
    },
  ],
  successCriteria: [
    "问题分级（blocker / nit），不混为一谈",
    "跨层不一致讲清运行时后果",
    "提议结构性修复而非手工对齐",
    "语气对事，提供结对帮助",
  ],
  rubricRef: "workplace-code-review-v1",
  provenance: "original",
};
