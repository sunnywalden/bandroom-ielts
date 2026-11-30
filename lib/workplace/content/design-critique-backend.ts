// V2 dev-cycle reviews — backend lens × design critique (API design review).
// Original: concrete gaps in an API design (scale, error taxonomy, contract
// drift) with downstream impact and an alternative for each, before freeze.
import type { ScenarioInput } from "../scenario";

export const designCritiqueBackend: ScenarioInput = {
  id: "design-critique-backend",
  version: "v5",
  surface: "design-critique",
  roleLens: "backend",
  situation: {
    zh: "你是后端工程师，在 API 设计评审上看一份新的「报表导出」接口设计。问题要讲具体：列表接口没有分页与行数上限（十万行会拖垮服务）、错误码没区分「无权限」与「不存在」（前端无法分别处理）、字段命名与现有契约不一致（createdAt vs created_at）。每条给替代方案并说明对下游的影响，区分冻结前必须定与可后续商量的，而不是只说「这样设计不行」。",
    en: "API design review — the export endpoint has no pagination or row cap, error codes don't distinguish forbidden from not-found, and field naming drifts from the existing contract. Each has a concrete alternative; let's resolve them before the contract freezes.",
  },
  phraseBank: [
    ["The design doesn't define … for …", "这份设计没有定义…在…的情况"],
    ["At … (scale), this would …", "在…（量级）下，这会…"],
    ["This drifts from …; consumers would …", "这与…不一致；下游会…"],
    ["Could we … instead, so that …?", "我们能否改用…，以便…？"],
  ],
  collocations: [
    ["row cap", "行数上限"],
    ["error taxonomy", "错误分类"],
    ["contract drift", "契约漂移"],
  ],
  registerLadders: [
    {
      direct: "This API design is wrong. No pagination, inconsistent names.",
      softened: "A few gaps need decisions: pagination, error codes, and naming consistency.",
      diplomatic: "The shape works for the happy path. Three things I'd resolve before freeze: a row cap plus cursor pagination so 100k rows can't take the service down; distinct 403/404 codes so frontend can branch; and created_at to match the existing contract — otherwise every consumer writes a special case.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds in the API design review: raise two concrete gaps with scale or downstream impact, an alternative for each, and which must be settled before freeze.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "review-comment",
      brief: "Write your API design-review comment: what works, two concrete gaps (scale / error taxonomy / naming) with downstream impact, and the alternative you propose for each.",
      wordRange: [70, 120],
      structureHints: ["What works", "Gap 1 + impact", "Gap 2 + impact", "Alternatives"],
    },
    {
      kind: "conversation",
      title: "API 评审答辩：错误码与行数上限",
      roles: [
        { key: "frontend", label: "前端工程师" },
        { key: "pm-product", label: "产品经理" },
      ],
      turns: [
        {
          kind: "counterpart", role: "frontend",
          en: "Your error codes don't distinguish forbidden from not-found — my UI can't branch. Can we fix that before freeze?",
          zh: "错误码不区分无权限和不存在，我的 UI 没法分支。冻结前能改吗？",
          intent: "错误分类质询，要求冻结前解决",
        },
        {
          kind: "learner",
          brief: "Acknowledge the gap, propose distinct 403/404, and commit to it before freeze.",
          timeLimitSec: 45,
          focus: ["承认缺口", "403/404 替代", "冻结前承诺"],
        },
        {
          kind: "counterpart", role: "pm-product",
          en: "A row cap changes the export story I told customers. How do we message this without losing trust?",
          zh: "行数上限改变了我对客户讲的导出故事。怎么说不丢信任？",
          intent: "客户影响质询，求对客口径",
        },
        {
          kind: "learner",
          brief: "Frame the cap as protection, propose the async-job path for large exports, and align the customer message.",
          timeLimitSec: 45,
          focus: ["上限即保护", "异步导出路径", "对客口径一致"],
        },
      ],
    },
    {
      kind: "meeting",
      title: "API 设计评审 · 导出接口",
      setting: "导出 API 设计评审，产品主持，前端与测试质询，你代表后端答辩并向产品提问。",
      roles: [
        { key: "pm-product", label: "产品经理", voice: "Katerina" },
        { key: "frontend", label: "前端工程师", voice: "Jennifer" },
        { key: "qa", label: "测试工程师", voice: "Ryan" },
      ],
      turns: [
        { kind: "say", role: "pm-product", move: "open",
          en: "Design review for the export API. Backend walks the contract, then we challenge it against the customer story. I want us to catch problems before freeze, not after.",
          zh: "导出 API 设计评审。后端讲契约，然后我们对照客户故事挑刺。我要冻结前抓住问题，不是之后。" },
        { kind: "say", role: "frontend", move: "question", to: "learner",
          en: "Your error codes don't distinguish forbidden from not-found — my UI can't branch on them. Can we fix that before the contract freezes? Otherwise I'm guessing.",
          zh: "你的错误码不区分无权限和不存在——我 UI 没法分支。契约冻结前能改吗？不然我只能猜。" },
        { kind: "act", expect: "answer",
          brief: "Acknowledge the gap, propose distinct 403/404, and commit to it before freeze.",
          timeLimitSec: 45, focus: ["承认缺口", "403/404 替代", "冻结前承诺"] },
        { kind: "say", role: "qa", move: "update",
          en: "I'll need failure cases for the row cap and the async job, so the contract should define the 429 retry semantics — not leave them implicit.",
          zh: "我需要行数上限和异步任务的失败用例，所以契约要定义 429 重试语义——别留成隐含的。" },
        { kind: "act", expect: "ask", to: "pm-product",
          brief: "Ask product how to message the row cap to customers without losing trust.",
          timeLimitSec: 30, focus: ["对客口径", "上限即保护"] },
        { kind: "say", role: "pm-product", move: "answer", to: "learner",
          en: "Frame it as protection: 'large exports run as a job so nothing times out.' I'll align the customer note so we're telling one consistent story.",
          zh: "包装成保护：「大导出走任务，不会超时。」我对齐客户说明，这样我们讲一个一致的故事。" },
        { kind: "say", role: "pm-product", move: "close",
          en: "Good — 403/404 split, 429 semantics, and cap-as-protection messaging agreed. Freeze Friday. Thanks, that's a much clearer contract.",
          zh: "好——403/404 拆分、429 语义、上限即保护口径达成。周五冻结。谢谢，契约清楚多了。" },
      ],
    },
  ],
  successCriteria: [
    "问题带量级或下游影响，不笼统",
    "每条附可落地的替代方案",
    "区分冻结前必须定与可后续商量",
    "对事不对人，先肯定可行部分",
  ],
  rubricRef: "workplace-design-critique-v1",
  provenance: "original",
};
