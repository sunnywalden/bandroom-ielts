// V2 full role matrix — DevOps lens × retro. Original: deploy-failure
// cluster — propose pipeline gates plus a drill cadence, own the platform action.
import type { ScenarioInput } from "../scenario";

export const retroDevops: ScenarioInput = {
  id: "retro-devops",
  version: "v1",
  surface: "retro",
  roleLens: "devops",
  situation: {
    zh: "你是 DevOps 工程师，在总结会上贡献：本迭代 6 次部署失败，4 次是配置漂移、2 次镜像问题，平均恢复 40 分钟。blameless 归因——配置没有 diff 门禁、回滚没演练过所以慢。提议：配置 diff 进流水线门禁 + 每月回滚演练（目标 ≤5 分钟）；认领门禁与演练日历，下迭代用失败次数与恢复时长验证。",
    en: "Retro from the platform side: six deploy failures — four config drift, two image issues — averaging 40 minutes to recover. Process causes: no config-diff gate, and rollback is slow because it's never drilled. I propose config diff as a pipeline gate plus a monthly rollback drill targeting under five minutes; I'll own both, verified by failure count and recovery time next retro.",
  },
  phraseBank: [
    ["… failures: … drift, … image; recovery …", "…次失败：…漂移，…镜像；恢复…"],
    ["… is slow because it's never …", "…慢，因为从没…"],
    ["I propose … gate plus … cadence", "我提议…门禁加…节奏"],
    ["Target …; verify by … and …", "目标…；用…与…验证"],
  ],
  collocations: [
    ["config diff gate", "配置 diff 门禁"],
    ["drill cadence", "演练节奏"],
    ["recovery time", "恢复时长"],
  ],
  registerLadders: [
    {
      direct: "People keep breaking deploys with bad config.",
      softened: "Config drift caused most failures; a gate and drills would cut both count and recovery.",
      diplomatic: "Six failures: four drift, two image, 40-minute average recovery. The process gaps are a missing config-diff gate and an undrilled rollback. I'd add the gate to the pipeline and a monthly drill with a five-minute target — I'll own both this sprint. Next retro we look at failure count and recovery time, not just whether we felt busier.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: present failure breakdown and recovery numbers, the blameless process causes, gate + drill proposals with targets, and your owned actions with verification.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "ticket",
      brief: "Write the platform retro action ticket: failure data, process causes, gate + drill with target, owner + due, verification metrics.",
      wordRange: [50, 90],
      structureHints: ["Failure data", "Process causes", "Gate + drill + target", "Owner + verification"],
    },
  ],
  successCriteria: [
    "失败分类量化，恢复有时长",
    "归因门禁与演练缺失，不指责人",
    "目标可测（≤5 分钟）",
    "平台行动自己认领",
  ],
  rubricRef: "workplace-retro-v1",
  provenance: "original",
};
