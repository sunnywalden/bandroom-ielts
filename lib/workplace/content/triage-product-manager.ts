// V2 full role matrix — product manager lens × triage. Original: a
// customer-reported bug — impact evidence (ARR/deals), priority negotiation
// that respects engineering severity, and a committed SLA.
import type { ScenarioInput } from "../scenario";

export const triageProductManager: ScenarioInput = {
  id: "triage-product-manager",
  version: "v1",
  surface: "triage",
  roleLens: "product-manager",
  situation: {
    zh: "你是产品经理，一个大客户报「导出报表缺部门维度」，威胁续约。你要把客户影响翻译成工程优先级输入：受影响 ARR、续约时点、有无 workaround——而不是直接命令「今天修好」。与工程协商：技术定级 sev-3（有分页替代），但商业影响高，折中是本周给热修 + 正式修复下迭代，给客户明确 SLA 与临时方案，并记录决定依据。",
    en: "A key account reports missing department export and hints at non-renewal. My job is translating impact, not overriding severity: affected ARR, renewal date, workaround. Engineering says sev-3 with a pagination workaround; the business impact is high. We agree a hotfix this week, full fix next sprint, and I give the customer a dated SLA plus the interim path — decision logged.",
  },
  phraseBank: [
    ["The customer impact is … (ARR / renewal)", "客户影响是…（ARR/续约）"],
    ["Engineering severity is …; business impact is …", "技术定级…；商业影响…"],
    ["Could we agree … (hotfix / SLA)?", "我们能否约定…（热修/SLA）？"],
    ["I'll tell the customer … by …", "我会在…前给客户…"],
  ],
  collocations: [
    ["affected ARR", "受影响 ARR"],
    ["hotfix", "热修"],
    ["dated SLA", "带日期的 SLA"],
  ],
  registerLadders: [
    {
      direct: "Big customer is angry. Fix it today, drop everything.",
      softened: "The renewal risk is real; let's weigh it against the severity together.",
      diplomatic: "Impact: 200k ARR renewing in six weeks, and the workaround costs them an hour a day. I hear sev-3 technically — so could we meet in the middle: a hotfix this week for the department field, full fix next sprint? I'll give the customer that dated SLA and the interim path today, and log why we prioritized it.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: present customer impact with numbers, acknowledge engineering severity, propose the hotfix/SLA compromise, and commit the customer communication.",
      timeLimitSec: 45,
    },
    {
      kind: "written-artifact",
      genre: "ticket",
      brief: "Write the priority-decision note: customer impact + evidence, technical severity, agreed compromise (hotfix + full fix dates), customer SLA, and decision rationale.",
      wordRange: [60, 110],
      structureHints: ["Impact + evidence", "Technical severity", "Compromise + dates", "Customer SLA + rationale"],
    },
  ],
  successCriteria: [
    "客户影响量化（ARR/续约/工时）",
    "尊重技术定级，协商而非命令",
    "折中带日期与对客 SLA",
    "决定依据记录在案",
  ],
  rubricRef: "workplace-triage-v1",
  provenance: "original",
};
