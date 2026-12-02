// V3 D1: Starter pack track (8 low-friction workplace packs for zero-foundation
// engineers starting out in English-medium standups, chat, debug help & sync).
//
// Constraints enforced:
// - `level: "starter"`, `tags: ["starter"]`, `estMinutes: 4`
// - Short, concrete prompts; any meeting script `say` turns average <= 25 words
// - Zero IELTS bands, zero CEFR claims, zero fabricated colleague reactions
import type { ScenarioInput } from "../scenario";

export const starterPacks: ScenarioInput[] = [
  {
    id: "starter-standup-backend",
    version: "v1",
    surface: "standup",
    roleLens: "backend",
    level: "starter",
    tags: ["starter"],
    estMinutes: 4,
    situation: {
      zh: "零基础上手的第一步：用 3 句短英在后端每日站会里说清「昨天做了什么、今天做什么、有没有卡点」。不用追求复杂长句，只要主干清楚。",
      en: "Starter standup — give a 3-sentence update for backend work: done yesterday, plan today, and one blocker or clear.",
    },
    phraseBank: [
      ["Yesterday I finished …", "昨天我完成了…（先说结果，不讲细节）"],
      ["Today I will work on …", "今天我会推进…（只说 1 个核心任务）"],
      ["I'm waiting on …", "我在等…（中性交代依赖，不指责任何人）"],
    ],
    collocations: [
      ["API fix", "接口修复"],
      ["unit tests", "单元测试"],
      ["no blockers", "没有卡点"],
    ],
    registerLadders: [
      {
        direct: "Waiting on test data.",
        softened: "I am waiting on test data from QA.",
        diplomatic: "I finished the login fix. Today I will add tests. I am waiting on test data.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "Say 3 short sentences: what you finished yesterday, what you plan today, and if anything blocks you.",
        timeLimitSec: 30,
      },
      {
        kind: "meeting",
        title: "Starter 2-minute backend standup",
        setting: "Short morning check-in with the lead and QA.",
        roles: [
          { key: "lead", label: "Team Lead (模拟)" },
          { key: "qa", label: "QA Engineer (模拟)" },
          { key: "learner", label: "You · Backend" },
        ],
        turns: [
          {
            kind: "say",
            role: "lead",
            move: "open",
            en: "Morning team. Let's do a quick check-in before noon.",
            zh: "大家早，午饭前我们快速同步一下进展。",
          },
          {
            kind: "act",
            expect: "update",
            brief: "Give your 3-part backend update in plain short English.",
            timeLimitSec: 25,
            focus: ["先说已完成", "再说今天计划", "明确有无卡点"],
          },
          {
            kind: "say",
            role: "qa",
            move: "question",
            to: "learner",
            en: "Thanks! Is the staging endpoint ready for a quick smoke check now?",
            zh: "谢谢！测试环境的接口现在可以做一次冒烟检查了吗？",
          },
          {
            kind: "act",
            expect: "answer",
            brief: "Answer Yes or Not yet + give the exact time it will be ready.",
            timeLimitSec: 20,
            focus: ["直接回答能不能测", "给出具体时间点"],
          },
          {
            kind: "say",
            role: "lead",
            move: "close",
            en: "Got it, thank you both. Ping us in Slack once smoke tests pass.",
            zh: "明白了，谢谢两位。冒烟通过后在群里发个消息。",
          },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "Which standup opener gives teammates the clearest status fast?",
        choices: [
          "I was very busy yesterday.",
          "Yesterday I fixed the timeout bug. Today I will add retry tests. No blockers.",
          "I read many lines of code and thought about options.",
        ],
        answer: 1,
        why: "站会用短主干句「昨天结果 + 今天动作 + 是否阻塞」，比只说很忙更省团队时间。",
      },
    ],
    successCriteria: [
      "说明昨天完成的一件事",
      "说明今天计划做的一件事",
      "明确说明有卡点或无卡点",
    ],
    rubricRef: "workplace-starter-v1",
    provenance: "original",
  },
  {
    id: "starter-standup-frontend",
    version: "v1",
    surface: "standup",
    roleLens: "frontend",
    level: "starter",
    tags: ["starter"],
    estMinutes: 4,
    situation: {
      zh: "前端站会零基础热身：只需用 3 句简单现在/过去时，交代页面改动完成情况、今天联调计划，以及需要设计稿确认的位置。",
      en: "Starter frontend standup — state one UI item finished, one integration task today, and one quick check needed.",
    },
    phraseBank: [
      ["I updated the … page", "我更新了…页面"],
      ["Today I will connect it to …", "今天我会把它接到…接口"],
      ["Could you check … after standup?", "会后你能帮我看一下…吗？"],
    ],
    collocations: [
      ["mobile layout", "移动端布局"],
      ["button state", "按钮状态"],
      ["quick look", "快速确认一下"],
    ],
    registerLadders: [
      {
        direct: "Check the spacing.",
        softened: "Can you look at the button spacing?",
        diplomatic: "Could you take a quick look at the button spacing after standup?",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "Record a short 25-second frontend update: 1 finished UI item, 1 task today, 1 quick check ask.",
        timeLimitSec: 25,
      },
      {
        kind: "clarify-mcq",
        prompt: "How should you mention a layout question in a quick standup?",
        choices: [
          "Walk through every CSS class during standup.",
          "Flag the one item you need reviewed and suggest checking it right after standup.",
          "Stay silent and hope someone notices.",
        ],
        answer: 1,
        why: "站会只点出需要确认的事项并约会后看，不把全组拖入细节排查。",
      },
    ],
    successCriteria: [
      "点出已完成的前端界面项",
      "说出今天的下一步工作",
      "清楚说明会后需要谁确认什么",
    ],
    rubricRef: "workplace-starter-v1",
    provenance: "original",
  },
  {
    id: "starter-standup-qa",
    version: "v1",
    surface: "standup",
    roleLens: "qa",
    level: "starter",
    tags: ["starter"],
    estMinutes: 4,
    situation: {
      zh: "测试同学零基础开口模板：短句说明昨天测完的范围、发现几条阻塞 bug、今天还要补测哪块，确保大家一听就懂放行状态。",
      en: "Starter QA standup — report tested flows, open blockers, and today's test focus in plain short sentences.",
    },
    phraseBank: [
      ["I finished testing …", "我完成了…的测试"],
      ["I found one bug on …", "我在…上发现了一个 bug"],
      ["I still need to test … today", "今天我还需要测试…"],
    ],
    collocations: [
      ["checkout flow", "结账流程"],
      ["reproduce steps", "复现步骤"],
      ["ready to test", "可以开始测"],
    ],
    registerLadders: [
      {
        direct: "Release is blocked.",
        softened: "Checkout failed once, so we should hold.",
        diplomatic: "I found one checkout error during staging tests, so we cannot sign off yet.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "Speak for 25 seconds: what you tested, the bug you found (or zero bugs), and what remains today.",
        timeLimitSec: 25,
      },
      {
        kind: "clarify-mcq",
        prompt: "Which QA sentence gives developers actionable info without friction?",
        choices: [
          "The app is buggy again.",
          "I tested login and found a 500 error on retry. I logged steps in Jira.",
          "Nothing works on staging.",
        ],
        answer: 1,
        why: "指出具体模块、现象和已附带工单，开发立刻能排查且不带情绪。",
      },
    ],
    successCriteria: [
      "交代测试覆盖的模块",
      "说清是否发现阻塞问题",
      "说明今天的验证计划",
    ],
    rubricRef: "workplace-starter-v1",
    provenance: "original",
  },
  {
    id: "starter-async-message-fullstack",
    version: "v1",
    surface: "async-message",
    roleLens: "fullstack",
    level: "starter",
    tags: ["starter"],
    estMinutes: 4,
    situation: {
      zh: "在 Slack / 群聊里发一条简短清晰的异步状态更新：不写长段落，用 3 行的 Done / Next / Need 格式让不同时区同事 5 秒看懂。",
      en: "Starter async chat update — write a crisp 3-line Done / Next / Need note in Slack.",
    },
    phraseBank: [
      ["Quick update on …", "关于…的简短同步"],
      ["Done: … / Next: …", "已完成：… / 下一步：…"],
      ["Need: a quick review by …", "需要：在…前帮我确认"],
    ],
    collocations: [
      ["staging deploy", "测试环境部署"],
      ["quick check", "快速检查"],
      ["by 4 PM", "下午四点前"],
    ],
    registerLadders: [
      {
        direct: "Review my PR now.",
        softened: "Can someone review my PR today?",
        diplomatic: "Quick update: PR #42 is up. Next: merge after check. Need: one review by 4 PM.",
      },
    ],
    tasks: [
      {
        kind: "written-artifact",
        genre: "status-update",
        brief: "Write a 20–45 word Slack update with Done, Next, and a specific Ask + time.",
        wordRange: [20, 45],
        structureHints: ["Done: 一句结果", "Next: 下一步动作", "Need: 需要的协助+时间"],
      },
      {
        kind: "clarify-mcq",
        prompt: "Why include a concrete time like 'by 4 PM' in async messages?",
        choices: [
          "To sound strict.",
          "So teammates in other time zones know when a reply is actually needed.",
          "Slack requires timestamps in every message.",
        ],
        answer: 1,
        why: "异步消息附上明确时间点能帮对方判断优先级，避免无休止追问。",
      },
    ],
    successCriteria: [
      "分点写清已完成事项",
      "说明下一步计划",
      "写清需要的协助与时间点",
    ],
    rubricRef: "workplace-starter-v1",
    provenance: "original",
  },
  {
    id: "starter-async-message-devops",
    version: "v1",
    surface: "async-message",
    roleLens: "devops",
    level: "starter",
    tags: ["starter"],
    estMinutes: 4,
    situation: {
      zh: "发布窗口调整或维护前的群公告：用最简单的英语发 3 句话，交代维护开始时间、持续多久、预计影响与恢复确认。",
      en: "Starter ops notice — post a short maintenance window message stating start time, duration, and expected impact.",
    },
    phraseBank: [
      ["Heads-up: maintenance starts at …", "提前通知：维护将在…开始"],
      ["It will take about … minutes", "大约需要…分钟"],
      ["I will post an all-clear when done", "完成后我会发恢复通知"],
    ],
    collocations: [
      ["staging DB", "测试库"],
      ["brief downtime", "短暂不可用"],
      ["all clear", "全部恢复正常"],
    ],
    registerLadders: [
      {
        direct: "Staging goes down at 2.",
        softened: "Staging will restart around 2 PM for 5 minutes.",
        diplomatic: "Heads-up: staging DB maintenance starts at 2 PM and takes ~5 minutes. Brief downtime is expected; I will share when it is back.",
      },
    ],
    tasks: [
      {
        kind: "written-artifact",
        genre: "incident-note",
        brief: "Write a 20–45 word staging maintenance notice with start time, duration, impact, and follow-up.",
        wordRange: [20, 45],
        structureHints: ["维护时间点", "预期影响", "结束后的通知承诺"],
      },
      {
        kind: "clarify-mcq",
        prompt: "What must be in every short maintenance notice?",
        choices: [
          "Full database config YAML.",
          "Start time, expected duration/impact, and when you will send an all-clear.",
          "Apologies without times.",
        ],
        answer: 1,
        why: "开发与测试最关心何时开始、停多久、何时确认恢复，不关心底层 YAML 细节。",
      },
    ],
    successCriteria: [
      "写明开始时间或窗口",
      "说明持续时长或短暂影响",
      "承诺完成后发恢复通知",
    ],
    rubricRef: "workplace-starter-v1",
    provenance: "original",
  },
  {
    id: "starter-debug-help-backend",
    version: "v1",
    surface: "debug-help",
    roleLens: "backend",
    level: "starter",
    tags: ["starter"],
    estMinutes: 4,
    situation: {
      zh: "卡住想请人帮忙排错时，别只说 'It doesn't work'。练会 3 句结构：我想做什么、实际报什么错、我已经试过什么。",
      en: "Starter debug ask — ask a teammate for 5 minutes of help by stating goal, actual error, and what you already tried.",
    },
    phraseBank: [
      ["Do you have 5 minutes to look at …?", "你方便花 5 分钟帮我看一下…吗？"],
      ["I expected …, but I got …", "我预期…，但实际报了…"],
      ["I already checked …", "我已经排查过…"],
    ],
    collocations: [
      ["error log", "错误日志"],
      ["local env", "本地环境"],
      ["already checked", "已经查过"],
    ],
    registerLadders: [
      {
        direct: "My build fails. Help me.",
        softened: "Can you help me check this error?",
        diplomatic: "Do you have 5 minutes to look at a test timeout? I expected 200 OK, got 504, and already checked the local DB.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "Ask for debugging help in 3 short sentences: goal, actual error, and one thing you already tried.",
        timeLimitSec: 25,
      },
      {
        kind: "meeting",
        title: "Starter quick debug pair",
        setting: "Quick voice call with a senior teammate to unblock a 504 error.",
        roles: [
          { key: "senior", label: "Senior Engineer (模拟)" },
          { key: "pm", label: "Tech Lead (模拟)" },
          { key: "learner", label: "You · Backend" },
        ],
        turns: [
          {
            kind: "say",
            role: "senior",
            move: "open",
            en: "Sure, I have five minutes now. What error are you seeing?",
            zh: "没问题，我现在有 5 分钟。你看到的是什么报错？",
          },
          {
            kind: "act",
            expect: "update",
            brief: "State the endpoint goal, the error, and one check you already did.",
            timeLimitSec: 25,
            focus: ["说明期望与报错", "交代已排查项"],
          },
          {
            kind: "say",
            role: "pm",
            move: "question",
            to: "learner",
            en: "Did this happen only after today's config change, or yesterday too?",
            zh: "这个问题是今天改完配置才出现的，还是昨天也有？",
          },
          {
            kind: "act",
            expect: "answer",
            brief: "Answer cleanly whether it started today or earlier.",
            timeLimitSec: 15,
            focus: ["明确开始时间"],
          },
          {
            kind: "say",
            role: "senior",
            move: "close",
            en: "Okay, share your log line in chat and we will check the timeout flag.",
            zh: "好，把日志那一行发到群里，我们一起看下超时参数。",
          },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "What makes a debug-help request easy to answer quickly?",
        choices: [
          "Saying 'it is broken' with no logs.",
          "Sharing expected result, exact error, and one step already checked.",
          "Pasting 500 lines of log with no context.",
        ],
        answer: 1,
        why: "说明预期 vs 实际报错 + 已排除项，能帮队友立刻定位范围。",
      },
    ],
    successCriteria: [
      "说明本来预期什么结果",
      "说出实际报错或现象",
      "交代至少一项已自查内容",
    ],
    rubricRef: "workplace-starter-v1",
    provenance: "original",
  },
  {
    id: "starter-requirement-clarify-product-manager",
    version: "v1",
    surface: "requirement-clarify",
    roleLens: "product-manager",
    level: "starter",
    tags: ["starter"],
    estMinutes: 4,
    situation: {
      zh: "需求没听清或边界有歧义时，用简短礼貌的话追问 1 个边界 case：用「为了确认我理解没错」开头，问一个非此即彼的问题。",
      en: "Starter clarification — ask one closed boundary question politely to confirm understanding.",
    },
    phraseBank: [
      ["Just to make sure I follow, …", "为了确认我理解对，…"],
      ["Should it show A or B when …?", "当…发生时，应该显示 A 还是 B？"],
      ["Does this apply to existing users too?", "这同样适用于老用户吗？"],
    ],
    collocations: [
      ["empty state", "空状态"],
      ["edge case", "边界情况"],
      ["just to confirm", "只是确认一下"],
    ],
    registerLadders: [
      {
        direct: "Spec is unclear.",
        softened: "What happens when the list is empty?",
        diplomatic: "Just to confirm: if the list is empty, should we show an empty message or hide the card?",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "Ask one polite clarifying question with two clear options (Option A vs Option B).",
        timeLimitSec: 25,
      },
      {
        kind: "clarify-mcq",
        prompt: "Why give two concrete options (A or B) when clarifying a requirement?",
        choices: [
          "It lets stakeholders give a fast yes/A/B decision without writing a new spec.",
          "It shows you did not read the ticket.",
          "To make the meeting longer.",
        ],
        answer: 0,
        why: "给出 A/B 选项可以把模糊问题瞬间变成选择题，大大提高决策速度。",
      },
    ],
    successCriteria: [
      "使用礼貌确认开头",
      "给出清晰的边界场景",
      "提供具体可选方案让人直接拍板",
    ],
    rubricRef: "workplace-starter-v1",
    provenance: "original",
  },
  {
    id: "starter-weekly-sync-project-manager",
    version: "v1",
    surface: "weekly-sync",
    roleLens: "project-manager",
    level: "starter",
    tags: ["starter"],
    estMinutes: 4,
    situation: {
      zh: "周会收尾或接任务时的零基础确认：复述一句行动项「谁、做什么、何时交付」，保证会后不再各说各话。",
      en: "Starter weekly sync wrap — recap one action item clearly naming owner, deliverable, and date.",
    },
    phraseBank: [
      ["Just to recap my action item: …", "简单确认下我的待办：…"],
      ["I will send … by Thursday", "我会在周四前发出…"],
      ["Let me know if priorities change", "如果优先级有变请告诉我"],
    ],
    collocations: [
      ["action item", "待办事项"],
      ["by Friday noon", "周五中午前"],
      ["stay on track", "按计划推进"],
    ],
    registerLadders: [
      {
        direct: "I will do it.",
        softened: "I'll send the checklist this week.",
        diplomatic: "Just to recap: I will share the QA checklist by Thursday at 3 PM.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "Close your weekly sync turn by confirming owner, task, and deadline in one clear sentence.",
        timeLimitSec: 25,
      },
      {
        kind: "meeting",
        title: "Starter short weekly wrap-up",
        setting: "End of a 10-minute project check-in.",
        roles: [
          { key: "pm", label: "Project Lead (模拟)" },
          { key: "eng", label: "Tech Lead (模拟)" },
          { key: "learner", label: "You · Coordinator" },
        ],
        turns: [
          {
            kind: "say",
            role: "pm",
            move: "open",
            en: "Before we wrap up, let's confirm next steps for Friday's staging release.",
            zh: "结束前，我们确认一下周五测试发布的下一步分工。",
          },
          {
            kind: "say",
            role: "eng",
            move: "update",
            en: "Backend fixes are merged, so API logs are ready for final checks.",
            zh: "后端修复已合入，接口日志已可做最终检查。",
          },
          {
            kind: "act",
            expect: "ask",
            brief: "Ask a short question to confirm who owns the staging release note and by when.",
            timeLimitSec: 20,
            focus: ["询问负责人", "确认截止时间"],
          },
          {
            kind: "say",
            role: "pm",
            move: "answer",
            en: "Good catch. I will post the release note by Thursday at 5 PM.",
            zh: "问得好。周四下午五点前我会发版说明。",
          },
          {
            kind: "say",
            role: "pm",
            move: "close",
            en: "Thanks everyone. Let's sync again tomorrow morning.",
            zh: "谢谢大家，明天早上再同步。",
          },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "What three parts make a weekly-sync recap trustworthy?",
        choices: [
          "Only saying 'sounds good'.",
          "Owner, concrete deliverable, and due time.",
          "Listing past complaints.",
        ],
        answer: 1,
        why: "明确「负责人 + 交付物 + 截止时间」才能真正对齐预期。",
      },
    ],
    successCriteria: [
      "明确写出或说出负责人",
      "说明具体交付物",
      "给出明确截止时间点",
    ],
    rubricRef: "workplace-starter-v1",
    provenance: "original",
  },
];
