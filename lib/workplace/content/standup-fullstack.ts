// V2 first vertical slice — original synthetic scenario: full-stack × standup.
// Standup is the quintessential engineer day-to-day communication. This content
// is original (no scraped corporate material) and task-success oriented (no band).
// Publish via publish_scenario / publish-scenario; the server derives the SHA.
import type { ScenarioInput } from "../scenario";

export const standupFullstack: ScenarioInput = {
  id: "standup-fullstack",
  version: "v1",
  surface: "standup",
  roleLens: "fullstack",
  situation: {
    zh: "你在全栈团队，明早要用英语做 30 秒 standup：昨天完成了什么、今天计划做什么、有没有 blocker。队友来自不同时区，发言要简洁、时态准确；blocker 要说清影响和你需要的具体帮助。",
    en: "Quick standup — what did you get done yesterday, what's on your plate today, and anything blocking you? Keep it tight; we've got folks across time zones.",
  },
  phraseBank: [
    ["Yesterday I wrapped up …", "昨天我完成了…（完成时态）"],
    ["Today I'm planning to …", "今天我打算…（将来计划）"],
    ["I'm blocked on … and could use a hand with …", "我卡在…，需要有人帮…"],
    ["Quick heads-up: …", "提前说一声…"],
    ["I'll sync with … after standup.", "站会后我再和…对齐。"],
  ],
  collocations: [
    ["wrap up a task", "完成一项任务"],
    ["pick up a ticket", "接手一个工单"],
    ["block on access", "卡在权限上"],
  ],
  registerLadders: [
    {
      direct: "I need help with the auth bug.",
      softened: "I could use a hand with the auth bug if anyone's free.",
      diplomatic: "Would anyone have a few minutes to pair on the auth bug? I want to make sure I'm not missing something.",
    },
    {
      direct: "Give me staging access.",
      softened: "Could someone grant me staging access when you get a chance?",
      diplomatic: "Would it be possible to get staging access today? I'd like to verify the fix end to end before review.",
    },
  ],
  tasks: [
    {
      kind: "spoken-turn",
      brief: "Give a ~30-second standup: yesterday's progress (completed tense), today's plan (future), and one blocker with its impact and the help you need.",
      timeLimitSec: 30,
    },
    {
      kind: "written-artifact",
      genre: "status-update",
      brief: "Write a short async status update (Done → Next → Blocked) for the team channel.",
      wordRange: [60, 100],
      structureHints: ["Done: what you completed yesterday", "Next: what you plan today", "Blocked: impact + the specific help you need"],
    },
  ],
  successCriteria: [
    "昨日进展用完成时态说清「做完了什么」",
    "今日计划用将来时态说清「要做什么」",
    "blocker 说明影响 + 需要的具体帮助（谁、做什么）",
    "整体简洁，控制在 ~30 秒 / 60–100 词",
    "求助语气用 softened 档，礼貌且不卑微",
  ],
  rubricRef: "workplace-standup-v1",
  provenance: "original",
};
