// V2 full role matrix — frontend lens × debugging help. Original: a prod-only
// rendering bug — minification/sourcemap suspicion, what's tried, and a
// concrete ask (repro env / feature flag).
import type { ScenarioInput } from "../scenario";

export const debugHelpFrontend: ScenarioInput = {
  id: "debug-help-frontend",
  version: "v1",
  surface: "debug-help",
  roleLens: "frontend",
  situation: {
    zh: "你是前端工程师，遇到只在生产出现的渲染 bug：结算页在 Safari 17 白屏，本地与 staging 无法复现。你已试过本地 prod 构建（正常）、查了 RUM（错误集中在 minified chunk），怀疑是压缩或 polyfill 差异但拿不到生产 sourcemap。求助要带：环境差异矩阵、已试项、具体请求（开 sourcemap 上传或给灰度环境复现）、影响面与时间盒。",
    en: "Prod-only bug: checkout white-screens on Safari 17, never repros locally or on staging. Local prod build is fine; RUM shows errors clustered in one minified chunk, so I suspect minification or a polyfill gap — but I can't read the trace without sourcemaps. Could we enable sourcemap upload or give me a canary env to repro? ~4% of Safari traffic is affected.",
  },
  phraseBank: [
    ["It only happens in …; … is fine", "只在…出现；…正常"],
    ["I've tried … and …", "我已试过…与…"],
    ["The evidence points to …", "证据指向…"],
    ["Could we enable … so I can …?", "能否开…让我…？"],
  ],
  collocations: [
    ["prod-only bug", "仅生产 bug"],
    ["sourcemap upload", "sourcemap 上传"],
    ["canary env", "灰度环境"],
  ],
  registerLadders: [
    {
      direct: "Safari is broken in prod. Someone fix the build.",
      softened: "A Safari-only white screen needs sourcemaps or a canary to diagnose.",
      diplomatic: "Checkout white-screens on Safari 17 in prod only — about 4% of traffic. Local prod build is clean and RUM clusters the error in one minified chunk, so I suspect the build pipeline. Could we turn on sourcemap upload, or point me at a canary? With either I can bisect today; without, I'm guessing.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds: state the environment matrix (where it fails / doesn't), what you've tried, the evidence-backed hypothesis, and the specific access you need with impact.",
      timeLimitSec: 30,
    },
    {
      kind: "clarify-mcq",
      prompt: "What makes this prod-only bug request actionable for a platform teammate?",
      choices: [
        "It says Safari is broken and asks for a fix.",
        "It gives the env matrix, ruled-out builds, RUM evidence, the exact access needed (sourcemap/canary), and the traffic impact — so the helper knows what to enable and why now.",
        "It escalates to management first.",
      ],
      answer: 1,
      why: "可行动的求助让帮手知道开什么、为什么急：环境矩阵 + 证据 + 具体访问请求 + 影响面齐全。其余是甩现象或越级。",
    },
  ],
  successCriteria: [
    "环境差异矩阵清晰（哪里挂/哪里好）",
    "已试项与证据指向假设",
    "请求是具体访问/开关，不是「帮我修」",
    "带影响面， urgency 有依据",
  ],
  rubricRef: "workplace-debug-help-v1",
  provenance: "original",
};
