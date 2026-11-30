// V2 M2 — project manager lens × async message. Original scenario: weekly
// stakeholder status — progress against plan, risks with mitigation, and
// explicit asks, honest about slippage.
import type { ScenarioInput } from "../scenario";

export const asyncMessageProjectManager: ScenarioInput = {
  id: "async-message-project-manager",
  version: "v1",
  surface: "async-message",
  roleLens: "project-manager",
  situation: {
    zh: "你是项目经理，给 stakeholders 发周报：整体 green 但支付联调 slip 两天（原因：第三方沙箱不稳定），缓解是并行做 mock 联调、周四复核。你要诚实写 slip 与影响（上线日期不变 / 或变），风险带缓解与 owner，最后写明确的 ask（需要 stakeholder 批准什么 / 提供什么）。不粉饰、不甩锅。",
    en: "Weekly status — overall green; payments integration slipped two days (third-party sandbox instability). Mitigation: mock-based integration in parallel, re-check Thursday. Launch date holds. Ask: approve the mock-first plan by Wednesday.",
  },
  phraseBank: [
    ["Overall status: …", "整体状态：…"],
    ["… slipped by … because …", "…延后了…因为…"],
    ["Mitigation: …, owner …", "缓解：…，负责人…"],
    ["The launch date holds / moves to …", "上线日期不变 / 调整为…"],
    ["Ask: … by …", "请求：在…之前…"],
  ],
  collocations: [
    ["status against plan", "对照计划的状态"],
    ["risk with mitigation", "带缓解的风险"],
    ["explicit ask", "明确的请求"],
    ["slippage", "延期"],
  ],
  registerLadders: [
    {
      direct: "The vendor is useless and delayed us. Not our fault.",
      softened: "We slipped two days due to third-party sandbox issues.",
      diplomatic: "Payments integration slipped two days because the vendor sandbox is unstable. We're running mock-based integration in parallel and re-check Thursday; the launch date holds. Could you approve the mock-first plan by Wednesday?",
    },
  ],
  tasks: [
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the weekly stakeholder status: overall RAG, one honest slippage with cause and impact on launch, mitigation with owner + re-check date, and one explicit ask with deadline.",
      wordRange: [80, 140],
      structureHints: ["Overall status", "Slippage + cause + impact", "Mitigation + owner + date", "Ask + deadline"],
    },
    {
      kind: "clarify-mcq",
      prompt: "Which status line is honest and decision-useful?",
      choices: [
        "Everything is on track, no concerns.",
        "Payments integration slipped 2 days (vendor sandbox); mock-first mitigation in place, re-check Thu; launch holds; approve plan by Wed.",
        "We had some challenges but the team is working very hard.",
      ],
      answer: 1,
      why: "stakeholder 状态要支持决策：偏差 + 原因 + 对承诺的影响 + 缓解 + 请求。第二项齐全；第一项隐瞒偏差，第三项只有努力叙事没有信息。",
    },
  ],
  successCriteria: [
    "偏差诚实量化，不粉饰",
    "说明对上线承诺的影响",
    "风险带缓解、owner、复核日期",
    "ask 明确且带截止日",
  ],
  rubricRef: "workplace-async-message-v1",
  provenance: "original",
};
