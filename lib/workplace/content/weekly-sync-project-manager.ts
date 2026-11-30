// V2 dev-cycle meetings — project manager lens × weekly sync (周会). Original:
// the two-minute project status — RAG headlines, owned risks, one decision with
// options, one cross-team dependency; red items carry recovery options.
import type { ScenarioInput } from "../scenario";

export const weeklySyncProjectManager: ScenarioInput = {
  id: "weekly-sync-project-manager",
  version: "v1",
  surface: "weekly-sync",
  roleLens: "project-manager",
  situation: {
    zh: "你是项目经理，在周会上做两分钟项目状态：里程碑 RAG（绿/黄/红）各一句、两个带 owner 的风险、一个需要当场定的决定（staging 扩容：批准或接受测试准入顺延两天）、一个跨团队依赖（安全审批）。周会的产出是决定与对齐，不是流水账；红灯要带恢复选项与代价，而不是只报忧。",
    en: "Weekly sync — two minutes: milestones RAG with one line each, two risks with owners, one decision needed today (staging capacity: approve the expansion or accept a two-day slip), one cross-team dependency (security approval). Red items come with recovery options and their costs, not just bad news.",
  },
  phraseBank: [
    ["Milestone status: … (green / amber / red)", "里程碑状态：…（绿/黄/红）"],
    ["The risk is …, owned by …", "风险是…，owner 是…"],
    ["The decision we need today: …", "今天需要定的决定：…"],
    ["The recovery options are …, costing …", "恢复选项是…，代价是…"],
  ],
  collocations: [
    ["RAG status", "红黄绿状态"],
    ["recovery option", "恢复选项"],
    ["cross-team dependency", "跨团队依赖"],
  ],
  registerLadders: [
    {
      direct: "Everything is delayed. Engineering needs to work faster.",
      softened: "Two milestones are amber; we're tracking the risks and need one decision today.",
      diplomatic: "Quick RAG: checkout green; payments amber — the secret-rotation approval is the gate, owned by me with security; staging capacity is red. The decision today: approve the staging expansion, or accept a two-day slip on test entry. I've costed both options in the note so we can pick now.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Give your two-minute weekly sync in ~60 seconds: RAG headlines, two risks with owners, one decision with options and costs, one dependency with a next check.",
      timeLimitSec: 60,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the weekly sync note for the channel: RAG lines, risks + owners, the decision + options + deadline, and the dependency + next check date.",
      wordRange: [60, 110],
      structureHints: ["RAG headlines", "Risks + owners", "Decision + options + deadline", "Dependency + next check"],
    },
  ],
  successCriteria: [
    "状态用 RAG 一句话讲清，不念任务清单",
    "风险带 owner，红灯带恢复选项与代价",
    "决定带选项与截止，当场可拍板",
    "两分钟结构完整，产出是对齐与决定",
  ],
  rubricRef: "workplace-weekly-sync-v1",
  provenance: "original",
};
