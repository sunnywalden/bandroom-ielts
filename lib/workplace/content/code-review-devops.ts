// V2 full role matrix — DevOps lens × code review. Original: an IaC/pipeline
// PR — a secret in config, an unpinned image, no rollback path; propose
// platform guardrails, not just fixes.
import type { ScenarioInput } from "../scenario";

export const codeReviewDevops: ScenarioInput = {
  id: "code-review-devops",
  version: "v1",
  surface: "code-review",
  roleLens: "devops",
  situation: {
    zh: "你是 DevOps 工程师，评审一个 IaC / 流水线 PR。三个问题：密钥明文写在配置里（必须 blocker）、镜像用 latest 未钉版本（不可复现）、变更没有回滚路径。你要讲清每个的生产后果，给替代（secret 引用、digest 钉版、回滚步骤），并提议把这三条做成流水线门禁，让同类问题以后自动被拦，而不是每次靠人眼。",
    en: "Reviewing the IaC PR — a plaintext secret is a hard blocker, the latest tag makes builds unreproducible, and there's no rollback path. Secret reference, pinned digest, and a rollback step fix this instance; I'd also add all three as pipeline gates so the next PR is caught automatically.",
  },
  phraseBank: [
    ["Blocker: … must not ship because …", "Blocker：…不能上线，因为…"],
    ["… makes … unreproducible", "…让…不可复现"],
    ["Could we reference … instead of …?", "能否引用…而不是…？"],
    ["I'd add this as a gate so …", "我建议做成门禁，这样…"],
  ],
  collocations: [
    ["pinned digest", "钉住的镜像摘要"],
    ["secret reference", "密钥引用"],
    ["pipeline gate", "流水线门禁"],
  ],
  registerLadders: [
    {
      direct: "This PR leaks a secret and can't roll back. Reject.",
      softened: "The secret, the unpinned image, and the missing rollback need fixes before merge.",
      diplomatic: "One hard blocker: the plaintext secret — let's move it to a secret reference before this goes anywhere. The latest tag and missing rollback I'd also fix: pin the digest and add the rollback step. And I'd propose all three as pipeline gates so we catch this class automatically instead of relying on reviewer eyes.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds: flag the blocker with its consequence, give the fix for each of the three issues, and propose the gate that prevents the class.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "review-comment",
      brief: "Write the review comment: blocker (secret) + two fixes (digest, rollback) with consequences, and the proposed pipeline gates as a follow-up you'll own.",
      wordRange: [60, 110],
      structureHints: ["Blocker + consequence", "Fixes + consequences", "Gates proposal + owner"],
    },
  ],
  successCriteria: [
    "安全问题明确 blocker，不含糊",
    "每个问题带生产后果与替代",
    "从个案修复上升到门禁防类",
    "门禁自己认领，语气对事",
  ],
  rubricRef: "workplace-code-review-v1",
  provenance: "original",
};
