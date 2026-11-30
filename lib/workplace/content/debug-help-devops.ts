// V2 full role matrix — DevOps lens × debugging help. Original: deploy
// failures — image-pull timeout evidence, what's checked, platform-team ask
// with escalation path.
import type { ScenarioInput } from "../scenario";

export const debugHelpDevops: ScenarioInput = {
  id: "debug-help-devops",
  version: "v1",
  surface: "debug-help",
  roleLens: "devops",
  situation: {
    zh: "你是 DevOps 工程师，staging 连续两次部署失败，都是镜像拉取超时。你已查：registry 状态页正常、其他服务拉取正常、节点磁盘未满；怀疑是本服务镜像层过大（2.1GB）叠加跨区拉取。向平台团队求助要带：失败时间线与日志摘要、已排除项、具体请求（确认跨区带宽或开本地缓存）、影响（周四发布窗口）与升级路径。",
    en: "Staging failed two deploys, both image-pull timeouts. Registry status is green, other services pull fine, node disk has room — so I suspect our 2.1GB image plus cross-region pulls. Could the platform team confirm cross-region bandwidth or enable a local cache? Thursday's release window depends on it; if we can't resolve by tomorrow I'll escalate with this evidence.",
  },
  phraseBank: [
    ["… failed … times, all with …", "…失败…次，都是…"],
    ["I've checked …, …, and …", "我已查…、…与…"],
    ["Could you confirm … or enable …?", "能否确认…或开…？"],
    ["If not resolved by …, I'll escalate with …", "若…前未解决，我会带…升级"],
  ],
  collocations: [
    ["image-pull timeout", "镜像拉取超时"],
    ["local cache", "本地缓存"],
    ["escalation path", "升级路径"],
  ],
  registerLadders: [
    {
      direct: "Deploys are broken. Platform needs to fix the network.",
      softened: "Two image-pull timeouts need platform eyes before Thursday's window.",
      diplomatic: "Two staging deploys failed on image-pull timeout. Ruled out: registry health, other services, disk space. Our image is 2.1GB and pulls cross-region, so I suspect bandwidth. Could platform confirm that or enable a local cache by tomorrow? Thursday's window depends on it — if unresolved I'll escalate with this timeline rather than let the window slip silently.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds: give the failure timeline, three checked-and-ruled-out items, your hypothesis, the specific platform ask, and the impact + escalation plan.",
      timeLimitSec: 30,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why attach the ruled-out list to a platform help request?",
      choices: [
        "To show you did your homework before asking.",
        "Because it stops the helper re-running your checks and points them at the untested hypothesis — the request becomes a 10-minute confirm, not an hour of rediscovery.",
        "Longer messages get faster replies.",
      ],
      answer: 1,
      why: "已排除项让帮手跳过重复排查、直奔未验证假设，求助成本从小时级降到分钟级。其余是印象管理或错误经验。",
    },
  ],
  successCriteria: [
    "时间线与日志摘要清楚",
    "已排除项避免重复排查",
    "请求具体（确认/开关）带截止",
    "影响与升级路径透明",
  ],
  rubricRef: "workplace-debug-help-v1",
  provenance: "original",
};
