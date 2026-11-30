// V2 full role matrix — project manager lens × kickoff. Original: the delivery
// plan at mobilization — milestones with dates, governance, escalation path,
// and consensus on the plan rather than a status broadcast.
import type { ScenarioInput } from "../scenario";

export const kickoffProjectManager: ScenarioInput = {
  id: "kickoff-project-manager",
  version: "v1",
  surface: "kickoff",
  roleLens: "project-manager",
  situation: {
    zh: "你是项目经理，在动员会上讲交付计划：三个里程碑带日期（契约冻结 W1、纵切可 demo W2、发布 W4）、治理节奏（周会 + 决定日志）、升级路径（阻塞 24 小时内升级到我）。目标是让日期与 owner 当场成为共识，并请大家指出计划里不现实的假设，而不是单向宣读排期。",
    en: "Kickoff — the delivery plan: three dated milestones (contract freeze W1, demo-able slice W2, release W4), governance (weekly sync + decision log), and an escalation path (blockers reach me within 24 hours). I want the dates and owners agreed today — and I want you to challenge any assumption that isn't realistic.",
  },
  phraseBank: [
    ["The milestones are …, dated …", "里程碑是…，日期…"],
    ["The owner of … is …", "…的 owner 是…"],
    ["If … blocks for …, escalate to …", "如果…阻塞超过…，升级到…"],
    ["Which assumption here isn't realistic?", "这里哪个假设不现实？"],
  ],
  collocations: [
    ["decision log", "决定日志"],
    ["escalation path", "升级路径"],
    ["dated milestone", "带日期的里程碑"],
  ],
  registerLadders: [
    {
      direct: "Here's the schedule. Hit these dates or else.",
      softened: "Here's the proposed plan; let's confirm the dates and owners.",
      diplomatic: "Three milestones: freeze W1, demo W2, release W4 — each with an owner I'd like confirmed today. Blockers reach me within 24 hours so they don't age silently. Before we lock it: which assumption here isn't realistic? I'd rather move a date now than explain a slip later.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds at kickoff: present the dated milestones with owners, the governance rhythm and escalation path, and invite challenges to the plan's assumptions.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why ask the team to challenge the plan's assumptions at kickoff?",
      choices: [
        "To show humility before assigning blame later.",
        "Because the people doing the work see unrealistic dates and hidden dependencies first; surfacing them now is cheaper than explaining a slip later.",
        "So everyone feels heard regardless of the plan.",
      ],
      answer: 1,
      why: "动员会定计划的价值在于可执行：执行者最清楚日期与依赖是否现实，当场暴露假设比事后解释顺延便宜。其余选项把征求挑战当姿态或形式。",
    },
  ],
  successCriteria: [
    "里程碑带日期与 owner，当场求确认",
    "治理与升级路径明确（阻塞不过夜）",
    "主动邀请对假设的挑战",
    "语气是共识计划，不是宣读排期",
  ],
  rubricRef: "workplace-kickoff-v1",
  provenance: "original",
};
