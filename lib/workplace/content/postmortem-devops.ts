// V2 M2 — DevOps lens × incident postmortem. Original scenario: a failed
// production deploy and rollback; communicate timeline, blast radius, and
// pipeline guardrails as action items.
import type { ScenarioInput } from "../scenario";

export const postmortemDevops: ScenarioInput = {
  id: "postmortem-devops",
  version: "v1",
  surface: "postmortem",
  roleLens: "devops",
  situation: {
    zh: "你是 DevOps 工程师。一次发布把坏配置推到生产，健康检查没拦住，回滚花了 12 分钟。复盘里你要讲清：为什么 staging 没发现（配置差异）、为什么健康检查通过（检查没覆盖该路径）、回滚为什么慢（手动步骤），并给出流水线护栏 action items（配置 diff 门禁、canary、一键回滚）。",
    en: "Postmortem — the bad config passed staging because prod-only values differ, health checks didn't cover the affected route, and rollback was manual. The fixes are pipeline guardrails: config diff gate, canary, one-click rollback.",
  },
  phraseBank: [
    ["Staging didn't catch this because …", "staging 没发现是因为…"],
    ["The health check passes even when …", "即使…健康检查也通过"],
    ["Rollback took … because …", "回滚花了…因为…"],
    ["The guardrail we need is …", "我们需要的护栏是…"],
    ["Let's make … a pipeline gate", "我们把…做成流水线门禁"],
  ],
  collocations: [
    ["config drift", "配置漂移"],
    ["canary release", "金丝雀发布"],
    ["one-click rollback", "一键回滚"],
    ["pipeline gate", "流水线门禁"],
  ],
  registerLadders: [
    {
      direct: "The deploy process is broken and everyone ignores it.",
      softened: "Our deploy process has gaps that let this config reach prod.",
      diplomatic: "Three system gaps lined up: config drift between environments, a health check that misses this route, and manual rollback. Each has a concrete guardrail we can add to the pipeline.",
    },
  ],
  tasks: [
    {
      kind: "written-artifact",
      genre: "postmortem",
      brief: "Write the DevOps postmortem section: why staging missed it, why health checks passed, why rollback was slow, and three pipeline guardrail action items with owners.",
      wordRange: [100, 160],
      structureHints: ["Detection gap", "Health-check gap", "Rollback gap", "Guardrails + owners"],
    },
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds, explain the three gaps in one breath each and name the guardrail that closes each.",
      timeLimitSec: 45,
    },
  ],
  successCriteria: [
    "三个缺口（发现 / 检查 / 回滚）分别陈述",
    "每个缺口对应一个具体护栏",
    "action items 带 owner",
    "聚焦流水线与系统，不指责操作者",
  ],
  rubricRef: "workplace-postmortem-v1",
  provenance: "original",
};
