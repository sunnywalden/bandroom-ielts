// V2 M2 — backend lens × asking for debugging help. Original scenario: a p95
// latency spike after a deploy; ask the on-call senior for help with context,
// evidence, and what was already tried — not a vague "it's broken".
import type { ScenarioInput } from "../scenario";

export const debugHelpBackend: ScenarioInput = {
  id: "debug-help-backend",
  version: "v1",
  surface: "debug-help",
  roleLens: "backend",
  situation: {
    zh: "你是后端工程师。上线后 orders API 的 p95 从 120ms 涨到 900ms。你已查过慢查询日志和连接池指标，怀疑是新加的 N+1 查询，但不确定。你要向 on-call 资深同事求助：给时间线、指标证据、已排除的假设，并明确提出需要对方做什么（一起看 trace / 确认回滚阈值）。",
    en: "Hey, got a minute? Since the 14:00 deploy, orders p95 went from 120ms to 900ms. Slow-query log shows a new per-item lookup; I suspect an N+1 but I'd like a second pair of eyes on the trace before we decide on rollback.",
  },
  phraseBank: [
    ["Since …, we've seen …", "自从…以来，我们观察到…"],
    ["I've already checked … and ruled out …", "我已经查过…并排除了…"],
    ["My current hypothesis is …", "我目前的假设是…"],
    ["Could you take a look at … with me?", "能和我一起看一下…吗？"],
    ["What I need is …", "我需要的是…"],
  ],
  collocations: [
    ["p95 latency", "p95 延迟"],
    ["rule out a hypothesis", "排除一个假设"],
    ["an N+1 query", "N+1 查询"],
    ["rollback threshold", "回滚阈值"],
  ],
  registerLadders: [
    {
      direct: "The API is slow. Come fix it.",
      softened: "The API got slow after my deploy — can you help me look at it?",
      diplomatic: "Orders p95 jumped after my 14:00 deploy and I suspect an N+1 I introduced. Could you spare ten minutes to check the trace with me before we hit the rollback threshold?",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds, ask the on-call engineer for help: symptom with numbers, one piece of evidence, what you ruled out, and the specific help you need.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "incident-note",
      brief: "Write a short incident note for the channel: impact with metrics, timeline, current hypothesis, what was tried, and the ask / next step.",
      wordRange: [70, 120],
      structureHints: ["Impact + metrics", "Timeline", "Hypothesis + evidence", "Tried / ruled out", "Ask / next step"],
    },
    {
      kind: "clarify-mcq",
      prompt: "Which help request gives the on-call engineer enough to act?",
      choices: [
        "Everything is broken, please look ASAP.",
        "Orders p95 120ms→900ms since the 14:00 deploy; slow log shows a per-item SELECT; pool metrics normal; can you check the trace with me at 15:10?",
        "I think it's the database. Maybe. Can you fix whatever it is?",
      ],
      answer: 1,
      why: "有效求助带量化影响、时间线、证据与已排除项，并给出明确请求。第二项齐全；第一、三项只有情绪或模糊猜测，接收方无法行动。",
    },
  ],
  successCriteria: [
    "影响用指标量化（前后对比 + 时间点）",
    "附证据与已排除的假设",
    "假设与事实分开陈述",
    "请求具体（做什么、何时、多久）",
  ],
  rubricRef: "workplace-debug-help-v1",
  provenance: "original",
};
