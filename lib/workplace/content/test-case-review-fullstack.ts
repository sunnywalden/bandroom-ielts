// V2 full role matrix — fullstack lens × test case review. Original: the
// cross-layer case matrix only a fullstack view sees — callback × UI-state
// combinations — with owned integration fixtures.
import type { ScenarioInput } from "../scenario";

export const testCaseReviewFullstack: ScenarioInput = {
  id: "test-case-review-fullstack",
  version: "v1",
  surface: "test-case-review",
  roleLens: "fullstack",
  situation: {
    zh: "你是全栈工程师，参加支付纵切的用例评审。单层用例都齐，但跨层组合缺失：回调迟到 × 前端已超时、回调重复 × 用户已离开页面、部分成功 × 回执邮件。你提议一张接缝矩阵（回调时序 × UI 状态）补齐组合用例，并认领集成 fixture（可控时钟 + 回调重放），让组合可驱动而不是靠手工碰运气。",
    en: "Case review from the fullstack side — per-layer cases are solid, but the combinations are missing: late callback × timed-out UI, duplicate callback × user navigated away, partial success × receipt email. I'd add a seam matrix of callback timing × UI state, and I'll own the integration fixtures to drive them.",
  },
  phraseBank: [
    ["The per-layer cases are solid; the combinations …", "单层用例齐全；组合…"],
    ["… crossed with … gives …", "…与…交叉会产生…"],
    ["I'd add a matrix of … × …", "我建议加一张…×…的矩阵"],
    ["I'll own the fixtures for …", "我来认领…的 fixture"],
  ],
  collocations: [
    ["seam matrix", "接缝矩阵"],
    ["integration fixture", "集成 fixture"],
    ["state combination", "状态组合"],
  ],
  registerLadders: [
    {
      direct: "These cases miss the real bugs, which are all in the seams.",
      softened: "The cross-layer combinations aren't covered yet; a matrix would expose them.",
      diplomatic: "Per-layer coverage looks good. The gaps I'd add are combinations: late callback after UI timeout, duplicate callback after navigation, partial success with the receipt. A small seam matrix — timing × state — makes them explicit, and I'll own the clock and replay fixtures so QA can drive each cell deterministically.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds: name two missing cross-layer combinations with their consequence, propose the seam matrix, and claim the fixtures that make them drivable.",
      timeLimitSec: 30,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why add a callback-timing × UI-state matrix when each layer's cases pass review?",
      choices: [
        "To increase the case count for the coverage report.",
        "Because the defects live in combinations no single layer owns — late/duplicate callbacks meeting timed-out or navigated-away UI — and the matrix makes them explicit and drivable.",
        "Because QA can't design cross-layer cases without help.",
      ],
      answer: 1,
      why: "跨层缺陷藏在组合里，单层评审各自通过也覆盖不到；矩阵把组合显式化并配 fixture 才可驱动。其余是数量指标或贬低协作方。",
    },
  ],
  successCriteria: [
    "补的是跨层组合，不是单层重复",
    "组合后果讲清（用户看到什么）",
    "矩阵 + fixture 让组合可驱动",
    "认领集成支持，语气补位不指责",
  ],
  rubricRef: "workplace-test-case-review-v1",
  provenance: "original",
};
