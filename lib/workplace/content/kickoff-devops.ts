// V2 M2 lifecycle matrix — DevOps lens × project kickoff. Original: the
// delivery platform plan at mobilization — environments, pipeline gates,
// release cadence, and the rollback commitment.
import type { ScenarioInput } from "../scenario";

export const kickoffDevops: ScenarioInput = {
  id: "kickoff-devops",
  version: "v1",
  surface: "kickoff",
  roleLens: "devops",
  situation: {
    zh: "项目动员会，你是 DevOps 代表。提案：三套环境（dev / staging / prod）配置同源、流水线门禁（契约测试 + 安全扫描 + 配置 diff）、发布节奏（每周四窗口 + freeze 规则）、回滚承诺（一键、≤5 分钟、演练过）。动员会上把「发布能力也是交付物」讲清，并认领环境就绪日期。",
    en: "Kickoff — delivery plan: three environments from one config source, pipeline gates (contract tests, security scan, config diff), weekly Thursday release window with freeze rules, and a committed rollback: one-click, under five minutes, drilled. Environments ready by week 1 — that's my deliverable too.",
  },
  phraseBank: [
    ["Environments: … from one source", "环境：…同源配置"],
    ["Pipeline gates: …", "流水线门禁：…"],
    ["Release cadence: …", "发布节奏：…"],
    ["Rollback commitment: …", "回滚承诺：…"],
  ],
  collocations: [
    ["config drift", "配置漂移"],
    ["release cadence", "发布节奏"],
    ["rollback drill", "回滚演练"],
  ],
  registerLadders: [
    {
      direct: "Deploys go through me. No exceptions, ever.",
      softened: "Releases follow the agreed window and gates.",
      diplomatic: "The platform is a deliverable: environments ready week 1, gates that catch config drift before prod, and a rollback we've actually drilled. The Thursday window keeps releases predictable — hotfixes have a defined path so nobody has to beg.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds at kickoff: present environments, gates, cadence, and the rollback commitment with a ready-by date you own.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why present rollback as a drilled commitment at kickoff?",
      choices: [
        "To impress management with tooling names.",
        "Because release risk is only acceptable if recovery is proven and fast; teams plan deploy confidence around it.",
        "Rollback is only needed after an incident happens.",
      ],
      answer: 1,
      why: "动员会定的是风险承受边界：回滚被演练且有时限，发布风险才可控，团队才敢按节奏交付。其余选项把回滚当表演或事后补救。",
    },
  ],
  successCriteria: [
    "环境 / 门禁 / 节奏 / 回滚四件齐全",
    "回滚带时限与演练证据",
    "环境就绪日期自己认领",
    "平台定位是交付物与服务，不是审批权",
  ],
  rubricRef: "workplace-kickoff-v1",
  provenance: "original",
};
