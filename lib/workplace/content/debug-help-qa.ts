// V2 full role matrix — QA lens × debugging help. Original: a flaky test —
// failure-rate evidence, race-vs-env hypothesis, dev review ask; never just
// disable the test.
import type { ScenarioInput } from "../scenario";

export const debugHelpQa: ScenarioInput = {
  id: "debug-help-qa",
  version: "v1",
  surface: "debug-help",
  roleLens: "qa",
  situation: {
    zh: "你是测试工程师，一条支付回调用例在 CI 上 10 次里挂 3 次，本地全绿。你已排除测试数据问题（固定种子），日志显示失败时回调断言早于写入完成，怀疑是产品代码竞态或测试等待不足。向开发求助要带：失败率与日志证据、两个假设的区分方法（加等待 vs 加锁）、具体请求（开发看时序 30 分钟），并明确不会直接 disable 用例。",
    en: "The callback test fails 3 of 10 CI runs, always green locally. Fixed seed rules out data; logs show the assertion firing before the write completes — either a product race or an insufficient wait. Could the author spend 30 minutes on the sequence with me? I don't want to disable it: if it's a real race, the test is doing its job.",
  },
  phraseBank: [
    ["It fails … of … runs; locally …", "…次里挂…次；本地…"],
    ["The logs show … before …", "日志显示…先于…"],
    ["It's either … or …; we can tell by …", "要么…要么…；用…可区分"],
    ["I won't disable it because …", "我不会 disable，因为…"],
  ],
  collocations: [
    ["flaky test", "间歇失败用例"],
    ["race condition", "竞态"],
    ["fixed seed", "固定种子"],
  ],
  registerLadders: [
    {
      direct: "This test keeps failing. I'm skipping it.",
      softened: "The test is flaky on CI; I'd like dev eyes before deciding anything.",
      diplomatic: "The callback test fails 3 of 10 CI runs, green locally, fixed seed. Logs show the assertion beating the write — so either a product race or my wait is too short. Could the author give me 30 minutes to walk the sequence? If it's a real race I'd rather fix the product than disable the test that found it.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds: present the failure-rate evidence, the two hypotheses and how to distinguish them, the timeboxed dev ask, and why disabling is off the table.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "ticket",
      brief: "Write the flaky-test investigation ticket: failure rate + evidence, hypotheses + distinguishing check, the ask with timebox, and the no-disable stance.",
      wordRange: [50, 90],
      structureHints: ["Failure rate + evidence", "Hypotheses + check", "Ask + timebox", "No-disable rationale"],
    },
  ],
  successCriteria: [
    "失败率与日志证据齐全",
    "假设可区分（产品竞态 vs 等待不足）",
    "请求具体带时间盒",
    "不一 disable 了之，保护测试价值",
  ],
  rubricRef: "workplace-debug-help-v1",
  provenance: "original",
};
