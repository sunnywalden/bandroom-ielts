// V2 full role matrix — QA lens × code review. Original: reviewing test code
// in a PR — sleep-based flakiness and assertions that don't check behavior;
// propose deterministic waits, offer to pair.
import type { ScenarioInput } from "../scenario";

export const codeReviewQa: ScenarioInput = {
  id: "code-review-qa",
  version: "v1",
  surface: "code-review",
  roleLens: "qa",
  situation: {
    zh: "你是测试工程师，评审 PR 里新增的测试代码。两处问题：用 sleep(2000) 等异步结果（CI 上会间歇失败），断言只查 HTTP 200 不查业务行为（回执内容没验证）。你要讲清后果（flaky 会侵蚀整个套件的可信度、弱断言让缺陷漏网），给确定性等待与行为断言的替代，并主动结对改，而不是只打「tests look weak」。",
    en: "Reviewing the new tests — sleep(2000) waits will flake on CI, and asserting only HTTP 200 lets a wrong receipt body pass. Flaky tests erode trust in the whole suite; weak assertions let defects through. I'd wait on the actual condition and assert the behavior, and I'm happy to pair on both.",
  },
  phraseBank: [
    ["This will flake when …", "…时这会间歇失败"],
    ["The assertion doesn't check …", "断言没有验证…"],
    ["Could we wait on … instead of sleeping?", "能否等…而不是 sleep？"],
    ["Happy to pair on …", "乐意结对改…"],
  ],
  collocations: [
    ["flaky test", "间歇失败的测试"],
    ["deterministic wait", "确定性等待"],
    ["behavior assertion", "行为断言"],
  ],
  registerLadders: [
    {
      direct: "These tests are weak and will break CI.",
      softened: "The sleeps and the status-only assertions are worth fixing before merge.",
      diplomatic: "Two things I'd fix before merge: the fixed sleep will flake under CI load — waiting on the receipt event is deterministic — and the 200-only assertion would pass even with a wrong body, so let's assert the amount and status fields. Flaky tests cost everyone trust; happy to pair on both fixes.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds: name the two test-code issues with their consequence (flakiness, missed defects), give the deterministic alternative for each, and offer to pair.",
      timeLimitSec: 30,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why is a sleep-based wait a review blocker rather than a style preference?",
      choices: [
        "Sleeps make the test file longer.",
        "Because it fails intermittently under load, and a suite people stop trusting gets ignored — real failures included.",
        "QA prefers shorter tests.",
      ],
      answer: 1,
      why: "flaky 的代价是整套测试的可信度：一旦大家习惯重跑忽略失败，真实缺陷也会被忽略。这是可靠性问题，不是风格偏好。",
    },
  ],
  successCriteria: [
    "指出可靠性与断言强度，不是风格",
    "后果讲清（信任侵蚀/缺陷漏网）",
    "替代方案具体（条件等待/行为断言）",
    "主动结对，语气建设性",
  ],
  rubricRef: "workplace-code-review-v1",
  provenance: "original",
};
