// V2 full role matrix — DevOps lens × requirement clarification. Original:
// an ambiguous "multi-region" ask — RTO/RPO, residency, and cost questions
// that separate disaster recovery from active-active.
import type { ScenarioInput } from "../scenario";

export const requirementClarifyDevops: ScenarioInput = {
  id: "requirement-clarify-devops",
  version: "v1",
  surface: "requirement-clarify",
  roleLens: "devops",
  situation: {
    zh: "你是 DevOps 工程师。需求写「服务要部署多区域」，但没定义恢复目标（RTO/RPO）、数据驻留约束与预算。你要问清真实诉求：是灾备（可接受小时级恢复）还是双活（秒级切换、成本翻倍）？数据能否出境？然后指出多数「多区域」诉求其实是灾备，提议先做备份 + 异地恢复演练，把双活留给有明确 RTO 需求时。",
    en: "'Multi-region' needs targets before infrastructure: what RTO/RPO, any data-residency constraint, and what budget? Most multi-region asks are really disaster recovery — hourly restore is fine — which is backup plus a drilled restore, not double-cost active-active. Could we start there?",
  },
  phraseBank: [
    ["What's the acceptable … (RTO / RPO)?", "可接受的…（恢复时间/数据丢失）是多少？"],
    ["Is the need … or …?", "真实诉求是…还是…？"],
    ["… constrains … (residency / budget)", "…约束了…（驻留/预算）"],
    ["I'd propose … first, drilled by …", "我建议先做…，…前演练"],
  ],
  collocations: [
    ["disaster recovery", "灾备"],
    ["active-active", "双活"],
    ["restore drill", "恢复演练"],
  ],
  registerLadders: [
    {
      direct: "Multi-region doubles the bill. We're not doing it.",
      softened: "The recovery targets decide whether this is DR or active-active; we need them first.",
      diplomatic: "Two numbers decide this: how long can we be down, and how much data can we lose? If hours and minutes are acceptable, this is disaster recovery — backup plus a restore drill we run quarterly — at a fraction of active-active cost. I'd propose that first and revisit dual-region only if a hard RTO demands it.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds at refinement: ask the two questions that separate DR from active-active (RTO/RPO, residency), and propose the cheaper drilled option.",
      timeLimitSec: 30,
    },
    {
      kind: "clarify-mcq",
      prompt: "Which clarification best scopes 'deploy multi-region'?",
      choices: [
        "Which cloud regions look cheapest?",
        "What downtime and data loss are acceptable, and are there residency constraints — because that decides DR versus active-active and the cost difference?",
        "Multi-region is best practice, plan for all regions.",
      ],
      answer: 1,
      why: "基础设施范围由恢复目标与约束决定：RTO/RPO 与驻留定了，才知道是灾备还是双活，成本差一个量级。其余是按价格或教条做决定。",
    },
  ],
  successCriteria: [
    "用恢复目标与约束界定真实诉求",
    "区分灾备与双活并讲清成本差",
    "提议可演练的便宜方案",
    "不直接拒绝，也不默认最重基建",
  ],
  rubricRef: "workplace-requirement-clarify-v1",
  provenance: "original",
};
