// V2 full role matrix — DevOps lens × test case review. Original: failure
// injection for pipeline/infra changes — rollback, config drift, poison
// messages — with an owned staging drill harness.
import type { ScenarioInput } from "../scenario";

export const testCaseReviewDevops: ScenarioInput = {
  id: "test-case-review-devops",
  version: "v1",
  surface: "test-case-review",
  roleLens: "devops",
  situation: {
    zh: "你是 DevOps 工程师，参加流水线改造的用例评审。正常路径齐，但失败注入缺失：部署中途失败能否回滚、配置漂移能否被门禁拦下、毒消息是否进死信而不是无限重试。你提议把「演练即用例」——回滚演练、漂移注入、死信验证各一条，并认领 staging 演练 harness，让失败路径在上线前被真实驱动过。",
    en: "Case review for the pipeline change — happy paths are covered, but failure injection isn't: mid-deploy failure and rollback, config drift caught by the gate, poison messages landing in the DLQ. I'd make drills the cases — one each — and own the staging harness so failure paths are actually driven before prod.",
  },
  phraseBank: [
    ["The failure paths aren't driven yet: …", "失败路径还没被驱动：…"],
    ["What happens when … fails mid-…?", "…中途失败会怎样？"],
    ["I'd make the drill the case: …", "我建议把演练当用例：…"],
    ["I'll own the harness for …", "我来认领…的演练环境"],
  ],
  collocations: [
    ["failure injection", "失败注入"],
    ["rollback drill", "回滚演练"],
    ["drill harness", "演练环境"],
  ],
  registerLadders: [
    {
      direct: "These cases only test sunshine. Prod will find the rest.",
      softened: "The failure paths — rollback, drift, DLQ — need driven cases, not just documented ones.",
      diplomatic: "The happy-path cases are solid. I'd add three driven failure cases: kill a deploy mid-way and verify rollback, inject config drift and verify the gate blocks it, send a poison message and verify the DLQ. I'll own the staging harness so each is a repeatable drill, not a one-off hope.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds: name two undriven failure paths with their prod consequence, propose drill-as-case for each, and claim the harness.",
      timeLimitSec: 30,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why treat a rollback drill as a test case rather than a runbook step?",
      choices: [
        "Drills look good in the release notes.",
        "Because a case is repeatable, gated, and re-run on every pipeline change — a runbook step is done once and silently rots.",
        "Runbooks are for managers, cases are for engineers.",
      ],
      answer: 1,
      why: "演练变成用例才可重复、可门禁、随每次改造重跑；runbook 步骤做一次就过期。其余是表演或角色偏见。",
    },
  ],
  successCriteria: [
    "补的是失败注入，不是正常路径重复",
    "每条失败讲清生产后果",
    "演练用例化 + harness 自己认领",
    "语气是上线前兜底，不威胁发布",
  ],
  rubricRef: "workplace-test-case-review-v1",
  provenance: "original",
};
