// V2 meeting layer (owner direction 2026-11-30; unified in review phase 4;
// expanded to 92 rich meetings in UX Phase C, 2026-12-01):
// the SINGLE home of every meeting script — all 73 upgraded lifecycle meetings
// (v7) plus 19 Phase C role-depth meetings (v1). Composed onto basePacks in
// index.ts, which appends the meeting and takes the published version from here
// (single version strategy). async-message is solo async writing — no meeting.
// Each script: facilitator opens → role updates → natural Q&A (including active
// learner act/ask turns) → close. Scripted participants are simulation only.
import type { WorkplaceTask } from "../scenario";
import { phaseCMeetingScripts } from "./phase-c-meetings";

type MeetingTask = Extract<WorkplaceTask, { kind: "meeting" }>;
export const meetingScripts: Record<string, { version: string; task: MeetingTask }> = {
  // ---- standup (每日站会) — learner gives their update + answers a 追问 ----
  "standup-backend": { version: "v7", task: {
    kind: "meeting", title: "每日站会 · 后端", setting: "冲刺站会，PM 主持，前端/测试/后端依次更新。你是后端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Alright everyone, let's keep this tight — we're on day eight of the checkout sprint and Thursday's test entry is two days away. Same format as usual: what you finished yesterday, what you're tackling today, and anything blocking you. Try to keep it around thirty seconds each so we leave room for quick questions. Frontend, do you want to kick us off?", zh: "好，大家抓紧一点——结算页冲刺已经第八天，周四测试准入就剩两天了。还是老规矩：昨天完成了什么、今天打算做什么、有没有卡住你的事。每人尽量控制在三十秒左右，留点时间快速讨论。前端，你先来开个场？" },
      { kind: "say", role: "frontend", move: "update", en: "Sure. Yesterday I finished the checkout components and matched them against the latest design specs — the card layout, loading skeleton, and empty states are all wired up. Today I'm planning to connect the payments API. The one thing blocking me is that the response schema isn't frozen yet, so I can't lock down the client types until backend settles the field names.", zh: "好。昨天我把结算页组件做完了，也对齐了最新设计稿——卡片布局、加载骨架和空状态都接好了。今天打算接支付 API。唯一卡住我的是返回 schema 还没冻结，后端不定下字段名，我这边客户端类型就锁不下来。" },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Quick question for backend while we're all here — when do you think the payments schema will actually be frozen? I'd really like to get either a mock payload or a frozen schema before end of day, otherwise I'm going to lose most of tomorrow just waiting around or reworking the wiring once fields shift.", zh: "趁大家都在，问后端一句——支付 schema 大概什么时候能真正冻结？如果可以的话我今天下班前就想拿到 mock 或者冻结版 schema，不然明天大半天都得耗在干等或者字段一改就返工接线上。" },
      { kind: "act", expect: "answer", brief: "Give the freeze timing and commit to a mock today so frontend isn't blocked.", timeLimitSec: 30, focus: ["冻结时间", "mock 承诺"] },
      { kind: "act", expect: "update", brief: "Give your 30-second backend update: endpoint done, migration today, the table-lock risk and the decision you need.", timeLimitSec: 30, focus: ["昨天/今天", "锁表风险", "需要的决定"] },
      { kind: "say", role: "pm", move: "close", en: "Good, thanks everyone. So I'm logging two concrete items in the sprint board: the schema freeze and mock commitment from backend today, plus the migration table-lock window decision with DBA so we aren't scrambling on release day. If anything shifts this afternoon, flag it in the channel rather than waiting for tomorrow. Same time tomorrow — let's get to it.", zh: "好，谢谢大家。我在冲刺看板记下两件具体事项：后端今天的 schema 冻结与 mock 承诺，还有跟 DBA 确认迁移锁表窗口，免得发布日手忙脚乱。下午要是有变化直接在频道里同步，别等到明天。明天同一时间——开工吧。" },
    ],
  }},
  "standup-fullstack": { version: "v7", task: {
    kind: "meeting", title: "每日站会 · 全栈", setting: "冲刺站会，PM 主持。你是全栈，负责下单纵切。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Morning all, quick standup on day eight of the order flow sprint. We're aiming for a clean test entry on Thursday, so give me yesterday, today, and any blockers that might affect the release slice. Keep it sharp so we can dig into anything cross-layer right after. QA, you want to start us off?", zh: "早，下单流程冲刺第八天快速站会。我们目标是周四顺利进入测试，所以讲昨天、今天和任何可能影响发布纵切的阻塞。简短一点，跨层问题我们紧接着展开。QA 你先来？" },
      { kind: "say", role: "qa", move: "update", en: "I've written all twenty-four payments test cases and executed eighteen of them so far, all green on happy paths. Today I'll finish the remaining six edge cases and start regressing the sev-two fix. My main blocker is staging — it failed two deploys last night and keeps resetting mid-run, which puts Thursday's test entry at real risk if it isn't stabilized.", zh: "二十四条支付用例我已经全写完了，目前执行了十八条主路径全绿。今天把剩下六条边界用例跑完并回归 sev-2 修复。我的主要阻塞是 staging——昨晚两次部署失败，跑一半还老重置，稳定不下来的话周四测试准入真有风险。" },
      { kind: "act", expect: "update", brief: "Give your fullstack update: the happy-path slice is demo-able, error paths next, and the callback race risk.", timeLimitSec: 30, focus: ["可 demo 纵切", "下一步", "竞态风险"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Hold on — you flagged a callback race on the order slice just now. Is that purely a frontend state transition issue, or are we looking at a cross-layer seam where backend needs to change the webhook payload or idempotency timing before you can finish wiring the error paths?", zh: "等一下——你刚才提到下单纵切有个回调竞态风险。这纯属前端状态流转问题，还是跨层接缝，需要我们后端先改 webhook 载荷或幂等时序，你那边才能接着把异常路径接完？" },
      { kind: "act", expect: "answer", brief: "Explain it's a cross-layer seam, propose a spike, and say what you need from backend.", timeLimitSec: 45, focus: ["跨层接缝", "spike 提议", "需要后端配合"] },
      { kind: "say", role: "pm", move: "close", en: "Right, so the cross-layer callback race spike is owned with backend pairing today, and I'm escalating the staging instability with DevOps right after this call so Thursday's test entry doesn't slip silently. Post the spike readout in the channel by end of day. Anything else? No? Alright, same time tomorrow.", zh: "好，跨层回调竞态的 spike 今天有 owner 并跟后端结对，散会后我马上去跟 DevOps 升级 staging 不稳问题，绝不让周四测试准入悄悄顺延。下班前把 spike 结论发频道里。还有别的吗？没有？好，明天同一时间。" },
    ],
  }},
  "standup-qa": { version: "v7", task: {
    kind: "meeting", title: "每日站会 · 测试", setting: "冲刺站会，PM 主持。你是测试工程师。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "backend", label: "后端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Okay team, standup time — day eight of the payments sprint and we're forty-eight hours from Thursday's test entry gate. Yesterday, today, blockers — thirty seconds each, and please surface anything that threatens either test entry or the release window early so we can react today. Backend, go ahead.", zh: "好，站会时间——支付冲刺第八天，距离周四测试准入门禁就剩四十八小时。昨天、今天、阻塞——每人三十秒，威胁测试准入或发布窗口的事请早点抛出来，我们今天好处理。后端先。" },
      { kind: "say", role: "backend", move: "update", en: "The orders endpoint is finished and all contract tests are green in CI. Today I'm writing the database migration script and testing it locally. One risk I want to flag early: the backfill locks the orders table for roughly two minutes, so I'll need DBA review and an agreed off-peak window before release day rather than scrambling at the last minute.", zh: "orders 端点做完了，CI 里契约测试全绿。今天写数据库迁移脚本并在本地验证。有个风险提前说：回填会锁 orders 表大概两分钟，所以我需要 DBA 评审，而且要在发布日前定好低峰窗口，别到最后手忙脚乱。" },
      { kind: "act", expect: "update", brief: "Give your QA update with numbers: cases written/executed, the staging blocker, and its impact on Thursday's entry.", timeLimitSec: 30, focus: ["覆盖数字", "staging 阻塞", "准入影响"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Got it — I saw those two failed deploys on staging last night and I'm pulling the registry logs now. How hard does this hit Thursday's test entry specifically, and by what exact hour do you need either a clean staging build or a fallback environment so you aren't burning a full test day?", zh: "明白——昨晚 staging 那两次部署失败我也看到了，正在拉镜像仓库日志。这具体会多大程度冲击周四测试准入？你最晚需要几点拿到干净的 staging 或替代环境，才不至于白白耗掉一整天测试时间？" },
      { kind: "act", expect: "answer", brief: "State the impact and ask DevOps for a stable or fallback env by a deadline, with a re-check time.", timeLimitSec: 30, focus: ["影响", "环境请求带截止", "复核时间"] },
      { kind: "say", role: "pm", move: "close", en: "Alright, the staging or fallback environment ask is logged with a hard deadline and a noon re-check time, and backend's DBA migration review is on my radar too. That way we'll know well before Thursday morning whether test entry stays green or needs a contingency plan. Thanks all — same time tomorrow.", zh: "好，staging 或替代环境请求已经带硬截止和中午复核时间记下了，后端的 DBA 迁移评审我也会盯着。这样周四早上之前我们就能明确测试准入是绿灯还是启备选方案。谢谢大家——明天同一时间。" },
    ],
  }},
  "standup-devops": { version: "v7", task: {
    kind: "meeting", title: "每日站会 · DevOps", setting: "冲刺站会，PM 主持。你是 DevOps 工程师。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Standup, let's get rolling. Yesterday, today, blockers — keep it crisp around thirty seconds each. We've got Thursday's production release window locked on the calendar, so I especially want to hear about staging health, pending approvals, or anything that could force us to reschedule the window. QA, start us off.", zh: "站会开始。昨天、今天、阻塞——每人精炼到三十秒左右。周四的生产发布窗口已经锁在日历上了，所以我特别想听 staging 健康度、待批审批，或者任何可能迫使我们改期的风险。QA 先来。" },
      { kind: "say", role: "qa", move: "update", en: "Test execution is moving — eighteen of twenty-four payment cases are green — but staging failed two deploys last night and is still returning intermittent 502s. If we don't have a reliable build by tomorrow morning, Thursday's test entry slips, so I need DevOps to either stabilize staging or point me at a fallback environment today.", zh: "测试执行在推进——二十四条支付用例十八条全绿——但 staging 昨晚两次部署失败，现在还间歇报 502。如果明早拿不到可靠环境，周四测试准入就得顺延，所以我需要 DevOps 今天要么稳住 staging，要么给我指个替代环境。" },
      { kind: "act", expect: "update", brief: "Give your DevOps update: staging deploy failures fixed with root cause, Thursday's prod window, and the secret-rotation approval dependency.", timeLimitSec: 30, focus: ["修复带根因", "发布窗口", "审批依赖"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Huge relief to hear staging is back up with the root cause isolated. About that secret-rotation approval you mentioned — what's our exact hard cutoff for security sign-off, and what happens to Thursday's release window and our migration run if security doesn't approve it in time?", zh: "听说 staging 恢复且根因定位了真是松口气。关于你刚提的 secret 轮换审批——安全签核的准确硬截止是几点？要是安全那边没按时批下来，周四发布窗口和我们的迁移会怎么受影响？" },
      { kind: "act", expect: "answer", brief: "State the approval deadline and the slip consequence, and who you'll notify.", timeLimitSec: 30, focus: ["审批截止", "顺延后果", "通知动作"] },
      { kind: "say", role: "pm", move: "close", en: "Good. So the secret-rotation approval dependency is logged with its hard cutoff, and if security doesn't sign off on time we move the release window proactively and notify all downstream teams today rather than surprising everyone on Thursday morning. Thanks everyone — back to work.", zh: "好。secret 轮换审批依赖已经带硬截止记下了，要是安全没按时签核我们就主动顺延窗口，今天就把下游各团队都通知到位，绝不周四早上给大家惊吓。谢谢各位——开工。" },
    ],
  }},
  "standup-project-manager": { version: "v7", task: {
    kind: "meeting", title: "每日站会 · 项目经理", setting: "冲刺站会，你主持并做项目侧更新。你是项目经理。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "product", label: "产品经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Alright, everyone's dialed in for day eight standup — PM, over to you to run the board. We've got a couple of moving pieces around the migration window and staging stability, so let's keep updates tight and flag anything that genuinely needs a trade-off decision before end of day.", zh: "好，第八天站会人都齐了——PM 交给你过看板。迁移窗口和 staging 稳定性这两块都有变数，大家更新抓紧点，需要今天下班前拍板取舍的事都标出来。" },
      { kind: "say", role: "backend", move: "update", en: "From my side, the orders endpoint is done and contract tests are green, and the migration script runs in staging today. The one open item is our production off-peak window — I can't lock the release schedule until DBA signs off on the two-minute table lock, so I need that decision today.", zh: "我这边，orders 端点完成了、契约测试全绿，迁移脚本今天在 staging 跑。唯一悬而未决的是生产低峰窗口——DBA 不签核那两分钟锁表，我就锁不了发布排期，所以今天需要定下来。" },
      { kind: "say", role: "qa", move: "update", en: "On the QA side, eighteen of twenty-four payment cases are green, but staging failed two deploys last night and is still throwing flaky errors. Unless we either stabilize staging or spin up a fallback environment by tomorrow noon, Thursday's test entry is at serious risk of slipping a full day.", zh: "QA 这边，二十四条支付用例十八条全绿，但 staging 昨晚两次部署失败，现在还在间歇报错。除非明天中午前稳住 staging 或拉起替代环境，不然周四测试准入很有可能顺延一整天。" },
      { kind: "act", expect: "update", brief: "As PM, give the project-side update: milestone RAG, the two risks with owners, and the decision needed today.", timeLimitSec: 45, focus: ["RAG 状态", "风险带 owner", "今日决定"] },
      { kind: "say", role: "product", move: "question", to: "learner", en: "PM — if Thursday's test entry slips because of staging, does our external release date automatically slip too? Before I message enterprise stakeholders this afternoon, walk me through what concrete options I actually have, what each one costs, and which option you recommend.", zh: "PM——如果周四测试准入因为 staging 顺延，对外的发布日期也会自动跟着延吗？我下午同步企业干系人之前，能给我讲清楚实际有哪些具体选项、各自代价是什么，以及你推荐哪个吗？" },
      { kind: "act", expect: "answer", brief: "Give two options with costs and a recommendation, and ask for a decision by a deadline.", timeLimitSec: 45, focus: ["两选项带代价", "推荐", "决定截止"] },
      { kind: "say", role: "backend", move: "close", en: "Thanks — that trade-off is crystal clear. I'll take the off-peak window request straight to DBA right after standup and post their sign-off in the release channel before end of day, so Product has clean facts before updating stakeholders. See everyone tomorrow.", zh: "谢了——这个取舍非常清晰。站会一结束我就把低峰窗口请求直接找 DBA 推进，下班前在发布频道同步签核结果，让产品同步干系人时手里都是硬事实。明天见。" },
    ],
  }},
  "standup-product-manager": { version: "v7", task: {
    kind: "meeting", title: "每日站会 · 产品经理", setting: "工程站会，你做产品侧更新。你是产品经理。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Morning everyone, quick sprint standup. Let's run engineering first and then product — today I specifically want to hear the early metric signals from beta plus any scope or sign-off decision that's still waiting on a stakeholder so nobody starts tomorrow blocked. Backend, go ahead.", zh: "大家早，快速冲刺站会。先工程后产品——今天我特别想听 beta 的早期指标信号，还有任何卡在干系人那边的范围或签核决定，免得明早有人干等。后端先。" },
      { kind: "say", role: "backend", move: "update", en: "Migration rehearsal runs in staging today, and the production off-peak window is still pending DBA review before end of day. Otherwise the export endpoint work is completely on track, contract tests are green, and the mock payloads are live for frontend to consume.", zh: "今天在 staging 跑迁移演练，生产低峰窗口还在等 DBA 今天下班前评审。除此之外导出端点全部按计划推进，契约测试全绿，mock 载荷也已上线给前端调了。" },
      { kind: "act", expect: "update", brief: "Give your product update: one metric signal with a number, the scope decision needed, and the sign-off blocker.", timeLimitSec: 30, focus: ["指标带数字", "范围决定", "签核阻塞"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Thanks for sharing the conversion numbers. About that stakeholder sign-off blocker you raised — if legal or exec sign-off slips past today, our frontend sprint planning completely stalls tomorrow morning. What's our concrete fallback so the engineering team isn't spinning its wheels?", zh: "谢谢分享转化数据。关于你刚提的干系人签核阻塞——如果法务或高管签核拖过今天下班，明早前端冲刺排期就会彻底卡死。我们具体的备选方案是什么，才不至于让工程团队空转？" },
      { kind: "act", expect: "answer", brief: "State the consequence, propose a fallback, and ask for sign-off by EOD.", timeLimitSec: 30, focus: ["空转后果", "fallback", "EOD 签核"] },
      { kind: "say", role: "pm", move: "close", en: "Good — I'm logging the stakeholder sign-off ask with today's end-of-day cutoff plus the fallback sequence so frontend planning keeps moving either way. Ping the channel as soon as exec replies so we can lock tomorrow's sprint board. Thanks everyone, see you tomorrow.", zh: "好——我把干系人签核请求带今天下班截止和备选排期顺序都记下来，确保无论如何前端排期都不会停摆。高管一回复就在频道里说一声，我们好锁明天冲刺看板。谢谢各位，明天见。" },
    ],
  }},
  // ---- kickoff (项目动员会) ----
  "kickoff-frontend": { version: "v7", task: {
    kind: "meeting", title: "动员会 · 前端工作流", setting: "导出平台动员会，PM 主持。你是前端代表。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "design", label: "设计师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Welcome everyone to the export platform kickoff. Our goal in the next forty minutes is to leave with a shared delivery plan — each workstream walks through their build sequence, hard upstream dependencies, and any feasibility risks we should log up front. Backend has a quick contract note first, then frontend is up.", zh: "欢迎大家参加导出平台动员会。接下来四十分钟的目标是带着共识的交付计划离开——每个工作流讲清自己的开发顺序、硬性上游依赖，以及需要提前登记的可行性风险。后端先同步一下契约安排，然后前端来。" },
      { kind: "say", role: "backend", move: "update", en: "From the backend side, we're proposing contract-first: we freeze the OpenAPI contract by Friday of week one and publish live mocks immediately so frontend isn't stuck waiting on server endpoints. Database migration will be strictly additive with zero breaking changes for existing consumers, and cleanup happens only after a deprecation window.", zh: "后端这边我们提议契约优先：第一周周五冻结 OpenAPI 契约并立刻发布在线 mock，这样前端不用干等服务端接口。数据库迁移严格走增量、对现有消费方零破坏，清理等弃用窗口过后再做。" },
      { kind: "act", expect: "update", brief: "Present the frontend workstream: components→pages→integration→a11y/perf, two hard dependencies (frozen tokens, mocks), and one feasibility risk to log.", timeLimitSec: 45, focus: ["工作流顺序", "两个硬依赖", "风险登记"] },
      { kind: "say", role: "design", move: "question", to: "learner", en: "That build sequence makes sense to me. One thing I really need to pin down today — when exactly do you need the design tokens frozen? I can't keep typography and spacing open indefinitely, and if tokens shift after you've built shared components, both of us eat painful rework.", zh: "这个开发顺序我觉得合理。今天有件事我得敲定——你们到底什么时候需要设计 token 冻结？我不能无限期开着字体和间距，要是你们公共组件都写完了 token 又变，两边都得吃返工的苦。" },
      { kind: "act", expect: "answer", brief: "Give a needed-by date tied to the milestone and explain the rework cost if tokens slip.", timeLimitSec: 30, focus: ["needed-by 日期", "返工代价"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend to confirm whether the week-one mock will include realistic error states (403, 429, empty list) so frontend can build error UI in parallel.", timeLimitSec: 30, focus: ["追问错误态 mock", "并行开发条件"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Yes, good call — we'll wire deterministic mock scenarios for 403 forbidden, 429 rate-limited, and empty export results right into the week-one stub server, so your team can verify every error state without waiting for staging.", zh: "没问题，提得好——我们在第一周的 mock 服务里就会把 403 无权限、429 限流和空导出结果做成确定性场景，你们不用等 staging 就能把所有异常态都验完。" },
      { kind: "say", role: "pm", move: "close", en: "Great, so I'm logging the token freeze date, the week-one error-state mocks from backend, and the low-end animation fallback as a tracked risk with an owner. Everything goes into the kickoff minutes today so nothing gets relitigated mid-sprint. Thanks all, let's build.", zh: "太好了，我记下 token 冻结日期、后端第一周带异常态的 mock，以及低端机动画降级作为带 owner 的跟踪风险。今天全部写进动员会纪要，免得冲刺中途再扯皮。谢谢大家，开干。" },
    ],
  }},
  "kickoff-fullstack": { version: "v7", task: {
    kind: "meeting", title: "动员会 · 全栈纵切", setting: "导出平台动员会，PM 主持。你认领端到端纵切。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Alright everyone, welcome to the export platform kickoff. My top priority today is leaving with crisp end-to-end ownership — who owns each seam so nothing falls between frontend and backend — plus weekly demo-able milestones we can show stakeholders. Backend has a quick note, then fullstack will walk through the vertical slice.", zh: "好，欢迎大家参加导出平台动员会。我今天最看重的是带着清晰的端到端归属离开——每个接缝谁负责、不掉进前后端夹缝——加上每周都能给干系人看的可演示里程碑。后端先说两句，然后全栈讲纵切方案。" },
      { kind: "say", role: "backend", move: "update", en: "Backend will support the API layer of the vertical slice with a week-one contract freeze and working mocks ready by Friday. Please flag any cross-layer timing or retry assumptions early in week one so we can design around them together rather than discovering surprises during integration.", zh: "后端会全力支持纵切的 API 层，第一周冻结契约、周五给可用 mock。跨层时序或重试假设请第一周就早点抛出来，我们好一起提前设计，别拖到联调阶段才踩坑。" },
      { kind: "act", expect: "update", brief: "Claim the order→payment→receipt slice: boundary, two demo-able milestones, and the cross-layer callback race risk with a spike.", timeLimitSec: 45, focus: ["纵切边界", "可 demo 里程碑", "跨层风险+spike"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "I really like the vertical-slice approach because we can test real flows early. My big concern is that callback race you flagged — how am I actually going to drive that failure deterministically in staging, rather than leaving it as a theoretical risk on a kickoff slide?", zh: "我很喜欢纵切打法，能早点测真实链路。但我最担心你刚提的回调竞态——我在 staging 里到底怎么确定性地把那个失败驱动出来，而不是让它只停留在动员会 PPT 上当个理论风险？" },
      { kind: "act", expect: "answer", brief: "Propose the seam matrix and commit to integration fixtures so QA can drive the race.", timeLimitSec: 30, focus: ["接缝矩阵", "fixture 承诺"] },
      { kind: "act", expect: "ask", to: "pm", brief: "Ask the PM to reserve a 20-minute week-two stakeholder demo slot so the slice has a real external checkpoint.", timeLimitSec: 30, focus: ["锁定外部 demo 节点", "验证范围共识"] },
      { kind: "say", role: "pm", move: "answer", to: "learner", en: "Done — I'll put a twenty-minute week-two demo checkpoint on stakeholders' calendars right after this meeting, and we'll use that session to validate the happy path plus one failure recovery before we expand scope.", zh: "安排——会后我马上把第二周二十分钟的干系人 demo 节点放进日历，到时候我们拿真实主路径加一个失败恢复场景一起验范围，验完再扩。" },
      { kind: "say", role: "pm", move: "close", en: "Solid plan. The order-to-receipt slice is owned end to end, the callback-race spike and QA integration fixtures are logged with dates, and our week-two demo checkpoint is locked. Let's get the minutes out and start building.", zh: "计划很扎实。下单到回执纵切端到端有 owner，回调竞态 spike 和 QA 集成 fixture 都带日期记下了，第二周 demo 节点也锁好了。发完纪要咱们就开干。" },
    ],
  }},
  "kickoff-qa": { version: "v7", task: {
    kind: "meeting", title: "动员会 · 测试策略", setting: "导出平台动员会，PM 主持。你是 QA 代表。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "devops", label: "DevOps 工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Kickoff time for the export platform. Before anyone locks a launch date on the roadmap, I want QA to walk us through the test strategy — what 'done' actually requires for this release, what entry and exit gates we're committing to, and what you need from engineering early. DevOps, quick env status first.", zh: "导出平台动员会开始。在大家把上线日期锁进路线图之前，我想让 QA 先讲清测试策略——这次发布「完成」到底要满足什么条件、准入准出门禁是什么、需要工程早期配合什么。DevOps 先同步下环境就绪情况。" },
      { kind: "say", role: "devops", move: "update", en: "From DevOps, you'll have three isolated environments generated from a single config source, ready by end of week one. Staging will support on-demand database resets via a single command so your regression runs aren't fighting polluted state or stale fixtures.", zh: "DevOps 这边，你们会有同源配置生成的三套隔离环境，第一周末就绪。staging 支持一条命令按需重置数据库，这样你们跑回归不会被脏数据或过期 fixture 干扰。" },
      { kind: "act", expect: "update", brief: "Present entry/exit criteria, the env/data need, and the shift-left ask (testable acceptance criteria, QA in requirement reviews).", timeLimitSec: 45, focus: ["准入准出", "环境数据需求", "左移请求"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "That's super helpful. One thing I want to clarify on your exit gate — you said 'zero open sev-one and sev-two bugs.' Who actually decides whether an edge-case bug is sev-two or sev-three if we disagree on release eve? I'd much rather lock the severity rubric today than argue under deadline pressure.", zh: "很有帮助。准出门禁有件事想先对齐——你说「sev-1 和 sev-2 缺陷清零」。要是发布前夜我们对一个边界 bug 算 sev-2 还是 sev-3 有分歧，到底谁拍板？我宁愿今天把定级标准锁死，别到上线前扛着压力吵。" },
      { kind: "act", expect: "answer", brief: "Propose an objective severity rubric agreed today so release decisions aren't a fight.", timeLimitSec: 30, focus: ["客观定级标准", "当场共识"] },
      { kind: "act", expect: "ask", to: "devops", brief: "Ask DevOps whether staging can be seeded with production-like row volumes (at least 100k rows) so export scale bugs don't escape.", timeLimitSec: 30, focus: ["类生产数据量级", "防逃逸确认"] },
      { kind: "say", role: "devops", move: "answer", to: "learner", en: "Yes, we can add an anonymized hundred-thousand-row seed job right into the staging reset script — give me the table list by Wednesday and it'll be part of the week-one environment drop.", zh: "可以，我们能把脱敏后的十万行种子脚本直接挂进 staging 重置流程——周三前把表清单给我，第一周交付环境时一起带上去。" },
      { kind: "say", role: "pm", move: "close", en: "Excellent. Entry and exit criteria are agreed, the objective severity rubric is logged, QA joins requirement reviews from day one, and DevOps is adding the anonymized scale seed. Quality is now a shared engineering condition, not a last-minute gate. Let's build.", zh: "太好了。准入准出标准达成一致，客观定级准则记入纪要，QA 从第一天起参与需求评审，DevOps 也把脱敏量级种子加上了。质量现在是团队共同条件，不是最后一道关卡。开干。" },
    ],
  }},
  "kickoff-devops": { version: "v7", task: {
    kind: "meeting", title: "动员会 · 交付平台", setting: "导出平台动员会，PM 主持。你是 DevOps 代表。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Welcome back to the export platform kickoff. Next up is DevOps to walk us through the delivery platform — environments, CI/CD gates, release cadence, and our rollback commitment. I want everyone treating the delivery platform as a first-class deliverable with real dates, not an afterthought right before launch. Backend, share your release needs first.", zh: "继续导出平台动员会。接下来请 DevOps 讲交付平台——环境、CI/CD 门禁、发布节奏和回滚承诺。希望大家把交付平台当成带明确日期的一等交付物，别上线前才临时补。后端先说下发布诉求。" },
      { kind: "say", role: "backend", move: "update", en: "From backend, we need a predictable weekly release window on Tuesdays or Thursdays plus a fast, rehearsed rollback path for our database migration. Specifically, I want a rollback procedure we've actually timed in staging rather than a theoretical checklist sitting in a wiki.", zh: "后端这边需要周二或周四固定的每周发布窗口，外加一条针对数据库迁移的快速、演练过的回滚路径。具体来说，我要的是在 staging 实测计过时的回滚流程，不是躺在 wiki 里的理论清单。" },
      { kind: "act", expect: "update", brief: "Present environments, pipeline gates, release cadence, and the drilled rollback commitment with a ready-by date you own.", timeLimitSec: 45, focus: ["环境/门禁/节奏", "回滚承诺带时限", "就绪日期认领"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "That platform plan sounds solid. My specific ask from QA — will staging be resettable on demand for my migration regression tests, and fully isolated so heavy export load tests don't contend with shared services? I need to know the ready-by date before I lock the test schedule.", zh: "平台方案听着很扎实。QA 这边提个具体要求——staging 能为我的迁移回归做到按需重置吗？而且能完全隔离，避免大导出压测跟共享服务抢资源吗？排测试计划前我得确认就绪日期。" },
      { kind: "act", expect: "answer", brief: "Commit to resettable isolated staging and say when it's ready.", timeLimitSec: 30, focus: ["可重置隔离 staging", "就绪时间"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend to confirm whether the migration is backward-compatible with the previous app binary so rollback stays under five minutes.", timeLimitSec: 30, focus: ["确认向后兼容", "保障5分钟回滚"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Confirmed — we're splitting the migration into expand-then-contract steps, so the previous application binary keeps running cleanly against the new schema and you can roll back code in under two minutes without reverting data.", zh: "确认——我们会把迁移拆成先扩展后收缩两步，旧版应用二进制能无缝兼容新 schema，你们两分钟内就能纯代码回滚，完全不用回退数据。" },
      { kind: "say", role: "pm", move: "close", en: "Great alignment. Environments ready week one, automated config-drift gates, expand-and-contract migrations backing a sub-five-minute drilled rollback, and isolated resettable staging — all logged with dates and owners. Let's get this into the charter and build.", zh: "对齐得非常好。环境第一周就绪、自动配置漂移门禁、先扩后缩迁移托底的五分钟内演练回滚，加上隔离可重置 staging——全部带日期和 owner 入档。写进章程，开干。" },
    ],
  }},
  "kickoff-project-manager": { version: "v7", task: {
    kind: "meeting", title: "动员会 · 交付计划", setting: "导出平台动员会，你主持并讲交付计划。你是项目经理。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Welcome everyone to the export platform kickoff. Thanks for making time — we want to leave today with dated milestones, named owners, and a clear governance rhythm we all buy into. I'll frame the customer problem in thirty seconds, backend will confirm the contract plan, and then PM will walk through the delivery schedule.", zh: "欢迎大家参加导出平台动员会。今天我们的目标是带着带日期的里程碑、明确 owner 和大家都认可的治理节奏离开。我三十秒框定客户问题，后端确认契约方案，然后请 PM 讲整体交付排期。" },
      { kind: "say", role: "product", move: "update", en: "To frame the problem sharply — enterprise customers still can't export audit reports by department, and we've already lost three mid-market renewals over it this quarter. Our MVP is strictly CSV export scoped by department permissions; custom themes and advanced filter builders are explicitly out of scope for v1.", zh: "先把问题框定清楚——企业客户目前没法按部门导出审计报表，本季度我们已经为此丢了三家续约。v1 MVP 严格限定为带部门权限的 CSV 导出；自定义主题和高级筛选构建器明确不在本版范围。" },
      { kind: "say", role: "backend", move: "update", en: "Backend is going contract-first — we freeze the export schema by Friday of week one, publish mocks immediately, and run an additive migration so nothing breaks existing consumers. Frontend can start wiring components against the mocks in week one without waiting on server code.", zh: "后端采用契约优先——第一周周五冻结导出 schema，立刻给 mock，并走增量迁移保证不破坏现有消费方。前端第一周就能对着 mock 做组件，不用等服务端代码。" },
      { kind: "act", expect: "update", brief: "Present the delivery plan: three dated milestones with owners, governance rhythm, escalation path, and invite challenges to assumptions.", timeLimitSec: 45, focus: ["带日期里程碑+owner", "治理与升级", "邀请挑战假设"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "That milestone plan is clear, but I want to challenge one assumption — releasing in week four assumes clean test entry on Monday of week three. If staging instability or a late contract change pushes test entry back two days, what's our pre-agreed recovery option rather than squeezing QA?", zh: "里程碑计划很清楚，但我想挑战一个假设——第四周发布建立在第三周周一准时进入测试的前提上。要是 staging 不稳或契约晚冻把测试准入推迟两天，我们提前约定的恢复选项是什么，总不能压缩 QA 时间吧？" },
      { kind: "act", expect: "answer", brief: "Give a recovery option with its cost and lock the decision today.", timeLimitSec: 30, focus: ["恢复选项带代价", "当场定"] },
      { kind: "act", expect: "ask", to: "product", brief: "Ask product to confirm the external communication buffer date so sales doesn't promise week four before week-two demo validates scope.", timeLimitSec: 30, focus: ["确认对外口径缓冲", "防止销售提前承诺"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "Smart guard — I'll tell sales we communicate 'early next month' externally and only lock an exact launch day with accounts after our week-two end-to-end demo passes cleanly.", zh: "很聪明的护栏——我跟销售同步对外口径先说「下月初」，等第二周端到端 demo 顺利通过后再向客户锁定具体上线日。" },
      { kind: "say", role: "product", move: "close", en: "Good alignment all around. Milestones are dated and owned, governance and escalation paths are written down, QA's recovery fallback is locked, and external dates stay buffered until week-two demo. That's a plan we can genuinely commit to. Let's build.", zh: "全场对齐得很好。里程碑带日期和 owner，治理与升级路径落纸，QA 恢复兜底锁定，对外日期在第二周 demo 前留好缓冲。这是大家真能承诺的计划。开干。" },
    ],
  }},
  "kickoff-product-manager": { version: "v7", task: {
    kind: "meeting", title: "动员会 · 产品框架", setting: "导出平台动员会，你讲产品问题框架。你是产品经理。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Welcome to the export platform kickoff. Before we jump into architecture diagrams or sprint estimates, I want Product to anchor the room on the problem — which customers are hurting, what evidence we have, what measurable outcome defines success, and where the hard v1 boundary sits. Backend, quick readiness note first.", zh: "欢迎参加导出平台动员会。在跳进架构图和排期估点之前，我想请产品先把房间锚定在问题本身——哪类客户在痛、证据是什么、什么可量化指标算成功、v1 硬边界在哪。后端先简单说下契约准备。" },
      { kind: "say", role: "backend", move: "update", en: "Whatever MVP scope we agree on today, backend is committed to freezing the API contract by Friday of week one and shipping working mocks immediately, so frontend and QA can build against a stable surface from day one.", zh: "无论今天定下什么 MVP 范围，后端都承诺第一周周五冻结 API 契约并立刻给可用 mock，这样前端和 QA 第一天起就能对着稳定接口并行推进。" },
      { kind: "act", expect: "update", brief: "Frame the product: user problem with evidence, success metric, MVP boundary, and one explicit out with a revisit date.", timeLimitSec: 45, focus: ["问题带证据", "成功指标", "MVP 边界+明确不做"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "I totally follow the MVP discipline, but two customers in last week's beta channel specifically asked for custom report themes. Why are we drawing a hard line against themes right now, and when do we actually revisit it so I can answer support honestly?", zh: "我完全理解 MVP 克制逻辑，但上周 beta 频道里有两个客户专门问了自定义报表主题。为什么我们现在坚决不做主题，而且什么时候会真正复议，我好诚实地回复支持团队？" },
      { kind: "act", expect: "answer", brief: "Explain themes don't touch the core problem, and give a concrete revisit date.", timeLimitSec: 30, focus: ["不做的理由", "revisit 日期"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend to verify whether the week-one contract will emit the usage telemetry events needed to measure your adoption metric.", timeLimitSec: 30, focus: ["追问埋点事件", "确保指标可量化"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Great catch — we'll include structured export-completed and export-failed telemetry events with department and row-count buckets in the week-one spec, so your adoption dashboard lights up on day one of launch.", zh: "抓得非常准——我们在第一周规格里就会把结构化的导出完成与失败埋点事件（带部门和行数分桶）一并加上，上线第一天你的采用率看板就能跑通。" },
      { kind: "say", role: "pm", move: "close", en: "Sharp kickoff. Customer problem and revenue evidence are clear, adoption telemetry is built into week one, the MVP boundary is crisp, and custom themes are parked with a Q2 revisit date. We're solving one high-value problem thoroughly. Let's build.", zh: "很干脆的动员会。客户问题和营收证据清晰，采用率埋点纳入第一周，MVP 边界明确，自定义主题带 Q2 再议日期搁置。我们把一个高价值问题做透。开干。" },
    ],
  }},
  // ---- weekly-sync (周会) ----
  "weekly-sync-fullstack": { version: "v7", task: {
    kind: "meeting", title: "周会 · 全栈工作流", setting: "团队周会，PM 主持，各工作流汇报。你是全栈。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Alright everyone, weekly sync time — we're two weeks out from the export release. Let's keep each workstream to results shipped, next week's milestones, top risks, and any explicit asks that need an owner or decision today. Backend, start us off with API progress.", zh: "好，周会时间——距离导出功能发布还有两周。每个工作流聚焦讲四点：本周产出、下周里程碑、核心风险、以及今天需要拍板或认领的具体请求。后端先讲 API 进展。" },
      { kind: "say", role: "backend", move: "update", en: "Backend update — the export endpoint is contract-green in CI and p95 latency dropped from 420 down to 180 milliseconds under our staging load test. The database migration is scheduled for next Tuesday, so I still need DBA sign-off on the off-peak window before Friday afternoon.", zh: "后端更新——导出端点在 CI 里契约全绿，staging 压测 p95 延迟从 420 毫秒降到 180 毫秒。数据库迁移排在下周二，所以我还需要在周五下午前拿到 DBA 对低峰窗口的签核。" },
      { kind: "act", expect: "update", brief: "Give your fullstack week: demo-able slice shipped, error paths next, the callback-race spike result, and one ask with a time.", timeLimitSec: 45, focus: ["可 demo 结果", "风险带验证日期", "请求带时间"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Those demo numbers look encouraging. Fullstack, your callback-race spike lands this Friday — if the trace confirms a real timing race between webhook delivery and UI polling, when do we get a concrete fix option so I can schedule regression around it?", zh: "演示数据挺鼓舞人心的。全栈，你那个回调竞态 spike 这周五出结果——如果 trace 确认 webhook 到达和 UI 轮询之间真有时序竞态，什么时候能给出具体修复方案，我好围着它排回归？" },
      { kind: "act", expect: "answer", brief: "Commit to a fix-option date and propose QA joins error-path design early.", timeLimitSec: 30, focus: ["修复选项日期", "QA 提前介入"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend whether the staging webhook simulator can inject delayed callbacks next Monday so your error-path wiring can be tested end to end.", timeLimitSec: 30, focus: ["追问延迟回调模拟", "保障下周联调"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Yes — I can expose a configurable delay header on the staging webhook simulator by Monday noon, so both you and QA can deterministically trigger late and out-of-order callbacks without waiting on flaky network timing.", zh: "可以——我下周一中午前就在 staging 的 webhook 模拟器上暴露一个可配延迟请求头，你和 QA 都能确定性地触发延迟和乱序回调，不用靠不稳定的网络时机碰运气。" },
      { kind: "say", role: "pm", move: "close", en: "Great sync. The fix-option date is logged, QA joins error-path design early, and backend's delayed-callback simulator lands Monday noon. Every risk has a named owner and a check-in date. Keep the momentum — same time next week.", zh: "很扎实的周会。修复选项日期记下了，QA 提前介入异常路径设计，后端的延迟回调模拟器周一中午交付。每个风险都有明确 owner 和复核日。保持势头——下周同一时间。" },
    ],
  }},
  "weekly-sync-frontend": { version: "v7", task: {
    kind: "meeting", title: "周会 · 前端工作流", setting: "团队周会，PM 主持。你是前端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "design", label: "设计师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Weekly sync everyone. Let's run through shipped results with numbers, next week's priorities, delivery risks, and any cross-team asks we need to lock in this room rather than letting them linger in chat threads. Backend, give us a quick status first.", zh: "周会开始。我们按老顺序过：带数据的本周成果、下周重点、交付风险，以及任何需要当场拍板的跨组请求，别让它们挂在群聊里拖着。后端先快速同步。" },
      { kind: "say", role: "backend", move: "update", en: "Good news from backend — the payments response schema is officially frozen as of yesterday and the mock server is live in staging with all error codes wired. From our side nothing is blocking frontend from integrating checkout flows next week.", zh: "后端这边好消息——支付返回 schema 昨天正式冻结了，staging 上的 mock 服务也全量上线、错误码都配好了。我们这边没有任何事阻塞前端下周联调结算流程。" },
      { kind: "act", expect: "update", brief: "Give your frontend week with numbers: components done, a11y fixes, next week, and the token-churn risk.", timeLimitSec: 45, focus: ["进展数字", "下周", "token 变动风险"] },
      { kind: "say", role: "design", move: "question", to: "learner", en: "Thanks for the accessibility progress. Frontend, you're asking to freeze design tokens by Tuesday — what actually breaks in code if I discover one spacing or contrast tweak we need after Tuesday? Help me understand the real cost rather than feeling locked out.", zh: "谢谢无障碍修复的进展。前端，你要求周二前冻结设计 token——如果周二之后我发现有个间距或对比度微调确实要改，代码里到底会坏什么？帮我理解真实代价，而不是觉得被一刀切卡死。" },
      { kind: "act", expect: "answer", brief: "Explain the rework cost and propose a freeze with a change-control path.", timeLimitSec: 30, focus: ["返工代价", "冻结+变更通道"] },
      { kind: "act", expect: "ask", to: "design", brief: "Ask design to confirm when the final empty-state and mobile-card specs will be signed off so next week's responsive pass doesn't stall.", timeLimitSec: 30, focus: ["确认空状态与移动稿签核日", "锁定下周输入"] },
      { kind: "say", role: "design", move: "answer", to: "learner", en: "I'll finish the mobile card breakpoints and empty-state copy by Monday at 3pm and tag you directly in Figma, so your team can review before Tuesday's token freeze locks.", zh: "我下周一下午三点前补齐移动端卡片断点和空状态文案，在 Figma 里直接 @ 你，这样你们周二 token 冻结前还能提前过一遍。" },
      { kind: "say", role: "pm", move: "close", en: "Great outcome. Design locks mobile and empty states Monday afternoon, tokens freeze Tuesday with a lightweight change-control path for high-impact tweaks, and backend mocks are live. That keeps frontend moving cleanly all next week. Thanks everyone.", zh: "结果很理想。设计周一下午定移动端和空状态稿，周二冻结 token 并留出高影响微调的轻量变更通道，后端 mock 也已就绪。这样前端下周能顺畅推进。谢谢大家。" },
    ],
  }},
  "weekly-sync-backend": { version: "v7", task: {
    kind: "meeting", title: "周会 · 后端工作流", setting: "团队周会，PM 主持。你是后端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "devops", label: "DevOps 工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Weekly sync — we're entering the final integration week before the release candidate cut. Let's hear concrete numbers from each workstream, next week's milestones, top risks, and any decision we must make before Friday. QA, how is the quality picture looking?", zh: "周会开始——下周就要进发布候选前的最后联调周了。各工作流请用具体数字汇报进展、下周里程碑、主要风险以及周五前必须拍板的决定。QA，质量态势目前怎么样？" },
      { kind: "say", role: "qa", move: "update", en: "Functional regression is green across all twenty-four payment cases so far, with zero sev-one or sev-two defects open. However, staging instability cost us six hours yesterday, and if staging isn't rock-solid by Monday morning our Thursday test entry is seriously threatened.", zh: "目前二十四条支付功能回归全绿，sev-1 和 sev-2 缺陷归零。不过 staging 不稳昨天耗了我们六小时，要是周一早上还不能彻底稳定，周四测试准入就真悬了。" },
      { kind: "act", expect: "update", brief: "Give your backend week: endpoint and perf numbers, migration next week, the lock-window risk tied to release.", timeLimitSec: 45, focus: ["性能数字", "迁移计划", "锁表风险关联发布"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Noted on the p95 improvement. Backend, about that migration locking the orders table for roughly two minutes — which specific off-peak window are you proposing, and who needs to sign off so we aren't debating maintenance windows the night before release?", zh: "p95 提升记下了。后端，关于迁移要锁 orders 表大约两分钟这件事——你具体提议哪个低峰维护窗口？需要谁签核，才不至于发布前夜还在临时争论窗口？" },
      { kind: "act", expect: "answer", brief: "Propose a window with options and ask for DBA review by a deadline.", timeLimitSec: 30, focus: ["窗口选项", "DBA 评审截止"] },
      { kind: "act", expect: "ask", to: "devops", brief: "Ask DevOps when the staging database snapshot will match production row counts so you can time the migration lock accurately before release.", timeLimitSec: 30, focus: ["追问类生产快照就绪时间", "实测锁表耗时"] },
      { kind: "say", role: "devops", move: "answer", to: "learner", en: "We're refreshing the anonymized production-scale staging snapshot tonight at 10pm, so first thing Monday morning you can run a timed rehearsal and give DBA exact lock-duration telemetry instead of an estimate.", zh: "我们今晚十点刷新脱敏后的类生产规模 staging 快照，下周一一大早你就能跑一次计时演练，把实测锁表耗时数据而不是拍脑袋估算交给 DBA。" },
      { kind: "say", role: "pm", move: "close", en: "Solid sync. Backend runs the timed migration rehearsal Monday morning on the refreshed staging snapshot, DBA reviews the exact telemetry by Tuesday afternoon, and the off-peak window locks cleanly ahead of release. Thanks everyone — next week.", zh: "很扎实的一次周会。后端周一早上在刷新后的 staging 快照跑计时迁移演练，DBA 周二下午前凭实测数据评审，低峰窗口在发布前稳稳锁死。谢谢各位——下周见。" },
    ],
  }},
  "weekly-sync-qa": { version: "v7", task: {
    kind: "meeting", title: "周会 · 质量周报", setting: "团队周会，PM 主持。你是测试。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "backend", label: "后端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Weekly sync team. Let's anchor on real quality and delivery data today — coverage numbers, defect trend, next week's test execution milestones, and any environment or dependency blocker putting a committed date at risk. Backend, quick fix status before QA presents.", zh: "团队周会开始。今天我们锚定真实的质量和交付数据——覆盖率数字、缺陷趋势、下周测试执行里程碑，以及任何威胁承诺日期的环境或依赖阻塞。QA 汇报前后端先简短同步下修复状态。" },
      { kind: "say", role: "backend", move: "update", en: "The sev-two idempotency fix merged this morning with unit and contract tests passing, and the build is queued for staging deployment right after this call, so QA can fold it directly into Monday's regression pass.", zh: "sev-2 幂等修复今早已经合入，单测和契约测试全过，构建排在会后立刻发 staging，QA 可以直接并进周一的回归轮次。" },
      { kind: "act", expect: "update", brief: "Give your quality week: coverage and defect numbers with trend, next week, and the entry-date risk.", timeLimitSec: 45, focus: ["覆盖+缺陷趋势", "下周", "准入风险"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Thanks for the crisp defect trend. QA, you flagged needing a rock-solid test environment by Monday morning — if our staging registry fix takes longer than expected over the weekend, what concrete fallback keeps your regression suite moving instead of stalling?", zh: "谢谢清晰的缺陷趋势。QA，你提出周一早上必须有稳定测试环境——万一周末我们修 staging 镜像仓库比预期花时间，什么具体的备选方案能保证你们回归照跑不卡死？" },
      { kind: "act", expect: "answer", brief: "Propose a fallback env and a re-check time, with the consequence if neither lands.", timeLimitSec: 30, focus: ["替代环境", "复核时间", "否则后果"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend whether the sev-two fix includes the deterministic callback-replay endpoint you requested so you can automate that regression case.", timeLimitSec: 30, focus: ["确认重放端点合入", "保障自动化回归"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Yes — the replay hook is behind the staging-only debug flag in the exact same PR, and I added usage examples to the test doc so you can trigger duplicate callbacks straight from your CI script.", zh: "合进去了——重放钩子就在同一个 PR 里、挂在仅限 staging 的调试开关后面，我也在测试文档里补了调用示例，你们 CI 脚本可以直接触发重复回调。" },
      { kind: "say", role: "pm", move: "close", en: "Clear alignment. The fallback environment and Tuesday noon re-check checkpoint are logged with explicit schedule consequences, and QA has the replay hook ready for Monday's sev-two verification. That's proactive risk management. Thanks all — next week.", zh: "对齐很清楚。替代环境和周二中午复核节点连同延期后果全部记下，QA 周一验证 sev-2 也有重放钩子可用。这才是主动风险管控。谢谢大家——下周见。" },
    ],
  }},
  "weekly-sync-devops": { version: "v7", task: {
    kind: "meeting", title: "周会 · 平台周报", setting: "团队周会，PM 主持。你是 DevOps。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Weekly sync everyone. Today I want a clear read on platform reliability and release readiness — deploy success metrics, what infra milestones land next week, and any operational time-bombs like expiring certificates or pending approvals we should defuse early. Backend, quick migration note first.", zh: "周会开始。今天我想听清楚平台稳定性和发布就绪度——部署成功指标、下周落地的基建里程碑，以及任何像证书到期、待批审批这类该提前拆除的运维定时炸弹。后端先简单说下迁移依赖。" },
      { kind: "say", role: "backend", move: "update", en: "Backend's orders migration is locked for next week's window, and our expand-and-contract script is ready for staging. We'll need the automated rollback path verified and timed before we ask DBA for final production sign-off.", zh: "后端的 orders 迁移已经锁定在下周窗口，先扩后缩脚本也准备好进 staging 了。在找 DBA 拿最终生产签核之前，我们需要自动回滚路径完成实测计时。" },
      { kind: "act", expect: "update", brief: "Give your platform week: deploy success and drill metrics, next week, and the cert-expiry risk with its countdown.", timeLimitSec: 45, focus: ["部署/演练指标", "下周", "证书到期倒计时"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Those rollback drill numbers look solid. DevOps, you mentioned the payments TLS certificate expires in twelve days — who owns security sign-off for rotating it, and what's the latest date you need approval so this doesn't turn into a weekend fire drill?", zh: "回滚演练数据很扎实。DevOps，你提到支付 TLS 证书十二天后到期——轮换的安全签核谁负责？你最晚哪天需要批下来，才不至于演变成周末紧急救火？" },
      { kind: "act", expect: "answer", brief: "Name the approver and a deadline that leaves lead time, with the emergency consequence.", timeLimitSec: 30, focus: ["审批人", "截止带提前量", "紧急后果"] },
      { kind: "act", expect: "ask", to: "qa", brief: "Ask QA to reserve a 30-minute smoke-test window right after Tuesday's certificate rotation in staging so you can confirm payment callbacks still validate cleanly.", timeLimitSec: 30, focus: ["预约证书轮换冒烟验证", "防范回调验签中断"] },
      { kind: "say", role: "qa", move: "answer", to: "learner", en: "Absolutely — put a thirty-minute slot on my calendar Tuesday right after you swap the staging cert, and I'll run the payment webhook signature suite plus checkout smoke checks immediately.", zh: "没问题——周二你切完 staging 证书后马上给我排半小时，我立刻把支付 webhook 验签套件和结算冒烟全跑一遍。" },
      { kind: "say", role: "pm", move: "close", en: "Great rhythm. Certificate rotation approval is logged with real lead time, QA's Tuesday smoke window is locked, and the migration rollback drill is on the calendar. Predictable engineering beats weekend heroics every single time. Thanks everyone.", zh: "节奏很稳。证书轮换审批留足了提前量记在案，QA 周二冒烟窗口锁定，迁移回滚演练也进了日历。可预期的工程永远胜过周末救火。谢谢各位。" },
    ],
  }},
  "weekly-sync-project-manager": { version: "v7", task: {
    kind: "meeting", title: "周会 · 项目状态", setting: "项目周会，你做项目状态汇报。你是项目经理。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Weekly sync — thanks everyone for jumping on promptly. Let's run through our shipped results, next week's milestones, top delivery risks, and any cross-team decisions we have to lock before Friday. Backend and QA will give two-sentence context first, then PM will walk us through overall project health.", zh: "周会开始——谢谢大家准时上线。我们照例过一遍本周产出、下周里程碑、核心交付风险，以及周五前必须拍板的跨组决策。后端和 QA 先用两句话同步上下文，然后 PM 讲整体项目健康度。" },
      { kind: "say", role: "backend", move: "update", en: "From backend, the export endpoint and contract tests are completely green, and migration rehearsal runs Monday morning. Our only open item is DBA review of the off-peak maintenance window, which we expect wrapped up by Tuesday afternoon.", zh: "后端这边，导出端点和契约测试全部变绿，迁移演练周一早上跑。唯一未闭环的是 DBA 对低峰维护窗口的评审，预计周二下午前完成。" },
      { kind: "say", role: "qa", move: "update", en: "Staging has been shaky after two failed deploys earlier this week, so test execution is currently one full day behind baseline. Unless we either stabilize staging or provision extra staging capacity by Monday morning, Thursday's test entry is going to be dangerously tight.", zh: "本周早些时候两次部署失败后 staging 一直不稳，目前测试执行比基线落后一整天。除非周一早上前稳住 staging 或扩容 staging 资源，不然周四测试准入会非常吃紧。" },
      { kind: "act", expect: "update", brief: "Give the two-minute project status: milestone RAG, two risks with owners, one decision with options, one dependency.", timeLimitSec: 60, focus: ["RAG 状态", "风险带 owner", "决定带选项", "依赖"] },
      { kind: "say", role: "product", move: "question", to: "learner", en: "Since staging is amber-turning-red right now, I need the exact trade-off before I sign off on any schedule move — what are our concrete options between paying to expand staging capacity versus letting test entry slip two days, and which one do you actually recommend?", zh: "既然 staging 现在从黄灯快转红灯了，签核任何排期变动前我得听清真实取舍——花成本扩容 staging 和接受测试准入顺延两天，具体各自代价是什么？作为 PM 你实际推荐哪个？" },
      { kind: "act", expect: "answer", brief: "Present both options with costs and recommend one, asking for a decision today.", timeLimitSec: 45, focus: ["两选项带代价", "推荐", "今日决定"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend whether DBA has any blocker on Tuesday's window review or if you need to escalate to the database lead today.", timeLimitSec: 30, focus: ["确认 DBA 评审风险", "主动前置升级判断"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "The assigned DBA is out Thursday and Friday next week, so if we don't get their sign-off by Tuesday at 4pm we'll definitely need you to escalate to the database lead immediately.", zh: "负责的 DBA 下周四周五休假，所以要是周二下午四点前拿不到签核，确实需要你立刻向数据库负责人升级。" },
      { kind: "say", role: "backend", move: "close", en: "Good call flagging that early. So the staging trade-off decision is locked, both risks have named owners, and we have a clear Tuesday 4pm escalation trigger on the DBA sign-off. That's a weekly sync that actually moved the needle. See everyone next week.", zh: "提前问到点子上了。staging 取舍拍板落定，两个风险各有明确 owner，DBA 签核也有了清晰的周二四点升级触发点。这才是真正推动进展的周会。下周见。" },
    ],
  }},
  "weekly-sync-product-manager": { version: "v7", task: {
    kind: "meeting", title: "周会 · 产品周报", setting: "团队周会，你做产品侧汇报。你是产品经理。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Weekly sync team — glad everyone could make it. Today I want engineering's quick pulse check first, then Product to walk us through the latest customer and metric signals, which scope decision is still open, and what executive sign-off we're waiting on. Frontend, go ahead.", zh: "团队周会开始——谢谢大家准时参加。今天先由工程快速同步脉冲状态，然后产品带大家看最新的客户和指标信号、还有哪项范围决策待定，以及在等哪项高管签核。前端先来。" },
      { kind: "say", role: "frontend", move: "update", en: "Frontend update — the core checkout components are ninety percent complete with keyboard navigation verified, and we're ready to wire payments next week as soon as the scope decision on custom report filters settles.", zh: "前端更新——核心结算组件完成了百分之九十、键盘导航已验证，只要自定义报表筛选的范围决定一落定，下周就能直接接支付联调。" },
      { kind: "act", expect: "update", brief: "Give your product week: two metric signals with numbers, the scope decision needed, and the sign-off ask.", timeLimitSec: 45, focus: ["指标带数字", "范围决定", "签核请求"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Those beta retention numbers are really clear. Product, here's my practical concern — if leadership sign-off on the full report builder slips past Friday afternoon, our sprint planning stalls Monday morning. What's your concrete fallback so engineering isn't sitting idle?", zh: "beta 留存数据非常清楚。产品，我有个很实际的问题——如果高管对完整报表构建器的签核拖过周五下午，下周一早上工程排期就会卡住。你具体的备选方案是什么，才不至于让团队干等？" },
      { kind: "act", expect: "answer", brief: "Propose planning the MVP now and parking the rest, with a revisit date.", timeLimitSec: 30, focus: ["先排 MVP", "搁置项+revisit"] },
      { kind: "act", expect: "ask", to: "frontend", brief: "Ask frontend how much design or copy input is still missing before Monday's MVP sprint planning so there are no hidden blockers.", timeLimitSec: 30, focus: ["排查排期隐性阻塞", "对齐周一输入"] },
      { kind: "say", role: "frontend", move: "answer", to: "learner", en: "Only two small items — final empty-state copy for zero-row exports and confirmation on whether we show a file-size warning above ten thousand rows. If you drop those in the ticket by Friday noon, Monday planning is completely unblocked.", zh: "就差两件小事——零行导出的空状态文案，以及超过一万行时要不要弹文件体积提示。周五中午前把这两项写进工单，周一排期就彻底畅通了。" },
      { kind: "say", role: "pm", move: "close", en: "Great sync. Engineering plans the read-only MVP Monday regardless, the full builder is parked with an explicit revisit date, Product drops the two copy confirmations by Friday noon, and the exec sign-off deadline is logged. Next week.", zh: "周会很高效。下周一工程直接排只读 MVP，完整构建器带明确再议日期搁置，产品周五中午前补齐两项文案确认，高管签核截止也记下了。下周见。" },
    ],
  }},
  // ---- retro (总结会) ----
  "retro-fullstack": { version: "v7", task: {
    kind: "meeting", title: "总结会 · 跨层视角", setting: "迭代总结会，PM 主持，blameless。你是全栈。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Alright everyone, sprint fourteen retro. Ground rule first, as always: strictly blameless — we're here to examine our system and process, never to point fingers at individuals. Let's start with what the sprint data actually shows, then narrow down to at most two owned actions we'll genuinely finish. QA, what stood out?", zh: "好，各位，第十四迭代总结会。老规矩先声明：严格对事不对人——我们复盘系统和流程，绝不指责个人。先看本迭代真实数据暴露了什么，再收敛到最多两个有 owner、真能落地的行动项。QA，最突出的是什么？" },
      { kind: "say", role: "qa", move: "update", en: "Looking at our defect log, three of our five escaped or late-caught bugs this sprint sat right on the frontend-backend seam — optional field mismatches, callback ordering, and unmapped 403 errors. When sixty percent of bugs cluster in one seam, that's a structural gap, not bad luck.", zh: "看缺陷记录，本迭代五个逃逸或晚期发现的 bug 里有三个正好落在前后端接缝——可选字段不匹配、回调顺序错位、403 错误未映射。百分之六十的缺陷聚在同一个接缝，这是结构性缺口，不是运气差。" },
      { kind: "act", expect: "update", brief: "Contribute the cross-layer insight: the seam-defect cluster, the process gap (no machine contract check), and propose a contract-test gate you'll own.", timeLimitSec: 45, focus: ["缺陷聚类", "流程缺口", "门禁提议+认领"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "That seam cluster is hard to argue with, and I like the idea of automating contract checks. Fullstack, how do we objectively verify next sprint that this contract-test gate actually moved the needle, rather than turning into one more retro action that sits forgotten on a wish list?", zh: "这个接缝聚类无可辩驳，我也赞成把契约校验自动化。全栈，下个迭代我们怎么客观验证这个契约测试门禁真起作用了，而不是沦为又一条躺在愿望清单里无人问津的复盘行动？" },
      { kind: "act", expect: "answer", brief: "Propose a verification metric (seam-defect count) checked at the next retro.", timeLimitSec: 30, focus: ["验证指标", "下次复查"] },
      { kind: "say", role: "pm", move: "close", en: "That's the exact rigor we want. Fullstack owns landing the CI contract-test gate by next Wednesday, and we're adding seam-defect count right to the top of next sprint's retro dashboard so we verify impact with data rather than hope. Thanks everyone.", zh: "这就是我们要的严谨度。全栈负责下周三前把 CI 契约测试门禁落地，我们会把接缝缺陷数直接置顶到下迭代复盘看板，用数据而不是许愿来验证效果。谢谢大家。" },
    ],
  }},
  "retro-frontend": { version: "v7", task: {
    kind: "meeting", title: "总结会 · 前端视角", setting: "迭代总结会，PM 主持，blameless。你是前端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "design", label: "设计师", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Sprint retro time. Blameless as always — we're debugging our workflow, not people. We hit our sprint demo, which is great, but our rework hours spiked noticeably in week two. Let's trace the facts together and leave with one or two high-leverage process tweaks. Design, kick us off.", zh: "迭代总结会开始。一如既往对事不对人——我们在调试流程，不是挑人毛病。冲刺 demo 顺利完成了这很棒，但第二周返工工时明显飙升。我们一起看事实，带走一两个高杠杆流程改进。设计你先来。" },
      { kind: "say", role: "design", move: "update", en: "Looking honestly at the timeline, typography and spacing tokens changed twice after handoff this sprint following stakeholder reviews, and I know that forced frontend to rework finished components twice. I really want a smoother process so design iterations don't blindsided engineering.", zh: "诚实看时间线，本迭代交接后跟着干系人评审，字体和间距 token 改了两次，我知道这导致前端把写好的组件返工了两遍。我真想找个更顺的流程，别让设计迭代突袭工程。" },
      { kind: "act", expect: "update", brief: "Contribute: quantify the rework, name the process gap (no design-freeze point), propose a token freeze plus early alignment, and own it.", timeLimitSec: 45, focus: ["返工量化", "流程缺口", "冻结+对齐提议"] },
      { kind: "say", role: "design", move: "question", to: "learner", en: "I really appreciate how constructively you framed that — not blaming design at all. My one worry is that a strict token freeze sounds rigid: what happens if usability testing genuinely uncovers a critical contrast or spacing flaw late in the sprint?", zh: "我很感谢你这么有建设性地讲这件事，完全没有甩锅给设计。我唯一担心的是严格冻结听起来太死板：万一冲刺后期可用性测试真发现一个关键对比度或间距硬伤怎么办？" },
      { kind: "act", expect: "answer", brief: "Propose a change-control path with impact assessment, not a hard ban.", timeLimitSec: 30, focus: ["变更通道", "影响评估"] },
      { kind: "say", role: "pm", move: "close", en: "Love that balance — a milestone token freeze paired with a lightweight change-control path that weighs impact explicitly instead of banning late fixes. Frontend owns drafting the checklist with Design by Tuesday, and we'll track rework hours at the next retro. Thanks all.", zh: "这个平衡太棒了——里程碑 token 冻结配上显式评估影响的轻量变更通道，既稳交付又不封死必要修复。前端和设计周二前合写检查项，下次总结会我们复查返工工时。谢谢大家。" },
    ],
  }},
  "retro-backend": { version: "v7", task: {
    kind: "meeting", title: "总结会 · 后端视角", setting: "迭代总结会，PM 主持，blameless。你是后端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Welcome to our sprint retro. Blameless ground rule — fix the process, not individuals. Both of our release slips this sprint happened in the final twenty-four hours before launch, which burned everyone's energy. Let's uncover the system pattern behind them. DevOps, what did the release logs show?", zh: "欢迎参加迭代总结会。老规矩对事不对人——修流程，不怪人。本迭代两次发布顺延都卡在上线前最后二十四小时，消耗了大家很大精力。我们挖一下背后的系统规律。DevOps，发布日志反映出什么？" },
      { kind: "say", role: "devops", move: "update", en: "Both slips traced directly to database migration surprises in production — a table-lock timeout on the first deploy, and a missing composite index during backfill on the second. Two different symptoms, exact same root cause: neither migration was rehearsed against production-scale data before release night.", zh: "两次顺延都直接源于生产数据库迁移意外——第一次是锁表超时，第二次是回填漏建联合索引。症状不同，根因一模一样：两次迁移上线前都没在类生产数据规模上演练过。" },
      { kind: "act", expect: "update", brief: "Contribute: the process gap (no migration checklist, no rehearsal), propose a checklist plus staging rehearsal, and own the draft.", timeLimitSec: 45, focus: ["流程缺口", "清单+演练", "认领起草"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "That pattern is undeniable. Backend, just playing devil's advocate for the team's bandwidth — why spend half a day rehearsing every migration in staging if DBA already reviewed the SQL script and it looks clean? Convince me the extra step pays for itself.", zh: "这个规律确实没得说。后端，我替团队带宽唱一下反调——如果 DBA 已经审过 SQL 脚本看着没问题，为什么每次迁移还要花半天在 staging 演练？说服我这步额外投入真值回票价。" },
      { kind: "act", expect: "answer", brief: "Explain lock/backfill behavior only shows at real data volume; rehearsal converts prod surprises to staging findings.", timeLimitSec: 30, focus: ["真实数据量才暴露", "意外前移"] },
      { kind: "say", role: "pm", move: "close", en: "Spot on — converting release-night surprises into predictable staging findings saves ten times the rehearsal cost. Backend owns drafting the migration checklist and rehearsal gate by Wednesday, and our verification metric next sprint is zero migration-driven release slips. Thanks all.", zh: "一针见血——把上线夜的惊吓前移成 staging 里可预期的发现，省下的代价是演练成本的十倍。后端周三前起草迁移清单和演练门禁，下迭代验证指标就是迁移导致的发布顺延归零。谢谢大家。" },
    ],
  }},
  "retro-qa": { version: "v7", task: {
    kind: "meeting", title: "总结会 · 质量视角", setting: "迭代总结会，PM 主持，blameless。你是测试。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "devops", label: "DevOps 工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Sprint retro — strictly blameless as always. We're here to strengthen our safety nets, not judge anyone. The biggest signal from this sprint was the escaped duplicate-charge defect that reached production despite green staging tests. Let's unpack what allowed it through. Backend, start us off.", zh: "迭代总结会——一如既往严格对事不对人。我们来加固安全网，不评判个人。本迭代最大信号就是 staging 测试全绿却仍然逃逸到生产的重复扣款缺陷。我们拆解下它为什么漏网。后端先讲。" },
      { kind: "say", role: "backend", move: "update", en: "When we analyzed the production trace, that retry race only triggers under real concurrency and production-scale table sizes. Staging only had two hundred synthetic rows and no latency injection, so the test environment literally couldn't surface it — that's a setup gap, not a QA miss.", zh: "分析生产 trace 后发现，那个重试竞态只会在真实并发和生产级表数据量下触发。staging 里只有两百条假数据且没有延迟注入，测试环境客观上根本跑不出来——这是环境配置缺口，不是测试漏测。" },
      { kind: "act", expect: "update", brief: "Contribute honestly: why tests missed it (process gaps, not people), propose a case-review checklist item, and own the replay fixtures.", timeLimitSec: 45, focus: ["诚实归因流程", "检查项提议", "fixture 认领"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Agreed one hundred percent — blaming people for a thin staging environment fixes nothing. QA, concretely what do you need in staging so our regression suite actually catches concurrency and retry races before they ever reach production again?", zh: "百分之百赞同——为一个单薄的 staging 环境怪人什么都解决不了。QA，具体来说你们在 staging 需要什么条件，才能让回归套件下次真把并发和重试竞态拦在生产门外？" },
      { kind: "act", expect: "answer", brief: "Propose production-like data volume plus failure injection in regression.", timeLimitSec: 30, focus: ["类生产数据量", "失败注入"] },
      { kind: "say", role: "pm", move: "close", en: "Great ownership across roles. QA owns adding concurrency-race checks to the case-review checklist plus building the replay fixtures, DevOps partners on production-scale staging data and failure injection, and we'll verify both actions at next sprint's retro. Thanks everyone.", zh: "各角色担责都非常到位。QA 负责把并发竞态检查项加进用例评审清单并建好重放 fixture，DevOps 配合落地类生产规模 staging 数据和失败注入，下迭代复盘我们逐项验证。谢谢大家。" },
    ],
  }},
  "retro-devops": { version: "v7", task: {
    kind: "meeting", title: "总结会 · 平台视角", setting: "迭代总结会，PM 主持，blameless。你是 DevOps。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Sprint retro — blameless ground rule, process over people. Our delivery telemetry flagged six failed deployments this sprint, which ate up half a day of team focus. Rather than treating them as random hiccups, let's look at the failure breakdown and build a real guard. Backend, what did you see?", zh: "迭代总结会——对事不对人，流程优先于人。交付度量显示本迭代出现了六次部署失败，耗掉团队半天专注力。别把它们当随机小插曲，我们看下失败构成并建起真正护栏。后端你那边看到什么？" },
      { kind: "say", role: "backend", move: "update", en: "Of those six failures, four were environment config drift between staging and prod, and two were unpinned base-image pulls, with average recovery taking forty painful minutes. All four drift incidents felt completely preventable if CI diffed config before deploy.", zh: "那六次失败里，四次是 staging 和生产的环境配置漂移，两次是未锁版本的基础镜像拉取，平均恢复耗时整整四十分钟。我觉得那四次配置漂移只要 CI 部署前跑个 diff 就能彻底防住。" },
      { kind: "act", expect: "update", brief: "Contribute: the process gaps (no config-diff gate, undrilled rollback), propose a gate plus monthly drill with a five-minute target, and own both.", timeLimitSec: 45, focus: ["流程缺口", "门禁+演练", "目标≤5分钟"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Both proposals make tons of sense. DevOps, one tough question — lots of teams write 'five-minute rollback' on a retro slide and never test it again. How do we prove that five-minute recovery target is real and stays real every month?", zh: "两个提议都很有道理。DevOps，问个犀利的问题——很多团队在复盘 PPT 上写着「五分钟回滚」，之后再也没测过。我们怎么证明这个五分钟恢复目标是真的，而且每个月都依然有效？" },
      { kind: "act", expect: "answer", brief: "Commit to timed drills logged and reviewed by failure count and recovery time.", timeLimitSec: 30, focus: ["计时演练留痕", "指标复查"] },
      { kind: "say", role: "pm", move: "close", en: "That's measurable, not aspirational. DevOps owns shipping the CI config-diff gate next week plus logging monthly timed rollback drills, and we'll review both deploy-failure count and mean recovery time right here next retro. Thanks everyone.", zh: "这才是可度量的改进，不是空头口号。DevOps 下周落地 CI 配置 diff 门禁并留痕每月计时回滚演练，下次复盘我们直接看部署失败次数和平均恢复时间。谢谢大家。" },
    ],
  }},
  "retro-project-manager": { version: "v7", task: {
    kind: "meeting", title: "总结会 · 主持闭环", setting: "迭代总结会，你主持。你是项目经理。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "product", label: "产品经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Retro time — thanks for organizing and pulling the sprint scorecard ahead of schedule, PM. We brought the raw defect and release numbers so the room can align on facts first, and then you can guide us into clustering themes and locking a crisp action list. QA and Backend have the headlines ready.", zh: "总结会开始——谢谢 PM 提前把迭代计分卡拉好。我们带了原始缺陷和发布数据，先让全场对齐事实，再由你引导聚类主题、收敛出干脆的行动清单。QA 和后端把核心数字都准备好了。" },
      { kind: "say", role: "qa", move: "update", en: "On quality, we logged three escaped defects this sprint — every single one traced back to code landing less than twenty-four hours before test entry, leaving zero time for boundary and concurrency checks. Late entry is clearly our common thread.", zh: "质量侧，本迭代记录了三个逃逸缺陷——每一个都追溯到代码在测试准入前不到二十四小时才合入，完全没留时间做边界和并发测试。测试准入过晚显然是共同线索。" },
      { kind: "say", role: "backend", move: "update", en: "And on release cadence, we had two slipped windows caused by unrehearsed database migrations hitting lock timeouts on release night. So late test entry and migration readiness account for almost all of our sprint pain.", zh: "发布节奏上，我们有两次窗口顺延是因为未演练的数据库迁移在上线夜撞到锁表超时。所以准入偏晚和迁移就绪度几乎占了本迭代全部痛点。" },
      { kind: "act", expect: "update", brief: "Facilitate: set the blameless rule, cluster the data, and drive the group to at most two owned actions with due dates.", timeLimitSec: 45, focus: ["blameless 规则", "聚类数据", "≤2 行动带 owner"] },
      { kind: "say", role: "product", move: "question", to: "learner", en: "Those two themes are super sharp, though we still have at least six other annoyances sticky-noted on the retro board right now. Why cap ourselves strictly at two owned actions instead of tracking the whole list so nothing feels ignored?", zh: "这两个主题抓得非常准，不过复盘白板上现在还贴着至少六个其他烦心事。为什么我们要严格限制只留两个有 owner 的行动项，而不是把整张清单都跟踪起来，免得大家觉得被忽略？" },
      { kind: "act", expect: "answer", brief: "Explain a short owned list gets done and checked; a long wish list diffuses responsibility.", timeLimitSec: 30, focus: ["少而闭环", "长清单稀释责任"] },
      { kind: "say", role: "qa", move: "close", en: "Fair point — two owned actions actually get finished while a ten-item board becomes wallpaper. So we leave with earlier code-freeze for test entry and mandatory staging migration rehearsal, each with a named owner and due date we inspect next retro. Thanks all.", zh: "说得对——两个有 owner 的行动真能落地，十条清单只会变成墙纸。我们带着「提前代码冻结保测试准入」和「强制 staging 迁移演练」两项离开，各有明确 owner 和到期日，下次总结会验收。谢谢大家。" },
    ],
  }},
  "retro-product-manager": { version: "v7", task: {
    kind: "meeting", title: "总结会 · 产品视角", setting: "迭代总结会，PM 主持，blameless。你是产品经理。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Sprint retro — blameless ground rule, we're fixing the intake system rather than pointing fingers. One big pattern in the sprint metrics was three mid-sprint scope additions that knocked two committed stories out of the release. Backend, walk us through what those changes cost engineering.", zh: "迭代总结会——对事不对人，我们修需求准入机制而不是指责谁。本迭代数据里一个很显眼的规律是中途加了三次范围，把两个已承诺的故事挤出了发布。后端讲讲这些变更对工程的真实代价。" },
      { kind: "say", role: "backend", move: "update", en: "We spent roughly two full engineer-days reworking API payloads and tests because those three requests arrived verbally in Slack without an explicit trade-off discussion. Nobody meant harm, we just don't have a clear intake bar once a sprint locks.", zh: "那三个需求都是在 Slack 里口头进来的，没有显式的取舍讨论，导致我们花了大概整整两个工程师日返工 API 载荷和单测。大家初衷都是好的，只是冲刺锁定后缺少清晰的变更准入门槛。" },
      { kind: "act", expect: "update", brief: "Contribute starting with your own share: the process gap (verbal changes, no trade-off), propose change control with options/costs/revisit dates, and own the draft.", timeLimitSec: 45, focus: ["先认自己的份额", "变更控制提议", "认领起草"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Honestly that's on me too — I said yes to two of those Slack tweaks without looping PM in. Product, my one concern is agility: when an enterprise customer hits a genuinely urgent blocker mid-sprint, won't formal change control slow us down too much?", zh: "老实说我也有份——我在 Slack 里直接答应了其中两个小改，没拉 PM 对齐。产品，我唯一担心的是敏捷度：万一冲刺中途大客户真撞上紧急阻塞，正式变更控制会不会把我们拖太慢？" },
      { kind: "act", expect: "answer", brief: "Propose a fast-path for urgent changes that still logs the trade-off.", timeLimitSec: 30, focus: ["紧急快速通道", "仍记录取舍"] },
      { kind: "say", role: "pm", move: "close", en: "Really constructive retro — thank you for owning your share up front, Product. So we're adopting a lightweight mid-sprint change template with explicit trade-off costs plus an urgent fast-path that still logs what gets displaced, owned by Product for next week's kickoff. Thanks everyone.", zh: "非常有建设性的复盘——谢谢产品主动先认自己的份额。我们采用带明确取舍代价的轻量冲刺变更模板，再配一条仍需记录挤占项的紧急快速通道，由产品在下周动员会前起草落地。谢谢各位。" },
    ],
  }},
  // ---- requirement-clarify (需求评审) ----
  "requirement-clarify-fullstack": { version: "v7", task: {
    kind: "meeting", title: "需求评审 · 全栈", setting: "需求评审会，产品讲需求，工程澄清。你是全栈。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Alright everyone, backlog refinement. The top story for next sprint just says 'support export reports' from two enterprise accounts, which is way too open-ended to size right now. Let's ask sharp clarifying questions and lock down the MVP boundaries before anyone throws out a story-point estimate.", zh: "好，需求评审会开始。下个冲刺排在最前面的故事只写了来自两家企业客户的「支持导出报表」，现在太宽泛了根本没法估点。大家先提犀利的澄清问题，把 MVP 边界锁死再估点，免得猜错返工。" },
      { kind: "say", role: "qa", move: "question", to: "product", en: "Product, before we even touch estimates, which exact file formats are in scope, what data rows are included, and how do role permissions apply? 'Export reports' is far too ambiguous for me to write deterministic test cases against — I need clear boundaries.", zh: "产品，估点前先明确一下：具体支持哪些文件格式、包含哪些数据行、角色权限怎么生效？「导出报表」对我来说太模糊了，没法对着写确定性测试用例——我需要清晰边界。" },
      { kind: "say", role: "product", move: "answer", to: "qa", en: "Totally fair pushback — I intentionally brought this early before locking formats so engineering and QA can weigh cost versus value with me. Let's put concrete options on the table and decide the right MVP cut together rather than me guessing in isolation.", zh: "提得非常对——我刻意在锁格式之前提前拿出来，就是想跟工程和 QA 一起权衡成本与价值。我们把具体选项摊开，一起定最合理的 MVP 切分，别让我闭门猜。" },
      { kind: "act", expect: "ask", to: "product", brief: "Ask closed questions that unblock estimation: format, scope, permissions, volume — and propose an MVP split.", timeLimitSec: 45, focus: ["闭合式问题", "MVP 拆分提议"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "That framing makes the decision super easy — let's lock CSV of the currently filtered view as v1, enforce existing department-role permissions strictly, and cap synchronous exports at ten thousand rows. Full multi-format templates can wait until we see real usage.", zh: "你这么拆选项拍板就容易多了——v1 就锁定为当前筛选视图的 CSV 导出、严格沿用现有部门角色权限、同步导出上限一万行。多格式完整模板等看到真实采用率再做。" },
      { kind: "act", expect: "answer", brief: "Confirm the MVP scope and flag the cross-layer seam (export job vs UI state) to log.", timeLimitSec: 30, focus: ["确认 MVP", "跨层接缝登记"] },
      { kind: "say", role: "product", move: "close", en: "Awesome — scope is crystal clear: current-filter CSV, department permissions, ten-thousand-row cap, and the async job-to-UI state seam logged up front. I'll rewrite the story with testable acceptance criteria before sprint planning. Thanks everyone.", zh: "太棒了——范围非常清晰：当前筛选 CSV、部门权限、一万行上限，并且把异步任务到 UI 状态的接缝提前记下来。冲刺计划会前我按可测验收标准重写故事。谢谢大家。" },
    ],
  }},
  "requirement-clarify-frontend": { version: "v7", task: {
    kind: "meeting", title: "需求评审 · 前端", setting: "需求评审会，产品讲需求。你是前端。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "design", label: "设计师", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Refinement time. Our next priority ticket simply reads 'make the analytics dashboard responsive' because field managers want to check numbers between client meetings. Before frontend estimates this, let's clarify what responsive actually requires on small screens so nobody is guessing during the build.", zh: "需求评审开始。下一张高优需求卡只写了「让分析看板支持响应式」，因为外勤经理希望在拜访客户间隙查数据。前端估点前，咱们先把小屏到底要做到什么程度讲清楚，别开发到一半靠猜。" },
      { kind: "say", role: "design", move: "update", en: "Just to be transparent up front — I have high-fidelity desktop mocks signed off, but mobile layout behavior is still completely open. Specifically, we haven't decided how the six-column revenue table or dense multi-series charts should adapt below tablet width.", zh: "提前同步透明信息——桌面端高保真稿已经签核了，但移动端布局行为目前还是完全开放的。具体来说，六列营收表格和密集多折线图在平板宽度以下怎么适配还没定。" },
      { kind: "act", expect: "ask", to: "product", brief: "Ask closed questions: smallest supported width, and how charts/tables degrade on small screens; propose a read-only mobile MVP.", timeLimitSec: 45, focus: ["断点闭合问题", "降级行为", "只读 MVP"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "Let's support down to 375 pixels, simplify charts to single-metric summary cards on phones, and collapse the six-column table into stacked cards. And yes, strictly read-only mobile for v1 — inline editing on a phone is a completely separate design problem.", zh: "我们支持到 375 像素，手机端图表简化成单指标摘要卡片，六列表格折叠为堆叠卡片。而且同意 v1 移动端严格只读——手机上行内编辑完全是另一个设计课题。" },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Frontend, once we lock those degraded mobile states and breakpoints, how am I supposed to verify every combination reliably? I need every data and network state specified and drivable in staging rather than guessing from a static mock.", zh: "前端，等这些移动端降级状态和断点锁死之后，我怎么可靠地验证每一种组合？我需要每个数据和网络态都有明确规格而且能在 staging 驱动，不能对着静态稿瞎猜。" },
      { kind: "act", expect: "answer", brief: "Propose a state matrix (data × network) and commit to injection hooks for testing.", timeLimitSec: 30, focus: ["状态矩阵", "测试钩子承诺"] },
      { kind: "say", role: "product", move: "close", en: "Great refinement — 375px minimum width, read-only mobile MVP with stacked cards, and a full data-by-network state matrix plus test hooks owned by frontend. I'll rewrite the acceptance criteria today so we can size cleanly tomorrow. Thanks all.", zh: "评审很到位——375px 最小宽度、带堆叠卡片的只读移动 MVP，加上前端认领的数据×网络状态矩阵与测试钩子。我今天重写验收标准，明天就能干脆估点。谢谢大家。" },
    ],
  }},
  "requirement-clarify-backend": { version: "v7", task: {
    kind: "meeting", title: "需求评审 · 后端", setting: "需求评审会，产品讲需求。你是后端。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Refinement session. The business ask at the top of our backlog is 'real-time sync across devices' for field reps switching between laptop and tablet. Before engineering jumps straight into picking WebSockets or event streams, let's pin down the exact product numbers that actually govern the architecture.", zh: "需求评审会。待办列表最上面业务方提的需求是让外勤在笔记本和平板间切换时支持「多端实时同步」。在工程直接跳去选 WebSocket 还是事件流之前，咱们先把真正决定架构的产品数字敲定。" },
      { kind: "say", role: "frontend", move: "update", en: "One major constraint from client analytics — roughly twenty percent of field sessions drop offline inside customer warehouses and reconnect minutes later. So two devices will definitely edit the same draft concurrently, and whatever sync design we pick has to handle conflicts explicitly.", zh: "客户端埋点有一个关键约束——大概百分之二十的外勤会话会在客户仓库里断网、几分钟后重连。所以两台设备肯定会并发编辑同一份草稿，无论选什么同步设计都必须显式处理冲突。" },
      { kind: "act", expect: "ask", to: "product", brief: "Ask the numbers that decide architecture: acceptable latency, conflict rule, peak devices — and propose a cheaper polling MVP if minutes is fine.", timeLimitSec: 45, focus: ["延迟/冲突/量级", "更省替代+条件"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "That cuts through the fog immediately — up to sixty seconds of sync lag is totally fine for v1, last-write-wins with a visible timestamp is acceptable, and peak concurrency is only around four hundred active devices. That shifts us away from heavy real-time infra completely.", zh: "这一下就把迷雾拨开了——v1 最多六十秒同步延迟完全可接受，带可见时间戳的最后写入优先也够用，峰值并发也就四百台左右活跃设备。这让我们完全不用上重型实时基建。" },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Backend, even with last-write-wins over polling, how do I test offline reconnect conflicts deterministically in CI? I can't rely on manually toggling Wi-Fi on two devices and hoping the timestamps collide.", zh: "后端，就算走轮询加最后写入优先，我在 CI 里怎么确定性地测试离线重连冲突？我总不能手动开关两台设备 Wi-Fi 碰运气等时间戳撞车吧。" },
      { kind: "act", expect: "answer", brief: "Propose a version-token scheme with testable conflict cases.", timeLimitSec: 30, focus: ["版本号方案", "可测冲突用例"] },
      { kind: "say", role: "product", move: "close", en: "Fantastic outcome — a sixty-second polling MVP backed by an explicit version token and deterministic conflict test cases. It costs a fraction of WebSockets and fits the real customer need cleanly. I'll update the spec today. Thanks everyone.", zh: "非常漂亮的结果——带显式版本号和确定性冲突测试用例的六十秒轮询 MVP，成本只是 WebSocket 的零头又精准满足真实客户需求。我今天更新规格书。谢谢各位。" },
    ],
  }},
  "requirement-clarify-qa": { version: "v7", task: {
    kind: "meeting", title: "需求评审 · 测试", setting: "需求评审会，产品讲需求。你是测试。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Refinement time. Our bulk-upload story currently says 'show a clear error when upload fails,' and I'll be the first to admit that line isn't testable yet. Let's work with QA right now to turn it into concrete acceptance criteria that engineering and QA can both verify unambiguously.", zh: "需求评审开始。批量上传故事里现在只写着「上传失败时给出清晰提示」，我先承认这句话现在根本不可测。咱们趁现在和 QA 一起把它拆成工程和测试都能无歧义验证的具体验收标准。" },
      { kind: "say", role: "backend", move: "update", en: "From the server side, an upload fails for at least four distinct reasons — dropped network connection, unsupported MIME format, payload over fifty megabytes, or duplicate row keys inside the CSV — and each one probably wants a different status code, copy, and retry behavior.", zh: "从服务端看，上传失败至少有四种完全不同的原因——网络断开、MIME 格式不支持、文件超过五十兆，或者 CSV 里行键重复——每一种大概率都需要不同的状态码、提示文案和重试策略。" },
      { kind: "act", expect: "ask", to: "product", brief: "Push the story to testable acceptance criteria: enumerate failure classes, expected behavior per class, retry and logging.", timeLimitSec: 45, focus: ["失败类别", "每类期望行为", "重试与日志"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "Let's put an explicit matrix right into the ticket: every one of those four failure classes gets exact user copy, a clear retryable versus non-retryable flag, and structured audit logging with a correlation ID so support and QA can verify every branch.", zh: "我们直接把显式矩阵写进工单：这四类失败每一类都配准确的用户文案、明确标出可重试还是不可重试，再加带关联 ID 的结构化审计日志，这样支持和 QA 每个分支都能验。" },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "QA, once we lock this failure-class acceptance matrix today, how do we keep it from quietly drifting during design tweaks and mid-sprint builds? I really don't want the error contract shifting underneath frontend two days before code freeze.", zh: "QA，今天把这套失败分类验收矩阵锁死之后，怎么防止它在设计微调和冲刺开发中悄悄漂移？我真不想代码冻结前两天错误契约在我脚下变了。" },
      { kind: "act", expect: "answer", brief: "Propose QA joins design reviews and criteria become the regression baseline.", timeLimitSec: 30, focus: ["QA 参与评审", "标准即回归基线"] },
      { kind: "say", role: "product", move: "close", en: "Solid refinement — testable acceptance criteria for every failure class, structured correlation logs, and QA joining design reviews so the locked matrix stays our single regression baseline. I'll update the story before planning. Thanks all.", zh: "非常扎实的评审——每类失败都有可测验收标准和结构化关联日志，QA 加入设计评审让锁定矩阵成为唯一回归基线。计划会前我更新故事卡。谢谢大家。" },
    ],
  }},
  "requirement-clarify-devops": { version: "v7", task: {
    kind: "meeting", title: "需求评审 · DevOps", setting: "需求评审会，产品讲需求。你是 DevOps。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Refinement session. Enterprise sales flagged an item in our roadmap saying 'deploy multi-region' for an upcoming European prospect. Before DevOps spins up duplicate clusters or commits massive cloud spend, let's pin down the exact reliability and compliance numbers driving that ask.", zh: "需求评审会。企业销售在路线图里提了一项「部署多区域」，面向一个即将签约的欧洲潜客。在 DevOps 直接拉双套集群、背上高昂云成本之前，咱们先把驱动这个需求的可靠性和合规数字摸清楚。" },
      { kind: "say", role: "backend", move: "update", en: "Good news from the application tier — our API workers are completely stateless, so running replicas in a second region is technically straightforward. The real cliff is database architecture: warm disaster recovery versus active-active writes is a ten-times jump in engineering complexity and cost.", zh: "应用层有个好消息——我们的 API worker 完全无状态，在第二个区域跑副本技术上很直接。真正的断崖在数据库架构：温备灾备和双活多写，工程复杂度和成本差了整整十倍。" },
      { kind: "act", expect: "ask", to: "product", brief: "Ask RTO/RPO and residency constraints to separate DR from active-active, and propose the cheaper drilled DR option.", timeLimitSec: 45, focus: ["RTO/RPO", "驻留约束", "灾备替代"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "Looking at their security questionnaire, up to four hours of downtime and fifteen minutes of data loss are explicitly acceptable, and EU data residency isn't required until next year. That clearly points to warm disaster recovery rather than active-active.", zh: "对照他们的安全问卷，最多四小时停机和十五分钟数据丢失明确在可接受范围内，而且欧盟数据驻留明年才要求。这明显指向温备灾备，而不是双活。" },
      { kind: "say", role: "pm", move: "question", to: "learner", en: "DevOps, warm disaster recovery saves us months and a huge cloud bill — love that. My one governance question is: how do we prove to enterprise customers and leadership that the failover actually works before a real outage hits?", zh: "DevOps，温备灾备帮我们省了好几个月工期和一大笔云账单——太棒了。我从治理角度问一句：怎么在真实宕机发生之前，就向企业客户和管理层证明这套故障切换真的有效？" },
      { kind: "act", expect: "answer", brief: "Commit to a quarterly restore drill with a measured recovery time.", timeLimitSec: 30, focus: ["季度恢复演练", "实测恢复时间"] },
      { kind: "say", role: "product", move: "close", en: "Great clarity — warm disaster recovery matching the four-hour RTO and fifteen-minute RPO, backed by a logged quarterly restore drill with real measured timings. Credible for enterprise security reviews and a fraction of active-active cost. Thanks everyone.", zh: "非常清晰——匹配四小时 RTO 和十五分钟 RPO 的温备灾备，加上带实测耗时留痕的季度恢复演练。过企业安全审查有底气，成本只是双活的零头。谢谢大家。" },
    ],
  }},
  "requirement-clarify-project-manager": { version: "v7", task: {
    kind: "meeting", title: "需求评审 · 项目经理", setting: "需求评审会，stakeholder 提「尽快」需求。你是项目经理。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "stakeholder", label: "业务方", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "stakeholder", move: "open", en: "Thanks for squeezing me into refinement. Sales really needs this custom billing export feature ASAP — I know your current sprint is already committed for next week's release, but our Q3 enterprise pipeline is on the line here. Can we just fit it in somehow?", zh: "谢谢抽空把我拉进需求评审。销售这边真的急需这个定制账单导出功能——我知道你们当前冲刺已经承诺了下周发布，但我们三季度企业单全压在这上面了。能不能想办法尽快塞进去？" },
      { kind: "say", role: "backend", move: "update", en: "Just giving everyone the straight engineering facts — if we jump this export ahead of our committed payments work, the main release slips by at least five working days because the same two engineers own both services. I'd rather state that cost honestly now than pretend it's free.", zh: "我先给各位报实情——如果把这个导出插队到已承诺的支付任务前面，主发布至少顺延五个工作日，因为两个服务是同一批两位工程师负责。我宁愿现在把代价讲透，别假装免费。" },
      { kind: "act", expect: "update", brief: "Convert 'ASAP' into explicit options with costs and dates (jump queue / minimal version / next sprint), and ask for a decision by a deadline.", timeLimitSec: 45, focus: ["显式选项带代价", "决定截止", "默认后果"] },
      { kind: "say", role: "stakeholder", move: "question", to: "learner", en: "Wait a second — why do we have to pick between the custom export and next week's release? Can't you borrow two engineers from the core platform team for a week so we hit both dates without dropping anything?", zh: "等一下——为什么非得在定制导出和下周发布之间二选一？不能从核心平台组临时借两位工程师顶一周，把两个日期全保住、什么都不砍吗？" },
      { kind: "act", expect: "answer", brief: "Explain the ramp-up cost honestly and re-present the trade-off without absorbing it silently.", timeLimitSec: 30, focus: ["加人成本诚实", "重呈取舍"] },
      { kind: "act", expect: "ask", to: "stakeholder", brief: "Ask the stakeholder what exact external event or prospect deadline is driving 'ASAP' so you can match the minimal option to their real date.", timeLimitSec: 30, focus: ["追问背后真实外部死线", "把 ASAP 转成硬日期"] },
      { kind: "say", role: "stakeholder", move: "answer", to: "learner", en: "Fair question — the prospect's security and finance review is two weeks from Tuesday, so honestly a manual CSV script next week plus the automated version next sprint actually covers their real evaluation milestone.", zh: "问到点子上了——客户的安全与财务评估是两周后的周二，所以老实说下周先给一版手动 CSV 脚本、下个冲刺再上自动化版本，其实完全接得住他们真正的评估节点。" },
      { kind: "say", role: "product", move: "close", en: "That single question unlocked the whole room. Options logged with exact dates and costs, stakeholder's real two-week deadline verified, decision due Friday noon with default path clear. That's healthy trade-off management, not silent pressure absorption. Thanks all.", zh: "这一个问题直接把全场盘活了。选项带准确日期和代价落纸，业务方真实的两周死线核实清楚，周五中午前拍板且默认路径明确。这才是健康的取舍管理，而不是默默扛压。谢谢大家。" },
    ],
  }},
  "requirement-clarify-product-manager": { version: "v7", task: {
    kind: "meeting", title: "需求评审 · 产品经理", setting: "需求评审会，你讲需求并与工程谈判范围。你是产品经理。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Product, we finished sizing the full custom report builder you shared yesterday, and it's easily an entire quarter of backend and frontend engineering. We genuinely can't fit that into Q1 alongside checkout reliability, so I'd love to negotiate a scope that actually ships cleanly.", zh: "产品，昨天你发来的完整自定义报表构建器我们估完点了，前后端加起来稳稳要一个季度工程量。Q1 还得保结算稳定性，实在装不下，所以我想跟你一起谈个真能稳稳交付的范围。" },
      { kind: "say", role: "qa", move: "update", en: "And from the QA side, whatever cut of the report feature we agree to build this sprint, I need crisp, testable acceptance criteria before kickoff — especially on row caps, permissions, and empty states — so execution planning isn't built on sand.", zh: "QA 这边补充一句，不管这轮冲刺定下报表功能的哪个切分，动员会前我都必须拿到清晰可测的验收标准——尤其是行数上限、权限和空状态——不然执行计划全建在沙子上。" },
      { kind: "act", expect: "update", brief: "Negotiate scope: present the user problem with evidence, offer options (full / read-only MVP / defer), and say no diplomatically with a revisit date.", timeLimitSec: 45, focus: ["问题带证据", "选项", "diplomatic 拒绝+revisit"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "A read-only MVP makes a ton of sense and fits inside two sprints. Before I commit engineering estimates, what is strictly in and strictly out of that MVP? I need a hard written boundary so we aren't sizing a moving target.", zh: "只读 MVP 非常有道理，两个冲刺就能装下。在工程正式承诺估点之前，这个 MVP 里到底什么严格在内、什么严格在外？我需要一条书面硬边界，不能对着移动靶估点。" },
      { kind: "act", expect: "answer", brief: "Define the MVP boundary crisply and commit to criteria QA can test.", timeLimitSec: 30, focus: ["MVP 硬边界", "可测标准"] },
      { kind: "act", expect: "ask", to: "qa", brief: "Ask QA which two edge cases in the read-only MVP carry the highest escape risk so you can spell them out explicitly in the revised PRD.", timeLimitSec: 30, focus: ["请 QA 提前指出高逃逸风险边界", "写入 PRD 验收标准"] },
      { kind: "say", role: "qa", move: "answer", to: "learner", en: "Definitely cross-department role leakage when a user belongs to two orgs, and timeout behavior when a filtered query exceeds ten thousand rows. Put explicit pass/fail rules for both in the PRD and we're golden.", zh: "最关键是两点：用户同属两个组织时的跨部门权限越界，以及筛选结果超过一万行时的超时行为。把这两条的明确通过/失败规则写进 PRD 就稳了。" },
      { kind: "say", role: "pm", move: "close", en: "Clean negotiation. Read-only MVP locked with a hard boundary, full report builder parked with a Q2 revisit date, and QA's two top edge cases baked straight into the PRD acceptance criteria. That's a scope everyone can commit to. Thanks all.", zh: "很漂亮的协商。只读 MVP 锁好硬边界，完整构建器带 Q2 再议日期搁置，QA 提的两大高风险边界直接写进 PRD 验收标准。这是所有人都能放心承诺的范围。谢谢大家。" },
    ],
  }},
  // ---- design-critique (设计评审) — backend already has one below ----
  "design-critique-frontend": { version: "v7", task: {
    kind: "meeting", title: "设计评审 · 前端可行性", setting: "结算页设计评审，设计师讲稿。你是前端。",
    roles: [{ key: "design", label: "设计师", voice: "Katerina" }, { key: "product", label: "产品经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "design", move: "open", en: "Thanks for joining the checkout redesign critique. Here's the clickable prototype taking first-time buyers from five steps down to three, including the new spring-physics summary drawer. Please be candid — I want to catch anything expensive to build or fragile on real devices before handoff.", zh: "谢谢大家参加结算页改版设计评审。这是把首次购买流程从五步缩成三步的可交互原型，包含新的弹簧动效摘要抽屉。请直说——我想在交接前就抓住所有实现成本高或真机上脆弱的地方。" },
      { kind: "say", role: "product", move: "update", en: "Just anchoring everyone on the north star as we critique — our primary goal is cutting first-time checkout drop-off by removing friction, so let's be careful not to add extra confirmation screens or heavy visual complexity back into the flow.", zh: "评审时帮大家锚定北极星——核心目标是通过减少摩擦降低首次结算流失，所以讨论替代方案时注意别又把多余确认页或沉重交互复杂度加回流程里。" },
      { kind: "act", expect: "update", brief: "Raise one concrete feasibility gap (which screen/state/device, what consequence) and propose a fallback, acknowledging what works.", timeLimitSec: 45, focus: ["具体缺口", "后果", "替代方案"] },
      { kind: "say", role: "design", move: "question", to: "learner", en: "That's a really fair catch on the spring drawer dropping frames on budget Android phones — I definitely didn't test on low-end hardware. What concrete fallback transition are you proposing so it still feels intentional and polished rather than janky or broken?", zh: "你指出弹簧抽屉在低端安卓机掉帧这点抓得很准——我确实没在低端真机上测过。你具体建议什么降级动效，才能让它依然显得有意设计、精致顺滑，而不是卡顿或坏掉的感觉？" },
      { kind: "act", expect: "answer", brief: "Propose a simpler fade below a breakpoint with profiling evidence, collaboratively.", timeLimitSec: 30, focus: ["断点降级", "证据", "协作语气"] },
      { kind: "act", expect: "ask", to: "design", brief: "Ask design how the sticky summary drawer behaves when the mobile soft keyboard opens on the card-input step so the pay button isn't obscured.", timeLimitSec: 30, focus: ["追问软键盘遮挡边界", "前置交互规格"] },
      { kind: "say", role: "design", move: "answer", to: "learner", en: "Ooh, good catch — I hadn't mocked the soft-keyboard viewport yet. Let's collapse the summary drawer to a single-line total bar whenever an input has focus on mobile so the primary pay button always stays visible above the keyboard.", zh: "哇，抓得太好了——我确实还没画软键盘弹起时的视口。移动端只要输入框聚焦，我们就把摘要抽屉收成单行总价栏，保证主支付按钮始终露在键盘上方。" },
      { kind: "say", role: "design", move: "close", en: "Super productive critique — I'll update the Figma handoff with the low-end opacity fallback, the collapsed keyboard-focus bar, and the empty-state specs before tomorrow's sprint kickoff. Thanks for catching both before engineering started coding.", zh: "非常高效的设计评审——明天冲刺动员会前我把低端机淡入降级、键盘聚焦收起栏和空状态规格全补进 Figma 交接稿。谢谢在写代码前把两处坑都抓住。" },
    ],
  }},
  "design-critique-fullstack": { version: "v7", task: {
    kind: "meeting", title: "设计评审 · 全栈接缝", setting: "下单流程端到端设计评审。你是全栈。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Welcome to our end-to-end design review for the order-to-payment-to-receipt flow. Instead of reviewing screens and APIs in silos like last quarter, I want the whole group staring closely at the handoffs and timing seams between layers before anyone writes code.", zh: "欢迎参加下单到支付到回执的端到端设计评审。这次别像上季度那样把页面和接口拆开各自审，我希望全组在写代码之前就紧盯各层之间的交接和时序接缝。" },
      { kind: "say", role: "backend", move: "update", en: "One architectural fact everyone needs to design around — our payment gateway callback is strictly asynchronous, so the checkout POST returns a 202 accepted immediately before funds settle. The frontend cannot assume payment confirmation comes back inside the initial HTTP response.", zh: "有个架构事实大家必须围绕它来设计——支付网关回调严格异步，所以结算 POST 会立刻返回 202 已受理，此时扣款还没落定。前端绝不能假设首轮 HTTP 响应里就带着支付成功结果。" },
      { kind: "act", expect: "update", brief: "Raise the cross-layer seam: async callback vs sync state machine, undefined failure paths, and propose defining the sequence plus a week-1 spike.", timeLimitSec: 45, focus: ["跨层接缝", "失败路径", "时序+spike"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Really glad you caught that seam now instead of in QA. When the payment webhook takes longer than fifteen seconds or never arrives at all, what exactly does the user see on screen? My state machine needs explicit pending and recovery states, not an infinite spinner.", zh: "真庆幸你现在就把这个接缝揪出来，而不是拖到测试阶段。万一支付 webhook 超过十五秒或者根本没回来，用户屏幕上到底看到什么？我的状态机需要显式定义的 pending 和恢复态，绝不能无限转圈。" },
      { kind: "act", expect: "answer", brief: "Define pending/failed states and name a reconciliation owner.", timeLimitSec: 30, focus: ["pending/failed 态", "兜底 owner"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend what polling interval and idempotency key header the order-status endpoint will support so duplicate clicks never double-charge.", timeLimitSec: 30, focus: ["追问轮询间隔与幂等键", "防重复扣款"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Frontend can poll the order-status endpoint every three seconds up to thirty seconds, and we'll require a client-generated UUID idempotency key on the submit header so retries or double clicks are guaranteed safe.", zh: "前端可以每三秒轮询一次订单状态接口、最多三十秒，而且我们在提交请求头强制要求客户端生成的 UUID 幂等键，确保重试或连点绝对安全。" },
      { kind: "say", role: "product", move: "close", en: "Awesome cross-layer alignment — the async seam, explicit pending and timeout states, three-second status polling with UUID idempotency, and a week-one reconciliation spike are all written into the design doc. Thanks everyone.", zh: "非常棒的跨层对齐——异步接缝、显式 pending 与超时状态、带 UUID 幂等键的三秒状态轮询，以及第一周对账 spike 全写进设计文档了。谢谢大家。" },
    ],
  }},
  "design-critique-qa": { version: "v7", task: {
    kind: "meeting", title: "设计评审 · 可测性", setting: "上传功能设计评审。你是测试。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Welcome to the bulk-upload design review. We've got the flow sketches and async job outline up on the board, and I specifically brought QA in at the design stage because I want us checking testability and observability before a single line of code is written.", zh: "欢迎参加批量上传设计评审。白板上已经画好交互流和异步任务草图，我特意在设计阶段就请 QA 进来，就是想在写第一行代码前把可测性和可观测性一起过一遍。" },
      { kind: "say", role: "backend", move: "update", en: "Right now our architecture sketch drops uploaded files into an async worker queue and sends an email when parsing finishes. We haven't designed a live job-status API yet, so once a file enters the queue there's no programmatic way to check its progress or failure reason.", zh: "目前架构草图是把上传文件丢进异步 worker 队列，解析完了发封邮件。我们还没设计实时任务状态查询 API，所以文件一进队列，外部程序就没法查进度或失败原因。" },
      { kind: "act", expect: "update", brief: "Raise testability gaps with the how-would-we-test framing: failure classes, queryable status, observable branches; ask for design-stage definitions.", timeLimitSec: 45, focus: ["我怎么测视角", "缺口具体", "设计阶段定义"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Fair push on observability — if I add a queryable job-status endpoint into the v1 design, what exact fields and terminal states do you need exposed, and how often will your automated tests poll it so we spec something genuinely useful?", zh: "可观测性这点推得对——如果我把可查询的任务状态端点加进 v1 设计，你具体需要暴露哪些字段和终态？自动化测试会以什么频率轮询？咱们把它定成真正好用的规格。" },
      { kind: "act", expect: "answer", brief: "Specify a status endpoint with states and propose it as a design requirement, not a retrofit.", timeLimitSec: 30, focus: ["状态端点规格", "设计要求非后补"] },
      { kind: "act", expect: "ask", to: "frontend", brief: "Ask frontend whether each distinct upload failure class will render a stable test attribute or error code so automated E2E tests aren't coupled to changing copy.", timeLimitSec: 30, focus: ["追问稳定错误码/测试标识", "避免文案耦合"] },
      { kind: "say", role: "frontend", move: "answer", to: "learner", en: "Love that idea — I'll expose the machine-readable error code on a data-error-code attribute right on the alert banner, so your Playwright tests stay green even when product tweaks the wording.", zh: "这个主意太好了——我直接把机器可读的错误码挂在提示条的 data-error-code 属性上，就算产品以后微调文案，你们的 Playwright 用例也照样稳定全绿。" },
      { kind: "say", role: "product", move: "close", en: "That's exactly why shifting QA left pays off — failure-class definitions, the queryable job-status endpoint, and stable error-code hooks are now part of the core design spec rather than painful post-build retrofits. Thanks all.", zh: "这就是测试左移的价值——失败分类定义、可查询任务状态端点和稳定的错误码钩子现在都进了核心设计规格，不用开发完再痛苦后补。谢谢大家。" },
    ],
  }},
  "design-critique-devops": { version: "v7", task: {
    kind: "meeting", title: "设计评审 · 运维面", setting: "导出 worker + 队列设计评审。你是 DevOps。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "product", label: "产品经理", voice: "Katerina" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Design review for our new asynchronous export worker and job queue. The functional flow is straightforward, so today I specifically want DevOps scrutinizing how this thing runs, fails, scales, and recovers in production — not just the happy path on my laptop.", zh: "新异步导出 worker 加任务队列的设计评审。功能链路本身很直接，所以今天我特别希望 DevOps 帮我们严审这套东西在生产上怎么跑、怎么挂、怎么扩、怎么恢复——不只是我本机上的主路径。" },
      { kind: "say", role: "product", move: "update", en: "From the customer perspective, enterprise admins regularly export fifty-thousand-row audit logs and synchronous downloads kept timing out at thirty seconds. Moving to background jobs solves the UX pain, though I know it adds real operational surface we need to harden.", zh: "从客户视角看，企业管理员经常导出五万行审计日志，同步下载在三十秒处反复超时。改成后台任务解决了体验痛点，不过我也知道这引入了不少需要加固的运维面。" },
      { kind: "act", expect: "update", brief: "Raise operability gaps (run/fail/recover): dead-letter, config source, capacity isolation; propose platform fixes you'll own.", timeLimitSec: 45, focus: ["跑/挂/恢复", "平台方案", "自己认领"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "All three operability points are spot on — especially poison messages. When a malformed export job crashes the worker ten times in a row, where should it land, who gets paged, and how do we replay it safely once we patch the bug?", zh: "这三个运维点全打在要害上——尤其是毒消息。万一一条异常导出任务连续把 worker 搞崩十次，它应该落到哪里、告警发给谁、修完 bug 后又怎么安全重放？" },
      { kind: "act", expect: "answer", brief: "Specify the DLQ with alerting and replay, and commit to the integration.", timeLimitSec: 30, focus: ["死信+告警+重放", "集成承诺"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend what peak memory footprint one fifty-thousand-row export job consumes so you can size worker concurrency and autoscaling limits accurately.", timeLimitSec: 30, focus: ["追问单任务峰值内存", "精准设定并发与扩缩容上限"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Because we stream rows straight to object storage instead of buffering the full CSV in RAM, peak memory stays around 180 megabytes per job — so capping each 1-gigabyte pod at four concurrent jobs gives us comfortable headroom.", zh: "因为我们直接流式写入对象存储、不在内存里攒整份 CSV，单任务峰值内存稳在 180 兆左右——所以每个 1G 内存的 pod 限四个并发任务，余量非常充裕。" },
      { kind: "say", role: "pm", move: "close", en: "Strong operational review. Dead-letter queue with alerting and replay, single config source, capacity isolation sized to 180MB streaming jobs — all owned and written into the design before build starts. Thanks everyone.", zh: "非常扎实的运维评审。带告警和重放的死信队列、单一配置源、按 180MB 流式任务定容的并发隔离——全部有 owner 并在开写代码前落进设计稿。谢谢各位。" },
    ],
  }},
  "design-critique-product-manager": { version: "v7", task: {
    kind: "meeting", title: "设计评审 · 问题对照", setting: "导出功能设计评审。你是产品经理。",
    roles: [{ key: "design", label: "设计师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "design", move: "open", en: "Welcome to the export design critique. I expanded last week's concept to include custom brand themes and a multi-condition filter builder alongside department CSV export, since customers mentioned wanting prettier reports. Before we finalize mocks, let's check everything against our actual v1 problem.", zh: "欢迎参加导出功能设计评审。我在上周概念稿基础上又扩展了自定义品牌主题和多条件筛选构建器，因为客户提过想要更好看的报表。定稿前咱们对照真正的 v1 问题把一遍关。" },
      { kind: "say", role: "backend", move: "update", en: "Flagging engineering impact right away — adding arbitrary multi-condition filters requires a whole new dynamic query parser and extra database indexes, pushing backend effort from one sprint to three. I want to be sure that scope earns its place before we commit.", zh: "先立刻同步工程代价——加上任意多条件筛选需要整套新的动态查询解析器和额外数据库索引，会把后端工作量从一个冲刺拉长到三个。承诺之前我想确认这部分范围真值这个价。" },
      { kind: "act", expect: "update", brief: "Re-anchor on the user problem with evidence, name the off-problem scope, propose the smallest closed loop, and park the rest with a revisit date.", timeLimitSec: 45, focus: ["问题带证据", "砍无关项", "最小闭环+revisit"] },
      { kind: "say", role: "design", move: "question", to: "learner", en: "I hear the schedule pressure, and your evidence on renewal blockers makes sense — but two enterprise accounts explicitly asked for custom report themes during interviews. Won't cutting themes hurt customer satisfaction, and how do we explain that cleanly?", zh: "我听懂排期压力了，你拿续约阻塞证据也很有说服力——但访谈里确实有两家企业客户明确提过自定义报表主题。砍掉主题不会拉低满意度吗？我们怎么体面地回应他们？" },
      { kind: "act", expect: "answer", brief: "Explain themes don't solve the core problem and give a revisit date, respectfully.", timeLimitSec: 30, focus: ["不解决核心问题", "revisit 日期", "尊重设计"] },
      { kind: "act", expect: "ask", to: "design", brief: "Ask design whether any layout polish from the theme exploration (like cleaner default CSV headers or column ordering) can be kept cheaply inside the v1 MVP.", timeLimitSec: 30, focus: ["保留低成本设计精华", "维护协作士气"] },
      { kind: "say", role: "design", move: "answer", to: "learner", en: "Actually yes — keeping the cleaned-up default column names, human-readable timestamps, and a single summary header row takes zero extra backend work and already makes the CSV look dramatically cleaner for executives.", zh: "还真有——保留整理过的默认列名、易读时间戳和一行汇总表头几乎零额外后端成本，就能让 CSV 给高管看时清爽太多了。" },
      { kind: "say", role: "pm", move: "close", en: "Disciplined, respectful product leadership — v1 stays locked on the smallest closed loop that unblocks renewals, zero-cost CSV formatting wins stay in, and full themes plus filter builder are parked with a Q2 revisit date. Thanks all.", zh: "既克制又尊重设计的专业评审——v1 紧锁能解开续约卡点的最小闭环，零成本的 CSV 格式优化留下，完整主题和筛选构建器带 Q2 再议日期搁置。谢谢大家。" },
    ],
  }},
  // ---- test-case-review (用例评审) ----
  "test-case-review-qa": { version: "v7", task: {
    kind: "meeting", title: "用例评审 · QA 主持", setting: "支付模块用例评审，你主持。你是测试。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Thanks for setting up the payments test-case review, QA. Before we read through individual rows in the spreadsheet, walk us through your overall coverage rationale — which money paths and failure boundaries you prioritized, and where you see the biggest blind spots.", zh: "谢谢 QA 组织支付模块用例评审。在逐条翻表格之前，先带大家听一下你的整体覆盖逻辑——你重点保了哪些资金链路和失败边界，以及你觉得最大的盲区在哪？" },
      { kind: "say", role: "frontend", move: "update", en: "From the client side, the happy-path checkout clicks look straightforward to me — what keeps me up at night are the weird UI states during slow callbacks, like double-tapping submit, refreshing mid-payment, or losing network right after the gateway returns.", zh: "从客户端看，主路径结算点击挺直观的——真正让我睡不着的是慢回调期间那些刁钻的 UI 状态，比如连点提交、支付中途刷新页面，或者网关刚返回就断网。" },
      { kind: "act", expect: "update", brief: "Lead with coverage rationale (classes/boundaries/failure paths), risk ranking, and what you need from dev to make hard paths testable.", timeLimitSec: 45, focus: ["覆盖逻辑", "风险优先级", "可测性请求"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Sixty test cases is thorough, honestly impressive, but we only have three days in the staging window before Thursday's release cut. If time forces us to trim twenty cases, what strictly stays, what gets cut, and how do we make that cut deliberate rather than random?", zh: "六十条用例非常扎实，确实让人佩服，但周四发布截版前我们只有三天 staging 窗口。如果时间逼着我们砍掉二十条，哪些必须留、哪些可以裁，怎么保证是有意识地按风险裁剪而不是乱砍？" },
      { kind: "act", expect: "answer", brief: "Rank by risk: keep money-path and failure cases, trim low-risk duplicates, log what's dropped with an owner.", timeLimitSec: 30, focus: ["按风险裁剪", "记录被裁项+owner"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend which internal payment retry or reconciliation failure mode isn't visible from the API contract so you can add it before execution starts.", timeLimitSec: 30, focus: ["追问后端不可见内部失败路径", "补齐盲区"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Great question — our gateway can deliver the same webhook twice two hundred milliseconds apart during network retries. Add a duplicate-callback concurrency case and I'll expose a staging replay endpoint tomorrow morning so you can drive it deterministically.", zh: "问到关键了——网络重试时网关可能在两百毫秒内连续推两次同一条 webhook。把重复回调并发用例加进去，明早我在 staging 暴露一个重放端点让你确定性驱动。" },
      { kind: "say", role: "pm", move: "close", en: "Excellent review — coverage rationale is agreed, risk-based trimming rules are logged with owners, and backend's duplicate-webhook edge case plus replay endpoint are added to the plan before execution starts. That actually raised release confidence. Thanks everyone.", zh: "非常高质量的评审——覆盖逻辑达成一致，按风险裁剪规则带 owner 入档，后端补充的重复 webhook 边界和重放端点也在执行前进了计划。这实实在在拉高了发布信心。谢谢大家。" },
    ],
  }},
  "test-case-review-backend": { version: "v7", task: {
    kind: "meeting", title: "用例评审 · 后端补位", setting: "支付回调用例评审，QA 主持。你是后端。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Welcome to our payments callback test-case review. I've mapped thirty-two test cases from the PRD and OpenAPI spec covering happy payments, declined cards, and standard timeouts. Engineering — what internal failure modes can you see inside the service that black-box QA cases miss?", zh: "欢迎参加支付回调用例评审。我根据 PRD 和 OpenAPI 规格写了三十二条用例，覆盖正常支付、拒付卡和常规超时。工程同学——服务内部有哪些你们看得到、但黑盒 QA 用例看不见的失败路径？" },
      { kind: "say", role: "frontend", move: "update", en: "On the surface API layer, QA's suite looks super comprehensive — every documented HTTP status code and response shape I consume on checkout is already covered cleanly.", zh: "从表面 API 层看，QA 这套用例已经非常全面了——我结算页消费的所有文档化 HTTP 状态码和返回结构都覆盖得很整齐。" },
      { kind: "act", expect: "update", brief: "Add the internal failure paths QA can't see (partial success, idempotency collision) and commit to fixtures/replay hook with a date.", timeLimitSec: 45, focus: ["内部失败路径", "影响", "fixture 承诺带日期"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Adding partial success and idempotency collisions is huge — I'd never have spotted those from the spec alone. Practically speaking, how do I actually trigger a mid-write partial failure deterministically in staging without racing the network manually?", zh: "补上部分成功和幂等键冲突太关键了——光看规格我根本发现不了。落到执行上，我在 staging 里怎么确定性地触发写入中途部分失败，总不能手动跟网络赛跑吧？" },
      { kind: "act", expect: "answer", brief: "Commit to a callback-replay hook and seed fixtures by a date.", timeLimitSec: 30, focus: ["重放钩子", "种子 fixture+日期"] },
      { kind: "act", expect: "ask", to: "qa", brief: "Ask QA when they need the staging replay hook and seed fixtures merged so they fit cleanly into next week's regression schedule.", timeLimitSec: 30, focus: ["对齐交付时间窗口", "匹配测试排期"] },
      { kind: "say", role: "qa", move: "answer", to: "learner", en: "If you merge the replay hook and seed fixtures by Tuesday at noon, I'll automate both concurrency cases Tuesday afternoon and have them running green in CI before Thursday's release gate.", zh: "你周二中午前把重放钩子和种子 fixture 合进去，我周二下午就把两条并发用例做成自动化，周四发布门禁前就能在 CI 里稳定跑绿。" },
      { kind: "say", role: "qa", move: "close", en: "Awesome collaboration — both internal backend failure paths are added to the test matrix, and the callback-replay hook plus seed fixtures are committed for Tuesday noon. Now those nasty edge cases are drivable, not theoretical. Thanks all.", zh: "非常棒的协作——两条后端内部失败路径都补进了测试矩阵，回调重放钩子和种子 fixture 也承诺周二中午交付。现在这些刁钻边界真正可驱动了，不再是纸上谈兵。谢谢各位。" },
    ],
  }},
  "test-case-review-fullstack": { version: "v7", task: {
    kind: "meeting", title: "用例评审 · 全栈接缝", setting: "支付纵切用例评审。你是全栈。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Payments vertical-slice case review. Both frontend component cases and backend API contract tests are in good shape individually — today I want us focused strictly on the cross-layer seams, where combinations across browser timing and server webhooks fall between single-layer owners.", zh: "支付纵切用例评审。前端组件用例和后端 API 契约测试各自单独看都挺好——今天我们专门盯跨层接缝，也就是浏览器时序和服务端 webhook 组合在一起、没人单层兜底的灰色地带。" },
      { kind: "say", role: "backend", move: "update", en: "My server-side unit and integration tests verify webhook idempotency cleanly against the database, but I genuinely can't speak to what happens when the user navigates away or reloads the tab while polling is still in flight — that's where I need fullstack's lens.", zh: "我服务端的单测和集成测试已经把数据库侧的 webhook 幂等验得很干净，但用户在轮询还没结束时跳走或刷新标签页会怎样，我确实说不上来——这正需要全栈视角。" },
      { kind: "act", expect: "update", brief: "Add the cross-layer combinations (late/duplicate callback × UI state) as a seam matrix and own the integration fixtures.", timeLimitSec: 45, focus: ["跨层组合", "接缝矩阵", "fixture 认领"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "You highlighted 'late callback arriving after user navigates to order history' — that's definitely a real scenario on mobile connections. How do we reproduce that exact timing sequence deterministically inside CI without building a flaky test that races network latency?", zh: "你刚点出「用户跳去订单历史后延迟回调才到」——在弱网手机上这绝对会发生。我们在 CI 里怎么确定性地复现这个精准时序，又不会写出依赖网络竞态的 flaky 用例？" },
      { kind: "act", expect: "answer", brief: "Commit to a controlled clock and replay fixtures so each cell is drivable.", timeLimitSec: 30, focus: ["可控时钟", "重放 fixture"] },
      { kind: "act", expect: "ask", to: "qa", brief: "Ask QA which two cells of the seam matrix should block release as mandatory CI gates versus running nightly.", timeLimitSec: 30, focus: ["划分门禁优先级", "平衡 CI 耗时与风险"] },
      { kind: "say", role: "qa", move: "answer", to: "learner", en: "Make 'duplicate callback during pending spinner' and 'navigation before callback settlement' mandatory PR gates since both affect money state; the slower offline-reconnect matrix cells can run in our nightly staging suite.", zh: "把「转圈期间重复回调」和「回调落定前跳转页面」设为必过 PR 门禁，因为都涉及资金状态；更耗时的离线重连矩阵放进每晚 staging 套件跑就行。" },
      { kind: "say", role: "qa", move: "close", en: "Great review — the cross-layer seam matrix is added, controlled-clock replay fixtures are owned by fullstack, and the two money-state cells are promoted to mandatory PR gates. That closes our biggest cross-layer blind spot. Thanks everyone.", zh: "评审很扎实——跨层接缝矩阵补齐了，全栈认领可控时钟与重放 fixture，两条涉资核心组合升为必过 PR 门禁。我们最大的跨层盲区补上了。谢谢各位。" },
    ],
  }},
  "test-case-review-frontend": { version: "v7", task: {
    kind: "meeting", title: "用例评审 · 前端状态", setting: "结算页用例评审。你是前端。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "design", label: "设计师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Checkout test-case review. Functional happy paths and payment error codes are well represented in the draft suite — now I want frontend to audit our UI-state and accessibility coverage, especially loading, empty, error, offline, and keyboard navigation states.", zh: "结算页用例评审。草稿套件里功能主路径和支付错误码已经比较齐了——现在想请前端帮我们审计 UI 状态和无障碍覆盖，尤其是加载、空状态、报错、离线以及纯键盘导航状态。" },
      { kind: "say", role: "design", move: "update", en: "From design, the Figma handoff explicitly specifies visual layouts for loading skeletons, empty cart states, and inline validation banners, so we have clear visual references — what's missing is verifying that every one of those actually renders and stays accessible in code.", zh: "设计这边，Figma 交接稿已经明确定义了加载骨架屏、空购物车和行内校验提示条的视觉稿，参考很清楚——缺的是验证每一种状态在代码里真能渲染且满足无障碍。" },
      { kind: "act", expect: "update", brief: "Add the UI state matrix (loading/empty/error/offline) plus a11y checks, and own injection hooks and visual baselines.", timeLimitSec: 45, focus: ["UI 状态矩阵", "无障碍", "钩子+基线认领"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Love having the complete UI-state matrix and keyboard focus checks in scope. My practical blocker is execution: how do I reliably force the mid-submit offline state and slow-loading skeleton on demand inside headless CI without flaky network throttling hacks?", zh: "把完整 UI 状态矩阵和键盘焦点检查纳入范围太棒了。我执行上的实际卡点是：在无头 CI 里怎么按需稳定触发提交中途断网和慢加载骨架态，别靠不稳的网络限速土办法？" },
      { kind: "act", expect: "answer", brief: "Commit to state-injection hooks so each state is reproducible.", timeLimitSec: 30, focus: ["状态注入钩子", "可复现"] },
      { kind: "act", expect: "ask", to: "design", brief: "Ask design to confirm which viewport widths (mobile 375px and desktop 1280px) need locked visual regression baselines so snapshots don't create noisy diffs.", timeLimitSec: 30, focus: ["对齐视觉回归断点", "防止快照噪音"] },
      { kind: "say", role: "design", move: "answer", to: "learner", en: "Lock visual baselines strictly at 375px mobile and 1280px desktop — those two cover ninety-four percent of our checkout traffic and catch every responsive break without drowning PRs in redundant screenshot diffs.", zh: "视觉基线严格锁在 375px 移动端和 1280px 桌面端就够了——这两档覆盖百分之九十四的结算流量，所有响应式崩坏都能拦住，还不会用一堆冗余截图 diff 淹没 PR。" },
      { kind: "say", role: "qa", move: "close", en: "Super clean review — UI states and accessibility checks are in the suite, frontend owns deterministic state-injection hooks, and visual baselines are locked cleanly to 375px and 1280px. Now every state is genuinely testable. Thanks all.", zh: "非常干净的评审——UI 状态和无障碍检查进了套件，前端认领确定性状态注入钩子，视觉基线精准锁在 375px 和 1280px。现在每个状态都真可测了。谢谢大家。" },
    ],
  }},
  "test-case-review-devops": { version: "v7", task: {
    kind: "meeting", title: "用例评审 · 失败注入", setting: "流水线改造用例评审。你是 DevOps。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Pipeline upgrade test-case review. Our draft test plan already validates normal green builds and standard container deploys — today I want DevOps focused on failure-injection coverage: rollback mid-deploy, config drift, and poison messages actually exercised rather than assumed to work.", zh: "流水线改造用例评审。草稿计划已经覆盖正常绿灯构建和标准容器部署——今天我想请 DevOps 重点审失败注入覆盖：部署中途回滚、配置漂移和毒消息，必须真正驱动验证而不是靠假设。" },
      { kind: "say", role: "backend", move: "update", en: "The updated deployment script ran smoothly on two green staging builds this week, so the happy path is solid. My real worry is what happens the first time a bad env var or crashing migration hits halfway through a rollout.", zh: "新部署脚本这周在两次正常 staging 构建上跑得很顺，主路径没问题。我真正担心的是第一次遇到错误环境变量或迁移崩溃卡在滚动发布一半时会发生什么。" },
      { kind: "act", expect: "update", brief: "Add driven failure cases (mid-deploy rollback, config drift gate, poison-message DLQ) as drills, and own the staging harness.", timeLimitSec: 45, focus: ["失败注入用例", "演练化", "harness 认领"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Before we commit extra engineering time to automate these failure drills inside the pipeline test suite, help me understand the trade-off — why turn rollback and drift checks into automated test cases instead of keeping them as documented steps in our release runbook?", zh: "在投入额外工程时间把这些失败演练做成流水线自动化用例之前，帮我理一下取舍——为什么非要把回滚和漂移检查做成自动化测试用例，而不是留在发布 runbook 里当人工步骤？" },
      { kind: "act", expect: "answer", brief: "Explain a case is repeatable and gated on every change; a runbook step rots.", timeLimitSec: 30, focus: ["可重复可门禁", "runbook 会过期"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend to provide one intentionally bad synthetic migration fixture so the mid-deploy rollback drill tests real database failure behavior safely.", timeLimitSec: 30, focus: ["请求合成故障迁移 fixture", "让演练贴近真实故障"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Happy to — I'll check in a harmless staging-only failing migration fixture tomorrow that aborts cleanly on a sentinel flag, so your harness can verify automatic rollback end to end on every pipeline change.", zh: "乐意配合——我明天提交一个仅限 staging 的无害故障迁移 fixture，碰到哨兵标记就会干净中止，这样你的 harness 每次流水线改动都能端到端验证自动回滚。" },
      { kind: "say", role: "pm", move: "close", en: "Convincing case — automated failure-injection drills beat dusty runbooks every time. DevOps owns the staging harness, backend supplies the synthetic failure fixture tomorrow, and every pipeline change now proves rollback and drift protection automatically. Thanks everyone.", zh: "很有说服力——自动化失败注入演练完胜吃灰的 runbook。DevOps 负责 staging harness，后端明天给合成故障 fixture，以后每次流水线改动都会自动自证回滚和防漂移能力。谢谢各位。" },
    ],
  }},
  // ---- code-review (代码评审会) ----
  "code-review-frontend": { version: "v7", task: {
    kind: "meeting", title: "代码评审 · 前端", setting: "结算页 PR 评审会。你是前端作者。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "fullstack", label: "全栈工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "fullstack", move: "open", en: "Thanks everyone for hopping on this live code review for the checkout PR — it touches form validation, payment submission, and end-to-end tests, so talking through two blocking threads live will save ten rounds of async comments. QA and Backend both flagged high-signal items; QA, jump in first.", zh: "谢谢大家来开结算页 PR 同步评审——这个 PR 涉及表单校验、支付提交和端到端测试，把两条阻塞评论当面聊透能省十轮异步扯皮。QA 和后端都提了高信号问题，QA 先来。" },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "First off, the component split is super clean and easy to read. One blocker on the new Playwright tests though — three specs call a hard sleep of two thousand milliseconds after clicking pay. Under heavy CI load won't that turn flaky and erode team trust in the suite?", zh: "先赞一句，组件拆得很干净、读着很舒服。不过新加的 Playwright 用例有个 blocker——三条 spec 点完支付后直接硬写 sleep 两千毫秒。CI 高负载下这不就会变 flaky，慢慢把团队对测试套件的信任耗光吗？" },
      { kind: "act", expect: "answer", brief: "Acknowledge the flakiness risk, propose deterministic waits, and offer to pair on the fix.", timeLimitSec: 30, focus: ["承认风险", "确定性等待", "结对"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Also flagging one contract issue on line 142 — your hand-written TypeScript interface marks optional discount and tax fields as strictly required. When the payments API omits them on non-taxable orders, won't the checkout summary throw a runtime crash? That feels like a merge blocker, not a nit.", zh: "另外第 142 行有个契约问题——你手写的 TypeScript 接口把可选的折扣和税费字段标成了必填。遇到免税订单后端不返回这些字段时，结算摘要不就直接运行时崩了吗？我觉得这是合入 blocker，不是小瑕疵。" },
      { kind: "act", expect: "answer", brief: "Recognize the runtime risk and propose generating types from the schema.", timeLimitSec: 30, focus: ["运行时风险", "schema 生成类型"] },
      { kind: "act", expect: "ask", to: "fullstack", brief: "Ask the reviewer whether the minor variable-naming nits left in the PR can be deferred to a follow-up cleanup PR so this bug-fixed checkout change lands today.", timeLimitSec: 30, focus: ["区分 blocker 与 nit", "争取今日合入主改动"] },
      { kind: "say", role: "fullstack", move: "answer", to: "learner", en: "Totally — once you swap in deterministic waits and wire the schema-generated types, I'll approve immediately and we can track the naming nits in a separate tiny cleanup ticket.", zh: "完全可以——你把确定性等待和 schema 自动生成类型改完推上来，我立刻给 approve，命名小瑕疵单开个轻量清理卡就行。" },
      { kind: "say", role: "fullstack", move: "close", en: "Great review — zero defensiveness, both real blockers addressed structurally with deterministic waits and schema-generated types, and QA pairing scheduled for right after this call. Ping us once CI turns green for final approval. Thanks!", zh: "非常棒的评审——完全不防御，两个真 blocker 都用确定性等待和 schema 生成类型结构性解决，会后马上跟 QA 结对改完。CI 变绿叫我们给最终 approve。谢啦！" },
    ],
  }},
  "code-review-backend": { version: "v7", task: {
    kind: "meeting", title: "代码评审 · 后端", setting: "导出接口 PR 评审会。你是后端作者。",
    roles: [{ key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "devops", label: "DevOps 工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "frontend", move: "open", en: "Live PR walkthrough for the new export endpoint before we freeze the API contract Friday. The core query logic and tests look really tidy, backend, and we have two concrete blockers from client integration and production safety perspectives. Let me raise the contract one first.", zh: "周五冻结 API 契约前，我们对新导出接口 PR 做一次同步评审。后端核心查询逻辑和单测写得很利索，不过客户端联调和生产安全两边各有一个具体 blocker。我先提契约这边。" },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Right now your handler collapses both unauthorized department access and missing report IDs into a single generic 400 error payload. Without distinct status codes my UI can't show the right recovery action — can we split those cleanly before the contract freezes?", zh: "现在你的 handler 把无部门权限和报表 ID 不存在全都混成一个笼统的 400 返回了。没有独立状态码，我前端没法给用户展示正确的引导动作——契约冻结前能把它们拆干净吗？" },
      { kind: "act", expect: "answer", brief: "Acknowledge the gap and propose distinct 403/404 before freeze.", timeLimitSec: 30, focus: ["承认缺口", "403/404", "冻结前"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "And from a production reliability lens — this endpoint streams straight from the primary database with zero row cap. What stops an enterprise admin triggering a two-hundred-thousand-row export during peak traffic and exhausting worker memory? I'd treat an explicit cap and async path as a blocker.", zh: "再从生产可靠性看一眼——这个端点直接从主库拉数据，没有任何行数上限。万一企业管理员在流量高峰触发一次二十万行导出把 worker 内存打爆怎么办？我把明确上限和异步路径视为 blocker。" },
      { kind: "act", expect: "answer", brief: "Propose a row cap plus an async job path, and commit to it.", timeLimitSec: 30, focus: ["行数上限", "异步路径", "承诺"] },
      { kind: "act", expect: "ask", to: "qa", brief: "Ask QA whether adding integration tests for 403, 404, and the over-cap 202 async fallback covers everything they need to sign off on this PR.", timeLimitSec: 30, focus: ["确认测试验收闭环", "对齐合入条件"] },
      { kind: "say", role: "qa", move: "answer", to: "learner", en: "Yes — cover 403 forbidden, 404 not-found, and a boundary test at row-cap plus one routing to the async 202 response, and I'm completely happy to sign off once CI is green.", zh: "是的——补齐 403 无权限、404 不存在，再加上超过上限一行走 202 异步响应的边界测试，CI 跑绿我就完全放心签核。" },
      { kind: "say", role: "qa", move: "close", en: "Super productive review — distinct 403 and 404 error semantics, a hard synchronous row cap with async job handoff, and targeted boundary tests agreed before contract freeze. That turned a risky endpoint into a production-ready contract. Thanks!", zh: "非常高效的评审——冻结前把独立 403/404 错误语义、同步行数硬上限配异步任务路径，以及精准边界测试全部敲定。这把一个有隐患的接口直接升成了生产级契约。谢了！" },
    ],
  }},
  "code-review-fullstack": { version: "v7", task: {
    kind: "meeting", title: "代码评审 · 全栈", setting: "跨层 PR 评审会。你是全栈评审者。",
    roles: [{ key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "backend", label: "后端工程师", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "frontend", move: "open", en: "Thanks for jumping on this cross-layer PR review, fullstack. Backend added two nullable fields to the checkout response and I updated the summary panel to render them, plus renamed a few helper hooks. Give us your honest read on anything risky across the seam.", zh: "谢谢全栈来帮审这个跨层 PR。后端在结算返回里加了两个可空字段，我更新了前端摘要面板来渲染它们，还顺手改了几个辅助 hook 的命名。请你直说跨层接缝上有没有任何隐患。" },
      { kind: "say", role: "backend", move: "update", en: "From the server side, I verified the JSON change is strictly additive and backward compatible with older mobile clients, and all backend unit tests are green. So as long as the web client handles nulls cleanly, rollout should be painless.", zh: "服务端这边我确认过 JSON 改动严格增量且向后兼容旧版移动端，后端单测全绿。所以只要 Web 客户端把空值处理干净，上线应该很丝滑。" },
      { kind: "act", expect: "update", brief: "Separate blocker from nit: the FE/BE contract drift is a blocker (runtime consequence), propose generated types, leave naming as follow-up.", timeLimitSec: 45, focus: ["blocker/nit 分级", "运行时后果", "结构性修复"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Separating that runtime null-crash blocker from the naming nits is super helpful — thanks for not burying the real bug in style comments. On your generated-types suggestion though, who actually maintains the codegen script so it doesn't quietly rot next quarter?", zh: "把运行时空指针 blocker 和命名小瑕疵清楚分开太有帮助了——谢谢没把真 bug 淹没在代码风格评论里。不过关于自动生成类型，谁来维护生成脚本，才不至于下个季度悄悄烂掉？" },
      { kind: "act", expect: "answer", brief: "Offer to pair on the generator and make it a CI gate so drift fails at compile time.", timeLimitSec: 30, focus: ["结对维护", "CI 门禁"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend whether the OpenAPI spec file in the repo is already updated in this exact PR so the type generator can run against it immediately.", timeLimitSec: 30, focus: ["核实 OpenAPI 规格是否同步", "确认立即接入可行性"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Good catch — I updated the Zod schema in code, not the exported OpenAPI YAML yet. Give me twenty minutes to commit the regenerated YAML to this branch so you two can wire the typegen check straight in.", zh: "抓得好——我只改了代码里的 Zod schema，还没重新导出 OpenAPI YAML。给我二十分钟把最新 YAML 提交到这个分支，你们俩就能直接把类型生成检查接上。" },
      { kind: "say", role: "qa", move: "close", en: "Textbook cross-layer code review — runtime contract drift caught as a crisp blocker, naming nits kept non-blocking, OpenAPI YAML synced, and a CI typegen gate paired on so this class of bug fails at compile time forever. Thanks all.", zh: "教科书级的跨层代码评审——运行时契约漂移精准定为 blocker，命名小瑕疵不挡合入，OpenAPI YAML 补齐，加上结对落地的 CI 类型生成门禁，以后这类 bug 编译期就被挡住。谢谢大家。" },
    ],
  }},
  "code-review-qa": { version: "v7", task: {
    kind: "meeting", title: "代码评审 · 测试代码", setting: "PR 测试代码评审会。你是测试评审者。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }, { key: "fullstack", label: "全栈工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Thanks for reviewing the test suite on my payment-retry PR, QA. I added six integration tests covering retries and idempotency so we don't repeat last month's bug, and I want your candid feedback on whether they're genuinely reliable rather than just passing on paper.", zh: "谢谢 QA 帮审我支付重试 PR 的测试代码。我加了六条集成测试覆盖重试和幂等，防止重演上个月的事故，想听听你坦诚的评估——这些用例是真可靠，还是只停留在纸面通过？" },
      { kind: "say", role: "frontend", move: "update", en: "I pulled the branch locally and all six specs passed in about twelve seconds on my laptop, though local runs have zero CPU contention — I'd definitely want QA's eye on how they'll behave under noisy parallel CI workers.", zh: "我拉到本地跑了，六条用例在我笔记本上十二秒全过，不过本地完全没 CPU 竞争——并发嘈杂的 CI worker 上表现如何，确实要请 QA 把关。" },
      { kind: "act", expect: "update", brief: "Flag the sleep-based flakiness and the status-only weak assertion with consequences, propose deterministic waits and behavior assertions, offer to pair.", timeLimitSec: 45, focus: ["flaky 风险", "弱断言", "替代+结对"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Fair point on the weak HTTP-200-only assertion — I'll definitely add a ledger row-count check. Push back on one thing though: why treat the two-second sleep as a merge blocker instead of a style preference if it passes ninety-eight percent of the time?", zh: "只断言 HTTP 200 太弱这点我完全服气——我马上补上账本行数校验。但有一点我想探讨下：如果两秒 sleep 百分之九十八都能过，为什么非要把它定成合入 blocker 而不是风格偏好？" },
      { kind: "act", expect: "answer", brief: "Explain flaky tests erode trust in the whole suite, so real failures get ignored.", timeLimitSec: 30, focus: ["信任侵蚀", "真实失败被忽略"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask whether the retry worker already emits a completion event or metric you can await deterministically when you pair after this meeting.", timeLimitSec: 30, focus: ["确认可等待的确定性信号", "为结对改写铺路"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Yes — the retry queue exposes a drain promise in our test harness that I completely forgot about. If we pair for twenty minutes after this call, swapping the sleeps for await-drain will be super clean.", zh: "有的——测试 harness 里其实暴露了重试队列的 drain promise，我彻底忘了用。会后咱俩结对二十分钟，把 sleep 全换成 await drain 会非常清爽。" },
      { kind: "say", role: "fullstack", move: "close", en: "Awesome review — swapping sleeps for the queue drain promise and asserting real ledger state instead of HTTP 200 protects trust in the whole CI suite. Great collaborative pairing plan, thanks both of you.", zh: "超赞的评审——把 sleep 换成队列 drain promise，再把弱 200 断言换成真实账本状态校验，护住了整个 CI 套件的可信度。结对改写安排得很好，谢谢两位。" },
    ],
  }},
  "code-review-devops": { version: "v7", task: {
    kind: "meeting", title: "代码评审 · IaC", setting: "IaC / 流水线 PR 评审会。你是 DevOps 评审者。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Thanks for jumping on this IaC and pipeline PR review for the new export worker, DevOps. I followed an older Terraform module to get the staging queue deployed quickly, and I'd really appreciate a thorough production-readiness review before we promote anything.", zh: "谢谢 DevOps 来审新导出 worker 的 IaC 和流水线 PR。为了尽快把 staging 队列拉起来我照着旧 Terraform 模块改的，往生产推之前很需要你从生产就绪度严审一遍。" },
      { kind: "say", role: "qa", move: "update", en: "From QA's perspective, the worker container spins up and drains export jobs cleanly in staging — however I noticed a few environment variables and image tags that made me nervous for production security and rollback.", zh: "从 QA 角度看，worker 容器在 staging 里拉起来消费导出任务很顺畅——不过我扫到几个环境变量和镜像标签，放到生产安全和回滚上看挺让人捏把汗的。" },
      { kind: "act", expect: "update", brief: "Flag the plaintext secret as a hard blocker, the unpinned image and missing rollback with consequences, and propose pipeline gates you'll own.", timeLimitSec: 45, focus: ["密钥 blocker", "钉版+回滚", "门禁认领"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Yikes — totally fair catching that plaintext API token and unpinned latest tag, I'll strip and rotate that secret right now. About adding automated IaC and secret-scanning gates to every PR though — won't those slow down every developer's merge cycle?", zh: "哎呀——抓出明文 API 密钥和未锁版本的 latest 标签太应该了，我马上删掉并轮换密钥。不过关于给每个 PR 都加自动化 IaC 和密钥扫描门禁——这不会把每个开发者的合入节奏拖慢吗？" },
      { kind: "act", expect: "answer", brief: "Explain gates catch this class automatically and cheaply versus reviewer eyes, and commit to fast checks.", timeLimitSec: 30, focus: ["自动防类", "快速检查承诺"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask whether that plaintext token in the branch was ever used in staging or production so you know immediately whether security rotation is required today.", timeLimitSec: 30, focus: ["核实泄露凭证范围", "触发即时轮换判断"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Good thing you asked — it's an active staging storage token, not prod, and I'll revoke it and wire Secrets Manager reference injection within the next thirty minutes.", zh: "幸亏你问了——它是生效中的 staging 存储令牌、不是生产密钥，我三十分钟内立刻吊销并改成 Secrets Manager 引用注入。" },
      { kind: "say", role: "pm", move: "close", en: "Huge save before merge. Staging token revoked and moved to Secrets Manager, container digest pinned, rollback hook added, and fast automated secret-and-tag CI gates owned by DevOps so human reviewers never have to catch this manually again. Thanks everyone.", zh: "合入前救了大急。staging 令牌立刻吊销并切到 Secrets Manager，容器镜像钉死 digest，回滚补齐，再加上 DevOps 认领的快速自动密钥与标签门禁，以后再也不用靠人眼兜底。谢谢大家。" },
    ],
  }},
  // ---- triage (Triage / 报 Bug 会) ----
  "triage-qa": { version: "v7", task: {
    kind: "meeting", title: "Triage · QA 主持", setting: "Bug triage 会，你主持。你是测试。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }, { key: "product", label: "产品经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Daily bug triage — thanks for driving the board, QA. We've got six new incoming tickets from support since yesterday afternoon. Let's classify them cleanly by real user impact and route each one with concrete evidence instead of bouncing vague tickets back and forth.", zh: "每日 bug triage——谢谢 QA 主持看板。昨天下午以来客服又转进来六张新工单。我们按真实用户影响干脆分类、带确凿证据路由，别把模糊工单来回踢皮球。" },
      { kind: "say", role: "frontend", move: "update", en: "Top of the queue is an escalated ticket simply saying 'checkout button is completely dead' with zero reproduction steps — no browser version, no device model, no account ID, not even a timestamp. As written, engineering has nothing actionable to debug.", zh: "排在最前面是一张升级上来的工单，只写了「结算按钮彻底点不动」，零复现步骤——没浏览器版本、没设备型号、没账号 ID，连时间戳都没有。按现在这样工程根本无从下手。" },
      { kind: "act", expect: "update", brief: "Triage the report: classify functional vs cosmetic, ask for repro evidence constructively, and route with a severity rationale.", timeLimitSec: 45, focus: ["功能/视觉分类", "补证据请求", "定级路由"] },
      { kind: "say", role: "product", move: "question", to: "learner", en: "Heads-up on business context — that ticket came from one of our top ten enterprise accounts right before their quarterly renewal. Does a high-value customer report automatically bump this to sev-one even while we still have zero reproduction steps?", zh: "同步一下业务背景——这张单是我们前十大企业客户之一在季度续约前报的。就算现在还零复现步骤，大客户报障要不要自动把它提级到 sev-1？" },
      { kind: "act", expect: "answer", brief: "Balance customer impact with evidence: prioritize the repro ask, don't inflate severity blindly.", timeLimitSec: 30, focus: ["影响与证据平衡", "优先复现"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend to check whether payment checkout error rates or 4xx/5xx spikes moved for that enterprise tenant ID over the last twenty-four hours while support gathers browser info.", timeLimitSec: 30, focus: ["并行查服务端遥测", "加速定位不干等"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Already pulling their tenant dashboard — zero 5xx errors in the last twenty-four hours, though I see a small drop in submit-click events from Safari clients, which strongly points to a frontend browser issue once support sends the version.", zh: "已经在拉他们租户看板了——过去二十四小时零 5xx，不过看到来自 Safari 客户端的提交点击事件小幅下跌，等客服回浏览器版本，十有八九指向前端浏览器兼容问题。" },
      { kind: "say", role: "backend", move: "close", en: "Text-book triage — functional severity held honestly pending evidence while prioritizing a constructive repro ask for the enterprise account, and parallel telemetry already narrowed the search to Safari. That's triage that actually moves the needle. Thanks all.", zh: "教科书级的 triage——在证据到位前守住诚实定级，同时优先向大客户发出建设性补信息请求，并行遥测还已经把范围缩到了 Safari。这才是真正推动解决的 triage。谢谢大家。" },
    ],
  }},
  "triage-fullstack": { version: "v7", task: {
    kind: "meeting", title: "Triage · 全栈", setting: "Bug triage 会。你是全栈。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Bug triage — top item is a gnarly cross-layer ticket titled 'order disappears right after payment succeeds.' Support logged four customer reports since Tuesday morning. Fullstack, give us your read so we split ownership strictly by evidence instead of playing ping-pong.", zh: "Bug triage——头号是一张棘手的跨层工单，标题是「支付成功后订单消失」。周二早上以来客服已经记了四例用户反馈。全栈讲讲你的判断，咱们按证据拆归属，绝不踢皮球。" },
      { kind: "say", role: "backend", move: "update", en: "I checked our server logs for all four order IDs this morning — the payment gateway webhook landed cleanly, the database transaction committed, and the ledger balance matches. So strictly from the backend write path, every single payment looks healthy.", zh: "今早我把这四个订单号的服务端日志全查了——支付网关 webhook 顺利到达、数据库事务正常提交、账本余额也对得上。所以光看后端写入链路，每笔支付看起来都是健康的。" },
      { kind: "act", expect: "update", brief: "Triage the cross-layer bug: repro rate, severity by user impact, split ownership by evidence, own the seam investigation.", timeLimitSec: 45, focus: ["复现率", "按影响定级", "证据拆分归属"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Wait — if backend committed the order, is this a frontend cache-invalidation bug on my side, or a backend read-replica replication lag? I really don't want us ping-ponging the Jira ticket between teams — how do we let trace data decide cleanly?", zh: "等一下——如果后端把订单写进去了，这到底是我前端缓存没刷新，还是后端只读副本同步延迟？我真不想咱俩把 Jira 工单踢来踢去——怎么让 trace 数据干脆地裁决？" },
      { kind: "act", expect: "answer", brief: "Use the trace to assign the seam to yourself and route the write-path with evidence.", timeLimitSec: 30, focus: ["接缝自己认领", "带证据路由"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend to check the p99 read-replica lag metric during those four timestamps so you can rule out stale reads immediately.", timeLimitSec: 30, focus: ["排查只读副本延迟指标", "快速证伪假设"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Just pulled replica metrics for Tuesday's window — read-replica lag spiked to four seconds during the hourly analytics job right when two of those orders redirected, so routing the post-payment fetch to primary will be a dead-simple fix if your trace confirms it.", zh: "刚拉出周二窗口的副本指标——每小时分析任务跑起来时只读副本延迟飙到四秒，正好撞上其中两笔订单跳转，如果你的 trace 确认了，把支付后查询切到主库就能一键修好。" },
      { kind: "say", role: "qa", move: "close", en: "Zero finger-pointing and instant signal — severity set by real customer impact, fullstack owns the end-to-end trace seam, and backend already surfaced the four-second replica lag clue. Let's sync back at 3pm with the trace proof. Thanks everyone.", zh: "零甩锅、立刻出信号——按真实用户影响定级，全栈认领端到端 trace 接缝，后端还立马挖出了四秒副本延迟线索。下午三点带着 trace 实证再同步。谢谢各位。" },
    ],
  }},
  "triage-frontend": { version: "v7", task: {
    kind: "meeting", title: "Triage · 前端", setting: "Bug triage 会。你是前端。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "product", label: "产品经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Bug triage — next up is a high-visibility support ticket saying 'submit button completely dead on checkout.' The reporter attached a cropped screenshot of the button with no console logs, no browser version, and no repro steps. Frontend, what's our smartest next move?", zh: "Bug triage——下一张是曝光度很高的客服单，写着「结算页提交按钮彻底点不动」。报告人只附了一张裁切过的按钮截图，没控制台日志、没浏览器版本、没复现步骤。前端，我们最聪明的下一步是什么？" },
      { kind: "say", role: "backend", move: "update", en: "I scanned the API gateway logs for the affected checkout window and saw zero 5xx responses and zero rejected payload requests for that account — which strongly suggests the click never even fired a network request from the browser.", zh: "我扫了那个时间窗口的 API 网关日志，那个账号零 5xx 响应、零参数拒收——强烈说明点击根本连浏览器网络请求都没发出去。" },
      { kind: "act", expect: "update", brief: "Handle the incomplete report: constructive info ask, parallel browser-matrix repro, functional classification, routing condition.", timeLimitSec: 45, focus: ["补信息请求", "并行复现", "功能分类"] },
      { kind: "say", role: "product", move: "question", to: "learner", en: "Honestly, our triage queue already has forty open items. If a reporter can't give us browser versions or steps, why not just close the ticket as 'cannot reproduce' right now to keep the backlog clean and tell them to reopen if it happens again?", zh: "老实说，我们 triage 队列里已经压了四十张未关工单。如果报告人连浏览器版本和步骤都给不出来，为什么不现在直接按「无法复现」关单保持队列干净，让他们再遇到时重新打开？" },
      { kind: "act", expect: "answer", brief: "Explain closing teaches reporters to stop reporting; a targeted ask plus matrix attempt often finds it.", timeLimitSec: 30, focus: ["关闭抑制报告", "定向补信息"] },
      { kind: "act", expect: "ask", to: "qa", brief: "Ask QA whether our real-user monitoring (RUM) or Sentry feed captured any uncaught JS exceptions on the checkout bundle over the past twenty-four hours.", timeLimitSec: 30, focus: ["追查前端错误监控", "不等客服自己先破案"] },
      { kind: "say", role: "qa", move: "answer", to: "learner", en: "Just filtered Sentry by checkout route — bingo, twelve unhandled TypeError events exclusively on Safari 17.4 inside the date-picker polyfill, all starting right after yesterday's bundle deploy.", zh: "刚按结算路由筛了 Sentry——中了！十二条未捕获 TypeError 全部集中在 Safari 17.4 的日期选择 polyfill 里，而且全是从昨天发完新 bundle 开始冒出来的。" },
      { kind: "say", role: "qa", move: "close", en: "Glad we didn't close it as unreproducible — constructive info ask sent to support, functional severity kept accurate, and checking Sentry in parallel already nailed the Safari 17.4 root cause. Thanks for keeping our bug signal healthy.", zh: "幸亏没草率关成无法复现——给客服发了建设性补信息请求、功能定级准确，并行查 Sentry 还直接锁死了 Safari 17.4 根因。谢谢护住了我们的缺陷信号。" },
    ],
  }},
  "triage-backend": { version: "v7", task: {
    kind: "meeting", title: "Triage · 后端", setting: "Bug triage 会。你是后端。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "product", label: "产品经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Bug triage — our top incoming issue is 'CSV export returns HTTP 500' with three enterprise support tickets linked since Monday. Before anyone speculates about bad client parameters or database hiccups, backend, walk us through what the server traces actually prove.", zh: "Bug triage——头号新工单是「CSV 导出返回 HTTP 500」，周一以来已经关联了三张企业客户支持单。在大家猜测是不是客户端传错参或数据库抖动之前，后端讲讲服务端 trace 到底证明了什么。" },
      { kind: "say", role: "frontend", move: "update", en: "I inspected the captured HAR file from the latest ticket — the browser sent a completely valid, standard export GET request with normal date filters, nothing exotic at all. So the 500 is almost certainly blowing up server-side.", zh: "我看了最新工单附带的 HAR 抓包——浏览器发的就是一条完全合法的标准导出 GET 请求、普通日期筛选，没有任何奇葩参数。所以 500 几乎百分百是在服务端炸的。" },
      { kind: "act", expect: "update", brief: "Triage with trace evidence and error rate, justify severity by scope/workaround, distinguish server gap from client misuse, commit a fix plus workaround.", timeLimitSec: 45, focus: ["trace+错误率", "定级理由", "服务端归因+修复"] },
      { kind: "say", role: "product", move: "question", to: "learner", en: "Thanks for owning the server-side root cause cleanly without blaming the client. Two of the three affected accounts are preparing board decks today — can we hand them a safe, reliable workaround right now while your streaming fix goes through QA?", zh: "谢谢干脆利落地认领服务端根因、没往客户端推。受影响的三家客户里有两家今天正在赶董事会材料——你的流式修复还在走测试，现在能不能先给他们一个安全可靠的临时方案？" },
      { kind: "act", expect: "answer", brief: "Offer the pagination workaround now and a fix date.", timeLimitSec: 30, focus: ["临时方案", "修复日期"] },
      { kind: "act", expect: "ask", to: "qa", brief: "Ask QA whether the staging anonymized dataset has a fifty-thousand-row tenant you can use to verify the streaming fix before tomorrow's hotfix window.", timeLimitSec: 30, focus: ["确认大租户测试数据", "确保热修一次过"] },
      { kind: "say", role: "qa", move: "answer", to: "learner", en: "Yes — staging tenant acme-scale already has eighty thousand seeded rows, so as soon as your PR lands I can run the full export verification and sign off within an hour.", zh: "有——staging 里的 acme-scale 测试租户已经预置了八万行数据，你 PR 一合我一小时内就能跑完大导出验证并签核。" },
      { kind: "say", role: "qa", move: "close", en: "Clean, accountable triage — trace evidence and error rate cited, severity grounded in scope, immediate paginated workaround sent to affected enterprise accounts, and streaming fix verified against the eighty-thousand-row staging tenant tomorrow. Thanks all.", zh: "干净且有担当的 triage——给出 trace 证据和错误率，按影响面定级，立刻给受影响大客户发分页临时方案，明天在八万行 staging 租户上验证流式修复。谢谢大家。" },
    ],
  }},
  "triage-devops": { version: "v7", task: {
    kind: "meeting", title: "Triage · DevOps", setting: "告警 triage 会。你是 DevOps。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Morning alert triage — our on-call channel fired a high-severity queue-backlog warning at 2:14 a.m. for the fourth time this month. Before we escalate or wake anyone up again tonight, DevOps, walk us through the telemetry: real incident or noisy threshold?", zh: "早间告警 triage——凌晨 2 点 14 分值班频道又响了高优队列积压告警，这已经是本月第四次。在决定升级或今晚再把人叫醒之前，DevOps 带我们看下遥测：真是事故还是阈值噪音？" },
      { kind: "say", role: "qa", move: "update", en: "Checking synthetic monitors and customer support overnight — zero user-facing checkout or export errors occurred between 2 a.m. and 4 a.m., and end-to-end job completion stayed well inside our five-minute SLA.", zh: "查了昨晚的拨测监控和客服记录——凌晨两点到四点用户侧结算和导出零报错，端到端任务耗时也稳稳落在五分钟 SLA 以内。" },
      { kind: "act", expect: "update", brief: "Classify with metrics (spike vs failure), justify no-page, and commit the threshold fix plus runbook update.", timeLimitSec: 45, focus: ["指标分类", "no-page 理由", "阈值+runbook"] },
      { kind: "say", role: "pm", move: "question", to: "learner", en: "Since this is the fourth harmless nightly batch spike in a row and zero customers were hurt, why spend sprint capacity re-tuning the alert threshold and updating the runbook instead of just acknowledging and closing the alert each morning?", zh: "既然这已经连续第四次只是无害的夜间批处理尖峰、零客户受损，为什么还要花冲刺工时去重调告警阈值和改 runbook，而不是每天早上随手确认关掉算了？" },
      { kind: "act", expect: "answer", brief: "Explain repeated false alarms train people to ignore real pages; tuning protects signal trust.", timeLimitSec: 30, focus: ["狼来了效应", "保护信号可信"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend whether the 2 a.m. nightly billing batch can be staggered or tagged separately so queue-depth alerts distinguish normal batch bursts from real worker stalls.", timeLimitSec: 30, focus: ["追问批处理错峰或分队列", "根治误报源头"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Easy win — we can route the 2 a.m. billing export onto a dedicated low-priority batch queue today, so any depth spike on the interactive customer queue becomes a hundred-percent genuine customer-facing alert.", zh: "轻松搞定——我们今天就能把凌晨两点的账单批处理切到独立低优批处理队列，这样交互式客户队列一旦积压就是百分之百真实的客户侧告警。" },
      { kind: "say", role: "backend", move: "close", en: "Great alert hygiene — classified cleanly by metrics as a batch spike, no-page rationale documented, interactive and batch queues separated, and threshold plus runbook owned. Protecting signal trust saves us when a real 2 a.m. outage hits. Thanks!", zh: "极佳的告警治理——凭指标定性为批处理尖峰、留档不叫醒理由、拆分交互与批处理队列，阈值和 runbook 全部有 owner。护住信号可信度，真出凌晨事故才救得了命。谢了！" },
    ],
  }},
  "triage-product-manager": { version: "v7", task: {
    kind: "meeting", title: "Triage · 产品", setting: "Bug triage 会。你是产品经理。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Bug triage — we have an escalated ticket from one of our flagship accounts reporting missing sub-department rows in CSV exports. Engineering already reproduced it cleanly, so Product, help us translate the real business impact into objective priority input.", zh: "Bug triage——有一张旗舰大客户升级上来的工单，反馈 CSV 导出漏了子部门行。工程已经稳定复现了，产品帮我们把真实商业影响翻译成客观的优先级输入。" },
      { kind: "say", role: "backend", move: "update", en: "Strictly by our engineering severity rubric, this is a sev-three because zero data is corrupted and users can pull each sub-department separately via the filter dropdown. I totally get it feels urgent to the account, so let's weigh the trade-off transparently.", zh: "严格按工程定级准则，这算 sev-3，因为没有任何数据损坏，而且用户可以通过筛选下拉逐个导出子部门。我完全理解客户那边很急，所以我们透明地权衡一下取舍。" },
      { kind: "act", expect: "update", brief: "Translate customer impact (ARR/renewal) into priority input, respect technical severity, propose a hotfix/SLA compromise.", timeLimitSec: 45, focus: ["影响量化", "尊重技术定级", "热修/SLA 折中"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Appreciate you respecting our sev-three technical classification instead of trying to force a fake sev-one. Practically though, shipping a hotfix this Thursday pulls me off next week's database migration prep — is the renewal impact genuinely worth that schedule hit?", zh: "感谢你尊重工程的 sev-3 技术定级，没有硬压成假 sev-1。落到现实层面，这周四发个热修会把我从下周数据库迁移准备抽走——这单续约的影响真值这个排期代价吗？" },
      { kind: "act", expect: "answer", brief: "Weigh the renewal risk honestly and agree a dated compromise, logging the rationale.", timeLimitSec: 30, focus: ["诚实权衡续约风险", "带日期折中+记录"] },
      { kind: "act", expect: "ask", to: "qa", brief: "Ask QA how much regression bandwidth a targeted sub-department fix requires so we don't accidentally crowd out Thursday's main test entry.", timeLimitSec: 30, focus: ["核实回归测试带宽", "防范隐性挤占"] },
      { kind: "say", role: "qa", move: "answer", to: "learner", en: "If the fix stays isolated to the department filter query, regression is just four focused test cases taking under ninety minutes — totally manageable next Monday without threatening Thursday's main entry.", zh: "只要改动严格隔离在部门筛选查询里，回归也就四条定向用例、不到九十分钟——排到下周一完全消化得了，不会威胁周四主测试准入。" },
      { kind: "say", role: "pm", move: "close", en: "Balanced product-engineering triage — technical sev-three respected, commercial renewal risk weighed candidly with ARR numbers, targeted Monday patch agreed with QA bandwidth confirmed, and rationale logged for the account SLA. Thanks everyone.", zh: "非常平衡的产研 triage——尊重技术 sev-3 定级，坦诚用 ARR 数据权衡续约风险，确认 QA 带宽后定下周一精准补丁，并把理由记入客户 SLA 承诺。谢谢大家。" },
    ],
  }},
  // ---- postmortem (事故复盘会) ----
  "postmortem-backend": { version: "v7", task: {
    kind: "meeting", title: "复盘 · 后端", setting: "支付事故复盘会，blameless。你是后端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Welcome everyone to the duplicate-charge incident postmortem. Ground rule up front: strictly blameless — we are here to find every systemic gap that let this happen, not to blame an individual. Let's walk the factual timeline first, then multiple contributing causes. DevOps, what did monitoring show?", zh: "欢迎参加重复扣款事故复盘会。先立规矩：严格对事不对人——我们来挖出让事故得以发生的全部系统性缺口，绝不指责个人。先走客观时间线，再拆多个促成因素。DevOps，监控侧看到了什么？" },
      { kind: "say", role: "devops", move: "update", en: "Finance reconciliation caught the duplicate charges ninety minutes after the deploy once 142 transactions had already settled. Because our ledger-mismatch check was still a manual morning script instead of automated real-time alerting, detection lag dramatically amplified customer impact.", zh: "上线九十分钟后财务对账才抓出重复扣款，那时已有 142 笔交易落账。因为我们的账本核对还是人工早间脚本而不是实时自动告警，检测延迟大幅放大了客户影响。" },
      { kind: "act", expect: "update", brief: "Present the backend contributing cause (retry without idempotency), blamelessly, and propose an idempotency fix you'll own with a date.", timeLimitSec: 45, focus: ["多因归因", "幂等修复", "认领带日期"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Thanks for owning the missing idempotency key so candidly alongside the alerting gap. How do we actually prove the new idempotency layer holds up under real gateway retry storms rather than only passing single-request happy tests?", zh: "谢谢你在指出告警缺口的同时这么坦诚地认领缺失幂等键。落到验证上，我们怎么证明新加的幂等层在真实网关重试风暴下真扛得住，而不只是单请求正常用例过关？" },
      { kind: "act", expect: "answer", brief: "Propose failure-injection tests plus production reconciliation alerting.", timeLimitSec: 30, focus: ["失败注入测试", "对账告警"] },
      { kind: "say", role: "pm", move: "close", en: "Solid blameless postmortem — backend owns the idempotency fix by Friday, QA and backend pair on retry-storm failure-injection tests, and DevOps automates real-time reconciliation alerting. Follow-up verification check is already on the calendar in two weeks. Thanks everyone.", zh: "非常扎实的无指责复盘——后端周五前落地幂等修复，QA 和后端结对补重试风暴失败注入测试，DevOps 把实时对账告警自动化。两周后的复查已经放进日历。谢谢大家。" },
    ],
  }},
  "postmortem-devops": { version: "v7", task: {
    kind: "meeting", title: "复盘 · DevOps", setting: "部署事故复盘会，blameless。你是 DevOps。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Postmortem for Tuesday's two-hour deployment outage. Strictly blameless — we're looking for missing guardrails in our infrastructure and release process, never scapegoats. Let's walk through what stalled the pipeline and why recovery took so long. Backend, start with what you observed.", zh: "周二两小时部署中断事故复盘会。严格对事不对人——我们找基建和发布流程里缺失的护栏，绝不找替罪羊。咱们过一遍是什么把流水线卡死、又为什么恢复这么久。后端先讲你观察到的现象。" },
      { kind: "say", role: "backend", move: "update", en: "Every pod in staging and canary hung on container image-pull timeouts for nearly two hours during the US-East registry slowdown. Because our cluster pulled every layer live across regions with zero local registry mirror, even our rollback build couldn't pull images.", zh: "美东镜像仓库变慢期间，staging 和灰度里的每个 pod 都卡在镜像拉取超时将近两小时。因为集群每次都跨区域实时拉全量层、完全没配本地镜像缓存，连回滚构建都拉不到镜像。" },
      { kind: "act", expect: "update", brief: "Present the platform contributing cause (no local cache, cross-region pull), blamelessly, and propose a cache plus drill you'll own.", timeLimitSec: 45, focus: ["平台多因", "缓存+演练", "认领"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Adding a regional pull-through cache directly fixes the single point of failure, love it. Before next Thursday's production release though, how do we verify the cache actually works during an upstream outage instead of finding out the hard way?", zh: "加区域级拉取缓存直击单点故障，太棒了。不过在下周四生产发布之前，我们怎么验证上游真断连时这套缓存确实兜得住，而不是等到下次事故才见分晓？" },
      { kind: "act", expect: "answer", brief: "Commit to a timed pull drill in staging with a measured threshold.", timeLimitSec: 30, focus: ["计时拉取演练", "实测阈值"] },
      { kind: "say", role: "pm", move: "close", en: "Great action plan — DevOps owns deploying the regional pull-through cache by Monday and running a timed upstream-blocked staging pull drill with an explicit latency threshold before Thursday's release. Proven resilience beats crossed fingers. Thanks all.", zh: "行动方案非常扎实——DevOps 周一前部署区域级缓存，并在周四发布前在 staging 跑一次切断上游的计时拉取演练、对标明确延迟阈值。实测韧性胜过听天由命。谢谢大家。" },
    ],
  }},
  "postmortem-fullstack": { version: "v7", task: {
    kind: "meeting", title: "复盘 · 全栈", setting: "订单丢失事故复盘会，你主导跨层时间线。你是全栈。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Welcome to our blameless postmortem for the 'customer paid but order disappeared' incident. Because this failure crossed browser state, checkout APIs, and webhook workers, I asked fullstack to anchor the unified timeline so we isolate contributing causes — plural — with zero finger-pointing. Backend, quick context first.", zh: "欢迎参加「用户已扣款但订单消失」无指责复盘会。因为这次故障横跨浏览器状态、结算 API 和 webhook worker，我请全栈主导统一时间线，帮我们定位多个促成因素、零互相甩锅。后端先补一段背景。" },
      { kind: "say", role: "backend", move: "update", en: "On Tuesday afternoon we bumped the payment webhook retry backoff from five seconds to twenty seconds to reduce gateway throttling. In isolation our unit tests stayed green, and none of us realized that change interacted destructively with client polling.", zh: "周二下午为了减轻网关限流，我们把支付 webhook 重试退避从五秒调到了二十秒。孤立看后端单测全绿，我们谁也没意识到这个改动会和客户端轮询产生破坏性耦合。" },
      { kind: "act", expect: "update", brief: "Present the cross-layer timeline and contributing causes (plural, no scapegoat), and assign cross-team actions with owners and dates.", timeLimitSec: 60, focus: ["跨层时间线", "多因不找替罪羊", "跨团队行动"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Wait — let me put my hand up here too: on Thursday morning I shortened the client checkout timeout from twenty-five seconds to fifteen seconds to cut spinner complaints. Should we count my timeout change as a contributing cause alongside backend's retry backoff?", zh: "等一下——我也主动举个手：周四早上为了减少转圈投诉，我把前端结算超时从二十五秒缩到了十五秒。我这个超时改动是不是也该跟后端重试退避一起算成促成因素？" },
      { kind: "act", expect: "answer", brief: "Frame it as combined contributing causes and assign the seam-timing action jointly.", timeLimitSec: 30, focus: ["共同多因", "接缝行动共担"] },
      { kind: "say", role: "pm", move: "close", en: "Textbook blameless engineering culture — neither change broke anything alone; the missing contract between client timeout and server retry budget was the real systemic gap. Seam-timing guardrails are owned jointly with a verification review in two weeks. Thanks everyone.", zh: "教科书级的无指责工程文化——两个改动单独看都没问题，客户端超时与服务端重试预算之间缺失契约约束才是真正系统缺口。接缝时序护栏由前后端共同认领，两周后复查。谢谢各位。" },
    ],
  }},
  "postmortem-frontend": { version: "v7", task: {
    kind: "meeting", title: "复盘 · 前端", setting: "坏 bundle 白屏事故复盘会，blameless。你是前端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Blameless postmortem for yesterday's checkout white-screen incident. Checkout rendered blank for 47 minutes after the afternoon asset publish before rollback finished. Today we're focusing on quantified impact and — even more critically — why our detection systems missed a total client crash for so long. DevOps, start us off.", zh: "昨天结算页白屏事故的无指责复盘会。下午静态资源发布后结算页整整白屏了 47 分钟才完成回滚。今天我们聚焦量化影响，更重要的是查清为什么监控对全站客户端崩溃失明这么久。DevOps 先讲。" },
      { kind: "say", role: "devops", move: "update", en: "Every server health check stayed 100 percent green with HTTP 200 because the CDN served the broken JavaScript bundle cleanly. We only discovered the outage when seventeen angry support tickets hit Slack — we had zero RUM error alerting and no staged canary rollout.", zh: "所有服务端健康检查全显示百分之百绿灯和 HTTP 200，因为 CDN 照常把坏掉的 JS bundle 发给了用户。直到十七张愤怒的客服单涌进 Slack 我们才知道挂了——当时完全没有 RUM 前端异常告警，也没做灰度发布。" },
      { kind: "act", expect: "update", brief: "Quantify impact, focus on the detection gap (no RUM, no canary), and propose RUM alerting you'll own plus canary with DevOps.", timeLimitSec: 45, focus: ["影响量化", "检测缺口", "RUM+灰度认领"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Adding RUM crash alerting and a canary rollout with DevOps will slash detection time from forty-seven minutes to seconds. From the pre-release angle though, how do we stop a broken production bundle from even reaching the first five percent of users?", zh: "加上 RUM 崩溃告警和跟 DevOps 共建灰度发布，能把发现耗时从四十七分钟砍到秒级。不过从发布前角度看，怎么拦截坏生产 bundle，连首批百分之五的用户都不让它碰到？" },
      { kind: "act", expect: "answer", brief: "Propose a bad-bundle regression case plus a 5% canary gate.", timeLimitSec: 30, focus: ["坏 bundle 回归用例", "5% 灰度门禁"] },
      { kind: "say", role: "pm", move: "close", en: "Clear, systemic fixes across detection and prevention — frontend owns shipping RUM blank-screen alerting by Wednesday, DevOps pairs on the five-percent canary gate, and QA adds a post-build production bundle smoke test. Next time our monitors catch it before a single customer writes in. Thanks.", zh: "检测与预防双线系统性修复非常清晰——前端周三前上线 RUM 白屏告警，DevOps 配合落地百分之五灰度门禁，QA 加上构建后生产 bundle 冒烟测试。下次监控一定比任何客户都先发现。谢谢。" },
    ],
  }},
  "postmortem-qa": { version: "v7", task: {
    kind: "meeting", title: "复盘 · 测试", setting: "逃逸缺陷事故复盘会，blameless。你是测试。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "devops", label: "DevOps 工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Blameless postmortem for the escaped duplicate-charge defect. We already covered the backend idempotency fix — in this session we want an honest, system-level examination of why our staging test suite passed green and let this bug slip into production. Process, never people. Backend, your perspective.", zh: "逃逸重复扣款缺陷的无指责复盘。后端幂等修复前面已经定了——这一场我们诚实做一次系统级复盘：为什么 staging 测试套件全绿却放过了这个缺陷进生产。对流程不对人。后端先说看法。" },
      { kind: "say", role: "backend", move: "update", en: "Just to state the engineering facts clearly — the retry race only opens when database writes slow past 150 milliseconds at production table scale. Staging only contained three hundred synthetic rows with zero artificial latency, so the environment itself masked the bug.", zh: "把工程事实摆清楚——这个重试竞态只在生产表规模下、数据库写入慢过 150 毫秒时才暴露窗口。staging 里只有三百条测试行而且零延迟注入，环境本身就把 bug 遮住了。" },
      { kind: "act", expect: "update", brief: "Answer honestly why tests missed it (process gaps, not people), propose a case-review checklist item, and own replay fixtures.", timeLimitSec: 45, focus: ["诚实归因流程", "检查项", "fixture 认领"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "I love how directly you pinpointed test-environment fidelity instead of getting defensive. Looking forward, what exact staging setup changes should DevOps and QA co-own so concurrency and retry escapes get caught before release every single time?", zh: "很欣赏你直指测试环境保真度、完全不防御的态度。往前看，DevOps 和 QA 应该共同认领哪些具体的 staging 环境改造，才能确保以后每次发布前都把并发和重试逃逸稳稳拦住？" },
      { kind: "act", expect: "answer", brief: "Propose production-like data plus failure injection in regression.", timeLimitSec: 30, focus: ["类生产数据", "失败注入"] },
      { kind: "say", role: "pm", move: "close", en: "Honest, high-trust postmortem — anonymized production-scale staging data, latency and failure injection inside regression, concurrency-race checklist items in case reviews, and replay fixtures all have clear owners and due dates. We'll audit progress at next sprint's retro. Thanks all.", zh: "坦诚且高信任度的复盘——脱敏类生产规模 staging 数据、回归里的延迟与失败注入、用例评审并发竞态检查项以及重放 fixture 全都有明确 owner 和日期。下迭代总结会检查落地。谢谢大家。" },
    ],
  }},
  "postmortem-project-manager": { version: "v7", task: {
    kind: "meeting", title: "复盘 · 沟通线", setting: "事故复盘会，你负责沟通线复盘。你是项目经理。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "devops", label: "DevOps 工程师", voice: "Katerina" }, { key: "product", label: "产品经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Welcome to part two of Thursday's outage postmortem. Engineering actually mitigated the technical failure in thirty-five minutes, which was solid — yet executive leadership and customers are still furious. We asked PM to lead a dedicated review of the communication timeline because that broke separately.", zh: "欢迎参加周四宕机复盘会的第二部分。工程侧其实三十五分钟就止血恢复了，响应很扎实——但高管和客户现在依然很火大。我们请 PM 专门主持沟通时间线复盘，因为那条线独立崩掉了。" },
      { kind: "say", role: "product", move: "update", en: "Putting the damage plainly — our enterprise stakeholders waited two full hours for the first written status update, and three major customers learned our checkout was down from public social media before our account managers emailed them. That silence cost us way more trust than the thirty-five-minute outage.", zh: "把损失说透——企业干系人足足等了两小时才看到第一份书面状态同步，三家核心大客户甚至先在社交媒体上看到我们结算挂了、比客户经理发邮件还早。那段沉默消耗的信任远比三十五分钟宕机本身惨重。" },
      { kind: "act", expect: "update", brief: "Review the comms line as a second incident: contrast recovery vs comms lag, name the gaps, commit a status template, cadence, and escalation tree.", timeLimitSec: 45, focus: ["恢复vs沟通时延", "沟通缺口", "模板/节奏/升级树"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Honest question from the infra side — we already shipped the technical fix so this exact outage won't repeat. Why invest team energy building a whole separate comms postmortem, templates, and escalation tree instead of putting all our focus into preventing technical outages?", zh: "从基建侧问句大实话——我们已经把技术根因修好防止同类宕机复发了。为什么还要花精力搞单独的沟通复盘、状态模板和升级树，而不是把全部精力投入到消灭技术故障上？" },
      { kind: "act", expect: "answer", brief: "Explain silence damages trust independently; comms has its own causes and fixes.", timeLimitSec: 30, focus: ["沉默独立损害信任", "沟通自有根因"] },
      { kind: "say", role: "product", move: "close", en: "Well said — technical recovery and stakeholder trust are two independent tracks, and silence burns credibility even when engineering moves fast. PM owns the status-page template, thirty-minute update cadence, and escalation tree by Tuesday. Thanks everyone.", zh: "说得太透彻了——技术恢复和干系人信任是两条独立赛道，哪怕工程手速再快，信息沉默照样烧光信用。PM 周二前落地状态页模板、三十分钟同步节奏和升级树。谢谢各位。" },
    ],
  }},
  // ---- demo (Feature Demo 会) ----
  "demo-product-manager": { version: "v7", task: {
    kind: "meeting", title: "Demo · 产品", setting: "向 stakeholder 做功能 demo。你是产品经理。",
    roles: [{ key: "stakeholder", label: "业务方", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "stakeholder", move: "open", en: "Thanks for hosting today's sprint review demo. I know engineering shipped a bunch of plumbing behind the scenes, so as you walk us through the new department export feature, anchor everything on the real customer workflow and business outcome rather than reading a checklist of completed Jira tickets.", zh: "谢谢组织今天的冲刺评审 Demo。我知道工程背后做了大量底层工作，所以展示新部门导出功能时，请把重点锚定在真实客户工作流和商业结果上，别念 Jira 完成清单。" },
      { kind: "say", role: "backend", move: "update", en: "Quick technical preface — the streaming export API and role-permission checks are deployed and running live in staging against anonymized enterprise data, so everything Product is about to click through is real production code, not a static prototype.", zh: "简短铺垫一句——流式导出 API 和角色权限校验已经全量部署在 staging 并连着脱敏企业数据，所以产品等会点出来的所有流程全都是真实生产代码，不是静态原型。" },
      { kind: "act", expect: "update", brief: "Demo as a story: problem context, the user flow, one metric, and a scoped feedback ask — outcomes not activities.", timeLimitSec: 45, focus: ["叙事线", "一个数字", "限定反馈请求"] },
      { kind: "say", role: "stakeholder", move: "question", to: "learner", en: "Seeing the admin pull a clean department CSV in under four seconds is super compelling. Connecting this straight to our Q3 board goals though — how confident are you that this MVP genuinely moves the renewal risk on those three enterprise accounts without overpromising?", zh: "看到管理员四秒内拉出干净的部门 CSV 确实很有说服力。不过直接关联到我们三季度董事会目标——你有多大把握这个 MVP 真能缓解那三家企业客户的续约风险，同时又不至于夸大其词？" },
      { kind: "act", expect: "answer", brief: "Tie the demo to the metric and evidence honestly, without overclaiming.", timeLimitSec: 30, focus: ["关联指标证据", "不过度声称"] },
      { kind: "say", role: "stakeholder", move: "close", en: "Really appreciate that grounded honesty — clear customer story, concrete four-second export benchmark, and realistic renewal tracking without hype. Drop the structured feedback link in the channel and I'll route it to our account executives today. Great demo!", zh: "非常欣赏这种务实的诚实——清晰的客户故事、硬核的四秒导出基准，加上不吹牛的真实续约跟踪计划。把结构化反馈链接发频道里，我今天立刻转给客户经理团队。很棒的 Demo！" },
    ],
  }},
  "demo-fullstack": { version: "v7", task: {
    kind: "meeting", title: "Demo · 全栈纵切", setting: "向 stakeholder demo 下单纵切。你是全栈。",
    roles: [{ key: "stakeholder", label: "业务方", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "stakeholder", move: "open", en: "Welcome to our milestone demo for the new order-to-receipt vertical slice. I love seeing clean happy paths, sure — but after last quarter's checkout hiccups, what I really want to witness live today is how the system behaves gracefully when payments hiccup or time out.", zh: "欢迎来到新版下单到回执纵切的里程碑 Demo。顺畅主路径当然好看——但经历过上季度的结算波折，今天我最想亲眼看的是支付抖动或超时时系统能不能体面兜底。" },
      { kind: "say", role: "qa", move: "update", en: "Setting context from QA — full cross-layer regression including duplicate-callback and delayed-webhook suites passed green on this exact staging build an hour ago, so everything in this walkthrough reflects verified release-candidate behavior.", zh: "QA 同步一下前提——包含重复回调和延迟 webhook 在内的全套跨层回归一小时前刚在这个 staging 版本上全绿通过，今天演示的每一步都是经过验证的发布候选行为。" },
      { kind: "act", expect: "update", brief: "Demo: context line, live happy path, one rehearsed error path with recovery, one metric, and a specific feedback ask.", timeLimitSec: 60, focus: ["叙事", "错误路径演示", "数字+反馈请求"] },
      { kind: "say", role: "stakeholder", move: "question", to: "learner", en: "The happy path was super snappy. Now pause right on that failure case — if the payment gateway drops mid-flight after the customer clicks pay, what exactly does the customer see on screen, and how do we guarantee they aren't charged twice when they retry?", zh: "主路径非常丝滑。现在停在这个失败场景上——如果用户点完支付后支付网关中途断连，用户在界面上到底看到什么？以及他们点重试时我们怎么保证绝不重复扣款？" },
      { kind: "act", expect: "answer", brief: "Narrate the rehearsed failure path and the recovery the user sees.", timeLimitSec: 30, focus: ["失败路径", "用户看到的恢复"] },
      { kind: "say", role: "stakeholder", move: "close", en: "Seeing the rehearsed pending banner, safe retry recovery, and zero-double-charge guarantee live is exactly what leadership needed to trust launch readiness. Send over your scoped feedback form and I'll share notes before Friday. Awesome job!", zh: "亲眼看到演练过的等待提示条、安全重试恢复和零重复扣款保障，这正是管理层建立上线信心最想看的。把限定反馈表发我，周五前给你回复。干得漂亮！" },
    ],
  }},
  "demo-frontend": { version: "v7", task: {
    kind: "meeting", title: "Demo · 前端", setting: "向 stakeholder demo 新结算页。你是前端。",
    roles: [{ key: "stakeholder", label: "业务方", voice: "Ryan" }, { key: "design", label: "设计师", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "stakeholder", move: "open", en: "Excited for today's checkout redesign demo. Walk us through the new experience strictly from a first-time buyer's perspective — show us what measurably improved versus the legacy flow, and tell us specifically what kind of feedback is most helpful before we lock launch copy.", zh: "很期待今天的新结算页 Demo。请完全站在首次购买用户的视角带我们走一遍——展示相比旧流程有哪些可量化的提升，并且告诉我们在锁定上线文案前最需要哪类反馈。" },
      { kind: "say", role: "design", move: "update", en: "Quick framing from design — we collapsed the legacy five-step checkout down to three focused steps, cut visual clutter on mobile, and preserved clear inline validation so first-time users never lose context halfway through payment.", zh: "设计这边快速铺垫一下——我们把旧版五步结算精简成了三步聚焦流程，大幅清减了移动端视觉噪音，同时保留清晰的行内校验，让新用户支付中途绝不迷路。" },
      { kind: "act", expect: "update", brief: "Demo as a user story: first-time path, before/after numbers, one a11y or perf highlight, and a scoped feedback question.", timeLimitSec: 45, focus: ["用户故事", "before/after", "限定反馈问题"] },
      { kind: "say", role: "stakeholder", move: "question", to: "learner", en: "It looks blazingly fast on your MacBook Pro, which is awesome — but forty percent of our retail traffic comes from three-year-old budget Android phones and keyboard-only assistive users. How does this new checkout actually hold up for those buyers?", zh: "在你 MacBook Pro 上看着飞快，太棒了——但我们百分之四十的零售流量来自三年前的平价安卓机以及纯键盘辅助用户。这套新结算页对那批用户实际表现到底怎么样？" },
      { kind: "act", expect: "answer", brief: "Show the keyboard path and give the low-end perf number honestly.", timeLimitSec: 30, focus: ["键盘路径", "低端性能数字"] },
      { kind: "say", role: "stakeholder", move: "close", en: "Seeing you tab straight through checkout without touching a mouse and backing it with real throttled Android Lighthouse numbers gives me total confidence. Drop the feedback link in the channel and we'll get final copy sign-off to you by Thursday.", zh: "看到你完全不碰鼠标纯键盘走通结算，还拿出真实的限速安卓 Lighthouse 数据托底，我彻底放心了。把反馈链接丢频道里，周四前把最终文案签核给你。" },
    ],
  }},
  "demo-backend": { version: "v7", task: {
    kind: "meeting", title: "Demo · 后端 API", setting: "向消费方团队 demo 导出 API。你是后端。",
    roles: [{ key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "frontend", move: "open", en: "Thanks for hosting this consumer API demo, backend. Both web and mobile teams start wiring the new export endpoints next Monday, so show us the crisp contract live — and please don't gloss over the ugly error codes and rate limits we'll actually have to handle.", zh: "谢谢后端组织这次消费方 API Demo。Web 和移动端团队下周一就要开始接新导出接口，今天请现场演示清晰契约——尤其别跳过我们实战必须处理的各类错误码和限流机制。" },
      { kind: "say", role: "qa", move: "update", en: "Echoing that from QA — I'm writing our contract and negative-path automation right after this session, so seeing live 403 permission denials and 429 rate-limit payloads directly from staging will save us hours of guessing.", zh: "QA 这边附议——散会后我马上要写契约和异常路径自动化用例，现场在 staging 看到真实的 403 拒权和 429 限流返回，能帮我们省好几个小时瞎猜。" },
      { kind: "act", expect: "update", brief: "Demo: contract in one line, live happy call plus a 403 and 429, limits and SLA, and an integration ask with a date.", timeLimitSec: 45, focus: ["契约一句话", "错误现场演示", "边界SLA+集成请求"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Seeing the live 403 and 429 payloads makes our UI branching crystal clear. One detail before Monday — when my browser client receives a 429 during peak export traffic, how should we implement retry backoff so we recover cleanly without hammering your gateway?", zh: "看到现场跑出来的 403 和 429 载荷，我们前端分支逻辑彻底清楚了。周一前确认个细节——导出高峰时客户端收到 429，我们应该怎么实现重试退避，才能顺畅恢复又不把你们网关打爆？" },
      { kind: "act", expect: "answer", brief: "Explain the retry-after semantics and propose joint debugging.", timeLimitSec: 30, focus: ["retry-after 语义", "联调提议"] },
      { kind: "say", role: "pm", move: "close", en: "Super sharp technical demo — one-line contract, real error payloads demonstrated live, clear row caps and retry-after semantics, plus a Tuesday joint-debugging block booked with consumer teams. Everyone leaves ready to integrate Monday morning. Thanks!", zh: "非常干脆的技术 Demo——一句话讲清契约、现场演示真实错误载荷、行数上限和 retry-after 语义明确，还约好了周二跟消费方联调。大家周一早上就能直接开接。谢啦！" },
    ],
  }},
  "demo-devops": { version: "v7", task: {
    kind: "meeting", title: "Demo · 平台能力", setting: "向工程团队 demo 平台能力。你是 DevOps。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Thanks for setting up the new deployment platform demo, DevOps. Speaking candidly for product engineers — we don't care much about internal cluster tool names; what we really want to see live today is whether we can ship faster and recover safely when a release breaks.", zh: "谢谢 DevOps 组织新交付平台 Demo。代表业务研发说句大实话——我们不太关心底层集群组件名字，今天最想现场看的是能不能发布更快，以及发布出问题时能不能稳妥救回来。" },
      { kind: "say", role: "qa", move: "update", en: "Same from QA — our biggest release anxiety has always been forty-minute manual rollbacks. If you can intentionally break a staging deploy right in front of us and roll it back on a live stopwatch, that will win the whole room over.", zh: "QA 同感——我们发布最焦虑的一直是四十分钟手动回滚。如果你能当着我们的面故意弄坏一次 staging 部署，再开着秒表实时回滚，全场立马被说服。" },
      { kind: "act", expect: "update", brief: "Demo: live deploy→fail→rollback timed, two before/after metrics, what teams get and what you need, closing on proven recovery.", timeLimitSec: 45, focus: ["现场演练计时", "before/after 指标", "收益+要求"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Okay, watching a bad canary auto-abort and roll back in three minutes and twelve seconds live was genuinely impressive. Honest sanity check though — is that sub-five-minute recovery repeatable on a real stateful migration release, or just a best-case demo number?", zh: "好吧，亲眼看着坏灰度三分钟十二秒自动中止并回滚确实震撼。不过冷静核实一句——五分钟内恢复在带状态迁移的真实发布里也能复现吗，还是只是 Demo 里的理想数字？" },
      { kind: "act", expect: "answer", brief: "Show it's a drilled, timed result and commit to the drill cadence.", timeLimitSec: 30, focus: ["演练计时真实", "演练节奏承诺"] },
      { kind: "say", role: "pm", move: "close", en: "Most convincing platform demo we've had all year — live timed fault-injection rollback, concrete before-and-after lead times, transparent team onboarding requirements, and a monthly drill cadence to keep the numbers honest. Let's schedule service migrations next week. Thanks!", zh: "今年最具说服力的平台 Demo——现场计时故障回滚、清晰前后对比指标、透明的团队接入要求，还有用每月演练守住真实数据。下周就开始排业务服务迁移。谢啦！" },
    ],
  }},
  // ---- debug-help (求助 Debugging 会) ----
  "debug-help-backend": { version: "v7", task: {
    kind: "meeting", title: "求助 · 后端", setting: "调试求助会。你是后端，排查间歇 500。",
    roles: [{ key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "fullstack", label: "全栈工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "devops", move: "open", en: "Thanks for booking a focused twenty-minute debug huddle instead of throwing a vague 'prod is broken' ping into Slack. Backend, walk us straight through the exact symptom, what you've already ruled out, and the specific help you need from platform right now.", zh: "谢谢约这个二十分钟聚焦调试会，而不是在 Slack 丢一句模糊的「生产挂了」。后端直接讲准确现象、你已经排除了什么，以及现在具体需要平台这边帮你做什么。" },
      { kind: "say", role: "qa", move: "update", en: "Adding one quick data point before you dive in — my nightly synthetic export job consistently reproduces the HTTP 500 on roughly 0.8 percent of large tenant exports over twenty thousand rows, so this is definitely real and reproducible, not a random transient blip.", zh: "你展开前补一条数据——我每晚大租户合成导出任务在超过两万行的请求上稳定复现大概百分之零点八的 HTTP 500，所以这绝对是真实可复现的问题，不是偶发抖动。" },
      { kind: "act", expect: "update", brief: "Ask for help well: symptom with rate, ruled-out items, hypothesis and missing evidence, and a specific timeboxed ask.", timeLimitSec: 30, focus: ["现象量化", "已排除项", "具体请求带时间盒"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Really crisp prep — ruling out disk saturation, container OOM kills, and registry latency already saves us forty minutes of guesswork. What exact signal in your application traces points specifically to a database query timeout rather than connection-pool starvation?", zh: "准备得太干脆了——把磁盘满、容器 OOM 和镜像延迟先排掉直接省了我们四十分钟瞎猜。你应用 trace 里的哪个具体信号让你怀疑是数据库查询超时而不是连接池耗尽？" },
      { kind: "act", expect: "answer", brief: "Cite the trace evidence and ask for a slow-query log pull.", timeLimitSec: 30, focus: ["trace 证据", "慢查询日志请求"] },
      { kind: "act", expect: "ask", to: "devops", brief: "Ask DevOps whether you can get read-only access to the slow-query dashboard for the next twenty-four hours so you can verify your index fix directly after deploying to staging.", timeLimitSec: 30, focus: ["申请只读慢查询观测权限", "闭环验证修复效果"] },
      { kind: "say", role: "devops", move: "answer", to: "learner", en: "Absolutely — I'm granting your engineer role read-only access to the RDS slow-query insights dashboard right now, and I'll drop the filtered export of last night's 0.8 percent spike into the incident thread in five minutes.", zh: "没问题——我现在就给你开通 RDS 慢查询洞察看板的只读权限，五分钟内再把昨晚那波百分之零点八超时的过滤日志发进事故串里。" },
      { kind: "say", role: "fullstack", move: "close", en: "That's how a debug huddle should run — quantified rate, ruled-out dead ends, trace-backed hypothesis, and a tight timeboxed log pull. We just shaved at least an hour off root-causing this 500. Let's correlate logs right now. Thanks!", zh: "调试求助会就该这么开——量化出错率、列清已排除死胡同、拿 trace 支撑假设，再提带时间盒的精准日志请求。定位这个 500 至少省了一小时。马上关联日志。谢啦！" },
    ],
  }},
  "debug-help-fullstack": { version: "v7", task: {
    kind: "meeting", title: "求助 · 全栈", setting: "调试求助会。你是全栈，排查跨层间歇 bug。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Quick cross-layer debug huddle — thanks for bringing the order IDs upfront, fullstack. We've got thirty minutes before sprint review, so hit us with the exact failure rate, what causes you've already eliminated, and what cross-layer data you need to confirm your hypothesis.", zh: "快速跨层调试会——谢谢全栈提前把订单号都带齐。离冲刺评审还有三十分钟，直接抛精确失败率、你已经排掉的原因，以及还需要什么跨层数据来验证假设。" },
      { kind: "say", role: "frontend", move: "update", en: "Adding the client telemetry slice — roughly 2.1 percent of completed card payments stay visually stuck on 'processing' in the browser even though Stripe sends the receipt email seconds later. Refreshing the page manually immediately shows 'paid.'", zh: "补充客户端遥测切片——大概百分之二点一的银行卡成功支付在浏览器里一直停在「处理中」，尽管几秒后 Stripe 已经发了收据邮件。用户手动刷新页面后马上就显示「已支付」。" },
      { kind: "act", expect: "update", brief: "Ask for help: symptom with rate, ruled-out causes, the race hypothesis and missing trace correlation, and a timeboxed ask of backend.", timeLimitSec: 30, focus: ["现象量化", "已排除", "trace 关联请求"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "That race hypothesis between webhook commit and frontend status polling makes total sense. Which exact fields and timestamp precision do you need pulled from my backend webhook logs so I hand you the right correlation dataset on the first try?", zh: "webhook 提交和前端状态轮询之间撞竞态的假设太合理了。你需要从我后端 webhook 日志里拉哪几个确切字段和时间戳精度，我好一次就把对齐数据给到位？" },
      { kind: "act", expect: "answer", brief: "Specify callback-ID-to-order-ID correlation and propose an hour together today.", timeLimitSec: 30, focus: ["关联字段", "今日一小时"] },
      { kind: "act", expect: "ask", to: "frontend", brief: "Ask frontend whether the client polling loop stops permanently after receiving an intermediate 'processing' response with an HTTP 304 cache hit.", timeLimitSec: 30, focus: ["排查客户端 304 缓存截断轮询", "双线交叉验证"] },
      { kind: "say", role: "frontend", move: "answer", to: "learner", en: "Whoa — let me check our fetch wrapper right now... yes! We didn't set cache-control no-store on the status poll, so CDN edge caching could absolutely serve a stale 'processing' body for five seconds right after webhook commit!", zh: "哇——我马上看一眼 fetch 封装……中了！状态轮询没加 cache-control no-store，webhook 提交后边缘缓存完全可能把旧的「处理中」结果多顶五秒！" },
      { kind: "say", role: "qa", move: "close", en: "Boom — clean evidence-led debugging just nailed both sides of the seam in ten minutes. Backend and fullstack correlate callback IDs to order IDs for an hour today while frontend audits no-store headers on polling. Awesome teamwork!", zh: "漂亮——证据驱动的调试十分钟就把接缝两边都锁死了。今天后端和全栈花一小时关联回调 ID 与订单 ID，前端同步修轮询的 no-store 响应头。配合太默契了！" },
    ],
  }},
  "debug-help-frontend": { version: "v7", task: {
    kind: "meeting", title: "求助 · 前端", setting: "调试求助会。你是前端，排查仅生产白屏。",
    roles: [{ key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "backend", label: "后端工程师", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "devops", move: "open", en: "Debug huddle for the production-only checkout white screen. Before we touch CDN rules or roll back blindly, frontend, lay out the exact environment matrix for us — where it reproduces, where it's clean, what you've already tested, and what access or signal is blocking you.", zh: "仅生产结算页白屏调试会。在动 CDN 规则或盲目回滚之前，前端先把准确的环境矩阵摊出来——哪儿复现、哪儿正常、你已经试过什么，以及缺什么权限或信号把你卡住了。" },
      { kind: "say", role: "qa", move: "update", en: "I ran our cross-browser matrix across Chrome, Firefox, Edge, and Safari just now — every Chromium browser and staging environment renders fine, while Safari 17 on production consistently throws a blank root div right after hydration.", zh: "刚把 Chrome、Firefox、Edge 和 Safari 跨浏览器矩阵全跑了一遍——所有 Chromium 浏览器和 staging 环境都完全正常，唯独生产环境上的 Safari 17 在 hydration 之后稳定渲染空白根节点。" },
      { kind: "act", expect: "update", brief: "Ask for help: env matrix, tried items, evidence-backed hypothesis, and the specific access you need (sourcemap/canary) with impact.", timeLimitSec: 30, focus: ["环境矩阵", "已试项", "具体访问请求+影响"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Got it — Safari 17 production-only is super narrow. Before I open private sourcemap upload privileges on the production pipeline though, why can't you simply run a local production build in Safari 17 and inspect the unminified stack trace on your laptop?", zh: "明白——仅限生产 Safari 17 范围很窄。不过在我给生产流水线开私有 sourcemap 上传权限前，为什么不能直接在你本机跑一份生产构建用 Safari 17 看未压缩报错栈？" },
      { kind: "act", expect: "answer", brief: "Explain the minified trace is unreadable without sourcemaps and local build differs.", timeLimitSec: 30, focus: ["minified 不可读", "本地构建差异"] },
      { kind: "act", expect: "ask", to: "devops", brief: "Ask DevOps whether CDN edge minification or Brotli asset rewriting is enabled in production but disabled in staging, which could explain the build delta.", timeLimitSec: 30, focus: ["排查生产与 staging CDN 构建差异", "定位根因"] },
      { kind: "say", role: "devops", move: "answer", to: "learner", en: "Good catch — Cloudflare Auto-Minify is toggled on for our production zone and off in staging, and it's known to strip certain regex escapes in Safari 17! Let me enable private Sentry sourcemaps AND compare the edge-rewritten bundle hash right now.", zh: "抓太准了——生产域名开了 Cloudflare 自动压缩而 staging 没开，那玩意儿已知会在 Safari 17 里误删某些正则转义！我现在立马开私有 Sentry sourcemap，同时比对边缘改写后的 bundle 哈希。" },
      { kind: "say", role: "backend", move: "close", en: "That environment matrix plus edge-minification question just saved us hours of chasing ghosts. DevOps enables private sourcemap upload and audits the production CDN rewrite flag right now so we resolve Safari 17 cleanly. Thanks everyone!", zh: "那个环境矩阵加上边缘压缩追问直接省了好几个小时抓瞎。DevOps 现在开私有 sourcemap 上传并查生产 CDN 改写开关，咱们彻底把 Safari 17 问题清掉。谢谢大家！" },
    ],
  }},
  "debug-help-qa": { version: "v7", task: {
    kind: "meeting", title: "求助 · 测试", setting: "调试求助会。你是测试，排查 flaky 用例。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "devops", label: "DevOps 工程师", voice: "Katerina" }, { key: "fullstack", label: "全栈工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Debug huddle on the flaky payment-callback integration test that has failed three PRs since yesterday morning. QA, walk us through the exact failure rate, log evidence, and how we can tell whether we're staring at a sloppy test wait or a genuine product concurrency bug.", zh: "关于昨天早上以来拦了三个 PR 的 flaky 支付回调用例调试会。QA 带我们过一遍准确失败率、日志证据，以及怎么判断我们面对的是测试等待写太短，还是产品真有并发竞态 bug。" },
      { kind: "say", role: "devops", move: "update", en: "Adding CI infrastructure context — our shared runner pool hit eighty-five percent CPU saturation during peak morning merges, so any test relying on tight wall-clock timing assumptions definitely shows elevated jitter right around 10 a.m.", zh: "补一条 CI 基建背景——上午合入高峰期共享 runner 池 CPU 打到百分之八十五，所以任何依赖紧凑墙钟时间假设的测试，在上午十点前后抖动都会明显升高。" },
      { kind: "act", expect: "update", brief: "Ask for help: failure rate and log evidence, race-vs-wait hypotheses and how to distinguish, a timeboxed dev ask, and the no-disable stance.", timeLimitSec: 30, focus: ["失败率+证据", "假设可区分", "不 disable"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "I hear your two hypotheses, and they're both plausible — but right now this one flaky test is blocking four engineers from merging before Thursday's code freeze. Why not just skip or disable it for forty-eight hours to unblock the team and investigate next week?", zh: "你提的两个假设都有道理——但眼下这一条 flaky 用例把四位工程师卡在周四代码冻结前合不进去。为什么不先 skip 或 disable 它四十八小时放行大家，下周再慢慢查？" },
      { kind: "act", expect: "answer", brief: "Explain if it's a real race the test is doing its job; disabling hides a product bug.", timeLimitSec: 30, focus: ["真竞态则测试有价值", "disable 掩盖缺陷"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask backend to pair for thirty minutes right after this call to add timestamped locking logs inside the callback handler so the next single failure proves race versus wait conclusively.", timeLimitSec: 30, focus: ["请求 30 分钟结对加诊断日志", "一击区分真竞态或等待问题"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Deal — thirty minutes right after this huddle works for me. We'll log the exact transaction-commit and callback-arrival microsecond timestamps on a scratch branch and run twenty parallel iterations to settle it before lunch.", zh: "成交——散会后立刻结对三十分钟没问题。我们在临时分支打上事务提交和回调到达的微秒级时间戳，并发跑二十次，午饭前就能一锤定音。" },
      { kind: "say", role: "fullstack", move: "close", en: "Respect to QA for holding the quality bar without slowing delivery blindly — refusing to blindly disable a potentially real money-path race and pairing for thirty minutes to separate signal from CI jitter is textbook engineering discipline. Thanks both!", zh: "佩服 QA 既守住质量底线又不盲目卡交付——拒绝随便 disable 可能是真涉资竞态的用例，并用三十分钟结对把真信号和 CI 抖动彻底拆开，教科书级的工程纪律。谢谢两位！" },
    ],
  }},
  "debug-help-devops": { version: "v7", task: {
    kind: "meeting", title: "求助 · DevOps", setting: "调试求助会。你是 DevOps，排查部署失败。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "platform", label: "平台团队", voice: "Katerina" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Thanks for jumping on this cross-team debug huddle with Platform, DevOps. Our staging deploys failed four times since midnight and Thursday's release rehearsal depends on a green pipeline. Lay out the timeline, what you've already eliminated, and what you need from Platform.", zh: "谢谢 DevOps 拉平台团队开这次跨组调试会。午夜以来 staging 部署已经连续失败四次，周四发布演练全靠这条流水线跑绿。把时间线、你已经排除的项，以及需要平台配合的事直接讲清。" },
      { kind: "say", role: "platform", move: "update", en: "Quick check from the Platform side before we dig in — our central container registry status dashboard is completely green with normal API latency and zero 5xx errors across US-East, so this doesn't look like a registry outage on our end.", zh: "展开前平台侧先同步一下——我们中心镜像仓库状态看板全绿，美东 API 延迟正常且零 5xx，所以看起来不是我们这边的仓库宕机。" },
      { kind: "act", expect: "update", brief: "Ask for help: failure timeline, checked-and-ruled-out items, the bandwidth hypothesis, a specific platform ask, and impact plus escalation plan.", timeLimitSec: 30, focus: ["时间线", "已排除", "平台请求+升级"] },
      { kind: "say", role: "platform", move: "question", to: "learner", en: "Interesting — you ruled out IAM tokens, cluster disk pressure, and DNS resolution cleanly. What concrete comparison evidence makes you suspect cross-region egress bandwidth throttling rather than an issue inside your own Kubernetes node pool?", zh: "有意思——你把 IAM 令牌、集群磁盘压力和 DNS 解析全干净排掉了。是什么具体的对比证据让你怀疑是跨区域出口带宽限速，而不是你们自己 K8s 节点池内部问题？" },
      { kind: "act", expect: "answer", brief: "Cite that other services pull fine and the image is 2.1GB, ask to confirm bandwidth or enable cache.", timeLimitSec: 30, focus: ["对比证据", "确认带宽/开缓存"] },
      { kind: "act", expect: "ask", to: "platform", brief: "Ask Platform how quickly they can provision a regional pull-through cache mirror — and whether a temporary egress-cap bump can unblock today's staging runs while the cache spins up.", timeLimitSec: 30, focus: ["追问缓存落地时效", "争取临时带宽解堵双保险"] },
      { kind: "say", role: "platform", move: "answer", to: "learner", en: "Seeing that 2.1-gigabyte image size versus the 120-megabyte healthy services clinches it — our NAT gateway throttles sustained pulls past 500 megabytes. I can lift the staging NAT cap within twenty minutes and provision your regional pull-through cache by tomorrow afternoon.", zh: "看到 2.1G 镜像和 120M 正常服务的对比直接破案了——我们的 NAT 网关会对超过 500M 的持续拉取限速。二十分钟内我先提掉 staging NAT 限额，明天下午前把区域拉取缓存给你开出来。" },
      { kind: "say", role: "pm", move: "close", en: "Incredible turnaround — sharp comparative evidence broke the stalemate in minutes. Platform lifts the temporary NAT cap in twenty minutes to unblock QA today and enables the regional cache tomorrow ahead of Thursday's release window. Thanks everyone!", zh: "神速反转——犀利的对比证据几分钟就打破僵局。平台二十分钟内先提临时 NAT 限额解堵今天测试，明天在周四发布窗口前上好区域缓存。谢谢各位！" },
    ],
  }},
  // ---- flagship meetings unified into the composition layer (review phase 4, P2-B; upgraded v7) ----
  "standup-frontend": { version: "v7", task: {
    "kind": "meeting",
    "title": "每日站会 · 结算页冲刺",
    "setting": "冲刺第 8 天每日站会，PM 主持，后端 / 测试 / 前端依次更新，穿插提问。你是前端。",
    "roles": [
      { "key": "pm", "label": "项目经理", "voice": "Ryan" },
      { "key": "backend", "label": "后端工程师", "voice": "Jennifer" },
      { "key": "qa", "label": "测试工程师", "voice": "Katerina" }
    ],
    "turns": [
      {
        "kind": "say", "role": "pm", "move": "open",
        "en": "Morning everyone, quick standup — checkout sprint, day eight, with Thursday's test entry coming right up. Around the room: yesterday, today, and any blockers. Keep it crisp around thirty seconds each, and flag anything needing a cross-team decision today. Backend, start us off.",
        "zh": "大家早，快速站会——结算页冲刺第八天，周四测试准入马上到了。按顺序讲：昨天、今天、阻塞。每人精炼到三十秒左右，需要今天跨组拍板的事标出来。后端先来。"
      },
      {
        "kind": "say", "role": "backend", "move": "update",
        "en": "Yesterday I officially froze the payments response schema and published the live mock server with 403 and 429 error cases, so frontend should be completely unblocked on TypeScript types. Today I'm finishing the refund endpoint and contract tests. No blockers from my side.",
        "zh": "昨天我正式冻结了支付返回 schema，还把带 403 和 429 错误场景的在线 mock 服务发上去了，前端 TypeScript 类型应该完全不卡了。今天收尾退款端点和契约测试。我这边没阻塞。"
      },
      {
        "kind": "say", "role": "qa", "move": "update",
        "en": "Twenty-four payment test cases written, eighteen executed, and all eighteen are green on happy paths. Today I'm finishing the remaining six edge cases. My blocker is staging — it failed two container deploys last night and is still intermittently dropping connections.",
        "zh": "二十四条支付用例写完，已执行十八条主路径全绿。今天跑完剩下六条边界用例。我的阻塞是 staging——昨晚两次容器部署失败，现在还间歇断连。"
      },
      {
        "kind": "say", "role": "qa", "move": "question", "to": "backend",
        "en": "Backend, quick check while we're together — is that staging instability caused by your latest payments deploy or a platform issue? I need to know before noon so I can tell whether Thursday's test entry holds or needs a fallback plan.",
        "zh": "后端，趁都在确认一句——staging 不稳是你们最新支付部署引起的，还是平台问题？我中午前得知道，好判断周四测试准入能不能保住，还是得启备选方案。"
      },
      {
        "kind": "say", "role": "backend", "move": "answer", "to": "qa",
        "en": "It's definitely the platform image-pull timeout across US-East, not our payments change — DevOps already confirmed the NAT throttling clue and is lifting the cap right now. I'll re-verify a clean staging deploy and ping you by noon.",
        "zh": "确定是美东平台镜像拉取超时，不是我们支付代码改动——DevOps 已经锁死 NAT 限速线索正在提额。我中午前重新验一次干净部署然后通知你。"
      },
      {
        "kind": "act", "expect": "update",
        "brief": "Give your 30-second frontend update: yesterday / today / one blocker with a specific ask and deadline.",
        "timeLimitSec": 30, "focus": ["昨天/今天/阻塞", "请求带时间"]
      },
      {
        "kind": "say", "role": "pm", "move": "question", "to": "learner",
        "en": "Frontend, thanks for flagging that dependency early. If the final schema mock adjustment slips past this afternoon, does our checkout milestone automatically slip too? Walk me through concrete options rather than just the risk so I can decide cleanly.",
        "zh": "前端，谢谢早点把依赖抛出来。万一最终 schema mock 调整拖过今天下午，结算页里程碑会自动跟着延吗？别只抛风险，给我讲清楚实际有哪些选项，我好干脆拍板。"
      },
      {
        "kind": "act", "expect": "answer",
        "brief": "State the impact and two options (mock-first vs re-sequence) with your recommendation.",
        "timeLimitSec": 45, "focus": ["影响讲清", "两个选项", "推荐与理由"]
      },
      {
        "kind": "say", "role": "pm", "move": "close",
        "en": "Great standup. I've logged the staging noon re-check with Backend and DevOps plus frontend's mock-first sequence so checkout stays on track even if an upstream tweak lands late. Drop updates in the channel if anything shifts — same time tomorrow.",
        "zh": "很高效的站会。我记下了后端和 DevOps 中午复核 staging，以及前端 mock 优先的排期选项，就算上游微调晚点落地结算也不掉链子。有变化频道同步——明天同一时间。"
      }
    ]
  } },
  "kickoff-backend": { version: "v7", task: {
    "kind": "meeting",
    "title": "项目动员会 · 导出平台",
    "setting": "导出平台动员会，PM 主持，产品讲问题、前端讲依赖，你代表后端提案并参与问答。",
    "roles": [
      { "key": "pm", "label": "项目经理", "voice": "Ryan" },
      { "key": "pm-product", "label": "产品经理", "voice": "Katerina" },
      { "key": "frontend-lead", "label": "前端负责人", "voice": "Jennifer" },
      { "key": "qa-lead", "label": "测试负责人", "voice": "Kiki" }
    ],
    "turns": [
      {
        "kind": "say", "role": "pm", "move": "open",
        "en": "Welcome everyone to the export platform kickoff. Our goal in the next forty minutes is concrete: leave with a shared delivery plan, dated milestones, and named owners — not open-ended brainstorming. Product frames the problem first, frontend shares dependencies, then backend walks us through the architecture plan.",
        "zh": "欢迎参加导出平台动员会。接下来四十分钟目标很明确：带着共识交付计划、带日期的里程碑和明确 owner 离开，不搞发散闲聊。产品先框定问题，前端同步依赖，然后后端讲技术方案。"
      },
      {
        "kind": "say", "role": "pm-product", "move": "update",
        "en": "To anchor the room on evidence: enterprise accounts still can't export audit reports by department, and we lost three mid-market renewals directly over it last quarter. Our v1 MVP is strictly department-scoped CSV export; custom report themes and advanced filter builders are explicitly out of scope.",
        "zh": "用证据帮全场锚定问题：企业客户目前没法按部门导出审计报表，上季度我们直接为此丢了三家续约。v1 MVP 严格限定为按部门权限的 CSV 导出；自定义主题和高级筛选构建器明确不做。"
      },
      {
        "kind": "say", "role": "frontend-lead", "move": "update",
        "en": "From frontend, our hard dependencies before integration are frozen design tokens and working API mocks with real error payloads. If backend can freeze the contract in week one, my team can build all table and download components in parallel without losing a single day.",
        "zh": "前端这边，联调前的硬依赖是冻结设计 token 和带真实错误载荷的可用 API mock。如果后端能在第一周冻结契约，我团队就能并行把表格和下载组件全做完，一天不耽误。"
      },
      {
        "kind": "act", "expect": "update",
        "brief": "Propose contract-first: week-1 freeze plus mocks, the two-step migration, and the no-breaking commitment.",
        "timeLimitSec": 45, "focus": ["contract-first", "两步迁移", "兼容承诺"]
      },
      {
        "kind": "say", "role": "qa-lead", "move": "question", "to": "learner",
        "en": "Love the contract-first week-one freeze and backward-compatible migration commitment. One practical question from QA — how do we actually test that database migration lock and rollback behavior cleanly without touching production data or discovering surprises on release day?",
        "zh": "非常赞成第一周契约优先冻结和向后兼容迁移承诺。QA 问个实操问题——我们怎么在不碰生产数据的前提下，把数据库迁移锁表和回滚行为真正测透，避免上线日踩雷？"
      },
      {
        "kind": "act", "expect": "answer",
        "brief": "Explain the staging rehearsal with resettable data and the off-peak window.",
        "timeLimitSec": 45, "focus": ["staging 演练", "可重置数据", "低峰窗口"]
      },
      {
        "kind": "act", "expect": "ask", "to": "pm",
        "brief": "Ask the PM to lock the contract-freeze date today so downstream teams can plan.",
        "timeLimitSec": 30, "focus": ["请求定日期", "说明下游影响"]
      },
      {
        "kind": "say", "role": "pm", "move": "answer", "to": "learner",
        "en": "Agreed and locked — contract freeze is officially Friday of week one at 4 p.m., and I'm putting it in the milestone tracker right now. We'll lock the production migration window right after your staging rehearsal telemetry clears DBA review.",
        "zh": "同意并锁定——契约冻结正式定在第一周周五下午四点，我马上写进里程碑看板。生产迁移窗口等你 staging 演练实测数据过完 DBA 评审就立刻敲定。"
      },
      {
        "kind": "say", "role": "pm", "move": "close",
        "en": "Crisp kickoff — plan agreed across every workstream: contract freeze Friday week one, end-to-end demo week two, production release week four, with staging migration rehearsal and named owners logged in the minutes. Escalation paths are clear. Let's build!",
        "zh": "非常干脆的动员会——各工作流计划完全对齐：第一周周五冻结契约、第二周端到端 demo、第四周生产发布，staging 迁移演练和各环节 owner 全部入纪要。升级路径清晰。开干！"
      }
    ]
  } },
  "design-critique-backend": { version: "v7", task: {
    "kind": "meeting",
    "title": "API 设计评审 · 导出接口",
    "setting": "导出 API 设计评审，产品主持，前端与测试质询，你代表后端答辩并向产品提问。",
    "roles": [
      { "key": "pm-product", "label": "产品经理", "voice": "Katerina" },
      { "key": "frontend", "label": "前端工程师", "voice": "Jennifer" },
      { "key": "qa", "label": "测试工程师", "voice": "Ryan" }
    ],
    "turns": [
      {
        "kind": "say", "role": "pm-product", "move": "open",
        "en": "Welcome to the export API design critique ahead of Friday's contract freeze. Backend already shared the OpenAPI draft, so today we're pressure-testing error semantics, scale limits, and customer messaging against our enterprise user story. Better to catch every awkward edge case right now than after freeze.",
        "zh": "欢迎参加周五契约冻结前的导出 API 设计评审。后端已经提前发了 OpenAPI 草稿，今天我们对照企业用户故事，重点压测错误语义、量级上限和对外口径。趁现在把刁钻边界全揪出来，比冻结后返工强得多。"
      },
      {
        "kind": "say", "role": "frontend", "move": "question", "to": "learner",
        "en": "The happy-path response schema is super clean, backend. One blocking catch on errors though — your spec returns the exact same generic 400 code for both 'department access forbidden' and 'report not found.' Without distinct status codes my UI can't show the right recovery guidance. Can we split those before Friday's freeze?",
        "zh": "主路径返回结构非常干净，后端。不过错误码有个 blocker——你的规格把「无部门权限」和「报表不存在」全返回成同一个笼统的 400。没有独立状态码，我前端没法给用户正确的恢复指引。周五冻结前能拆清楚吗？"
      },
      {
        "kind": "act", "expect": "answer",
        "brief": "Acknowledge the gap, propose distinct 403/404, and commit to it before freeze.",
        "timeLimitSec": 45, "focus": ["承认缺口", "403/404 替代", "冻结前承诺"]
      },
      {
        "kind": "say", "role": "qa", "move": "update",
        "en": "Glad we're splitting 403 and 404 cleanly. On my side, I need deterministic negative test cases for both the ten-thousand-row cap and the async job fallback, so the OpenAPI spec also needs explicit 429 retry-after headers and status codes rather than leaving retry behavior implicit.",
        "zh": "很开心看到 403 和 404 拆干净了。我这边需要为一万行上限和异步任务降级写确定性异常用例，所以 OpenAPI 规格也必须显式写明 429 retry-after 请求头和状态码，别把重试行为留成隐含约定。"
      },
      {
        "kind": "act", "expect": "ask", "to": "pm-product",
        "brief": "Ask product how to message the row cap to customers without losing trust.",
        "timeLimitSec": 30, "focus": ["对客口径", "上限即保护"]
      },
      {
        "kind": "say", "role": "pm-product", "move": "answer", "to": "learner",
        "en": "Great instinct checking the customer framing — let's position it as reliability protection: 'exports over ten thousand rows run automatically as a background job so your browser never times out.' I'll align the in-app banner and help docs so engineering and customer success tell one consistent story.",
        "zh": "很棒的产品敏感度——我们把它定位成可靠性保护：「超过一万行的导出会自动转后台任务执行，保证浏览器绝不超时。」我会对齐页内提示条和帮助文档，确保工程和客户成功讲一个一致的故事。"
      },
      {
        "kind": "say", "role": "pm-product", "move": "close",
        "en": "Awesome design review — 403 and 404 split cleanly, explicit 429 retry-after headers documented for QA, and background-job messaging framed as customer protection. OpenAPI freezes Friday at 4 p.m. That is a much sharper, safer contract. Thanks everyone!",
        "zh": "非常高质量的设计评审——403 和 404 拆分清晰，给 QA 补齐显式 429 retry-after 请求头，后台任务也定调为客户保护口径。OpenAPI 周五下午四点准时冻结。这份契约清晰安全多了。谢谢大家！"
      }
    ]
  } },

  // ---- Phase C2 high-leverage role-depth meetings (+19 -> 92 total meetings) ----
  ...phaseCMeetingScripts,
};
