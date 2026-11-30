// V2 full role matrix — fullstack lens × debugging help. Original: asking for
// help on an intermittent cross-layer bug — what's ruled out, the specific
// ask (trace correlation), and a timebox.
import type { ScenarioInput } from "../scenario";

export const debugHelpFullstack: ScenarioInput = {
  id: "debug-help-fullstack",
  version: "v1",
  surface: "debug-help",
  roleLens: "fullstack",
  situation: {
    zh: "你是全栈工程师，排查一个间歇 bug：约 2% 的订单支付成功但页面停在处理中。你已经排除了前端超时设置与回调签名问题，怀疑是回调与状态机的时序竞态，但拿不到后端 trace 关联。向同事求助要带：现象与比例、已排除项、具体请求（借后端 trace 关联回调与订单 ID）、时间盒（今天下班前），而不是「这个 bug 很奇怪帮我看看」。",
    en: "I need a hand with an intermittent bug: ~2% of orders pay successfully but the page stays 'processing'. I've ruled out the client timeout and callback signature; I suspect a callback/state-machine race but can't correlate traces. Could someone from backend join me for an hour today to trace callback IDs against order IDs?",
  },
  phraseBank: [
    ["The symptom is …, affecting …%", "现象是…，影响…%"],
    ["I've ruled out … and …", "我已排除…与…"],
    ["My hypothesis is …; I'm missing …", "假设是…；缺的是…"],
    ["Could you … for … (timebox)?", "能否…（时间盒）？"],
  ],
  collocations: [
    ["trace correlation", "trace 关联"],
    ["intermittent bug", "间歇 bug"],
    ["ruled out", "已排除"],
  ],
  registerLadders: [
    {
      direct: "This bug is weird. Someone look at it.",
      softened: "I'm stuck on an intermittent issue and could use backend eyes.",
      diplomatic: "Symptom: ~2% of paid orders stuck on 'processing'. Ruled out: client timeout, callback signature. Hypothesis: callback arrives after the state machine settles, but I can't see backend traces. Could a backend dev give me one hour today to correlate callback and order IDs? If we can't repro by EOD I'll add targeted logging and retry tomorrow.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds, ask for help: symptom with rate, two ruled-out causes, your hypothesis and the missing evidence, and a specific timeboxed ask.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the async help request for the channel: symptom + rate, ruled-out list, hypothesis + missing evidence, the ask with timebox and fallback.",
      wordRange: [50, 90],
      structureHints: ["Symptom + rate", "Ruled out", "Hypothesis + gap", "Ask + timebox + fallback"],
    },
  ],
  successCriteria: [
    "现象量化，已排除项列清",
    "假设与缺失证据明确",
    "请求具体到人/事/时间盒",
    "带 fallback，不把求助变摊派",
  ],
  rubricRef: "workplace-debug-help-v1",
  provenance: "original",
};
