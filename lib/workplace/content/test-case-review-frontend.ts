// V2 full role matrix — frontend lens × test case review. Original: the UI
// state matrix — loading / empty / error / offline and a11y checks — with
// owned visual-regression and state hooks.
import type { ScenarioInput } from "../scenario";

export const testCaseReviewFrontend: ScenarioInput = {
  id: "test-case-review-frontend",
  version: "v1",
  surface: "test-case-review",
  roleLens: "frontend",
  situation: {
    zh: "你是前端工程师，参加结算页用例评审。功能路径齐，但 UI 状态缺失：加载中骨架屏、空列表、接口错误、离线四态没有对应用例；键盘导航与读屏顺序也没人测。你提议一张状态矩阵（数据态 × 网络态）补 UI 用例，并认领状态注入钩子与视觉回归基线，让四态可复现而不是靠手速。",
    en: "Case review from the frontend side — happy paths are covered, but the UI states aren't: loading skeleton, empty list, API error, offline. Keyboard navigation and screen-reader order are untested too. I'd add a data-state × network-state matrix and own the state-injection hooks and visual baselines so each state is reproducible.",
  },
  phraseBank: [
    ["The states … aren't covered yet", "…这些状态还没覆盖"],
    ["What should the user see when …?", "…时用户应该看到什么？"],
    ["I'd add a matrix of … × …", "我建议加一张…×…的矩阵"],
    ["I'll own … (hooks / baselines)", "我来认领…（钩子/基线）"],
  ],
  collocations: [
    ["UI state matrix", "UI 状态矩阵"],
    ["visual regression", "视觉回归"],
    ["keyboard navigation", "键盘导航"],
  ],
  registerLadders: [
    {
      direct: "Nobody tests the empty and error states. They'll ship broken.",
      softened: "The loading, empty, error, and offline states need cases before sign-off.",
      diplomatic: "The functional cases look complete. I'd add the four UI states — loading, empty, error, offline — plus keyboard and screen-reader checks, as a small state matrix. I'll own the injection hooks and visual baselines so QA can reproduce each state on demand instead of racing the network.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds: name two missing UI states with the user-visible consequence, propose the state matrix, and claim the hooks/baselines that make them reproducible.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "review-comment",
      brief: "Write your case-review comment: the missing UI states and a11y checks, why each matters to users, and the hooks/baselines you commit to with a date.",
      wordRange: [50, 90],
      structureHints: ["Missing states", "User consequence", "Owned hooks + date"],
    },
  ],
  successCriteria: [
    "补的是 UI 状态与无障碍，不是功能重复",
    "每个状态讲清用户看到什么",
    "复现手段自己认领（钩子/基线）",
    "语气补位协作，不指责任何人",
  ],
  rubricRef: "workplace-test-case-review-v1",
  provenance: "original",
};
