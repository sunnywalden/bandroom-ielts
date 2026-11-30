// V2 full role matrix — DevOps lens × triage. Original: an infra alert —
// signal vs noise classification, metric evidence, runbook-linked routing,
// and alert-hygiene action.
import type { ScenarioInput } from "../scenario";

export const triageDevops: ScenarioInput = {
  id: "triage-devops",
  version: "v1",
  surface: "triage",
  roleLens: "devops",
  situation: {
    zh: "你是 DevOps 工程师，triage 凌晨的「队列积压」告警。先看指标：积压 12k 但消费速率正常、10 分钟内自然回落，是上游批量导入的尖峰而非故障——定级 noise，不 page 人。但告警阈值显然太敏感（本周第 4 次误报），你认领调阈值 + 加持续时长条件，并更新 runbook 写明「尖峰 vs 故障」的判别指标，让下次值班不用重新推理。",
    en: "Triaging the 2am queue-backlog alert: 12k backlog but consumption steady and drained in ten minutes — an upstream batch spike, not an incident. Noise, no page. But it's the fourth false alarm this week, so I'll own the threshold plus a duration condition and update the runbook with the spike-vs-failure metrics, so the next on-call doesn't re-derive this at 2am.",
  },
  phraseBank: [
    ["The metrics show …, so this is …", "指标显示…，所以这是…"],
    ["No page because …", "不 page，因为…"],
    ["This is the …th false alarm; I'll fix …", "这是第…次误报；我来修…"],
    ["The runbook now says …", "runbook 现在写明…"],
  ],
  collocations: [
    ["alert fatigue", "告警疲劳"],
    ["spike vs failure", "尖峰与故障"],
    ["duration condition", "持续时长条件"],
  ],
  registerLadders: [
    {
      direct: "Another useless alert. Ignore it.",
      softened: "This looks like a batch spike, not an incident; the threshold needs tuning.",
      diplomatic: "Backlog hit 12k but consumption stayed steady and it drained in ten minutes — upstream batch spike, not a failure, so no page. Fourth false alarm this week though: I'll add a duration condition and raise the threshold, and put the spike-vs-failure metrics in the runbook so the next 2am call is a 30-second check, not a re-investigation.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds: classify the alert with metric evidence, justify no-page, and commit the threshold fix plus runbook update that prevents alert fatigue.",
      timeLimitSec: 30,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why fix the alert threshold after a confirmed false alarm instead of just closing it?",
      choices: [
        "To reduce the total alert count on the dashboard.",
        "Because repeated false alarms train people to ignore pages — including the real one; tuning plus a runbook keeps the signal trustworthy.",
        "Alerts should never fire at night.",
      ],
      answer: 1,
      why: "误报的代价是告警可信度：狼来了效应会让真实故障也被忽略。调阈值 + runbook 是保护信号质量。其余是指标美化或一刀切。",
    },
  ],
  successCriteria: [
    "用指标区分尖峰与故障",
    "no-page 决定有依据",
    "认领阈值与 runbook 改进",
    "目标是告警可信度，不是关单",
  ],
  rubricRef: "workplace-triage-v1",
  provenance: "original",
};
