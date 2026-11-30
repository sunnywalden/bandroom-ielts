// V2 dev-cycle reviews — QA lens × design critique (testability review).
// Original: shift-left testability asks at design stage — failure classes,
// queryable async state, observable branches — framed as "how would we test".
import type { ScenarioInput } from "../scenario";

export const designCritiqueQa: ScenarioInput = {
  id: "design-critique-qa",
  version: "v1",
  surface: "design-critique",
  roleLens: "qa",
  situation: {
    zh: "你是测试工程师，在设计评审上做可测性评审。设计写「上传失败给提示」，但没定义失败类别与期望行为；异步任务没有可查询的状态接口（测试只能 sleep 等待）；重试分支没有日志埋点（线上无法定位）。用「我怎么测」的视角把缺口讲成设计输入：枚举失败类别、状态可查询、关键分支可观测，并说明设计阶段定比开发后补便宜，而不是替设计做决定。",
    en: "Testability review — 'show an error on failure' isn't testable until we enumerate failure classes and expected behavior. The async job has no queryable status, so tests can only sleep-and-hope, and the retry branch has no logging. Defining these now is a line in the design versus a retrofit ticket later.",
  },
  phraseBank: [
    ["How would we test …?", "我们怎么测…？"],
    ["The design doesn't distinguish … from …", "设计没有区分…与…"],
    ["Without …, tests can only …", "没有…，测试只能…"],
    ["Defining … now avoids … later", "现在定义…可以避免之后…"],
  ],
  collocations: [
    ["testable design", "可测的设计"],
    ["observable state", "可观测状态"],
    ["failure class", "失败类别"],
  ],
  registerLadders: [
    {
      direct: "This design is untestable. QA will find bugs late.",
      softened: "A few testability gaps: failure classes, queryable status, and logging.",
      diplomatic: "I'd like three things defined before build so tests aren't guesswork: the failure classes and expected behavior for upload, a queryable status for the async job instead of sleep-and-hope, and log points on the retry branch. Each is a line in the design now versus a retrofit ticket later.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: raise two testability gaps with the how-would-we-test framing, the consequence for testing, and the design-stage change you ask for.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "review-comment",
      brief: "Write your testability review comment: two concrete gaps (failure classes / observable state / logging), how each blocks testing, and the design change you ask for.",
      wordRange: [60, 110],
      structureHints: ["Gap 1 + testing impact", "Gap 2 + testing impact", "Design asks"],
    },
  ],
  successCriteria: [
    "用「我怎么测」视角提问，不替设计做决定",
    "缺口具体（类别/状态/埋点），后果讲清",
    "要求落在设计阶段，讲清早定更省",
    "语气是设计输入，不是后期挡关威胁",
  ],
  rubricRef: "workplace-design-critique-v1",
  provenance: "original",
};
