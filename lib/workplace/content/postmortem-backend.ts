// V2 M2 — backend lens × incident postmortem. Original scenario: connection-pool
// exhaustion after a batch job; write a blameless postmortem with timeline,
// root cause, and owned action items.
import type { ScenarioInput } from "../scenario";

export const postmortemBackend: ScenarioInput = {
  id: "postmortem-backend",
  version: "v1",
  surface: "postmortem",
  roleLens: "backend",
  situation: {
    zh: "你是后端工程师，昨晚批处理任务把数据库连接池占满，API 中断 18 分钟。今天写 blameless postmortem：时间线、根因（批处理与在线服务共用池、无并发上限）、缓解与恢复动作、带 owner 和截止日的 action items。语言聚焦系统而非个人（「批处理没有并发上限」而非「某人写错了」）。",
    en: "Postmortem — last night's batch job exhausted the shared connection pool and the API was down 18 minutes. Let's walk the timeline, the root cause, and the action items with owners; blameless, as always.",
  },
  phraseBank: [
    ["The incident began at … when …", "事故始于…，当时…"],
    ["The root cause was …", "根因是…"],
    ["We mitigated by …", "我们通过…缓解"],
    ["Action item: …, owner …, due …", "行动项：…，负责人…，截止…"],
    ["What made detection slow was …", "发现慢的原因是…"],
  ],
  collocations: [
    ["connection pool exhaustion", "连接池耗尽"],
    ["blameless postmortem", "无指责复盘"],
    ["action item with an owner", "带负责人的行动项"],
    ["time to detect", "发现耗时"],
  ],
  registerLadders: [
    {
      direct: "Whoever wrote the batch job caused the outage.",
      softened: "The batch job caused the outage because it had no concurrency cap.",
      diplomatic: "The batch job shares the online pool and has no concurrency cap — that's a system gap we can fix with a dedicated pool and a limit, rather than anything one person did.",
    },
  ],
  tasks: [
    {
      kind: "written-artifact",
      genre: "postmortem",
      brief: "Write a blameless postmortem summary: impact, timeline (detect / mitigate / resolve), root cause phrased as a system gap, and two action items each with owner and due date.",
      wordRange: [100, 160],
      structureHints: ["Impact", "Timeline", "Root cause (system gap)", "Action items + owners + dates"],
    },
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds at the postmortem meeting, state the root cause as a system gap and propose one preventive action item with an owner.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Which root-cause statement is blameless and system-focused?",
      choices: [
        "The engineer who wrote the batch job was careless.",
        "The batch job and the online API share one connection pool with no concurrency cap, so a large batch can starve the API.",
        "Management should have hired more senior engineers.",
      ],
      answer: 1,
      why: "blameless 复盘把根因落在系统结构（共享池、无上限）上，才能导出可执行改进；其余两项指向个人或组织指责，无法产出具体修复。",
    },
  ],
  successCriteria: [
    "时间线含发现 / 缓解 / 恢复三个时间点",
    "根因表述为系统缺口，不指向个人",
    "action items 带 owner 与截止日",
    "影响量化（时长 / 范围）",
  ],
  rubricRef: "workplace-postmortem-v1",
  provenance: "original",
};
