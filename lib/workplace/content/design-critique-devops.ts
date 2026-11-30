// V2 dev-cycle reviews — DevOps lens × design critique (operability review).
// Original: how does this run / fail / recover in prod — dead-letter, config
// source, capacity isolation — with the platform side owned, not delegated.
import type { ScenarioInput } from "../scenario";

export const designCritiqueDevops: ScenarioInput = {
  id: "design-critique-devops",
  version: "v1",
  surface: "design-critique",
  roleLens: "devops",
  situation: {
    zh: "你是 DevOps 工程师，在设计评审上看新增「导出 worker + 队列」的运维面。问题：队列没有死信与重试上限（毒消息会无限循环）、worker 配置散落在代码里（环境漂移）、没有容量与背压设计（十万行导出会挤占在线请求）。问「这在生产怎么跑、怎么挂、怎么恢复」，给平台侧方案（死信队列、配置同源、独立资源池）并自己认领接入，而不是把运维要求摊派给开发。",
    en: "Operability review — the new export worker has no dead-letter or retry cap, config lives in code, and there's no backpressure, so a 100k-row export can starve online traffic. How does this run, fail, and recover in prod? I'll own the platform side: DLQ, one config source, an isolated pool.",
  },
  phraseBank: [
    ["How does this run / fail / recover in prod?", "这在生产怎么跑/怎么挂/怎么恢复？"],
    ["Without …, a … would …", "没有…，一个…会…"],
    ["The platform side I'll own: …", "平台侧我来认领：…"],
    ["Could we isolate … from …?", "我们能否把…与…隔离？"],
  ],
  collocations: [
    ["dead-letter queue", "死信队列"],
    ["backpressure", "背压"],
    ["config drift", "配置漂移"],
  ],
  registerLadders: [
    {
      direct: "This will break prod. No DLQ, no limits, config everywhere.",
      softened: "The operability gaps are retry limits, config source, and capacity isolation.",
      diplomatic: "The feature design is solid; the operability side needs three decisions: a dead-letter queue with a retry cap so a poison message can't loop forever, config from one source so environments don't drift, and an isolated worker pool so big exports can't starve online traffic. I'll own the platform integration this sprint.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: raise two operability gaps with their failure consequence, the platform fix for each, and the integration work you'll own.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Which design-review question is operability, not implementation detail?",
      choices: [
        "What library does the worker use for retries?",
        "When a message fails ten times, where does it go, who is alerted, and how is it replayed — and can a large export starve online traffic?",
        "Can the worker be written in Go instead?",
      ],
      answer: 1,
      why: "运维面评审问的是失败与恢复的边界：死信、告警、重放与资源隔离决定生产可用性。其余是实现选型，不属于设计评审要定的运维决策。",
    },
  ],
  successCriteria: [
    "问的是跑/挂/恢复，不是实现选型",
    "失败后果具体（毒消息/资源挤占）",
    "平台方案自己认领，不摊派给开发",
    "肯定功能设计，补运维面而非否定",
  ],
  rubricRef: "workplace-design-critique-v1",
  provenance: "original",
};
