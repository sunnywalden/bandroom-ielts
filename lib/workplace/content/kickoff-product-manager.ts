// V2 full role matrix — product manager lens × kickoff. Original: the product
// frame at mobilization — user problem with evidence, success metrics, MVP
// boundary, and explicit outs, so the team aligns on the problem first.
import type { ScenarioInput } from "../scenario";

export const kickoffProductManager: ScenarioInput = {
  id: "kickoff-product-manager",
  version: "v1",
  surface: "kickoff",
  roleLens: "product-manager",
  situation: {
    zh: "你是产品经理，在动员会上定问题框架：用户问题是「企业客户无法按部门导出报表」（证据：三个丢单、每月 40 条工单），成功指标是导出激活率与工单下降，MVP 边界是 CSV 按部门导出，明确不做自定义主题与高级筛选（下季度再议）。目标是让团队先对齐「为谁解决什么问题、怎么算成功」，再谈方案。",
    en: "Kickoff — the product frame: enterprise customers can't export reports by department (three lost deals, 40 tickets a month). Success is export activation and ticket volume down. The MVP is CSV export by department; themes and advanced filters are explicitly out until next quarter. Let's align on the problem and the measure before we talk solutions.",
  },
  phraseBank: [
    ["The user problem is …, evidenced by …", "用户问题是…，证据是…"],
    ["Success looks like … (metric)", "成功的样子是…（指标）"],
    ["The MVP boundary is …", "MVP 边界是…"],
    ["Explicitly out: …, revisit …", "明确不做：…，…再议"],
  ],
  collocations: [
    ["success metric", "成功指标"],
    ["MVP boundary", "MVP 边界"],
    ["explicit out", "明确不做"],
  ],
  registerLadders: [
    {
      direct: "Build export. Themes and filters can wait, don't ask.",
      softened: "The MVP is export by department; other requests are parked for now.",
      diplomatic: "The problem we're solving: enterprise export by department — three lost deals and 40 tickets a month say it's real. Success is activation up and tickets down. The MVP is CSV by department; themes and advanced filters are explicitly out with a revisit next quarter, so we finish one closed loop instead of half of three.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds at kickoff: state the user problem with evidence, the success metric, the MVP boundary, and one explicit out with its revisit point.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "prd-summary",
      brief: "Write the product-frame section of the kickoff minutes: problem + evidence, success metric, MVP boundary, explicit outs + revisit date.",
      wordRange: [60, 110],
      structureHints: ["Problem + evidence", "Success metric", "MVP boundary", "Outs + revisit"],
    },
  ],
  successCriteria: [
    "问题带证据（丢单/工单），不空谈愿景",
    "成功可度量（指标明确）",
    "MVP 边界与明确不做都讲清",
    "先对齐问题再谈方案的次序",
  ],
  rubricRef: "workplace-kickoff-v1",
  provenance: "original",
};
