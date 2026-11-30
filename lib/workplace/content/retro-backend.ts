// V2 full role matrix — backend lens × retro. Original: migration surprises
// cluster — propose a migration review checklist plus rehearsal, own it.
import type { ScenarioInput } from "../scenario";

export const retroBackend: ScenarioInput = {
  id: "retro-backend",
  version: "v1",
  surface: "retro",
  roleLens: "backend",
  situation: {
    zh: "你是后端工程师，在总结会上贡献：两次发布顺延都因迁移意外（锁表超时、回填脚本漏索引）。blameless 归因——迁移没有评审清单也没有演练，靠个人经验。提议：迁移评审清单（锁影响、回填量、回滚步骤）+ staging 全量演练一次；认领清单起草，下迭代用「迁移零意外」验证。",
    en: "Retro from backend: both release slips came from migration surprises — a lock timeout and a backfill missing an index. Process cause: migrations have no review checklist and no rehearsal, only individual experience. I propose a checklist (lock impact, backfill volume, rollback steps) plus one full staging rehearsal; I'll draft it, and we verify with zero-surprise migrations next sprint.",
  },
  phraseBank: [
    ["Both … traced to …", "两次…都源于…"],
    ["We rely on … instead of …", "我们靠…而不是…"],
    ["I propose a checklist: …", "我提议清单：…"],
    ["Rehearse once in …; verify by …", "在…演练一次；用…验证"],
  ],
  collocations: [
    ["migration checklist", "迁移评审清单"],
    ["backfill", "回填"],
    ["staging rehearsal", "staging 演练"],
  ],
  registerLadders: [
    {
      direct: "The migrations failed because people didn't think them through.",
      softened: "Migration surprises caused the slips; we need a checklist and a rehearsal.",
      diplomatic: "Both slips trace to migration surprises — lock timeout, missing index on backfill. The process gap: no checklist, no rehearsal, just experience. I'd propose a three-item review (lock impact, backfill volume, rollback) and one full staging rehearsal before any prod migration. I'll draft the checklist this week; next retro we check whether surprises hit zero.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: link the slips to migration surprises, name the process gap blamelessly, propose checklist + rehearsal, and own the draft with verification.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why rehearse a migration in staging even when the script 'looks right'?",
      choices: [
        "To satisfy the release checklist formally.",
        "Because lock duration and backfill behavior only show up at real data volume — rehearsal converts production surprises into staging findings.",
        "Staging exists to slow releases down safely.",
      ],
      answer: 1,
      why: "迁移的锁与回填行为在真实数据量下才暴露：演练把生产意外变成 staging 发现。其余是形式或误解演练价值。",
    },
  ],
  successCriteria: [
    "意外归因流程（无清单/无演练）",
    "提议具体（清单条目 + 演练）",
    "认领起草带验证目标",
    "不指责个人经验不足",
  ],
  rubricRef: "workplace-retro-v1",
  provenance: "original",
};
