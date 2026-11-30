// V2 full role matrix — DevOps lens × weekly sync. Original: the platform
// week — deploy/uptime metrics, pipeline health, cert-expiry risk, approval ask.
import type { ScenarioInput } from "../scenario";

export const weeklySyncDevops: ScenarioInput = {
  id: "weekly-sync-devops",
  version: "v1",
  surface: "weekly-sync",
  roleLens: "devops",
  situation: {
    zh: "你是 DevOps 工程师，在周会汇报平台周状态：本周 14 次部署、成功率 100%（上周 86%）、回滚演练 1 次用时 3 分 40 秒；下周接入死信门禁。风险是支付服务证书 12 天后到期，轮换需要安全审批；请求周三前批，否则要安排紧急窗口。用指标讲平台健康，把到期类风险提前两周暴露。",
    en: "Platform week: 14 deploys at 100% success (up from 86%), one rollback drill at 3m40s; next week the DLQ gate lands. Risk: the payments cert expires in 12 days and rotation needs security approval — I need it by Wednesday, otherwise we're into emergency-window territory.",
  },
  phraseBank: [
    ["… deploys at …% success, up from …", "…次部署，成功率…%，上周…"],
    ["The drill took …", "演练用时…"],
    ["… expires in …; rotation needs …", "…还有…天到期；轮换需要…"],
    ["I need … by …, otherwise …", "需要…在…前，否则…"],
  ],
  collocations: [
    ["deploy success rate", "部署成功率"],
    ["cert rotation", "证书轮换"],
    ["emergency window", "紧急窗口"],
  ],
  registerLadders: [
    {
      direct: "Security needs to approve the cert now or things break.",
      softened: "The cert expires in 12 days; rotation needs approval this week.",
      diplomatic: "Platform is healthy: 14 deploys, 100% success, drill at 3m40s. One time-bomb: the payments cert expires in 12 days and rotation needs security approval. Could that land by Wednesday? After that we're choosing emergency windows, which I'd rather not do for a predictable expiry.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Give your ~45-second platform weekly: health metrics with trend, next week, the expiry risk with its countdown, and the dated approval ask.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why raise a cert expiry 12 days out at the weekly sync?",
      choices: [
        "To fill the risk section of the template.",
        "Because predictable expiries are cheap to fix with lead time and expensive as emergencies; the approval lead time is the real deadline.",
        "Security should monitor their own certs.",
      ],
      answer: 1,
      why: "到期类风险的价值在提前量：审批有 lead time，提前两周暴露是常规操作，临期才说就是紧急窗口。其余是形式或推责。",
    },
  ],
  successCriteria: [
    "平台健康用指标与趋势表达",
    "到期风险带倒计时与审批 lead time",
    "请求带截止与否则后果",
    "提前暴露可预测风险，不制造紧急",
  ],
  rubricRef: "workplace-weekly-sync-v1",
  provenance: "original",
};
