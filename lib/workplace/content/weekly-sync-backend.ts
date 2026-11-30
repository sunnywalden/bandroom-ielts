// V2 full role matrix — backend lens × weekly sync. Original: the backend
// workstream week — endpoint/migration progress, perf baseline numbers,
// lock-window risk, and a DBA review ask.
import type { ScenarioInput } from "../scenario";

export const weeklySyncBackend: ScenarioInput = {
  id: "weekly-sync-backend",
  version: "v1",
  surface: "weekly-sync",
  roleLens: "backend",
  situation: {
    zh: "你是后端工程师，在周会汇报：orders 端点完成并过契约测试，迁移脚本写完、压测 p95 从 420ms 降到 180ms；下周执行迁移与补错误路径。风险是迁移锁表约 2 分钟，需要 DBA 评审与低峰窗口；请求本周四前定窗口，否则发布顺延。用数字讲结果，把风险关联到发布日。",
    en: "Backend week: orders endpoint done and contract-green, migration written, p95 down from 420ms to 180ms in the load test. Next week: run the migration and finish error paths. Risk: it locks the table ~2 minutes — I need DBA review and an off-peak window locked by Thursday, or release moves.",
  },
  phraseBank: [
    ["… is done and …-green", "…完成并通过…"],
    ["… improved from … to …", "…从…改善到…"],
    ["The risk is …, which threatens …", "风险是…，威胁到…"],
    ["I need … locked by …, or …", "需要…在…前定下，否则…"],
  ],
  collocations: [
    ["perf baseline", "性能基线"],
    ["lock window", "锁表窗口"],
    ["contract-green", "契约测试通过"],
  ],
  registerLadders: [
    {
      direct: "Migration is ready. Someone give me a window.",
      softened: "The migration needs DBA review and an off-peak window before release.",
      diplomatic: "Results: endpoint contract-green, p95 420 to 180ms. Next week I run the migration. It locks the table ~2 minutes, so I need DBA review and the off-peak window locked by Thursday — otherwise release slips and I'd rather tell you now than on release day.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Give your ~45-second backend weekly: results with numbers, next week, the lock risk tied to the release date, and the dated decision ask.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Which weekly line makes the migration risk decision-ready?",
      choices: [
        "The migration might cause some issues, we'll see.",
        "Migration locks the table ~2 minutes; DBA review + off-peak window locked by Thursday, else release slips — options are Thu 22:00 or Fri 02:00.",
        "DBA is always the bottleneck.",
      ],
      answer: 1,
      why: "可决策的风险陈述 = 量化影响 + 截止 + 顺延后果 + 具体选项。第二项齐全；其余是模糊期待或抱怨。",
    },
  ],
  successCriteria: [
    "结果带数字（性能/测试状态）",
    "风险关联发布日并量化",
    "请求带截止与选项",
    "提前暴露而非发布日才说",
  ],
  rubricRef: "workplace-weekly-sync-v1",
  provenance: "original",
};
