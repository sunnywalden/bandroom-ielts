// V2 M2 lifecycle matrix — DevOps lens × daily standup. Original: a DevOps
// engineer's update — pipeline / environment status, the upcoming deploy
// window, and a secret-rotation dependency.
import type { ScenarioInput } from "../scenario";

export const standupDevops: ScenarioInput = {
  id: "standup-devops",
  version: "v1",
  surface: "standup",
  roleLens: "devops",
  situation: {
    zh: "你是 DevOps 工程师，站会更新：昨天修好 staging 的两次部署失败（镜像拉取超时），今天准备周四生产发布窗口与回滚演练；阻塞是支付服务的 secret 轮换需要安全团队批准，未批则周四窗口要顺延。讲清状态、窗口、依赖与顺延后果。",
    en: "Standup — staging deploy failures are fixed (image-pull timeout); today I prep Thursday's prod window and the rollback drill. Blocked: the payments secret rotation needs security approval; without it Thursday's window moves.",
  },
  phraseBank: [
    ["… is fixed; root cause was …", "…已修复；根因是…"],
    ["The window is …, pending …", "窗口是…，待…"],
    ["Without …, … moves to …", "没有…，…将顺延到…"],
    ["I'll run … to verify", "我会跑…来验证"],
  ],
  collocations: [
    ["deploy window", "发布窗口"],
    ["rollback drill", "回滚演练"],
    ["secret rotation", "secret 轮换"],
  ],
  registerLadders: [
    {
      direct: "Security hasn't approved. Thursday is cancelled.",
      softened: "Thursday's window depends on the security approval for secret rotation.",
      diplomatic: "Thursday's window is ready pending one approval: the payments secret rotation. Could security review it by tomorrow 10am? Otherwise I'll move the window to Friday and tell the teams today.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Give your 30-second update: fix + root cause in one line, the window, the approval dependency, and the consequence if it slips.",
      timeLimitSec: 30,
    },
    {
      kind: "clarify-mcq",
      prompt: "Which standup line makes the dependency decision-ready?",
      choices: [
        "There's some security stuff pending, hopefully fine.",
        "Prod window Thu 22:00 UTC needs the payments secret-rotation approval by Wed 10:00; else it moves to Fri and I'll notify teams today.",
        "Security is always slow, nothing we can do.",
      ],
      answer: 1,
      why: "可决策的依赖陈述 = 事项 + 截止 + 顺延后果 + 通知动作。第二项齐全；其余是模糊期待或抱怨，无法驱动决定。",
    },
  ],
  successCriteria: [
    "修复带一句根因",
    "窗口与依赖明确（事项 + 截止）",
    "顺延后果与通知动作说清",
    "30 秒结构完整",
  ],
  rubricRef: "workplace-standup-v1",
  provenance: "original",
};
