// V2 full role matrix — frontend lens × triage. Original: a UI bug report
// missing repro steps — ask constructively, classify visual vs functional,
// route with browser/device evidence.
import type { ScenarioInput } from "../scenario";

export const triageFrontend: ScenarioInput = {
  id: "triage-frontend",
  version: "v1",
  surface: "triage",
  roleLens: "frontend",
  situation: {
    zh: "你是前端工程师，triage 一个「结算页按钮点不动」的报告，没有浏览器、设备与步骤。你不能直接关「无法复现」，要构造性补信息：请报告者给浏览器/设备/截图或录屏，同时自己按主流矩阵试（Chrome/Safari × 桌面/移动）。先分类：功能性（点击无效）比视觉性优先；若确认 Safari 特有，带设备证据路由并定级，而不是退回报告者。",
    en: "Triaging 'checkout button doesn't respond' — no browser, device, or steps attached. Instead of closing as unreproducible, I'll ask for a screen recording and try the matrix myself. It's functional, not cosmetic, so it jumps the queue; if it's Safari-specific I'll route it with device evidence and a severity, not bounce it back.",
  },
  phraseBank: [
    ["Could you attach … (browser / device / recording)?", "能否附上…（浏览器/设备/录屏）？"],
    ["I'll try … meanwhile", "我同时会试…"],
    ["This is functional, not cosmetic, so …", "这是功能性而非视觉问题，所以…"],
    ["Confirmed on …; routing with …", "在…确认；带…路由"],
  ],
  collocations: [
    ["repro steps", "复现步骤"],
    ["browser matrix", "浏览器矩阵"],
    ["functional vs cosmetic", "功能性与视觉性"],
  ],
  registerLadders: [
    {
      direct: "Can't reproduce. Closing.",
      softened: "We need the browser and steps to reproduce; I'll ask and try the matrix.",
      diplomatic: "The report says the button doesn't respond but lacks browser and steps. Could you attach a quick recording and the device info? Meanwhile I'll run Chrome and Safari, desktop and mobile. A dead button is functional, so it jumps the cosmetic queue — if I confirm it on Safari I'll route it with the device evidence today.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds: handle the incomplete report — the constructive info ask, your parallel repro plan, the functional-vs-cosmetic classification, and the routing condition.",
      timeLimitSec: 30,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why not close an unreproducible UI report immediately?",
      choices: [
        "To keep the ticket count low.",
        "Because missing environment info is the most common cause of 'unreproducible' — a targeted ask plus a browser-matrix attempt often finds it, and closing teaches reporters to stop reporting.",
        "Every report deserves a week of investigation.",
      ],
      answer: 1,
      why: "「无法复现」多数是环境信息缺失：定向补信息 + 矩阵尝试常能定位；直接关闭会抑制报告意愿。其余是指标导向或无边界投入。",
    },
  ],
  successCriteria: [
    "补信息请求具体且构造性",
    "自己并行复现，不只等报告者",
    "按功能/视觉分类定优先级",
    "路由带证据，不退回或一关了之",
  ],
  rubricRef: "workplace-triage-v1",
  provenance: "original",
};
