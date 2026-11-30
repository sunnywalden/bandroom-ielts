// V2 full role matrix — frontend lens × postmortem. Original: a bad-bundle
// incident — user-impact timeline, detection gap (no RUM alert), canary and
// RUM actions.
import type { ScenarioInput } from "../scenario";

export const postmortemFrontend: ScenarioInput = {
  id: "postmortem-frontend",
  version: "v1",
  surface: "postmortem",
  roleLens: "frontend",
  situation: {
    zh: "你是前端工程师，复盘「坏 bundle 上线致结算页白屏 47 分钟」事故。时间线：构建产物变更 → 全量发布 → 用户报障才发现（无 RUM 告警）→ 回滚。检测缺口是主因：没有真实用户监控、没有灰度。行动：RUM 错误率告警（自己认领）、发布走 5% 灰度（与 DevOps）、坏 bundle 回归用例（QA）。影响按用户数与时长量化，不指责构建者。",
    en: "Postmortem: a bad bundle white-screened checkout for 47 minutes. Timeline: build change, full rollout, discovered via user reports — no RUM alert — then rollback. The detection gap is the story: no real-user monitoring, no canary. Actions: RUM error-rate alerting (mine), 5% canary rollout (with DevOps), a bad-bundle regression case (QA). Impact in users and minutes, no blame on the builder.",
  },
  phraseBank: [
    ["Impact: … users for … minutes", "影响：…用户，…分钟"],
    ["We learned from …, not …", "我们从…发现，而不是…"],
    ["The detection gap was …", "检测缺口是…"],
    ["Action: … (owner), by …", "行动：…（owner），…前"],
  ],
  collocations: [
    ["real-user monitoring", "真实用户监控"],
    ["canary rollout", "灰度发布"],
    ["detection gap", "检测缺口"],
  ],
  registerLadders: [
    {
      direct: "Someone shipped a broken build and nobody noticed.",
      softened: "The incident lasted 47 minutes because we had no RUM alert or canary.",
      diplomatic: "47 minutes, about 3,000 users hit the white screen, and we learned from support tickets — that's the real failure. The build change was routine; the gap was detection: no RUM alert, no canary. I'll own RUM error-rate alerting this sprint, DevOps and I will gate rollouts at 5%, and QA adds the bad-bundle case. Next time the page tells us in seconds, not the customers in minutes.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: quantify impact, walk the timeline highlighting the detection gap, and assign the three actions with owners and dates.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why focus the postmortem on the detection gap rather than the bad build?",
      choices: [
        "Because the build author shouldn't be blamed.",
        "Because bad builds will happen again — the durable fix is that detection and rollout limit blast radius, turning a 47-minute outage into a seconds-long canary blip.",
        "Detection is cheaper to discuss than builds.",
      ],
      answer: 1,
      why: "坏产物无法根绝，可持续的改进是检测与灰度限制爆炸半径：把 47 分钟事故变成秒级灰度波动。blameless 是语气，系统改进才是目标。",
    },
  ],
  successCriteria: [
    "影响按用户与时长量化",
    "聚焦检测与爆炸半径，不追责个人",
    "行动带 owner（含自己）与日期",
    "改进目标是下次更快发现",
  ],
  rubricRef: "workplace-postmortem-v1",
  provenance: "original",
};
