// V2 full role matrix — product manager lens × weekly sync. Original: the
// product week — metric movement, experiment result, scope decision, sign-off ask.
import type { ScenarioInput } from "../scenario";

export const weeklySyncProductManager: ScenarioInput = {
  id: "weekly-sync-product-manager",
  version: "v1",
  surface: "weekly-sync",
  roleLens: "product-manager",
  situation: {
    zh: "你是产品经理，在周会汇报产品周状态：新引导页激活率 +6%（实验组 1200 人，显著），导出功能工单本周 9 条（上周 14 条）；下周定「自定义报表」范围。需要 stakeholder 周五前签核 MVP 范围，否则工程排期空转；给 fallback（先按只读模板排期）。讲信号与决定，不讲活动流水。",
    en: "Product week: onboarding activation +6% (n=1200, significant), export tickets down 14 to 9. Next week I lock the custom-reports scope. I need stakeholder sign-off on the MVP by Friday or engineering planning stalls — fallback is planning read-only templates now and parking the rest.",
  },
  phraseBank: [
    ["… moved from … to … (n=…, significant)", "…从…到…（样本…，显著）"],
    ["The decision needed is …", "需要定的决定是…"],
    ["I need sign-off by …, or …", "需要…前签核，否则…"],
    ["The fallback is …", "fallback 是…"],
  ],
  collocations: [
    ["activation rate", "激活率"],
    ["scope sign-off", "范围签核"],
    ["planning stalls", "排期空转"],
  ],
  registerLadders: [
    {
      direct: "Stakeholders still haven't signed. Planning is blocked.",
      softened: "The MVP scope needs sign-off this week to keep planning moving.",
      diplomatic: "Signals: activation +6% on 1200 users, export tickets 14 down to 9. The one decision that unblocks planning is the custom-reports MVP scope — could I get sign-off by Friday? If not, I'll plan read-only templates now and park the builder, so engineering isn't idle waiting.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Give your ~45-second product weekly: two metric signals with numbers, the decision needed, the sign-off deadline and consequence, and your fallback.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the async product note: signals + numbers, decision needed, sign-off ask + deadline, fallback proposal.",
      wordRange: [40, 80],
      structureHints: ["Signals + numbers", "Decision needed", "Ask + deadline", "Fallback"],
    },
  ],
  successCriteria: [
    "更新是信号与决定，不是活动流水",
    "指标带数字与样本/显著性",
    "请求带截止、后果与 fallback",
    "不把团队悬置在等待里",
  ],
  rubricRef: "workplace-weekly-sync-v1",
  provenance: "original",
};
