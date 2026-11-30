// V2 full role matrix — project manager lens × postmortem. Original: the
// incident comms review — stakeholder communication gaps, status cadence,
// comms template and escalation-tree actions.
import type { ScenarioInput } from "../scenario";

export const postmortemProjectManager: ScenarioInput = {
  id: "postmortem-project-manager",
  version: "v1",
  surface: "postmortem",
  roleLens: "project-manager",
  situation: {
    zh: "你是项目经理，复盘事故中的沟通线：技术恢复用了 35 分钟，但 stakeholder 两小时后才拿到第一份说明，客户从社交媒体先知道。沟通缺口：没有状态节奏、没有模板、升级树不清。行动：事故状态模板（影响/进展/下次更新）、每 30 分钟节奏、升级树与发言人指定（自己认领）。技术复盘与沟通复盘并行，不互相替代。",
    en: "Reviewing the incident's communication line: technical recovery took 35 minutes, but stakeholders got the first note two hours later and customers heard via social media first. Gaps: no status cadence, no template, unclear escalation tree. Actions: an incident status template (impact / progress / next update), a 30-minute cadence, and a named spokesperson with escalation tree — mine. The comms postmortem runs alongside the technical one, not instead of it.",
  },
  phraseBank: [
    ["Recovery took …; first comms took …", "恢复用了…；首次沟通用了…"],
    ["… heard from … before us", "…从…先于我们得知"],
    ["The comms gap was …", "沟通缺口是…"],
    ["Cadence: every …; template: …", "节奏：每…；模板：…"],
  ],
  collocations: [
    ["status cadence", "状态节奏"],
    ["escalation tree", "升级树"],
    ["incident comms", "事故沟通"],
  ],
  registerLadders: [
    {
      direct: "Engineering fixed it fast; comms was someone else's problem.",
      softened: "The comms lag was its own failure; it needs a template and cadence.",
      diplomatic: "Recovery: 35 minutes. First stakeholder note: two hours. Customers learned from social media before us — that's a second incident, in communication. The gaps were no cadence, no template, no named spokesperson. I'll own the status template and a 30-minute cadence, plus the escalation tree, before the next release. Technical and comms postmortems both close; fixing one doesn't excuse the other.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: contrast recovery time with comms lag, name the communication gaps, and commit the template, cadence, and escalation actions with dates.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why run a comms postmortem alongside the technical one?",
      choices: [
        "To give non-engineers something to own.",
        "Because stakeholder trust is damaged by silence independently of the outage — the comms failure has its own causes and fixes that a technical review never surfaces.",
        "Two postmortems look more thorough.",
      ],
      answer: 1,
      why: "沉默本身损害信任，是独立于技术故障的第二次事故：沟通缺口有自己的根因与修复，技术复盘不会覆盖。其余是形式或分锅。",
    },
  ],
  successCriteria: [
    "恢复与沟通时延对比量化",
    "沟通视为独立事故线",
    "模板/节奏/升级树自己认领",
    "两条复盘线并行闭环",
  ],
  rubricRef: "workplace-postmortem-v1",
  provenance: "original",
};
