// V2 full role matrix — DevOps lens × demo. Original: demoing platform
// capability — live deploy-to-rollback drill, lead-time and MTTR numbers,
// adoption ask.
import type { ScenarioInput } from "../scenario";

export const demoDevops: ScenarioInput = {
  id: "demo-devops",
  version: "v1",
  surface: "demo",
  roleLens: "devops",
  situation: {
    zh: "你是 DevOps 工程师，向工程团队 demo 平台能力：现场部署一个变更 → 注入故障 → 一键回滚（计时 3 分 40 秒）。给两个数字：部署 lead time 从 2 天到 40 分钟、MTTR 目标 ≤5 分钟。讲清团队能得到什么（自助部署、门禁兜底）与需要做什么（迁移配置到同源）。平台 demo 的卖点是可信的恢复，不是工具名词。",
    en: "Demoing the platform to the engineering team: deploy a change live, inject a failure, one-click rollback — timed at 3m40s. Two numbers: lead time from two days to 40 minutes, MTTR target under five. What you get: self-serve deploys with gates; what I need: your config migrated to the single source. The selling point is proven recovery, not tool names.",
  },
  phraseBank: [
    ["Watch: deploy → fail → rollback, timed", "看：部署→故障→回滚，计时"],
    ["… went from … to …", "…从…到…"],
    ["What you get: …; what I need: …", "你们得到…；我需要…"],
    ["The drill is …, not a slide", "这是演练，不是幻灯片"],
  ],
  collocations: [
    ["lead time", "交付前置时间"],
    ["one-click rollback", "一键回滚"],
    ["self-serve deploy", "自助部署"],
  ],
  registerLadders: [
    {
      direct: "Use the new pipeline. It's better.",
      softened: "Let me show a live deploy and rollback so you can see what changes for you.",
      diplomatic: "Live, not slides: deploy this change, break it, roll back — 3 minutes 40 seconds on the clock. Lead time is down from two days to 40 minutes. You get self-serve deploys with the gates catching drift; I need your config in the single source by next sprint. The pitch isn't the tooling — it's that recovery is drilled and timed, so you can ship on Friday without betting the weekend.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: narrate the live drill, give the two before/after numbers, state what teams get and what you need, and close on proven recovery.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the platform demo follow-up: what was drilled + timing, the two metrics, adoption ask with deadline, and where the runbook lives.",
      wordRange: [40, 80],
      structureHints: ["Drill + timing", "Metrics", "Adoption ask + deadline", "Runbook link"],
    },
  ],
  successCriteria: [
    "现场演练带计时，非幻灯片",
    "before/after 数字可信",
    "收益与迁移要求都讲清",
    "卖点是恢复能力，不是工具名词",
  ],
  rubricRef: "workplace-demo-v1",
  provenance: "original",
};
