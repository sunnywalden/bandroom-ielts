// V2 M2 — test-engineering track, first slice. Original synthetic scenario:
// QA × triage / bug report. Triage and precise bug reporting are high-frequency
// engineer communication. Task-success oriented (no band); evidence-based
// severity argumentation is the core skill.
import type { ScenarioInput } from "../scenario";

export const triageQa: ScenarioInput = {
  id: "triage-qa",
  version: "v1",
  surface: "triage",
  roleLens: "qa",
  situation: {
    zh: "你是测试工程，在 triage 会上要用英语报一个 bug 并论证它的 severity。开发时间紧，你要用证据（复现步骤、期望 vs 实际、影响范围）支撑判断，而不是情绪或猜测。语气要精确、建设性，区分「阻塞发布」与「可延后」。",
    en: "Triage — walk us through the bug and why you've rated it that severity. Steps, expected vs actual, and blast radius, please; we need to decide if it blocks the release.",
  },
  phraseBank: [
    ["Steps to reproduce: …", "复现步骤：…"],
    ["Expected … but actually …", "期望…但实际…"],
    ["This blocks the release because …", "这会阻塞发布，因为…"],
    ["The blast radius is limited to …", "影响范围仅限于…"],
    ["I'd rate this sev-2 rather than sev-1, since …", "我评为 sev-2 而非 sev-1，因为…"],
    ["Could you help me reproduce …?", "能帮我复现…吗？"],
  ],
  collocations: [
    ["reproduce a bug", "复现一个 bug"],
    ["rate the severity", "评定严重级别"],
    ["block the release", "阻塞发布"],
    ["limited blast radius", "有限的影响范围"],
  ],
  registerLadders: [
    {
      direct: "This is a sev-1. Fix it now.",
      softened: "I'd rate this sev-1 because it blocks checkout for all users.",
      diplomatic: "I'd lean toward sev-1 here, since checkout fails for every user on Safari — could we prioritise it before the release?",
    },
    {
      direct: "You broke the login flow.",
      softened: "The login flow seems to fail after this change.",
      diplomatic: "I'm seeing login failures after this change — could we look at whether the token refresh is involved?",
    },
  ],
  tasks: [
    {
      kind: "written-artifact",
      genre: "ticket",
      brief: "Write a bug report ticket: title, steps to reproduce, expected vs actual, severity with an evidence-based justification, and blast radius.",
      wordRange: [80, 140],
      structureHints: ["Title", "Steps to reproduce", "Expected vs actual", "Severity + justification", "Blast radius"],
    },
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds, argue the severity of a bug in triage: state the rating, give one piece of evidence, and say whether it blocks the release.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Which justification for a sev-1 rating is evidence-based rather than a guess?",
      choices: [
        "It feels really serious, so it must be sev-1.",
        "Checkout returns a 500 for every user on Safari 17, reproducible 5/5 times.",
        "The developer who wrote it is junior, so it is probably bad.",
      ],
      answer: 1,
      why: "sev-1 的论证要靠可复现的证据与影响范围：Safari 17 上每个用户 checkout 返回 500、5/5 可复现，说明了普遍性与可复现性。其余两项是主观感受或对人的猜测，不是证据。",
    },
  ],
  successCriteria: [
    "复现步骤具体、可执行（编号或顺序清晰）",
    "期望 vs 实际分开陈述，不含糊",
    "severity 用证据论证（影响范围 + 可复现性），而非情绪或猜测",
    "明确是否阻塞发布，并给出理由",
    "语气精确、建设性，对事不对人",
  ],
  rubricRef: "workplace-triage-v1",
  provenance: "original",
};
