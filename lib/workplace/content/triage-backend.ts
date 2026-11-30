// V2 full role matrix — backend lens × triage. Original: an API error report
// — trace evidence, error-rate severity, client-vs-server distinction, and
// owned or routed with data.
import type { ScenarioInput } from "../scenario";

export const triageBackend: ScenarioInput = {
  id: "triage-backend",
  version: "v1",
  surface: "triage",
  roleLens: "backend",
  situation: {
    zh: "你是后端工程师，triage 一个「导出接口 500」的报告。先拉 trace：错误集中在超时（>30s），错误率 0.8%，全部发生在十万行以上导出。定级按影响面（sev-3：少量大客户、有 workaround 分页），区分客户端误用与服务端缺陷——这里是服务端缺行数上限。自己认领修复（加上限 + 异步化），给报告者临时 workaround，并说明修复时间。",
    en: "Triaging 'export returns 500' — traces show timeouts over 30s, 0.8% error rate, all on 100k+ row exports. Sev-3: a few large accounts, pagination workaround exists. It's a server gap, not client misuse — no row cap. I'll own the fix (cap plus async job), give the reporter the pagination workaround now, and a fix date.",
  },
  phraseBank: [
    ["Traces show …; error rate is …%", "trace 显示…；错误率…%"],
    ["Sev-… because … (scope / workaround)", "定 sev-…，因为…（范围/替代）"],
    ["This is server-side …, not client misuse", "这是服务端…，不是客户端误用"],
    ["Workaround now: …; fix by …", "临时方案：…；修复…前"],
  ],
  collocations: [
    ["error rate", "错误率"],
    ["row cap", "行数上限"],
    ["workaround", "临时方案"],
  ],
  registerLadders: [
    {
      direct: "They're exporting too much. Client error.",
      softened: "The 500s are timeouts on very large exports; we need a cap.",
      diplomatic: "Traces: all 500s are 30s-plus timeouts on 100k-row exports, 0.8% of calls, a few large accounts. That's our missing row cap, not client misuse — sev-3 with a pagination workaround. I'll own the cap and async job by Friday; meanwhile the reporter can paginate, and I'll send them that today.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds: present trace evidence and error rate, justify severity by scope and workaround, distinguish server gap from client misuse, and commit the fix with an interim workaround.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "ticket",
      brief: "Write the triaged ticket: evidence (trace, rate, scope), severity rationale, root-cause classification, owned fix + date, and the workaround sent to the reporter.",
      wordRange: [60, 110],
      structureHints: ["Evidence", "Severity rationale", "Classification", "Fix + date + workaround"],
    },
  ],
  successCriteria: [
    "用 trace 与错误率说话，不猜",
    "定级考虑范围与 workaround",
    "区分服务端缺陷与客户端误用",
    "认领修复并给临时方案与日期",
  ],
  rubricRef: "workplace-triage-v1",
  provenance: "original",
};
