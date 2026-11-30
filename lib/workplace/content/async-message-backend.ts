// V2 full role matrix — backend lens × async message. Original: an RFC-lite
// proposal — migration plan, alternatives considered, review-by date, and a
// decision record.
import type { ScenarioInput } from "../scenario";

export const asyncMessageBackend: ScenarioInput = {
  id: "async-message-backend",
  version: "v1",
  surface: "async-message",
  roleLens: "backend",
  situation: {
    zh: "你是后端工程师，发一条 RFC-lite 异步提案：orders 表迁移方案。结构：问题一句话、提案（additive 双写 → 校验 → 切读 → 清理）、考虑过的替代（停机迁移，被否因锁表窗口）、风险与回滚、请谁在何时前评审（DBA 周四前）。目标是留下可追溯的决定记录，而不是在群里零散讨论后不了了之。",
    en: "RFC-lite in the channel: the orders migration. One-line problem, the proposal (additive dual-write, verify, cut reads, cleanup), the alternative considered and rejected (stop-the-world, lock window), risk and rollback, and who reviews by when (DBA by Thursday). The thread becomes the decision record, not scattered chat that evaporates.",
  },
  phraseBank: [
    ["Problem: …; Proposal: …", "问题：…；提案：…"],
    ["Alternative considered: …, rejected because …", "考虑过…，否决因为…"],
    ["Risk: …; rollback: …", "风险：…；回滚：…"],
    ["Review by … (owner); decision recorded here", "…前评审（owner）；决定记录于此"],
  ],
  collocations: [
    ["RFC-lite", "轻量 RFC"],
    ["dual-write", "双写"],
    ["decision record", "决定记录"],
  ],
  registerLadders: [
    {
      direct: "I'm doing the migration this way. Thoughts?",
      softened: "Here's the migration proposal and the alternative I rejected; please review.",
      diplomatic: "**RFC: orders migration.** Problem: schema drift blocks the export feature. Proposal: additive dual-write → verify counts → cut reads → cleanup after a deprecation window. Rejected: stop-the-world (2-min lock unacceptable at peak). Risk: dual-write divergence — rollback is a flag flip. DBA review by Thursday please; I'll record the decision in this thread.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds, present the RFC-lite: problem, proposal steps, rejected alternative with reason, risk + rollback, and the review ask with owner and date.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "prd-summary",
      brief: "Write the RFC-lite message: problem, proposal, alternative + rejection reason, risk + rollback, reviewer + deadline, decision-record commitment.",
      wordRange: [70, 120],
      structureHints: ["Problem", "Proposal", "Rejected alternative", "Risk + rollback", "Review ask"],
    },
  ],
  successCriteria: [
    "提案结构完整（问题/方案/替代/风险）",
    "替代方案带否决理由",
    "评审有 owner 与截止",
    "决定留痕可追溯",
  ],
  rubricRef: "workplace-async-message-v1",
  provenance: "original",
};
