// V2 full role matrix — backend lens × demo. Original: demoing an API
// capability to a consumer team — contract walkthrough, live call, limits
// and SLA, integration ask.
import type { ScenarioInput } from "../scenario";

export const demoBackend: ScenarioInput = {
  id: "demo-backend",
  version: "v1",
  surface: "demo",
  roleLens: "backend",
  situation: {
    zh: "你是后端工程师，向消费方团队 demo 新导出 API。结构：契约一句话（输入/输出/错误码）→ 现场调用（curl 或 postman，含一个 403 与一个超限 429）→ 边界与 SLA（行数上限 10k、p95 300ms、限流 60/min）→ 集成请求（下周联调，mock 已就绪）。对工程师听众讲清边界比讲清功能更重要，错误演示是契约的一部分。",
    en: "Demoing the export API to the consumer team: the contract in one line (input, output, error codes), a live call including a 403 and an over-limit 429, then limits and SLA (10k rows, p95 300ms, 60/min), and the integration ask — joint debugging next week, mocks ready today. For engineers, boundaries matter more than features; the errors are part of the contract.",
  },
  phraseBank: [
    ["The contract: … in, … out, errors …", "契约：输入…，输出…，错误…"],
    ["Watch the … case (403 / 429)", "看…的情况（403/429）"],
    ["Limits: …; SLA: …", "边界：…；SLA：…"],
    ["Integration ask: …; mocks ready …", "集成请求：…；mock…就绪"],
  ],
  collocations: [
    ["live call", "现场调用"],
    ["rate limit", "限流"],
    ["consumer integration", "消费方集成"],
  ],
  registerLadders: [
    {
      direct: "The API is done. Read the docs and integrate.",
      softened: "Let me walk the contract and show the error cases live.",
      diplomatic: "Contract: department ID in, CSV out, 403/404/429 distinct. Live: here's the happy call — and here's what you get over 10k rows, a 429 with retry-after. Limits: 10k rows, 60 calls a minute, p95 300ms. Mocks are live today; could we book joint debugging next Tuesday so your client handles the 429 before prod does?",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~45 seconds: state the contract, narrate the live happy and error calls, give limits and SLA, and make the integration ask with a date.",
      timeLimitSec: 45,
    },
    {
      kind: "clarify-mcq",
      prompt: "Why demo the 429 and 403 responses to the consumer team?",
      choices: [
        "To show the API has thorough validation.",
        "Because the consumer's client must handle those branches — seeing them live with retry semantics prevents the integration bugs that only appear in prod.",
        "Error responses are required in every demo.",
      ],
      answer: 1,
      why: "消费方的客户端必须处理错误分支：现场看到 429 与重试语义，集成缺陷就不会留到生产。其余是展示合规或形式。",
    },
  ],
  successCriteria: [
    "契约一句话讲清（入/出/错误）",
    "错误路径现场演示带语义",
    "边界与 SLA 明确",
    "集成请求带日期与就绪物",
  ],
  rubricRef: "workplace-demo-v1",
  provenance: "original",
};
