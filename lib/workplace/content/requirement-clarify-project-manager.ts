// V2 full role matrix — project manager lens × requirement clarification.
// Original: a vague "ASAP" priority — turn pressure into a dated trade-off
// decision with options, instead of absorbing it silently.
import type { ScenarioInput } from "../scenario";

export const requirementClarifyProjectManager: ScenarioInput = {
  id: "requirement-clarify-project-manager",
  version: "v1",
  surface: "requirement-clarify",
  roleLens: "project-manager",
  situation: {
    zh: "你是项目经理。stakeholder 说新需求「尽快上」，但当前迭代已承诺发布。你不能默默加班吸收，要把模糊压力变成显式取舍：给出选项（A 插队则发布顺延一周、B 砍新需求范围做最小版、C 按原计划下迭代做），每个选项带代价与日期，请对方在周五前拍板，并说明不决定的默认后果。",
    en: "'ASAP' needs a decision, not absorbed overtime. Three options: A — jump the queue and release slips a week; B — cut the new ask to a minimal version; C — keep the plan and take it next sprint. Each has a cost and a date; I need a pick by Friday, otherwise we hold the committed plan.",
  },
  phraseBank: [
    ["The trade-off is … versus …", "取舍是…与…之间"],
    ["Option A costs …; option B costs …", "选项 A 代价…；选项 B 代价…"],
    ["I need a decision by …, otherwise …", "需要在…前决定，否则…"],
    ["What outcome matters most: … or …?", "最看重哪个结果：…还是…？"],
  ],
  collocations: [
    ["explicit trade-off", "显式取舍"],
    ["committed plan", "已承诺计划"],
    ["default consequence", "默认后果"],
  ],
  registerLadders: [
    {
      direct: "We can't do ASAP. The sprint is full.",
      softened: "Fitting this in means something else moves; let's decide what.",
      diplomatic: "I can make this happen three ways, each with a price: jump the queue and release slips a week; ship a minimal version now and the rest next sprint; or hold the plan and start it next sprint. Which outcome matters most — the date or the scope? I need a pick by Friday; without one we hold the committed plan.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: convert 'ASAP' into two or three options with costs and dates, ask for the decision by a deadline, and state the default if no decision lands.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the decision-request note: the conflict, options A/B/C with cost + date each, the decision deadline, and the default consequence.",
      wordRange: [60, 110],
      structureHints: ["Conflict", "Options + costs + dates", "Deadline", "Default consequence"],
    },
  ],
  successCriteria: [
    "模糊压力变成显式选项与代价",
    "每个选项带日期，可拍板",
    "决定有截止与默认后果",
    "不默默吸收，也不生硬拒绝",
  ],
  rubricRef: "workplace-requirement-clarify-v1",
  provenance: "original",
};
