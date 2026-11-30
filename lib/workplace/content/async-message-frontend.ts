// V2 full role matrix — frontend lens × async message. Original: a design
// handoff question — specific asks with links/screenshots, blocking vs
// non-blocking labelled, response deadline.
import type { ScenarioInput } from "../scenario";

export const asyncMessageFrontend: ScenarioInput = {
  id: "async-message-frontend",
  version: "v2",
  surface: "async-message",
  roleLens: "frontend",
  situation: {
    zh: "你是前端工程师，给设计师发异步交接问题：结算页 spec 缺空状态与移动端断点。消息要让人 5 分钟能答：每个问题带截图/帧链接、标明 blocking（空状态，卡住组件开发）与 non-blocking（断点，可先按默认做）、给回复截止（明天中午）与你的临时假设。不写「有空看看 spec」这种无法行动的模糊请求。",
    en: "Async handoff questions to the designer: the checkout spec is missing the empty state and mobile breakpoints. Each question gets a frame link, a blocking label (empty state blocks component work) or non-blocking (breakpoints — I'll assume defaults), a reply-by tomorrow noon, and my interim assumption. Answerable in five minutes, not 'take a look when free'.",
  },
  phraseBank: [
    ["Q1 (blocking): … [frame link]", "问题 1（blocking）：…[帧链接]"],
    ["Q2 (non-blocking): …; I'll assume …", "问题 2（non-blocking）：…；我先按…"],
    ["Reply by … so …", "…前回复，以便…"],
    ["If no reply, I'll …", "若无回复，我将…"],
  ],
  collocations: [
    ["blocking question", "阻塞性问题"],
    ["interim assumption", "临时假设"],
    ["frame link", "帧链接"],
  ],
  registerLadders: [
    {
      direct: "The spec is incomplete. Please fix.",
      softened: "Two gaps in the spec; one blocks me, one doesn't.",
      diplomatic: "Two questions on checkout [frames]: **Q1 blocking** — what does the empty state show for first-time users? It blocks the card component. **Q2 non-blocking** — mobile breakpoint floor? I'll assume 375px meanwhile. Reply by tomorrow noon so I keep the sprint plan; if Q1 is silent I'll build a placeholder and flag it for review.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "In ~30 seconds, dictate the handoff message: two questions with links and blocking labels, the interim assumption, deadline, and silence fallback.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write the designer message: labelled questions with frame links, blocking vs non-blocking, interim assumption, reply-by, and fallback.",
      wordRange: [50, 100],
      structureHints: ["Q1 blocking + link", "Q2 non-blocking + assumption", "Reply-by", "Fallback"],
    },
  ],
  successCriteria: [
    "问题具体带链接，可 5 分钟回答",
    "blocking / non-blocking 分明",
    "临时假设与沉默 fallback 明确",
    "截止服务于排期，不催促",
  ],
  rubricRef: "workplace-async-message-v1",
  provenance: "original",
};
