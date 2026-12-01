// V2 meeting layer (owner direction 2026-11-30; unified in review phase 4):
// the SINGLE home of every meeting script — all 73 meeting-bearing packs,
// including the three former flagships (standup-frontend / kickoff-backend /
// design-critique-backend). Composed onto the base packs in index.ts, which
// appends the meeting and takes the published version from here (single
// version strategy). async-message is solo async writing — no meeting.
// Each script: facilitator opens → role updates → natural Q&A → the learner
// (the pack's role) acts → close. Scripted participants are simulation only.
import type { WorkplaceTask } from "../scenario";

type MeetingTask = Extract<WorkplaceTask, { kind: "meeting" }>;
export const meetingScripts: Record<string, { version: string; task: MeetingTask }> = {
  // ---- standup (每日站会) — learner gives their update + answers a追问 ----
  "standup-backend": { version: "v5", task: {
    kind: "meeting", title: "每日站会 · 后端", setting: "冲刺站会，PM 主持，前端/测试/后端依次更新。你是后端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Alright everyone, let's keep this tight — we're on day eight of the checkout sprint. Same format as usual: what you finished yesterday, what you're tackling today, and anything that's blocking you. Try to keep it to about thirty seconds each so we leave room for questions. Frontend, do you want to kick us off?", zh: "好，大家抓紧一点——结算页冲刺已经第八天了。还是老规矩：昨天完成了什么、今天打算做什么、有没有什么卡住你的。每人尽量控制在三十秒左右，留点时间讨论。前端，你先来开个场？" },
      { kind: "say", role: "frontend", move: "update", en: "Sure. Yesterday I got the checkout components finished and matched them against the latest design specs — the card layout and the empty states are all in place. Today I'm planning to wire up the payments API. The one thing blocking me is that the response schema isn't frozen yet, so I can't really lock down the types until backend settles the field names.", zh: "好。昨天我把结算页组件做完了，也对齐了最新的设计稿——卡片布局和空状态都到位了。今天打算接支付 API。唯一卡住我的是返回的 schema 还没冻结，后端不定下字段名，我这边类型就定不下来。" },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Quick question for backend while we're here — when do you think the payments schema will actually be frozen? I'd really like to get a mock or a frozen schema today if possible, otherwise I'm going to lose most of tomorrow just waiting or reworking the wiring.", zh: "趁这会儿问后端一句——支付 schema 大概什么时候能真正冻结？如果可以的话我今天就想拿到 mock 或者冻结的 schema，不然明天大半时间都得耗在等待或者返工接线上。" },
      { kind: "act", expect: "answer", brief: "Give the freeze timing and commit to a mock today so frontend isn't blocked.", timeLimitSec: 30, focus: ["冻结时间", "mock 承诺"] },
      { kind: "act", expect: "update", brief: "Give your 30-second backend update: endpoint done, migration today, the table-lock risk and the decision you need.", timeLimitSec: 30, focus: ["昨天/今天", "锁表风险", "需要的决定"] },
      { kind: "say", role: "pm", move: "close", en: "Good, thanks everyone. So I'm logging two things: the schema freeze and mock commitment from backend, and we'll keep an eye on the migration lock risk. If anything shifts, flag it in the channel rather than waiting for tomorrow. Same time tomorrow — let's get to it.", zh: "好，谢谢大家。我记两件事：后端的 schema 冻结和 mock 承诺，还有迁移锁表的风险我们持续盯着。有变化就在频道里说，别等到明天。明天同一时间——开工吧。" },
    ],
  }},
  "standup-fullstack": { version: "v6", task: {
    kind: "meeting", title: "每日站会 · 全栈", setting: "冲刺站会，PM 主持。你是全栈，负责下单纵切。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Morning all, quick standup. We're mid-sprint on the order flow, so yesterday, today, blockers — keep it short and we'll dig into anything that needs the whole group. QA, you want to start?", zh: "早，快速站会。下单流程正在冲刺中，还是昨天、今天、阻塞——简短点，需要全组讨论的我们再展开。QA 你先来？" },
      { kind: "say", role: "qa", move: "update", en: "I've written the payments test cases and executed eighteen of them so far, all green. Today I'll finish the rest and start regressing the sev-two fix. My blocker is staging — it failed two deploys last night and it's been flaky, which puts Thursday's test entry at risk if we can't stabilise it.", zh: "支付用例我已经写完了，目前执行了十八条，全绿。今天把剩下的跑完，再回归那个 sev-2 修复。我的阻塞是 staging——昨晚两次部署失败，一直不稳，要是稳定不下来，周四的测试准入就有风险。" },
      { kind: "act", expect: "update", brief: "Give your fullstack update: the happy-path slice is demo-able, error paths next, and the callback race risk.", timeLimitSec: 30, focus: ["可 demo 纵切", "下一步", "竞态风险"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Hold on — you flagged a callback race on the order slice. Is that purely a frontend state issue, or are we talking about a cross-layer seam where backend needs to change something before we wire error paths?", zh: "等一下——你刚才提到下单纵切有回调竞态风险。这纯属前端状态问题，还是跨层接缝，需要我们后端先配合改点什么才能接着做异常路径？" },
      { kind: "act", expect: "answer", brief: "Explain it's a cross-layer seam, propose a spike, and say what you need from backend.", timeLimitSec: 45, focus: ["跨层接缝", "spike 提议", "需要后端配合"] },
      { kind: "say", role: "pm", move: "close", en: "Right, so the spike on the callback race is owned and I'll log the staging risk with DevOps. Let's not let that one slide until Thursday. Anything else? No? Alright, same time tomorrow.", zh: "好，回调竞态的 spike 有人认领了，staging 风险我会跟 DevOps 一起记下来，别拖到周四才管。还有别的吗？没有？好，明天同一时间。" },
    ],
  }},
  "standup-qa": { version: "v6", task: {
    kind: "meeting", title: "每日站会 · 测试", setting: "冲刺站会，PM 主持。你是测试工程师。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "backend", label: "后端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Okay team, standup time. Yesterday, today, blockers — thirty seconds each, and let's surface anything that threatens the test entry date early. Backend, go ahead.", zh: "好，站会时间。昨天、今天、阻塞——每人三十秒，威胁测试准入日期的事早点抛出来。后端你先。" },
      { kind: "say", role: "backend", move: "update", en: "The orders endpoint is done and contract tests are green. Today I'm writing the migration script. One thing I want to flag early: it locks the table for about two minutes, so I'll need DBA review and we should agree on an off-peak window before release day rather than scrambling at the last minute.", zh: "orders 端点完成了，契约测试全绿。今天写迁移脚本。有件事想提前说：它会锁表大概两分钟，所以需要 DBA 评审，我们最好在发布日前就定好低峰窗口，别到最后手忙脚乱。" },
      { kind: "act", expect: "update", brief: "Give your QA update with numbers: cases written/executed, the staging blocker, and its impact on Thursday's entry.", timeLimitSec: 30, focus: ["覆盖数字", "staging 阻塞", "准入影响"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Got it — I saw those two failed deploys on staging last night. How hard does this hit Thursday's test entry, and by when do you need either a clean staging build or a fallback environment so you aren't losing the whole day?", zh: "明白——昨晚 staging 那两次部署失败我也看到了。这到底会多大程度影响周四测试准入？你最晚什么时候需要稳定 staging 或替代环境，才不至于白白耗掉一整天？" },
      { kind: "act", expect: "answer", brief: "State the impact and ask DevOps for a stable or fallback env by a deadline, with a re-check time.", timeLimitSec: 30, focus: ["影响", "环境请求带截止", "复核时间"] },
      { kind: "say", role: "pm", move: "close", en: "Alright, the environment ask is logged with a deadline and a re-check time, so we'll know by tomorrow noon whether entry is still on track. Thanks all — same time tomorrow.", zh: "好，环境请求带截止和复核时间记下了，明天中午前就能知道准入是否还来得及。谢谢大家——明天同一时间。" },
    ],
  }},
  "standup-devops": { version: "v6", task: {
    kind: "meeting", title: "每日站会 · DevOps", setting: "冲刺站会，PM 主持。你是 DevOps 工程师。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Standup, let's go. Yesterday, today, blockers. I especially want to hear anything that could move Thursday's release window. QA, start us off.", zh: "站会，开始。昨天、今天、阻塞。我特别想听任何可能影响周四发布窗口的事。QA 先来。" },
      { kind: "say", role: "qa", move: "update", en: "Execution is moving — most cases are done — but staging failed two deploys last night and it's still unstable. If it's not reliable by tomorrow, Thursday's test entry slips, so I need DevOps to either fix it or point me at a fallback environment today.", zh: "执行在推进——大部分用例跑完了——但 staging 昨晚两次部署失败，现在还不稳。明天之前要是还不可靠，周四测试准入就得延，所以我需要 DevOps 今天要么修好，要么给我个替代环境。" },
      { kind: "act", expect: "update", brief: "Give your DevOps update: staging deploy failures fixed with root cause, Thursday's prod window, and the secret-rotation approval dependency.", timeLimitSec: 30, focus: ["修复带根因", "发布窗口", "审批依赖"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Good to hear staging is back up. About that secret-rotation approval you mentioned — what's our hard cutoff for security sign-off, and what happens to Thursday's release window if it doesn't come through in time?", zh: "听说 staging 恢复太好了。关于你刚提的 secret 轮换审批——安全签核的硬截止是几点？要是没按时批下来，周四的发布窗口会怎么受影响？" },
      { kind: "act", expect: "answer", brief: "State the approval deadline and the slip consequence, and who you'll notify.", timeLimitSec: 30, focus: ["审批截止", "顺延后果", "通知动作"] },
      { kind: "say", role: "pm", move: "close", en: "Good. So the approval dependency is logged with a deadline, and if it slips we move the window and tell the teams today rather than surprising them Thursday. Thanks everyone.", zh: "好。审批依赖带截止记下了，要是延了我们就顺延窗口、今天通知各团队，别周四给大家一个惊吓。谢谢各位。" },
    ],
  }},
  "standup-project-manager": { version: "v6", task: {
    kind: "meeting", title: "每日站会 · 项目经理", setting: "冲刺站会，你主持并做项目侧更新。你是项目经理。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "product", label: "产品经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Alright, standup time — PM, over to you to facilitate. We're on day eight, so let's keep it tight and flag anything that needs a decision today.", zh: "好，站会时间——PM 交给你主持。第八天了，抓紧点，需要今天拍板的事标出来。" },
      { kind: "say", role: "backend", move: "update", en: "From my side, the orders endpoint is done and the migration runs today, but I still need a decision on the off-peak window — I can't lock the schedule until DBA signs off on the two-minute table lock.", zh: "我这边，orders 端点完成了，迁移今天跑，但低峰窗口还需要一个决定——DBA 不批那两分钟锁表，我排期就定不下来。" },
      { kind: "say", role: "qa", move: "update", en: "On the QA side, eighteen of twenty-four payment cases are green, but staging failed two deploys last night and is still flaky. If we can't get a stable build by tomorrow noon, Thursday's test entry is at risk of slipping.", zh: "QA 这边，二十四条支付用例里十八条全绿，但 staging 昨晚两次部署失败现在还不稳。如果明天中午前拿不到稳定环境，周四的测试准入就有顺延风险。" },
      { kind: "act", expect: "update", brief: "As PM, give the project-side update: milestone RAG, the two risks with owners, and the decision needed today.", timeLimitSec: 45, focus: ["RAG 状态", "风险带 owner", "今日决定"] },
      { kind: "say", role: "product", move: "question", to: "learner", en: "PM — if test entry slips because of staging, does our release date automatically slip too? Walk me through what options I actually have before I update stakeholders.", zh: "PM——如果测试准入因为 staging 顺延，发布日期也会跟着自动延期吗？我同步干系人之前，能给我讲清楚实际有哪些选项吗？" },
      { kind: "act", expect: "answer", brief: "Give two options with costs and a recommendation, and ask for a decision by a deadline.", timeLimitSec: 45, focus: ["两选项带代价", "推荐", "决定截止"] },
      { kind: "say", role: "backend", move: "close", en: "Thanks — I'll take the window decision to DBA today and keep the channel posted before end of day.", zh: "谢了——我今天就把窗口决定带给 DBA，下班前在频道里同步进展。" },
    ],
  }},
  "standup-product-manager": { version: "v6", task: {
    kind: "meeting", title: "每日站会 · 产品经理", setting: "工程站会，你做产品侧更新。你是产品经理。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Standup. Engineering first, then product — I want the metric signals and any decision that's waiting on a stakeholder. Backend, go.", zh: "站会。先工程后产品——我要指标信号，还有任何卡在干系人那边的决定。后端先。" },
      { kind: "say", role: "backend", move: "update", en: "Migration is today, off-peak window still pending DBA review. Otherwise the endpoint work is on track and contract tests are green.", zh: "迁移今天跑，低峰窗口还等 DBA 评审。其余端点工作按计划，契约测试全绿。" },
      { kind: "act", expect: "update", brief: "Give your product update: one metric signal with a number, the scope decision needed, and the sign-off blocker.", timeLimitSec: 30, focus: ["指标带数字", "范围决定", "签核阻塞"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Thanks for the numbers. About that stakeholder sign-off blocker — if legal or exec sign-off slips past today, frontend planning stalls tomorrow morning. What's our fallback so the team isn't spinning its wheels?", zh: "谢谢数据更新。关于你说的干系人签核阻塞——如果今天下班前没批下来，明早前端排期就会空转。我们的备选方案是什么，才不至于让大家干等？" },
      { kind: "act", expect: "answer", brief: "State the consequence, propose a fallback, and ask for sign-off by EOD.", timeLimitSec: 30, focus: ["空转后果", "fallback", "EOD 签核"] },
      { kind: "say", role: "pm", move: "close", en: "Good. I'll log the sign-off ask with the EOD deadline and the fallback so planning doesn't stall. Thanks everyone — tomorrow.", zh: "好。签核请求带下班前截止和 fallback 记下来，排期就不会空转。谢谢各位——明天见。" },
    ],
  }},
  // ---- kickoff (项目动员会) ----
  "kickoff-frontend": { version: "v5", task: {
    kind: "meeting", title: "动员会 · 前端工作流", setting: "导出平台动员会，PM 主持。你是前端代表。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "design", label: "设计师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Welcome everyone to the export platform kickoff. The goal today is to leave with a shared plan — each workstream walks us through their approach, their dependencies, and any risks they see. Product will frame the problem first, then we'll go around. Frontend, you're up first.", zh: "欢迎大家参加导出平台动员会。今天的目标是带着一个共识的计划离开——每个工作流讲讲自己的打法、依赖、还有看到的风险。产品先讲问题，然后我们挨个来。前端你先。" },
      { kind: "say", role: "backend", move: "update", en: "From the backend side, we're proposing contract-first: we freeze the API contract in week one and ship mocks right away, so frontend isn't waiting on us. Migration will be additive — no breaking changes for existing consumers — and we'll do the cleanup later after a deprecation window.", zh: "后端这边我们提议契约优先：第一周冻结 API 契约、马上给 mock，前端就不用等我们。迁移走增量——对现有消费方不 breaking——清理放到弃用窗口之后再做。" },
      { kind: "act", expect: "update", brief: "Present the frontend workstream: components→pages→integration→a11y/perf, two hard dependencies (frozen tokens, mocks), and one feasibility risk to log.", timeLimitSec: 45, focus: ["工作流顺序", "两个硬依赖", "风险登记"] },
      { kind: "say", role: "design", move: "question", to: "learner", en: "That works for us. One thing I need to pin down — when exactly do you need the design tokens frozen? I can't keep them open indefinitely, and if they shift after you've built components, that's rework for both sides.", zh: "这对我们没问题。有件事我得定下来——你们到底什么时候需要设计 token 冻结？我不能一直开着，要是你们组件都做了 token 又变，两边都得返工。" },
      { kind: "act", expect: "answer", brief: "Give a needed-by date tied to the milestone and explain the rework cost if tokens slip.", timeLimitSec: 30, focus: ["needed-by 日期", "返工代价"] },
      { kind: "say", role: "pm", move: "close", en: "Great, so I'm logging the token freeze date and the two hard dependencies — frozen tokens and API mocks — plus the low-end animation fallback as a risk with an owner. Let's keep these in the minutes so nothing gets relitigated later. Thanks all, let's build.", zh: "好，我记下 token 冻结日期、两个硬依赖——冻结 token 和 API mock——还有低端机动画降级作为带 owner 的风险。这些都进纪要，免得后面再扯皮。谢谢大家，开干。" },
    ],
  }},
  "kickoff-fullstack": { version: "v5", task: {
    kind: "meeting", title: "动员会 · 全栈纵切", setting: "导出平台动员会，PM 主持。你认领端到端纵切。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Alright, kickoff for the export platform. I want us to leave with clear ownership — who owns what end to end — and demo-able milestones we can actually show. Fullstack, you've volunteered for a vertical slice, so walk us through it.", zh: "好，导出平台动员会。我希望我们离开时有清晰的归属——谁端到端负责什么——还有真正能演示的里程碑。全栈你认领了一条纵切，讲讲。" },
      { kind: "say", role: "backend", move: "update", en: "Backend will support the API side of your slice — contract freeze week one, mocks ready. Just flag any cross-layer timing issues early so we can design around them rather than discovering them in integration.", zh: "后端会支持你纵切的 API 侧——第一周冻结契约、mock 就绪。跨层时序问题早点抛出来，我们好提前设计，别等联调才发现。" },
      { kind: "act", expect: "update", brief: "Claim the order→payment→receipt slice: boundary, two demo-able milestones, and the cross-layer callback race risk with a spike.", timeLimitSec: 45, focus: ["纵切边界", "可 demo 里程碑", "跨层风险+spike"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "I like the slice approach. My concern is testing — how do I actually drive that callback race you flagged? I need it reproducible in staging, not just a theoretical risk on a slide.", zh: "我喜欢纵切这个打法。我担心的是测试——你说的那个回调竞态我怎么真正驱动？我需要在 staging 能复现，不是幻灯片上的一个理论风险。" },
      { kind: "act", expect: "answer", brief: "Propose the seam matrix and commit to integration fixtures so QA can drive the race.", timeLimitSec: 30, focus: ["接缝矩阵", "fixture 承诺"] },
      { kind: "say", role: "pm", move: "close", en: "Good. So the slice is owned end to end, the spike and the integration fixtures are logged with owners, and we'll demo real progress weekly. That's the plan — let's build.", zh: "好。纵切端到端有 owner，spike 和集成 fixture 带 owner 记下了，我们每周演示真实进展。计划就这样——开干。" },
    ],
  }},
  "kickoff-qa": { version: "v5", task: {
    kind: "meeting", title: "动员会 · 测试策略", setting: "导出平台动员会，PM 主持。你是 QA 代表。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "devops", label: "DevOps 工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Kickoff time. Before we commit to dates, I want QA to walk us through the test strategy — what 'done' actually means for this project, and what we need from the rest of the team to get there.", zh: "动员会时间。定日期之前，我想让 QA 讲讲测试策略——这个项目「完成」到底意味着什么，需要团队其他人提供什么才能做到。" },
      { kind: "say", role: "devops", move: "update", en: "From DevOps, you'll have three environments from a single config source, ready in week one, and staging will be resettable on request — so your test data won't be a moving target.", zh: "DevOps 这边，你们会有同源配置的三套环境，第一周就绪，staging 可按需重置——你们的测试数据不会是个移动靶。" },
      { kind: "act", expect: "update", brief: "Present entry/exit criteria, the env/data need, and the shift-left ask (testable acceptance criteria, QA in requirement reviews).", timeLimitSec: 45, focus: ["准入准出", "环境数据需求", "左移请求"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "That helps. One question on your exit criteria — 'zero sev-one and sev-two bugs': who decides the severity, and what happens if we disagree at release time? I'd rather we agree the rubric now than argue then.", zh: "这有帮助。关于准出标准问一句——「sev-1/2 清零」：谁定级？发布时我们有分歧怎么办？我宁愿现在就把定级标准定好，别到时候吵。" },
      { kind: "act", expect: "answer", brief: "Propose an objective severity rubric agreed today so release decisions aren't a fight.", timeLimitSec: 30, focus: ["客观定级标准", "当场共识"] },
      { kind: "say", role: "pm", move: "close", en: "Excellent. Entry and exit criteria are agreed, the severity rubric is logged, and the shift-left ask — QA in requirement reviews — is in the plan. Quality is a shared condition now, not a gate at the end. Let's build.", zh: "很好。准入准出达成，定级标准记下了，左移请求——QA 参与需求评审——也进计划了。质量现在是共同条件，不是末尾的关卡。开干。" },
    ],
  }},
  "kickoff-devops": { version: "v5", task: {
    kind: "meeting", title: "动员会 · 交付平台", setting: "导出平台动员会，PM 主持。你是 DevOps 代表。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Kickoff. DevOps, I'd like you to present the delivery platform — environments, pipeline gates, release cadence, and rollback. The platform is a deliverable too, not just an afterthought.", zh: "动员会。DevOps 请你讲讲交付平台——环境、流水线门禁、发布节奏、回滚。平台本身也是交付物，不是事后补的东西。" },
      { kind: "say", role: "backend", move: "update", en: "From backend, we'll need a predictable weekly release window and a fast rollback path for the migration — ideally something we've actually drilled, not just documented.", zh: "后端这边，我们需要一个可预期的每周发布窗口，还有迁移的快速回滚路径——最好是真的演练过的，不只是写在文档里。" },
      { kind: "act", expect: "update", brief: "Present environments, pipeline gates, release cadence, and the drilled rollback commitment with a ready-by date you own.", timeLimitSec: 45, focus: ["环境/门禁/节奏", "回滚承诺带时限", "就绪日期认领"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Good plan. My ask — can staging be resettable for my migration tests, and isolated so my test runs don't fight production traffic? I need to know it's ready before I plan execution.", zh: "计划不错。我的请求——staging 能为我的迁移测试做到可重置吗？能隔离吗，别让我的测试跟生产流量抢资源？我排执行前得知道它就绪。" },
      { kind: "act", expect: "answer", brief: "Commit to resettable isolated staging and say when it's ready.", timeLimitSec: 30, focus: ["可重置隔离 staging", "就绪时间"] },
      { kind: "say", role: "pm", move: "close", en: "Great. Environments ready week one, gates that catch config drift, a drilled rollback under five minutes, and resettable isolated staging — all logged with dates and owners. The platform is a deliverable. Let's build.", zh: "好。环境第一周就绪、门禁拦配置漂移、演练过的五分钟内回滚、可重置隔离 staging——都带日期和 owner 记下了。平台是交付物。开干。" },
    ],
  }},
  "kickoff-project-manager": { version: "v5", task: {
    kind: "meeting", title: "动员会 · 交付计划", setting: "导出平台动员会，你主持并讲交付计划。你是项目经理。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Welcome to the export platform kickoff. PM, over to you to run the plan. Let's leave with dated milestones, owners, and a governance rhythm we all agree on.", zh: "欢迎参加导出平台动员会。PM 交给你讲计划。我们离开时要有带日期的里程碑、owner、还有大家都认可的治理节奏。" },
      { kind: "say", role: "product", move: "update", en: "To frame the problem — enterprise customers can't export reports by department, and we've lost three deals over it. The MVP is CSV export by department; themes and advanced filters are explicitly out for now.", zh: "先框定问题——企业客户没法按部门导出报表，我们已经为此丢了三个单。MVP 是按部门 CSV 导出；主题和高级筛选明确先不做。" },
      { kind: "say", role: "backend", move: "update", en: "Backend will go contract-first — freeze week one, mocks ready, additive migration. Frontend can start components against the mocks in week one too.", zh: "后端走契约优先——第一周冻结、mock 就绪、增量迁移。前端第一周也能对着 mock 先做组件。" },
      { kind: "act", expect: "update", brief: "Present the delivery plan: three dated milestones with owners, governance rhythm, escalation path, and invite challenges to assumptions.", timeLimitSec: 45, focus: ["带日期里程碑+owner", "治理与升级", "邀请挑战假设"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "That's the plan. My question — release in week four assumes test entry in week three. If staging slips, what's our recovery option? I'd rather decide the fallback now than improvise under pressure.", zh: "计划是这样。我问一句——第四周发布假设第三周测试准入。要是 staging 延了，恢复选项是什么？我宁愿现在定好 fallback，别到时候临场发挥。" },
      { kind: "act", expect: "answer", brief: "Give a recovery option with its cost and lock the decision today.", timeLimitSec: 30, focus: ["恢复选项带代价", "当场定"] },
      { kind: "say", role: "product", move: "close", en: "Good. Milestones dated and owned, governance and escalation agreed, and the recovery option logged. That's a plan we can all commit to. Let's build.", zh: "好。里程碑带日期和 owner，治理和升级路径达成，恢复选项记下了。这是大家都能承诺的计划。开干。" },
    ],
  }},
  "kickoff-product-manager": { version: "v5", task: {
    kind: "meeting", title: "动员会 · 产品框架", setting: "导出平台动员会，你讲产品问题框架。你是产品经理。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Kickoff. Product, before we talk solutions, frame the problem for us — who is this for, what's the evidence, and how will we know we've succeeded?", zh: "动员会。产品，谈方案之前先给我们框定问题——为谁做、证据是什么、怎么知道我们成功了？" },
      { kind: "say", role: "backend", move: "update", en: "Whatever scope we land on, backend will freeze the contract in week one so engineering can plan against something stable.", zh: "无论最终定什么范围，后端第一周都会冻结契约，工程能对着稳定的东西排期。" },
      { kind: "act", expect: "update", brief: "Frame the product: user problem with evidence, success metric, MVP boundary, and one explicit out with a revisit date.", timeLimitSec: 45, focus: ["问题带证据", "成功指标", "MVP 边界+明确不做"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "I hear the MVP logic, but customers keep asking for themes. Why are we saying no to that, and when do we actually revisit it? I want to be able to answer them honestly.", zh: "我理解 MVP 的逻辑，但客户一直要主题。我们为什么不做？什么时候真正再议？我想能诚实地回答他们。" },
      { kind: "act", expect: "answer", brief: "Explain themes don't touch the core problem, and give a concrete revisit date.", timeLimitSec: 30, focus: ["不做的理由", "revisit 日期"] },
      { kind: "say", role: "pm", move: "close", en: "Good. The problem and evidence are clear, the success metric is agreed, the MVP boundary is set, and themes are parked with a revisit date next quarter. We're solving one problem well. Let's build.", zh: "好。问题和证据清楚，成功指标达成，MVP 边界定好，主题搁置、下季度再议。我们把一个问题解决好。开干。" },
    ],
  }},
  // ---- weekly-sync (周会) ----
  "weekly-sync-fullstack": { version: "v5", task: {
    kind: "meeting", title: "周会 · 全栈工作流", setting: "团队周会，PM 主持，各工作流汇报。你是全栈。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Alright, weekly sync. Each workstream gives us results, next week, risks, and any asks — keep it focused so we can actually make decisions. Backend, start us off.", zh: "好，周会。每个工作流讲结果、下周、风险、请求——聚焦一点，我们好真正做决定。后端先来。" },
      { kind: "say", role: "backend", move: "update", en: "Backend here — the endpoint is contract-green and p95 latency is down from 420 to 180 milliseconds in the load test. Migration runs next week, so I'll need that off-peak window locked soon.", zh: "后端——端点契约绿，压测 p95 从 420 降到 180 毫秒。迁移下周跑，低峰窗口得尽快定下来。" },
      { kind: "act", expect: "update", brief: "Give your fullstack week: demo-able slice shipped, error paths next, the callback-race spike result, and one ask with a time.", timeLimitSec: 45, focus: ["可 demo 结果", "风险带验证日期", "请求带时间"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Good numbers. Fullstack, your spike on the callback race lands Friday — if it confirms the race, when do we get a fix option? I need to plan regression around it.", zh: "数字不错。全栈，你的回调竞态 spike 周五出结果——要是确认了竞态，什么时候给修复选项？我得围着它排回归。" },
      { kind: "act", expect: "answer", brief: "Commit to a fix-option date and propose QA joins error-path design early.", timeLimitSec: 30, focus: ["修复选项日期", "QA 提前介入"] },
      { kind: "say", role: "pm", move: "close", en: "Great. The fix-option date is logged, QA joins error-path design early, and the risks have owners. That's a solid week — let's keep the momentum. Same time next week.", zh: "好。修复选项日期记下了，QA 提前介入错误路径设计，风险有 owner。这周很扎实——保持势头。下周同一时间。" },
    ],
  }},
  "weekly-sync-frontend": { version: "v5", task: {
    kind: "meeting", title: "周会 · 前端工作流", setting: "团队周会，PM 主持。你是前端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "design", label: "设计师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Weekly sync. Results, next week, risks, asks — and flag anything that needs a decision from the group. Backend, go ahead.", zh: "周会。结果、下周、风险、请求——需要全组拍板的事标出来。后端先。" },
      { kind: "say", role: "backend", move: "update", en: "Schema's frozen and the mock is shipped, so frontend can wire payments now. From my side nothing's blocking the integration.", zh: "schema 冻结了、mock 也给了，前端可以接支付。我这边没什么阻塞联调的。" },
      { kind: "act", expect: "update", brief: "Give your frontend week with numbers: components done, a11y fixes, next week, and the token-churn risk.", timeLimitSec: 45, focus: ["进展数字", "下周", "token 变动风险"] },
      { kind: "say", role: "design", move: "question", to: "learner", en: "Thanks. Frontend, you want tokens frozen by Tuesday — what actually breaks if I need one more spacing change after that? Help me understand the cost.", zh: "谢了。前端，你要周二冻结 token——那之后我再改一次间距到底会怎样？帮我理解下代价。" },
      { kind: "act", expect: "answer", brief: "Explain the rework cost and propose a freeze with a change-control path.", timeLimitSec: 30, focus: ["返工代价", "冻结+变更通道"] },
      { kind: "say", role: "pm", move: "close", en: "Good. Token freeze is logged with a change-control path, so late changes go through impact assessment rather than silently causing rework. Thanks all — next week.", zh: "好。token 冻结带变更通道记下了，临时改动走影响评估，不会悄悄造成返工。谢谢大家——下周见。" },
    ],
  }},
  "weekly-sync-backend": { version: "v5", task: {
    kind: "meeting", title: "周会 · 后端工作流", setting: "团队周会，PM 主持。你是后端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "devops", label: "DevOps 工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Weekly sync. Let's hear results, next week, risks, and asks. QA, how's the quality picture looking?", zh: "周会。听结果、下周、风险、请求。QA，质量状况怎么样？" },
      { kind: "say", role: "qa", move: "update", en: "Regression's green so far, but staging instability is still threatening test entry. If it's not stable by Monday we have a problem for Thursday.", zh: "回归目前绿，但 staging 不稳还在威胁测试准入。周一前不稳定下来，周四就有麻烦。" },
      { kind: "act", expect: "update", brief: "Give your backend week: endpoint and perf numbers, migration next week, the lock-window risk tied to release.", timeLimitSec: 45, focus: ["性能数字", "迁移计划", "锁表风险关联发布"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Noted. Backend, the migration locks the table for two minutes — which off-peak window do you want, and who's approving it? Let's get this decided today.", zh: "记下了。后端，迁移锁表两分钟——你要哪个低峰窗口？谁批？今天就把这事定了。" },
      { kind: "act", expect: "answer", brief: "Propose a window with options and ask for DBA review by a deadline.", timeLimitSec: 30, focus: ["窗口选项", "DBA 评审截止"] },
      { kind: "say", role: "pm", move: "close", en: "Good. The window decision and DBA review are logged with a deadline, so release isn't a last-minute scramble. Thanks everyone — next week.", zh: "好。窗口决定和 DBA 评审带截止记下了，发布就不会临阵手忙脚乱。谢谢各位——下周见。" },
    ],
  }},
  "weekly-sync-qa": { version: "v5", task: {
    kind: "meeting", title: "周会 · 质量周报", setting: "团队周会，PM 主持。你是测试。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "backend", label: "后端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Weekly sync. QA, give us the quality picture — numbers, trend, and anything that puts a committed date at risk.", zh: "周会。QA 讲质量状况——数字、趋势、任何让承诺日期有风险的事。" },
      { kind: "say", role: "backend", move: "update", en: "The sev-two fix landed and it's ready for regression, so I'll fold that into this week's run.", zh: "sev-2 修复上了，可以回归，我会并进这轮执行。" },
      { kind: "act", expect: "update", brief: "Give your quality week: coverage and defect numbers with trend, next week, and the entry-date risk.", timeLimitSec: 45, focus: ["覆盖+缺陷趋势", "下周", "准入风险"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Thanks. QA, you need a stable environment by Monday — if I can't fix staging, what fallback keeps you moving? I'd rather plan for it now.", zh: "谢了。QA，你要周一前稳定环境——要是我修不好 staging，什么替代能让你继续？我宁愿现在就规划。" },
      { kind: "act", expect: "answer", brief: "Propose a fallback env and a re-check time, with the consequence if neither lands.", timeLimitSec: 30, focus: ["替代环境", "复核时间", "否则后果"] },
      { kind: "say", role: "pm", move: "close", en: "Good. The fallback env and re-check time are logged, with the consequence if neither lands. We'll know by Tuesday noon. Thanks all — next week.", zh: "好。替代环境和复核时间记下了，还有都不落地时的后果。周二中午前见分晓。谢谢大家——下周见。" },
    ],
  }},
  "weekly-sync-devops": { version: "v5", task: {
    kind: "meeting", title: "周会 · 平台周报", setting: "团队周会，PM 主持。你是 DevOps。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Weekly sync. DevOps, platform health — metrics, what's next, and any time-bombs we should defuse early.", zh: "周会。DevOps 讲平台健康——指标、下一步、还有该提前拆的定时炸弹。" },
      { kind: "say", role: "backend", move: "update", en: "Migration's next week from my side, so I'll need the rollback path ready and tested before then.", zh: "我这边下周迁移，所以在那之前回滚路径得就绪、测过。" },
      { kind: "act", expect: "update", brief: "Give your platform week: deploy success and drill metrics, next week, and the cert-expiry risk with its countdown.", timeLimitSec: 45, focus: ["部署/演练指标", "下周", "证书到期倒计时"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Good metrics. DevOps, the payments cert expires in twelve days — who approves the rotation, and by when do you need it? Let's not make this an emergency.", zh: "指标不错。DevOps，支付证书十二天后到期——谁批轮换？你什么时候要？别把它搞成紧急事件。" },
      { kind: "act", expect: "answer", brief: "Name the approver and a deadline that leaves lead time, with the emergency consequence.", timeLimitSec: 30, focus: ["审批人", "截止带提前量", "紧急后果"] },
      { kind: "say", role: "pm", move: "close", en: "Good. The cert approval is logged with a deadline that leaves lead time, and the rollback drill is scheduled. Predictable, not heroic. Thanks — next week.", zh: "好。证书审批带留有提前量的截止记下了，回滚演练也排了。要可预期，不要救火。谢谢——下周见。" },
    ],
  }},
  "weekly-sync-project-manager": { version: "v6", task: {
    kind: "meeting", title: "周会 · 项目状态", setting: "项目周会，你做项目状态汇报。你是项目经理。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Weekly sync — thanks everyone for joining. Let's run through results, next week's plan, risks, and decisions needed today. Backend and QA can share quick context first, then PM will walk us through the overall project status.", zh: "周会开始——谢谢大家参加。还是过一遍本周结果、下周计划、风险和今天需要拍板的事项。后端和 QA 先简短同步，然后 PM 讲整体项目状态。" },
      { kind: "say", role: "backend", move: "update", en: "Migration is still on track for next week, though the off-peak window is waiting on DBA review. Endpoint work and contract tests are green.", zh: "迁移下周仍按计划，不过低峰窗口还在等 DBA 评审。端点工作和契约测试全绿。" },
      { kind: "say", role: "qa", move: "update", en: "Staging has been shaky after two failed deploys, so test execution is behind by a day. Unless we stabilize or expand staging capacity soon, Thursday's test entry is going to be tight.", zh: "两次部署失败后 staging 一直不稳，测试执行已经落后一天。除非尽快稳住或扩容 staging，不然周四测试准入会很紧张。" },
      { kind: "act", expect: "update", brief: "Give the two-minute project status: milestone RAG, two risks with owners, one decision with options, one dependency.", timeLimitSec: 60, focus: ["RAG 状态", "风险带 owner", "决定带选项", "依赖"] },
      { kind: "say", role: "product", move: "question", to: "learner", en: "If staging is red right now, I need to know the trade-off before I sign off on anything — what are our concrete options between expanding staging and letting test entry slip two days, and which one do you actually recommend?", zh: "既然 staging 现在是红灯，签核之前我得听清楚取舍——扩容 staging 和接受测试准入顺延两天，具体各自代价是什么？你作为 PM 实际推荐哪一个？" },
      { kind: "act", expect: "answer", brief: "Present both options with costs and recommend one, asking for a decision today.", timeLimitSec: 45, focus: ["两选项带代价", "推荐", "今日决定"] },
      { kind: "say", role: "backend", move: "close", en: "Good. Decision made and logged, risks have owners, and the dependency has a next check. That's a sync that actually moved us forward. Next week.", zh: "好。决定做了、记下了，风险有 owner，依赖有下次检查。这才是真正推动我们的周会。下周见。" },
    ],
  }},
  "weekly-sync-product-manager": { version: "v5", task: {
    kind: "meeting", title: "周会 · 产品周报", setting: "团队周会，你做产品侧汇报。你是产品经理。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Weekly sync. Product, give us the signals — what moved, what decision is waiting, and what you need signed off.", zh: "周会。产品讲信号——什么动了、什么决定在等、需要签核什么。" },
      { kind: "say", role: "frontend", move: "update", en: "Frontend here — checkout components are nearly done, wiring payments next week.", zh: "前端——结算页组件接近完成，下周接支付。" },
      { kind: "act", expect: "update", brief: "Give your product week: two metric signals with numbers, the scope decision needed, and the sign-off ask.", timeLimitSec: 45, focus: ["指标带数字", "范围决定", "签核请求"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Good signals. Product, if sign-off slips past Friday, engineering planning stalls — what's your fallback so the team isn't idle?", zh: "信号不错。产品，签核拖过周五工程排期就空转——你的 fallback 是什么，别让团队干等？" },
      { kind: "act", expect: "answer", brief: "Propose planning the MVP now and parking the rest, with a revisit date.", timeLimitSec: 30, focus: ["先排 MVP", "搁置项+revisit"] },
      { kind: "say", role: "pm", move: "close", en: "Good. We'll plan the read-only MVP now and park the builder with a revisit date, so planning keeps moving regardless. Sign-off ask logged with the deadline. Next week.", zh: "好。我们先排只读 MVP，builder 搁置带再议日期，这样无论如何排期都在动。签核请求带截止记下了。下周见。" },
    ],
  }},
  // ---- retro (总结会) ----
  "retro-fullstack": { version: "v5", task: {
    kind: "meeting", title: "总结会 · 跨层视角", setting: "迭代总结会，PM 主持，blameless。你是全栈。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Retro time. Ground rule first: blameless — we're fixing process, not people. Let's look at the data, then leave with a couple of actions we'll actually do. QA, what stood out?", zh: "总结会时间。先立规矩：对事不对人——我们改流程，不指责人。先看数据，再留几个真会做的行动。QA，什么最突出？" },
      { kind: "say", role: "qa", move: "update", en: "Three of our five defects this sprint were in the frontend-backend seam — field optionality, callback timing, error mapping. That's a pattern, not bad luck.", zh: "本迭代五个缺陷里三个在前后端接缝——字段可选性、回调时序、错误映射。这是规律，不是运气差。" },
      { kind: "act", expect: "update", brief: "Contribute the cross-layer insight: the seam-defect cluster, the process gap (no machine contract check), and propose a contract-test gate you'll own.", timeLimitSec: 45, focus: ["缺陷聚类", "流程缺口", "门禁提议+认领"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "That's a clear cluster. Fullstack, how do we verify a contract-test gate actually worked? I don't want another action that sits on a wish list.", zh: "聚类很清楚。全栈，我们怎么验证契约测试门禁真有效？我不想再要一个躺在愿望清单上的行动。" },
      { kind: "act", expect: "answer", brief: "Propose a verification metric (seam-defect count) checked at the next retro.", timeLimitSec: 30, focus: ["验证指标", "下次复查"] },
      { kind: "say", role: "pm", move: "close", en: "Good. The gate is owned, and we'll check the seam-defect count at the next retro to see if it actually moved. That's a closed loop, not a hope. Thanks all.", zh: "好。门禁有 owner，下次总结会我们看接缝缺陷数有没有真降。这是闭环，不是许愿。谢谢大家。" },
    ],
  }},
  "retro-frontend": { version: "v5", task: {
    kind: "meeting", title: "总结会 · 前端视角", setting: "迭代总结会，PM 主持，blameless。你是前端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "design", label: "设计师", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Retro. Blameless, as always — process over people. What did the data show this sprint? Design, you first.", zh: "总结会。一如既往对事不对人——流程优先于人。这迭代数据说明什么？设计你先。" },
      { kind: "say", role: "design", move: "update", en: "Tokens changed twice after handoff this sprint, and I know that caused rework downstream. I want to understand how we avoid that.", zh: "这迭代交接后 token 改了两次，我知道下游因此返工了。我想搞清楚怎么避免。" },
      { kind: "act", expect: "update", brief: "Contribute: quantify the rework, name the process gap (no design-freeze point), propose a token freeze plus early alignment, and own it.", timeLimitSec: 45, focus: ["返工量化", "流程缺口", "冻结+对齐提议"] },
      { kind: "say", role: "design", move: "question", to: "learner", en: "I appreciate that. Frontend, a freeze sounds rigid — what if I genuinely need a late change? I don't want a process that blocks good design.", zh: "谢谢这么说。前端，冻结听着很死——要是我真需要临时改呢？我不想要一个挡住好设计的流程。" },
      { kind: "act", expect: "answer", brief: "Propose a change-control path with impact assessment, not a hard ban.", timeLimitSec: 30, focus: ["变更通道", "影响评估"] },
      { kind: "say", role: "pm", move: "close", en: "Good. A token freeze plus a change-control path with impact assessment — that balances stability and flexibility. Owned, and we'll check rework hours next retro. Thanks.", zh: "好。token 冻结加带影响评估的变更通道——兼顾稳定和灵活。有 owner，下次总结会看返工工时。谢谢。" },
    ],
  }},
  "retro-backend": { version: "v5", task: {
    kind: "meeting", title: "总结会 · 后端视角", setting: "迭代总结会，PM 主持，blameless。你是后端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Retro. Blameless. Both release slips this sprint — let's find the pattern, not a person to blame. DevOps, what did you see?", zh: "总结会。对事不对人。这迭代两次发布顺延——找规律，不是找替罪羊。DevOps 你看到什么？" },
      { kind: "say", role: "devops", move: "update", en: "Both slips traced to migration surprises — a lock timeout one time, a missing index on the backfill the other. Different symptoms, same root: we didn't rehearse.", zh: "两次顺延都因迁移意外——一次锁超时，一次回填漏索引。症状不同，根因一样：没演练。" },
      { kind: "act", expect: "update", brief: "Contribute: the process gap (no migration checklist, no rehearsal), propose a checklist plus staging rehearsal, and own the draft.", timeLimitSec: 45, focus: ["流程缺口", "清单+演练", "认领起草"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Fair. Backend, why rehearse if the script looks right? Convince me it's worth the time before we add it to the process.", zh: "有道理。后端，脚本看着对为什么还要演练？在我们把它加进流程前，说服我这值得花时间。" },
      { kind: "act", expect: "answer", brief: "Explain lock/backfill behavior only shows at real data volume; rehearsal converts prod surprises to staging findings.", timeLimitSec: 30, focus: ["真实数据量才暴露", "意外前移"] },
      { kind: "say", role: "pm", move: "close", en: "Good. A migration checklist plus a staging rehearsal, owned, and we'll check for zero surprises next sprint. That's how we stop repeating this. Thanks all.", zh: "好。迁移清单加 staging 演练，有 owner，下迭代看是否零意外。这样才不再重蹈覆辙。谢谢大家。" },
    ],
  }},
  "retro-qa": { version: "v5", task: {
    kind: "meeting", title: "总结会 · 质量视角", setting: "迭代总结会，PM 主持，blameless。你是测试。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "devops", label: "DevOps 工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Retro. Blameless — we're here to fix the process. The escaped duplicate-charge defect: what allowed it through? Backend, your view.", zh: "总结会。对事不对人——我们来修流程。逃逸的重复扣款缺陷：什么让它漏网？后端你的看法。" },
      { kind: "say", role: "backend", move: "update", en: "The race only shows at production data volume — staging was too thin to surface it. That's a gap in how we set up tests, not anyone's mistake.", zh: "竞态只在生产数据量下出现——staging 太薄没暴露。这是我们测试设置的缺口，不是谁的错。" },
      { kind: "act", expect: "update", brief: "Contribute honestly: why tests missed it (process gaps, not people), propose a case-review checklist item, and own the replay fixtures.", timeLimitSec: 45, focus: ["诚实归因流程", "检查项提议", "fixture 认领"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Agreed it's a process gap. QA, how do we make staging catch this next time? I'd rather invest in the setup than chase escapes.", zh: "同意是流程缺口。QA，下次怎么让 staging 拦住？我宁愿投入设置，别追着逃逸跑。" },
      { kind: "act", expect: "answer", brief: "Propose production-like data volume plus failure injection in regression.", timeLimitSec: 30, focus: ["类生产数据量", "失败注入"] },
      { kind: "say", role: "pm", move: "close", en: "Good. Production-like data plus failure injection in regression, and the case-review checklist item — all owned. We'll verify at the next retro. Thanks everyone.", zh: "好。类生产数据加回归里的失败注入，还有用例评审检查项——都有 owner。下次总结会验证。谢谢大家。" },
    ],
  }},
  "retro-devops": { version: "v5", task: {
    kind: "meeting", title: "总结会 · 平台视角", setting: "迭代总结会，PM 主持，blameless。你是 DevOps。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Retro. Blameless. Six deploy failures this sprint — what's the pattern? Backend, what did you see from your side?", zh: "总结会。对事不对人。这迭代六次部署失败——规律是什么？后端你那边看到什么？" },
      { kind: "say", role: "backend", move: "update", en: "Four were config drift, two were image issues, and recovery averaged forty minutes. The drift ones feel preventable with a gate.", zh: "四次配置漂移、两次镜像问题，平均恢复四十分钟。漂移那几次感觉加个门禁就能防。" },
      { kind: "act", expect: "update", brief: "Contribute: the process gaps (no config-diff gate, undrilled rollback), propose a gate plus monthly drill with a five-minute target, and own both.", timeLimitSec: 45, focus: ["流程缺口", "门禁+演练", "目标≤5分钟"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Makes sense. DevOps, how do we know the five-minute drill target is real and not just a number on a slide?", zh: "有道理。DevOps，我们怎么知道五分钟演练目标是真的，不是幻灯片上的数字？" },
      { kind: "act", expect: "answer", brief: "Commit to timed drills logged and reviewed by failure count and recovery time.", timeLimitSec: 30, focus: ["计时演练留痕", "指标复查"] },
      { kind: "say", role: "pm", move: "close", en: "Good. Config-diff gate plus a monthly timed drill, owned, and we'll review failure count and recovery time next retro. Measurable, not aspirational. Thanks.", zh: "好。配置 diff 门禁加每月计时演练，有 owner，下次总结会看失败数和恢复时间。可测，不是空想。谢谢。" },
    ],
  }},
  "retro-project-manager": { version: "v6", task: {
    kind: "meeting", title: "总结会 · 主持闭环", setting: "迭代总结会，你主持。你是项目经理。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "product", label: "产品经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Retro time — thanks for setting this up, PM. We brought the sprint metrics so we can look at the facts together before you facilitate the action list. QA and Backend have the headline numbers ready.", zh: "总结会时间——谢谢 PM 组织。我们把迭代数据都带来了，先同步事实，再交给你主持收敛行动项。QA 和后端把核心数字都准备好了。" },
      { kind: "say", role: "qa", move: "update", en: "Three escaped defects this sprint, and they all trace back to late test entry. That's the common thread.", zh: "这迭代三个逃逸缺陷，都追溯到测试准入太晚。这是共同线索。" },
      { kind: "say", role: "backend", move: "update", en: "And two slipped releases from migration surprises. So entry timing and migration readiness are our two themes.", zh: "还有两次迁移意外导致的发布顺延。所以准入时机和迁移就绪度是我们的两个主题。" },
      { kind: "act", expect: "update", brief: "Facilitate: set the blameless rule, cluster the data, and drive the group to at most two owned actions with due dates.", timeLimitSec: 45, focus: ["blameless 规则", "聚类数据", "≤2 行动带 owner"] },
      { kind: "say", role: "product", move: "question", to: "learner", en: "Good themes, though we have at least six pain points on the retro board right now. Why cap ourselves at just two actions instead of tracking the whole list so nothing gets dropped?", zh: "主题归纳得不错，不过复盘白板上现在至少列了六个痛点。为什么只限两个行动项，而不是把整个清单都跟踪起来，免得漏掉问题？" },
      { kind: "act", expect: "answer", brief: "Explain a short owned list gets done and checked; a long wish list diffuses responsibility.", timeLimitSec: 30, focus: ["少而闭环", "长清单稀释责任"] },
      { kind: "say", role: "qa", move: "close", en: "Good. Two actions — earlier test entry and migration rehearsal — each with an owner and a due date we'll check next retro. That's a retro that closes the loop. Thanks all.", zh: "好。两个行动——提前测试准入、迁移演练——各带 owner 和到期日，下次总结会检查。这才是闭环的总结会。谢谢大家。" },
    ],
  }},
  "retro-product-manager": { version: "v5", task: {
    kind: "meeting", title: "总结会 · 产品视角", setting: "迭代总结会，PM 主持，blameless。你是产品经理。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Retro. Blameless. Three scope changes this sprint — what did they cost us? Backend, your perspective.", zh: "总结会。对事不对人。这迭代三次范围变更——代价是什么？后端你的视角。" },
      { kind: "say", role: "backend", move: "update", en: "About two person-days of rework from the mid-sprint changes. It's not anyone's fault, but the changes went in without a trade-off discussion.", zh: "中途变更造成约两人日返工。不是谁的错，但变更进来时没有取舍讨论。" },
      { kind: "act", expect: "update", brief: "Contribute starting with your own share: the process gap (verbal changes, no trade-off), propose change control with options/costs/revisit dates, and own the draft.", timeLimitSec: 45, focus: ["先认自己的份额", "变更控制提议", "认领起草"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "That's on me too — I pushed a couple of those. Product, won't change control slow us down when a customer needs something urgent?", zh: "这也有我的份——我推了其中几个。产品，客户急要时变更控制会不会拖慢我们？" },
      { kind: "act", expect: "answer", brief: "Propose a fast-path for urgent changes that still logs the trade-off.", timeLimitSec: 30, focus: ["紧急快速通道", "仍记录取舍"] },
      { kind: "say", role: "pm", move: "close", en: "Good. A change flow with options and costs, a fast-path for urgent changes that still logs the trade-off, owned. We'll check for unprocessed changes next retro. Thanks.", zh: "好。带选项和代价的变更流程，紧急变更走快速通道但仍记录取舍，有 owner。下次总结会看有没有未走流程的变更。谢谢。" },
    ],
  }},
  // ---- requirement-clarify (需求评审) ----
  "requirement-clarify-fullstack": { version: "v5", task: {
    kind: "meeting", title: "需求评审 · 全栈", setting: "需求评审会，产品讲需求，工程澄清。你是全栈。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Refinement. The story is 'support export reports' — that's pretty open-ended, so let's ask questions before we estimate. I'd rather pin the scope now than guess and rework later.", zh: "需求评审。故事是「支持导出报表」——挺开放的，估点前先问清楚。我宁愿现在定范围，别猜了再返工。" },
      { kind: "say", role: "qa", move: "question", to: "product", en: "Product, which formats are we talking, and what data scope? 'Export' is too vague for me to write test cases against — I need boundaries.", zh: "产品，哪些格式、什么数据范围？「导出」太模糊，我没法对着写用例——我要边界。" },
      { kind: "say", role: "product", move: "answer", to: "qa", en: "That's a fair question — I hadn't pinned that down. Let's hear some options and decide together rather than me guessing.", zh: "问得对——我还没定。我们一起听听选项再定，别让我猜。" },
      { kind: "act", expect: "ask", to: "product", brief: "Ask closed questions that unblock estimation: format, scope, permissions, volume — and propose an MVP split.", timeLimitSec: 45, focus: ["闭合式问题", "MVP 拆分提议"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "Let's do CSV of the current filter as the MVP, permissions by role, and a volume cap. The full builder with more formats can come later once we see adoption.", zh: "先做当前筛选的 CSV 作为 MVP，按角色权限，加量级上限。更多格式的完整 builder 等看到采用率再说。" },
      { kind: "act", expect: "answer", brief: "Confirm the MVP scope and flag the cross-layer seam (export job vs UI state) to log.", timeLimitSec: 30, focus: ["确认 MVP", "跨层接缝登记"] },
      { kind: "say", role: "product", move: "close", en: "Good — scope agreed: CSV of current filter, role permissions, volume cap. I'll rewrite the story with testable criteria. Thanks everyone.", zh: "好——范围达成：当前筛选 CSV、角色权限、量级上限。我带可测标准重写故事。谢谢大家。" },
    ],
  }},
  "requirement-clarify-frontend": { version: "v5", task: {
    kind: "meeting", title: "需求评审 · 前端", setting: "需求评审会，产品讲需求。你是前端。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "design", label: "设计师", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Refinement. The story says 'responsive dashboard' — let's clarify what that actually means before we estimate, so nobody's guessing.", zh: "需求评审。故事写「响应式仪表盘」——估点前先搞清楚到底什么意思，别让大家猜。" },
      { kind: "say", role: "design", move: "update", en: "I have desktop mocks ready, but mobile behavior isn't defined yet — how charts and tables behave on small screens is still open.", zh: "桌面稿我有了，但移动端行为还没定——小屏上图表和表格怎么表现还是开放的。" },
      { kind: "act", expect: "ask", to: "product", brief: "Ask closed questions: smallest supported width, and how charts/tables degrade on small screens; propose a read-only mobile MVP.", timeLimitSec: 45, focus: ["断点闭合问题", "降级行为", "只读 MVP"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "Let's support down to 375 pixels, charts simplify on small screens, and the table becomes cards. Read-only mobile first — editing on a phone is a separate design problem.", zh: "支持到 375 像素，小屏图表简化，表格转卡片。移动先只读——手机上编辑是另一个设计问题。" },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Frontend, once we define the degraded states, how do I test them? I need them specified, not guessed, or my cases won't be reliable.", zh: "前端，降级状态定了之后我怎么测？要写清楚不是猜，不然我的用例不可靠。" },
      { kind: "act", expect: "answer", brief: "Propose a state matrix (data × network) and commit to injection hooks for testing.", timeLimitSec: 30, focus: ["状态矩阵", "测试钩子承诺"] },
      { kind: "say", role: "product", move: "close", en: "Good — breakpoints and degraded states agreed, with a state matrix for testing. I'll rewrite the story. Thanks all.", zh: "好——断点和降级状态达成，带测试状态矩阵。我重写故事。谢谢大家。" },
    ],
  }},
  "requirement-clarify-backend": { version: "v5", task: {
    kind: "meeting", title: "需求评审 · 后端", setting: "需求评审会，产品讲需求。你是后端。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Refinement. The ask is 'real-time sync across devices' — before we pick an architecture, let's get the numbers that actually decide it.", zh: "需求评审。需求是「多端实时同步」——选架构前，先把真正决定架构的数字搞清楚。" },
      { kind: "say", role: "frontend", move: "update", en: "Users edit offline sometimes, so conflicts will happen — whatever we build has to handle that, not just the happy path.", zh: "用户有时离线编辑，所以会有冲突——无论建什么都得处理，不只是主路径。" },
      { kind: "act", expect: "ask", to: "product", brief: "Ask the numbers that decide architecture: acceptable latency, conflict rule, peak devices — and propose a cheaper polling MVP if minutes is fine.", timeLimitSec: 45, focus: ["延迟/冲突/量级", "更省替代+条件"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "A minute of lag is fine for now, last-write-wins is acceptable, and peak is a few hundred devices. That changes the architecture conversation quite a bit.", zh: "目前一分钟延迟可接受，最后写入优先也行，峰值几百设备。这让架构讨论很不一样了。" },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Backend, with last-write-wins, how do I test conflict resolution deterministically? I need cases I can actually drive.", zh: "后端，最后写入优先的话，冲突解决我怎么确定性测试？我要能真正驱动的用例。" },
      { kind: "act", expect: "answer", brief: "Propose a version-token scheme with testable conflict cases.", timeLimitSec: 30, focus: ["版本号方案", "可测冲突用例"] },
      { kind: "say", role: "product", move: "close", en: "Good — polling MVP with a version token, testable conflict cases. Much cheaper than WebSockets and it fits the need. I'll rewrite the story. Thanks.", zh: "好——带版本号的轮询 MVP，可测冲突用例。比 WebSocket 便宜得多又满足需求。我重写故事。谢谢。" },
    ],
  }},
  "requirement-clarify-qa": { version: "v5", task: {
    kind: "meeting", title: "需求评审 · 测试", setting: "需求评审会，产品讲需求。你是测试。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Refinement. The story says 'show an error when upload fails' — that's not testable yet. Let's turn it into acceptance criteria we can actually verify.", zh: "需求评审。故事写「上传失败给提示」——还不可测。我们把它变成能真正验证的验收标准。" },
      { kind: "say", role: "backend", move: "update", en: "Failures could be network, wrong format, or over size — those are different causes and probably need different messages and behavior.", zh: "失败可能是网络、格式错、超限——不同原因，大概需要不同文案和行为。" },
      { kind: "act", expect: "ask", to: "product", brief: "Push the story to testable acceptance criteria: enumerate failure classes, expected behavior per class, retry and logging.", timeLimitSec: 45, focus: ["失败类别", "每类期望行为", "重试与日志"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "Let's define each failure class with its message and whether retry is allowed, and log all failures. That gives us something concrete to test.", zh: "每类失败定义文案和是否可重试，所有失败留痕。这样我们就有具体的东西可测了。" },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "QA, once the criteria are set, how do we keep them from drifting during the build? I don't want the spec changing under us.", zh: "QA，标准定了之后，怎么防止开发中漂移？我不希望规格在我们脚下变。" },
      { kind: "act", expect: "answer", brief: "Propose QA joins design reviews and criteria become the regression baseline.", timeLimitSec: 30, focus: ["QA 参与评审", "标准即回归基线"] },
      { kind: "say", role: "product", move: "close", en: "Good — testable criteria per failure class, and QA joins design reviews so the criteria stay the regression baseline. I'll rewrite the story. Thanks.", zh: "好——每类失败的可测标准，QA 参与设计评审让标准保持为回归基线。我重写故事。谢谢。" },
    ],
  }},
  "requirement-clarify-devops": { version: "v5", task: {
    kind: "meeting", title: "需求评审 · DevOps", setting: "需求评审会，产品讲需求。你是 DevOps。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Refinement. The ask is 'deploy multi-region' — before we commit infra, let's clarify what we actually need, because the cost differs a lot by mode.", zh: "需求评审。需求是「部署多区域」——定基建前先搞清楚真正需要什么，因为不同模式成本差很多。" },
      { kind: "say", role: "backend", move: "update", en: "The service is stateless, so replication is feasible — but DR versus active-active is a very different cost and complexity conversation.", zh: "服务无状态，复制可行——但灾备和双活是成本与复杂度完全不同的讨论。" },
      { kind: "act", expect: "ask", to: "product", brief: "Ask RTO/RPO and residency constraints to separate DR from active-active, and propose the cheaper drilled DR option.", timeLimitSec: 45, focus: ["RTO/RPO", "驻留约束", "灾备替代"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "Hours of downtime and minutes of data loss are acceptable, and there's no residency constraint yet. That points to disaster recovery, not active-active.", zh: "小时级停机、分钟级数据丢失可接受，暂无驻留约束。这指向灾备，不是双活。" },
      { kind: "say", role: "pm", move: "question", to: "learner", en: "DevOps, how do we prove the DR actually works before we need it? I don't want to discover it's broken during a real outage.", zh: "DevOps，怎么在需要之前证明灾备真有效？我不想真宕机时才发现它坏了。" },
      { kind: "act", expect: "answer", brief: "Commit to a quarterly restore drill with a measured recovery time.", timeLimitSec: 30, focus: ["季度恢复演练", "实测恢复时间"] },
      { kind: "say", role: "product", move: "close", en: "Good — DR with a quarterly restore drill and a measured recovery time. Cheap, proven, and it fits the need. I'll rewrite the story. Thanks.", zh: "好——带季度恢复演练和实测恢复时间的灾备。便宜、可证明、满足需求。我重写故事。谢谢。" },
    ],
  }},
  "requirement-clarify-project-manager": { version: "v5", task: {
    kind: "meeting", title: "需求评审 · 项目经理", setting: "需求评审会，stakeholder 提「尽快」需求。你是项目经理。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "stakeholder", label: "业务方", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "stakeholder", move: "open", en: "We need this new feature ASAP. I know the current sprint is committed, but this is urgent from the business side — can we make it happen?", zh: "这个新功能要尽快。我知道当前迭代已承诺，但业务侧很急——能做成吗？" },
      { kind: "say", role: "backend", move: "update", en: "Jumping the queue means the release slips about a week. I want to be honest about that cost rather than pretend it's free.", zh: "插队意味着发布顺延约一周。我想诚实说出这个代价，别假装免费。" },
      { kind: "act", expect: "update", brief: "Convert 'ASAP' into explicit options with costs and dates (jump queue / minimal version / next sprint), and ask for a decision by a deadline.", timeLimitSec: 45, focus: ["显式选项带代价", "决定截止", "默认后果"] },
      { kind: "say", role: "stakeholder", move: "question", to: "learner", en: "Can't you just add resources and keep both dates? I'd rather not have to choose between the feature and the release.", zh: "不能加人保住两个日期吗？我不想在新功能和发布之间二选一。" },
      { kind: "act", expect: "answer", brief: "Explain the ramp-up cost honestly and re-present the trade-off without absorbing it silently.", timeLimitSec: 30, focus: ["加人成本诚实", "重呈取舍"] },
      { kind: "say", role: "product", move: "close", en: "Understood — options logged with costs and dates, decision due Friday, and the default if we don't decide. That's a real trade-off, not absorbed pressure. Thanks.", zh: "明白——选项带代价和日期记下了，周五前决定，还有不决定的默认。这是真正的取舍，不是默默吸收压力。谢谢。" },
    ],
  }},
  "requirement-clarify-product-manager": { version: "v5", task: {
    kind: "meeting", title: "需求评审 · 产品经理", setting: "需求评审会，你讲需求并与工程谈判范围。你是产品经理。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Product, custom reports is a quarter of engineering. We genuinely can't fit it this quarter — I want to find a scope that works rather than overcommit.", zh: "产品，自定义报表要一个季度工程量。本季度真装不下——我想找个可行的范围，别过度承诺。" },
      { kind: "say", role: "qa", move: "update", en: "Whatever we scope, I need testable acceptance criteria — that's non-negotiable for me to plan execution.", zh: "无论定什么范围，我要可测验收标准——这是我排执行的底线。" },
      { kind: "act", expect: "update", brief: "Negotiate scope: present the user problem with evidence, offer options (full / read-only MVP / defer), and say no diplomatically with a revisit date.", timeLimitSec: 45, focus: ["问题带证据", "选项", " diplomatic 拒绝+revisit"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "If we do the read-only MVP, what exactly is in and out? I need a hard boundary so I'm not estimating a moving target.", zh: "如果做只读 MVP，到底什么在内什么在外？我要硬边界，别估一个移动靶。" },
      { kind: "act", expect: "answer", brief: "Define the MVP boundary crisply and commit to criteria QA can test.", timeLimitSec: 30, focus: ["MVP 硬边界", "可测标准"] },
      { kind: "say", role: "pm", move: "close", en: "Good — read-only MVP with a hard boundary, full builder parked with a revisit date, and testable criteria. That's a scope we can commit to. Thanks all.", zh: "好——硬边界的只读 MVP，完整 builder 搁置带再议日期，可测标准。这是我们能承诺的范围。谢谢大家。" },
    ],
  }},
  // ---- design-critique (设计评审) — backend already has one at v3 ----
  "design-critique-frontend": { version: "v5", task: {
    kind: "meeting", title: "设计评审 · 前端可行性", setting: "结算页设计评审，设计师讲稿。你是前端。",
    roles: [{ key: "design", label: "设计师", voice: "Katerina" }, { key: "product", label: "产品经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "design", move: "open", en: "Design review. Here's the new checkout flow — I'd love your feedback, especially anything that'll be hard to build or that I've missed. Be honest.", zh: "设计评审。这是新结算页流程——欢迎反馈，特别是难实现的或者我漏掉的。直说。" },
      { kind: "say", role: "product", move: "update", en: "The goal is fewer steps for first-time users, so keep that in mind as we critique — we don't want to add complexity back in.", zh: "目标是减少首次用户步骤，评审时记住这点——别把复杂度又加回来。" },
      { kind: "act", expect: "update", brief: "Raise one concrete feasibility gap (which screen/state/device, what consequence) and propose a fallback, acknowledging what works.", timeLimitSec: 45, focus: ["具体缺口", "后果", "替代方案"] },
      { kind: "say", role: "design", move: "question", to: "learner", en: "That's a fair catch on the animation. What's your proposed fallback for low-end devices? I want something that still feels intentional, not broken.", zh: "动画这点提得对。低端机你的降级方案是什么？我想要仍然显得有意设计、而不是坏掉的。" },
      { kind: "act", expect: "answer", brief: "Propose a simpler fade below a breakpoint with profiling evidence, collaboratively.", timeLimitSec: 30, focus: ["断点降级", "证据", "协作语气"] },
      { kind: "say", role: "design", move: "close", en: "Great feedback — I'll add the low-end fallback and the empty states, and define the breakpoints. Thanks for catching these before handoff.", zh: "反馈很好——我补低端降级和空状态，定义断点。谢谢交接前抓住这些。" },
    ],
  }},
  "design-critique-fullstack": { version: "v5", task: {
    kind: "meeting", title: "设计评审 · 全栈接缝", setting: "下单流程端到端设计评审。你是全栈。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Design review. The order-to-payment-to-receipt flow, end to end. I want us to look at the seams between layers, not just each screen.", zh: "设计评审。下单到支付到回执，端到端。我想让大家看层与层的接缝，不只是每个屏幕。" },
      { kind: "say", role: "backend", move: "update", en: "One thing to know — the payment callback is asynchronous; the API returns immediately. So the frontend can't assume the result is there right away.", zh: "有件事要知道——支付回调是异步的，API 立即返回。所以前端不能假设结果马上就在。" },
      { kind: "act", expect: "update", brief: "Raise the cross-layer seam: async callback vs sync state machine, undefined failure paths, and propose defining the sequence plus a week-1 spike.", timeLimitSec: 45, focus: ["跨层接缝", "失败路径", "时序+spike"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Good catch on the seam. Under timeout, what does the user actually see? My state machine needs a defined pending state, not an infinite spinner.", zh: "接缝抓得好。超时时用户到底看到什么？我的状态机需要定义好的 pending 态，不是无限转圈。" },
      { kind: "act", expect: "answer", brief: "Define pending/failed states and name a reconciliation owner.", timeLimitSec: 30, focus: ["pending/failed 态", "兜底 owner"] },
      { kind: "say", role: "product", move: "close", en: "Good — the seam and the pending/failed states are defined, with a reconciliation owner and a week-one spike. That's the cross-layer risk handled. Thanks.", zh: "好——接缝和 pending/failed 态定义了，带兜底 owner 和第一周 spike。跨层风险处理了。谢谢。" },
    ],
  }},
  "design-critique-qa": { version: "v5", task: {
    kind: "meeting", title: "设计评审 · 可测性", setting: "上传功能设计评审。你是测试。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Design review. The upload feature — 'show an error on failure'. I want to look at this through a testability lens before we build.", zh: "设计评审。上传功能——「失败给提示」。我想在开发前从可测性角度看一遍。" },
      { kind: "say", role: "backend", move: "update", en: "The async job runs in the background, and status isn't exposed yet — so right now there's no way to query where a job is.", zh: "异步任务后台跑，状态还没暴露——所以现在没法查询任务到哪了。" },
      { kind: "act", expect: "update", brief: "Raise testability gaps with the how-would-we-test framing: failure classes, queryable status, observable branches; ask for design-stage definitions.", timeLimitSec: 45, focus: ["我怎么测视角", "缺口具体", "设计阶段定义"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "You want a queryable status — what exactly do you need to poll, and how often? Help me spec it so it's useful for tests, not just nice to have.", zh: "你要可查询状态——具体要轮询什么、多频繁？帮我定规格，让它对测试有用，不是锦上添花。" },
      { kind: "act", expect: "answer", brief: "Specify a status endpoint with states and propose it as a design requirement, not a retrofit.", timeLimitSec: 30, focus: ["状态端点规格", "设计要求非后补"] },
      { kind: "say", role: "product", move: "close", en: "Good — failure classes, a queryable status endpoint, and observable branches are now design requirements, not retrofits. Thanks for pushing on this early.", zh: "好——失败类别、可查询状态端点、可观测分支现在是设计要求，不是后补。谢谢早期就推动这些。" },
    ],
  }},
  "design-critique-devops": { version: "v5", task: {
    kind: "meeting", title: "设计评审 · 运维面", setting: "导出 worker + 队列设计评审。你是 DevOps。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "product", label: "产品经理", voice: "Katerina" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Design review. New export worker plus a queue. I want us to think about how this runs, fails, and recovers in production, not just the happy path.", zh: "设计评审。新导出 worker 加队列。我想让大家想想这在生产怎么跑、怎么挂、怎么恢复，不只是主路径。" },
      { kind: "say", role: "product", move: "update", en: "Customers need large exports without timeouts, so the async job approach makes sense — but it introduces operational surface we need to handle.", zh: "客户需要大导出不超时，所以异步任务方案合理——但它引入了需要处理的运维面。" },
      { kind: "act", expect: "update", brief: "Raise operability gaps (run/fail/recover): dead-letter, config source, capacity isolation; propose platform fixes you'll own.", timeLimitSec: 45, focus: ["跑/挂/恢复", "平台方案", "自己认领"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Good questions. When a message fails ten times, where does it go and who's alerted? I want that defined, not discovered during an incident.", zh: "问得好。消息失败十次后去哪、谁被告警？我要这被定义好，不是事故时才发现。" },
      { kind: "act", expect: "answer", brief: "Specify the DLQ with alerting and replay, and commit to the integration.", timeLimitSec: 30, focus: ["死信+告警+重放", "集成承诺"] },
      { kind: "say", role: "pm", move: "close", en: "Good — dead-letter with alerting and replay, single config source, and capacity isolation, all owned. The operability side is handled. Thanks.", zh: "好——带告警和重放的死信、单一配置源、容量隔离，都有 owner。运维面处理了。谢谢。" },
    ],
  }},
  "design-critique-product-manager": { version: "v5", task: {
    kind: "meeting", title: "设计评审 · 问题对照", setting: "导出功能设计评审。你是产品经理。",
    roles: [{ key: "design", label: "设计师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "design", move: "open", en: "Design review. The spec adds custom themes and advanced filters. I want to check this against the user problem we're actually solving.", zh: "设计评审。稿子加了自定义主题和高级筛选。我想对照我们真正要解决的用户问题检查一下。" },
      { kind: "say", role: "backend", move: "update", en: "Filters add real complexity to the query layer, so I want to make sure they're earning their place before we commit.", zh: "筛选给查询层增加实打实的复杂度，所以承诺前我想确认它们值这个位置。" },
      { kind: "act", expect: "update", brief: "Re-anchor on the user problem with evidence, name the off-problem scope, propose the smallest closed loop, and park the rest with a revisit date.", timeLimitSec: 45, focus: ["问题带证据", "砍无关项", "最小闭环+revisit"] },
      { kind: "say", role: "design", move: "question", to: "learner", en: "I hear you, but customers asked for themes. Won't cutting them hurt satisfaction? Help me understand how we answer them.", zh: "我理解，但客户要过主题。砍了会不会伤满意度？帮我理解怎么回答他们。" },
      { kind: "act", expect: "answer", brief: "Explain themes don't solve the core problem and give a revisit date, respectfully.", timeLimitSec: 30, focus: ["不解决核心问题", "revisit 日期", "尊重设计"] },
      { kind: "say", role: "pm", move: "close", en: "Good — scope focused on the core problem, themes parked with a revisit date, and the smallest closed loop kept. That's disciplined. Thanks.", zh: "好——范围聚焦核心问题，主题搁置带再议日期，保留最小闭环。这很克制。谢谢。" },
    ],
  }},
  // ---- test-case-review (用例评审) ----
  "test-case-review-qa": { version: "v5", task: {
    kind: "meeting", title: "用例评审 · QA 主持", setting: "支付模块用例评审，你主持。你是测试。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Case review. QA, walk us through the payments coverage — I'd like to hear the rationale, not just a list of cases. What's covered and why?", zh: "用例评审。QA 讲讲支付覆盖——我想听逻辑，不只是用例清单。覆盖了什么、为什么？" },
      { kind: "say", role: "frontend", move: "update", en: "I'm mainly worried about the UI states during callbacks — loading, error, that kind of thing. The functional paths look fine to me.", zh: "我主要担心回调期间的 UI 状态——加载、错误这类。功能路径我觉得没问题。" },
      { kind: "act", expect: "update", brief: "Lead with coverage rationale (classes/boundaries/failure paths), risk ranking, and what you need from dev to make hard paths testable.", timeLimitSec: 45, focus: ["覆盖逻辑", "风险优先级", "可测性请求"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Sixty cases is a lot. If we have to trim for time, what stays and what goes? I'd rather cut deliberately than randomly.", zh: "六十条用例很多。赶时间要裁的话，留什么去什么？我宁愿有意识地裁，别乱裁。" },
      { kind: "act", expect: "answer", brief: "Rank by risk: keep money-path and failure cases, trim low-risk duplicates, log what's dropped with an owner.", timeLimitSec: 30, focus: ["按风险裁剪", "记录被裁项+owner"] },
      { kind: "say", role: "pm", move: "close", en: "Good — coverage rationale agreed, trims logged by risk with owners, and the testability hooks requested. That's a review that actually improved the plan. Thanks.", zh: "好——覆盖逻辑达成，裁剪按风险带 owner 记录，可测性钩子已请求。这才是真正改进了计划的评审。谢谢。" },
    ],
  }},
  "test-case-review-backend": { version: "v5", task: {
    kind: "meeting", title: "用例评审 · 后端补位", setting: "支付回调用例评审，QA 主持。你是后端。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Case review. Here's the payments coverage from QA — dev, what's missing? I especially want the internal failure paths you can see that QA can't.", zh: "用例评审。这是 QA 的支付覆盖——开发，缺什么？我特别想要你们能看到、QA 看不到的内部失败路径。" },
      { kind: "say", role: "frontend", move: "update", en: "The API-surface cases look solid to me — the happy paths and the obvious errors are there.", zh: "API 表面用例我觉得扎实——主路径和明显的错误都在。" },
      { kind: "act", expect: "update", brief: "Add the internal failure paths QA can't see (partial success, idempotency collision) and commit to fixtures/replay hook with a date.", timeLimitSec: 45, focus: ["内部失败路径", "影响", "fixture 承诺带日期"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "You flagged partial failure — how do I drive that deterministically? I need a hook or a fixture, not a manual race against the network.", zh: "你提了部分失败——我怎么确定性驱动？我要钩子或 fixture，不是手动跟网络赛跑。" },
      { kind: "act", expect: "answer", brief: "Commit to a callback-replay hook and seed fixtures by a date.", timeLimitSec: 30, focus: ["重放钩子", "种子 fixture+日期"] },
      { kind: "say", role: "qa", move: "close", en: "Good — internal failure paths added, and the replay hook and seed fixtures are owned with a date. Now those paths are drivable, not theoretical. Thanks.", zh: "好——内部失败路径加了，重放钩子和种子 fixture 带日期有 owner。这些路径可驱动了，不是理论。谢谢。" },
    ],
  }},
  "test-case-review-fullstack": { version: "v5", task: {
    kind: "meeting", title: "用例评审 · 全栈接缝", setting: "支付纵切用例评审。你是全栈。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Case review. Per-layer cases are done — but what about the seams? I want us to look at the combinations no single layer owns.", zh: "用例评审。单层用例齐了——但接缝呢？我想让大家看没有单层负责的组合。" },
      { kind: "say", role: "backend", move: "update", en: "My API cases pass, but I can't really speak to the UI combinations — that's where I'd want fullstack's view.", zh: "我的 API 用例过了，但 UI 组合我说不了——那正是我想要全栈视角的地方。" },
      { kind: "act", expect: "update", brief: "Add the cross-layer combinations (late/duplicate callback × UI state) as a seam matrix and own the integration fixtures.", timeLimitSec: 45, focus: ["跨层组合", "接缝矩阵", "fixture 认领"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "You mentioned 'callback after navigation' — how do I reproduce that without racing the network? I need it deterministic in CI.", zh: "你提到「导航后回调」——我怎么复现又不跟网络赛跑？我要在 CI 里确定性。" },
      { kind: "act", expect: "answer", brief: "Commit to a controlled clock and replay fixtures so each cell is drivable.", timeLimitSec: 30, focus: ["可控时钟", "重放 fixture"] },
      { kind: "say", role: "qa", move: "close", en: "Good — the seam matrix is added and the integration fixtures are owned, so each combination is drivable. That closes the cross-layer gap. Thanks.", zh: "好——接缝矩阵加了，集成 fixture 有 owner，每个组合可驱动。跨层缺口补上了。谢谢。" },
    ],
  }},
  "test-case-review-frontend": { version: "v5", task: {
    kind: "meeting", title: "用例评审 · 前端状态", setting: "结算页用例评审。你是前端。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "design", label: "设计师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Case review. Functional paths are covered — what about the UI states? I want loading, empty, error, offline, and the accessibility checks.", zh: "用例评审。功能路径齐了——UI 状态呢？我要加载、空、错误、离线，还有无障碍检查。" },
      { kind: "say", role: "design", move: "update", en: "The spec defines loading and empty states visually, so at least we know what they should look like.", zh: "稿子视觉上定义了加载和空状态，至少我们知道它们该长什么样。" },
      { kind: "act", expect: "update", brief: "Add the UI state matrix (loading/empty/error/offline) plus a11y checks, and own injection hooks and visual baselines.", timeLimitSec: 45, focus: ["UI 状态矩阵", "无障碍", "钩子+基线认领"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "How do I trigger the offline state on demand in CI? I can't rely on actually pulling the network cable mid-test.", zh: "CI 里我怎么按需触发离线态？不能真靠测试中途拔网线。" },
      { kind: "act", expect: "answer", brief: "Commit to state-injection hooks so each state is reproducible.", timeLimitSec: 30, focus: ["状态注入钩子", "可复现"] },
      { kind: "say", role: "qa", move: "close", en: "Good — UI states and accessibility checks added, with injection hooks and visual baselines owned. Now they're reproducible. Thanks.", zh: "好——UI 状态和无障碍检查加了，注入钩子和视觉基线有 owner。现在可复现了。谢谢。" },
    ],
  }},
  "test-case-review-devops": { version: "v5", task: {
    kind: "meeting", title: "用例评审 · 失败注入", setting: "流水线改造用例评审。你是 DevOps。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Case review. Pipeline happy paths are covered — but failure paths? I want rollback, config drift, and poison messages actually driven, not just documented.", zh: "用例评审。流水线正常路径齐了——失败路径呢？我要回滚、配置漂移、毒消息真正被驱动，不只是写在文档里。" },
      { kind: "say", role: "backend", move: "update", en: "The deploy script works in the normal case, so the question is what happens when it doesn't.", zh: "部署脚本正常情况下能用，所以问题是它不正常时会怎样。" },
      { kind: "act", expect: "update", brief: "Add driven failure cases (mid-deploy rollback, config drift gate, poison-message DLQ) as drills, and own the staging harness.", timeLimitSec: 45, focus: ["失败注入用例", "演练化", "harness 认领"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "Why make the drill a case instead of a runbook step? Convince me — I want to understand the difference before we commit.", zh: "为什么把演练做成用例而不是 runbook 步骤？说服我——承诺前我想理解区别。" },
      { kind: "act", expect: "answer", brief: "Explain a case is repeatable and gated on every change; a runbook step rots.", timeLimitSec: 30, focus: ["可重复可门禁", "runbook 会过期"] },
      { kind: "say", role: "pm", move: "close", en: "Good — failure drills added as gated cases, and the staging harness is owned. Now they run on every change, not once and forgotten. Thanks.", zh: "好——失败演练作为门禁用例加了，staging harness 有 owner。现在每次变更都跑，不是做一次就忘。谢谢。" },
    ],
  }},
  // ---- code-review (代码评审会) ----
  "code-review-frontend": { version: "v5", task: {
    kind: "meeting", title: "代码评审 · 前端", setting: "结算页 PR 评审会。你是前端作者。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "fullstack", label: "全栈工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "fullstack", move: "open", en: "Code review. Frontend, walk us through the checkout PR — what changed and what should we look at closely?", zh: "代码评审。前端讲讲结算页 PR——改了什么、我们该重点看哪？" },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "The new tests use sleep two thousand — won't that flake on CI under load? I'd rather we fix that before it erodes trust in the suite.", zh: "新测试用 sleep 两千——CI 负载下不会间歇失败吗？我宁愿在它侵蚀套件信任前修掉。" },
      { kind: "act", expect: "answer", brief: "Acknowledge the flakiness risk, propose deterministic waits, and offer to pair on the fix.", timeLimitSec: 30, focus: ["承认风险", "确定性等待", "结对"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Also — your client types mark optional fields as required. What happens at runtime when the API omits them? That feels like a blocker, not a nit.", zh: "还有——你的客户端类型把可选字段标必填。API 不返回时运行时会怎样？这感觉是 blocker，不是小瑕疵。" },
      { kind: "act", expect: "answer", brief: "Recognize the runtime risk and propose generating types from the schema.", timeLimitSec: 30, focus: ["运行时风险", "schema 生成类型"] },
      { kind: "say", role: "fullstack", move: "close", en: "Good — deterministic waits and generated types agreed, with pairing set. Thanks for taking the feedback constructively.", zh: "好——确定性等待和生成类型达成，结对安排。谢谢建设性地接受反馈。" },
    ],
  }},
  "code-review-backend": { version: "v5", task: {
    kind: "meeting", title: "代码评审 · 后端", setting: "导出接口 PR 评审会。你是后端作者。",
    roles: [{ key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "devops", label: "DevOps 工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "frontend", move: "open", en: "Code review. Backend, the export endpoint PR — walk us through it. Frontend and DevOps, jump in with concerns.", zh: "代码评审。后端讲导出端点 PR。前端、DevOps 有顾虑随时插。" },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "The error codes don't distinguish forbidden from not-found — my UI can't branch on them. Can we fix that before the contract freezes?", zh: "错误码不区分无权限和不存在——我 UI 没法分支。契约冻结前能改吗？" },
      { kind: "act", expect: "answer", brief: "Acknowledge the gap and propose distinct 403/404 before freeze.", timeLimitSec: 30, focus: ["承认缺口", "403/404", "冻结前"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "And there's no row cap — what stops a hundred-thousand-row export from taking the service down? I'd want a cap and an async path.", zh: "还有没有行数上限——什么阻止十万行导出拖垮服务？我想要上限和异步路径。" },
      { kind: "act", expect: "answer", brief: "Propose a row cap plus an async job path, and commit to it.", timeLimitSec: 30, focus: ["行数上限", "异步路径", "承诺"] },
      { kind: "say", role: "qa", move: "close", en: "Good — distinct error codes, a row cap, and the async job path agreed before freeze. Thanks, that's a much safer contract.", zh: "好——冻结前达成独立错误码、行数上限、异步任务路径。谢谢，契约安全多了。" },
    ],
  }},
  "code-review-fullstack": { version: "v5", task: {
    kind: "meeting", title: "代码评审 · 全栈", setting: "跨层 PR 评审会。你是全栈评审者。",
    roles: [{ key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "backend", label: "后端工程师", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "frontend", move: "open", en: "Code review. This PR touches both layers — fullstack, your read? I want us to catch anything that breaks across the seam.", zh: "代码评审。这个 PR 改了两层——全栈你怎么看？我想抓住任何跨接缝会坏的东西。" },
      { kind: "say", role: "backend", move: "update", en: "The schema change is additive and I kept it backward compatible, so existing consumers shouldn't break.", zh: "schema 改动是增量的，我保持了向后兼容，现有消费方应该不会坏。" },
      { kind: "act", expect: "update", brief: "Separate blocker from nit: the FE/BE contract drift is a blocker (runtime consequence), propose generated types, leave naming as follow-up.", timeLimitSec: 45, focus: ["blocker/nit 分级", "运行时后果", "结构性修复"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Generated types sound good, but who maintains the generator? I don't want a tool that rots because nobody owns it.", zh: "生成类型听着好，但谁维护生成器？我不想要一个因为没人负责而烂掉的工具。" },
      { kind: "act", expect: "answer", brief: "Offer to pair on the generator and make it a CI gate so drift fails at compile time.", timeLimitSec: 30, focus: ["结对维护", "CI 门禁"] },
      { kind: "say", role: "qa", move: "close", en: "Good — the contract drift is a blocker with a generated-types fix and a CI gate, naming left as follow-up, pairing set. Thanks.", zh: "好——契约漂移是 blocker，带生成类型修复和 CI 门禁，命名留作后续，结对安排。谢谢。" },
    ],
  }},
  "code-review-qa": { version: "v5", task: {
    kind: "meeting", title: "代码评审 · 测试代码", setting: "PR 测试代码评审会。你是测试评审者。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }, { key: "fullstack", label: "全栈工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Code review. I added tests for the retry logic — QA, your read? I want them to be reliable, not just passing.", zh: "代码评审。我加了重试逻辑测试——QA 你怎么看？我要它们可靠，不只是通过。" },
      { kind: "say", role: "frontend", move: "update", en: "They pass locally for me, but local isn't CI — I'd want to know they hold up under load.", zh: "我本地都过，但本地不是 CI——我想知道负载下扛不扛得住。" },
      { kind: "act", expect: "update", brief: "Flag the sleep-based flakiness and the status-only weak assertion with consequences, propose deterministic waits and behavior assertions, offer to pair.", timeLimitSec: 45, focus: ["flaky 风险", "弱断言", "替代+结对"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Why is a sleep a blocker and not just style? It passes most of the time — help me understand why it matters.", zh: "为什么 sleep 是 blocker 不是风格？它大多数时候都过——帮我理解为什么重要。" },
      { kind: "act", expect: "answer", brief: "Explain flaky tests erode trust in the whole suite, so real failures get ignored.", timeLimitSec: 30, focus: ["信任侵蚀", "真实失败被忽略"] },
      { kind: "say", role: "fullstack", move: "close", en: "Good — deterministic waits and behavior assertions agreed, with pairing. Thanks for pushing on reliability rather than just green checks.", zh: "好——确定性等待和行为断言达成，结对。谢谢推动可靠性，不只是绿勾。" },
    ],
  }},
  "code-review-devops": { version: "v5", task: {
    kind: "meeting", title: "代码评审 · IaC", setting: "IaC / 流水线 PR 评审会。你是 DevOps 评审者。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Code review. The IaC PR for the new worker — DevOps, your read? I want us to catch anything that'll hurt us in production.", zh: "代码评审。新 worker 的 IaC PR——DevOps 你怎么看？我想抓住任何会在生产坑我们的东西。" },
      { kind: "say", role: "qa", move: "update", en: "The deploy works in staging, but staging isn't prod — I'd want to look at the secret handling and the rollback path.", zh: "staging 部署能用，但 staging 不是生产——我想看看密钥处理和回滚路径。" },
      { kind: "act", expect: "update", brief: "Flag the plaintext secret as a hard blocker, the unpinned image and missing rollback with consequences, and propose pipeline gates you'll own.", timeLimitSec: 45, focus: ["密钥 blocker", "钉版+回滚", "门禁认领"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Gates sound heavy — won't they slow every PR down? I want to understand the cost before we add them.", zh: "门禁听着重——会不会拖慢每个 PR？加之前我想理解代价。" },
      { kind: "act", expect: "answer", brief: "Explain gates catch this class automatically and cheaply versus reviewer eyes, and commit to fast checks.", timeLimitSec: 30, focus: ["自动防类", "快速检查承诺"] },
      { kind: "say", role: "pm", move: "close", en: "Good — the plaintext secret is a hard blocker, image pinned, rollback added, and gates owned with fast checks. Thanks for catching the secret early.", zh: "好——明文密钥是硬 blocker，镜像钉版，回滚加了，门禁带快速检查有 owner。谢谢早期抓住密钥。" },
    ],
  }},
  // ---- triage (Triage / 报 Bug 会) ----
  "triage-qa": { version: "v5", task: {
    kind: "meeting", title: "Triage · QA 主持", setting: "Bug triage 会，你主持。你是测试。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }, { key: "product", label: "产品经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Triage. QA, what's in the queue? Let's classify by user impact and route with evidence, not just bounce things around.", zh: "Triage。QA 队列里有什么？我们按用户影响分类、带证据路由，别踢皮球。" },
      { kind: "say", role: "frontend", move: "update", en: "There's a 'checkout button dead' report with no repro steps — no browser, no device, nothing. Hard to act on as-is.", zh: "有个「结算按钮点不动」报告，没有复现步骤——没浏览器、没设备、什么都没有。原样很难处理。" },
      { kind: "act", expect: "update", brief: "Triage the report: classify functional vs cosmetic, ask for repro evidence constructively, and route with a severity rationale.", timeLimitSec: 45, focus: ["功能/视觉分类", "补证据请求", "定级路由"] },
      { kind: "say", role: "product", move: "question", to: "learner", en: "A key account reported it — does that bump the severity even without a repro? I want to weigh the impact, but I don't want to inflate blindly.", zh: "大客户报的——没复现也要提级吗？我想权衡影响，但不想盲目提级。" },
      { kind: "act", expect: "answer", brief: "Balance customer impact with evidence: prioritize the repro ask, don't inflate severity blindly.", timeLimitSec: 30, focus: ["影响与证据平衡", "优先复现"] },
      { kind: "say", role: "backend", move: "close", en: "Good — routed with a constructive evidence ask and a severity rationale, prioritizing the repro. That's triage that moves things forward. Thanks.", zh: "好——带建设性补证据请求和定级理由路由，优先复现。这才是推动事情的 triage。谢谢。" },
    ],
  }},
  "triage-fullstack": { version: "v5", task: {
    kind: "meeting", title: "Triage · 全栈", setting: "Bug triage 会。你是全栈。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Triage. 'Order disappears after payment' — fullstack, your read? This one spans layers, so let's split it by evidence.", zh: "Triage。「支付后订单消失」——全栈你怎么看？这个跨层，我们按证据拆分。" },
      { kind: "say", role: "backend", move: "update", en: "My logs show the callback landed and the write committed, so from backend's side it looks like it succeeded.", zh: "我日志显示回调到了、写入提交了，所以后端侧看起来是成功的。" },
      { kind: "act", expect: "update", brief: "Triage the cross-layer bug: repro rate, severity by user impact, split ownership by evidence, own the seam investigation.", timeLimitSec: 45, focus: ["复现率", "按影响定级", "证据拆分归属"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "Is this my state bug or backend timing? I really don't want to ping-pong it — let's let the trace decide who owns what.", zh: "这是我的状态 bug 还是后端时序？我真不想乒乓——让 trace 决定谁负责什么。" },
      { kind: "act", expect: "answer", brief: "Use the trace to assign the seam to yourself and route the write-path with evidence.", timeLimitSec: 30, focus: ["接缝自己认领", "带证据路由"] },
      { kind: "say", role: "qa", move: "close", en: "Good — ownership split by evidence, the seam investigation owned, and the write-path routed with the trace attached. No ping-pong. Thanks.", zh: "好——按证据拆分归属，接缝调查有 owner，写入路径带 trace 路由。不乒乓。谢谢。" },
    ],
  }},
  "triage-frontend": { version: "v5", task: {
    kind: "meeting", title: "Triage · 前端", setting: "Bug triage 会。你是前端。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "product", label: "产品经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Triage. 'Button dead on checkout' — frontend, your read? Let's figure out what we actually know versus what we're guessing.", zh: "Triage。「结算按钮点不动」——前端你怎么看？搞清楚我们真正知道什么、在猜什么。" },
      { kind: "say", role: "backend", move: "update", en: "No server errors for that flow in the logs, so it's probably client-side — but without a browser and steps it's hard to be sure.", zh: "日志里那个流程没有服务端错误，所以大概是客户端——但没浏览器和步骤很难确定。" },
      { kind: "act", expect: "update", brief: "Handle the incomplete report: constructive info ask, parallel browser-matrix repro, functional classification, routing condition.", timeLimitSec: 45, focus: ["补信息请求", "并行复现", "功能分类"] },
      { kind: "say", role: "product", move: "question", to: "learner", en: "Can we just close it as unreproducible to keep the queue clean? I get the temptation, but I want to hear the case against it.", zh: "能不能直接关「无法复现」保持队列干净？我理解这诱惑，但想听听反对理由。" },
      { kind: "act", expect: "answer", brief: "Explain closing teaches reporters to stop reporting; a targeted ask plus matrix attempt often finds it.", timeLimitSec: 30, focus: ["关闭抑制报告", "定向补信息"] },
      { kind: "say", role: "qa", move: "close", en: "Good — info ask sent, browser matrix running, functional classification set. We're finding it, not burying it. Thanks.", zh: "好——补信息已发，浏览器矩阵在跑，功能分类定了。我们在找它，不是埋它。谢谢。" },
    ],
  }},
  "triage-backend": { version: "v5", task: {
    kind: "meeting", title: "Triage · 后端", setting: "Bug triage 会。你是后端。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "product", label: "产品经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Triage. 'Export returns 500' — backend, your read? Let's look at the traces before we guess at causes.", zh: "Triage。「导出返回 500」——后端你怎么看？猜原因前先看看 trace。" },
      { kind: "say", role: "frontend", move: "update", en: "The client just sends the export request, nothing fancy — so the 500 is almost certainly server-side.", zh: "客户端只是发导出请求，没什么花样——所以 500 几乎肯定是服务端。" },
      { kind: "act", expect: "update", brief: "Triage with trace evidence and error rate, justify severity by scope/workaround, distinguish server gap from client misuse, commit a fix plus workaround.", timeLimitSec: 45, focus: ["trace+错误率", "定级理由", "服务端归因+修复"] },
      { kind: "say", role: "product", move: "question", to: "learner", en: "The affected customers are large accounts — can we give them something today while the fix lands? I want to manage the relationship.", zh: "受影响的是大客户——修复落地前今天能给他们点什么吗？我想维护好关系。" },
      { kind: "act", expect: "answer", brief: "Offer the pagination workaround now and a fix date.", timeLimitSec: 30, focus: ["临时方案", "修复日期"] },
      { kind: "say", role: "qa", move: "close", en: "Good — fix owned with a date, pagination workaround sent to the reporter, severity justified by scope. That's responsible triage. Thanks.", zh: "好——修复带日期有 owner，分页临时方案发给报告者，定级按范围有理。这是负责任的 triage。谢谢。" },
    ],
  }},
  "triage-devops": { version: "v5", task: {
    kind: "meeting", title: "Triage · DevOps", setting: "告警 triage 会。你是 DevOps。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Triage. The 2am queue-backlog alert — DevOps, real or noise? Let's look at the metrics before we page anyone.", zh: "Triage。凌晨队列积压告警——DevOps，真的还是噪音？page 人前先看看指标。" },
      { kind: "say", role: "qa", move: "update", en: "I didn't see user-facing errors overnight, so whatever it was, it didn't reach customers.", zh: "我昨晚没看到用户侧错误，所以无论是什么，没到客户那。" },
      { kind: "act", expect: "update", brief: "Classify with metrics (spike vs failure), justify no-page, and commit the threshold fix plus runbook update.", timeLimitSec: 45, focus: ["指标分类", "no-page 理由", "阈值+runbook"] },
      { kind: "say", role: "pm", move: "question", to: "learner", en: "It's the fourth false alarm — why fix the threshold instead of just closing it? I want to understand the reasoning.", zh: "第四次误报了——为什么调阈值而不是直接关？我想理解理由。" },
      { kind: "act", expect: "answer", brief: "Explain repeated false alarms train people to ignore real pages; tuning protects signal trust.", timeLimitSec: 30, focus: ["狼来了效应", "保护信号可信"] },
      { kind: "say", role: "backend", move: "close", en: "Good — classified as a spike with metrics, no page, and the threshold plus runbook owned. We're protecting the signal, not just closing tickets. Thanks.", zh: "好——带指标分类为尖峰，不 page，阈值和 runbook 有 owner。我们在保护信号，不只是关单。谢谢。" },
    ],
  }},
  "triage-product-manager": { version: "v5", task: {
    kind: "meeting", title: "Triage · 产品", setting: "Bug triage 会。你是产品经理。",
    roles: [{ key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "qa", move: "open", en: "Triage. A key account reports missing department export — product, what's the impact? Let's translate it into priority input.", zh: "Triage。大客户报缺部门导出——产品，影响是什么？我们把它翻译成优先级输入。" },
      { kind: "say", role: "backend", move: "update", en: "Technically it's sev-three with a pagination workaround, so engineering's severity is lower than the business feels.", zh: "技术上 sev-3 带分页临时方案，所以工程定级比业务感受低。" },
      { kind: "act", expect: "update", brief: "Translate customer impact (ARR/renewal) into priority input, respect technical severity, propose a hotfix/SLA compromise.", timeLimitSec: 45, focus: ["影响量化", "尊重技术定级", "热修/SLA 折中"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "A hotfix this week pulls me off the migration — is it worth it? I want to weigh the renewal risk honestly, not just react.", zh: "本周热修会把我从迁移抽走——值得吗？我想诚实权衡续约风险，不只是应激。" },
      { kind: "act", expect: "answer", brief: "Weigh the renewal risk honestly and agree a dated compromise, logging the rationale.", timeLimitSec: 30, focus: ["诚实权衡续约风险", "带日期折中+记录"] },
      { kind: "say", role: "pm", move: "close", en: "Good — a dated hotfix compromise with the customer SLA, rationale logged, and engineering severity respected. That's balanced. Thanks.", zh: "好——带日期的热修折中加客户 SLA，理由记录，尊重工程定级。这很平衡。谢谢。" },
    ],
  }},
  // ---- postmortem (事故复盘会) ----
  "postmortem-backend": { version: "v5", task: {
    kind: "meeting", title: "复盘 · 后端", setting: "支付事故复盘会，blameless。你是后端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Postmortem. Blameless — we're here to fix the system. The duplicate-charge incident: timeline first, then contributing causes. DevOps, what did you see?", zh: "复盘。对事不对人——我们来修系统。重复扣款事故：先时间线，再多因。DevOps 你看到什么？" },
      { kind: "say", role: "devops", move: "update", en: "Reconciliation caught it after 142 charges, and alerting was manual — so we found out late, which made the impact bigger.", zh: "对账在 142 笔后发现，告警是手动的——所以我们知道得晚，影响就更大。" },
      { kind: "act", expect: "update", brief: "Present the backend contributing cause (retry without idempotency), blamelessly, and propose an idempotency fix you'll own with a date.", timeLimitSec: 45, focus: ["多因归因", "幂等修复", "认领带日期"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "How do we verify idempotency actually holds under retry storms? I don't want a fix that only works in the happy case.", zh: "怎么验证幂等在重试风暴下真成立？我不想要一个只在主路径有效的修复。" },
      { kind: "act", expect: "answer", brief: "Propose failure-injection tests plus production reconciliation alerting.", timeLimitSec: 30, focus: ["失败注入测试", "对账告警"] },
      { kind: "say", role: "pm", move: "close", en: "Good — idempotency fix owned, failure-injection tests and reconciliation alerting assigned, follow-up in two weeks. That closes the loop. Thanks.", zh: "好——幂等修复有 owner，失败注入测试和对账告警分配了，两周后复查。闭环了。谢谢。" },
    ],
  }},
  "postmortem-devops": { version: "v5", task: {
    kind: "meeting", title: "复盘 · DevOps", setting: "部署事故复盘会，blameless。你是 DevOps。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Postmortem. Blameless. The failed deploy — what happened? Let's walk the timeline and find the system gaps, not a person to blame.", zh: "复盘。对事不对人。部署失败——发生了什么？走时间线，找系统缺口，不是找替罪羊。" },
      { kind: "say", role: "backend", move: "update", en: "The image-pull timeout stalled staging for two hours, and we didn't have a local cache to fall back on.", zh: "镜像拉取超时让 staging 停了两小时，我们没有本地缓存可兜底。" },
      { kind: "act", expect: "update", brief: "Present the platform contributing cause (no local cache, cross-region pull), blamelessly, and propose a cache plus drill you'll own.", timeLimitSec: 45, focus: ["平台多因", "缓存+演练", "认领"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "How do we know the cache fix works before the next release? I'd rather prove it in a drill than hope.", zh: "下次发布前怎么知道缓存修复有效？我宁愿演练证明，别靠 hope。" },
      { kind: "act", expect: "answer", brief: "Commit to a timed pull drill in staging with a measured threshold.", timeLimitSec: 30, focus: ["计时拉取演练", "实测阈值"] },
      { kind: "say", role: "pm", move: "close", en: "Good — local cache plus a timed pull drill owned, with a measured threshold. We'll know it works before we need it. Thanks.", zh: "好——本地缓存加计时拉取演练有 owner，带实测阈值。需要之前就知道它有效。谢谢。" },
    ],
  }},
  "postmortem-fullstack": { version: "v5", task: {
    kind: "meeting", title: "复盘 · 全栈", setting: "订单丢失事故复盘会，你主导跨层时间线。你是全栈。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Postmortem. Blameless. 'Paid but order lost' — fullstack, walk us through the cross-layer timeline. I want contributing causes, plural.", zh: "复盘。对事不对人。「支付成功订单丢失」——全栈讲跨层时间线。我要多因，复数。" },
      { kind: "say", role: "backend", move: "update", en: "We changed the retry policy Tuesday, and that interacted with the frontend timeout in a way none of us saw coming.", zh: "我们周二改了重试策略，它跟前端超时以一种我们都没预料的方式相互作用。" },
      { kind: "act", expect: "update", brief: "Present the cross-layer timeline and contributing causes (plural, no scapegoat), and assign cross-team actions with owners and dates.", timeLimitSec: 60, focus: ["跨层时间线", "多因不找替罪羊", "跨团队行动"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "My timeout shortened Thursday — is that a cause too, or just backend's retry? I want to understand my share honestly.", zh: "我周四缩短了超时——这也是原因吗，还是只算后端重试？我想诚实理解我的份额。" },
      { kind: "act", expect: "answer", brief: "Frame it as combined contributing causes and assign the seam-timing action jointly.", timeLimitSec: 30, focus: ["共同多因", "接缝行动共担"] },
      { kind: "say", role: "pm", move: "close", en: "Good — combined contributing causes, no scapegoat, and the seam-timing action owned jointly with a follow-up. That's a real postmortem. Thanks.", zh: "好——共同多因，不找替罪羊，接缝时序行动共担带复查。这才是真正的复盘。谢谢。" },
    ],
  }},
  "postmortem-frontend": { version: "v5", task: {
    kind: "meeting", title: "复盘 · 前端", setting: "坏 bundle 白屏事故复盘会，blameless。你是前端。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Postmortem. Blameless. Checkout white-screened for 47 minutes — let's look at impact and, more importantly, why we didn't catch it sooner.", zh: "复盘。对事不对人。结算页白屏 47 分钟——看影响，更重要的是为什么没早点抓住。" },
      { kind: "say", role: "devops", move: "update", en: "We learned from support tickets, not monitoring — there was no RUM alert and no canary, so users told us before our tools did.", zh: "我们从工单得知，不是监控——没有 RUM 告警、没有灰度，所以用户比我们的工具先告诉我们。" },
      { kind: "act", expect: "update", brief: "Quantify impact, focus on the detection gap (no RUM, no canary), and propose RUM alerting you'll own plus canary with DevOps.", timeLimitSec: 45, focus: ["影响量化", "检测缺口", "RUM+灰度认领"] },
      { kind: "say", role: "qa", move: "question", to: "learner", en: "How do we catch a bad bundle before users do? I want detection that beats the support queue.", zh: "怎么在用户之前抓住坏 bundle？我要比工单队列更快的检测。" },
      { kind: "act", expect: "answer", brief: "Propose a bad-bundle regression case plus a 5% canary gate.", timeLimitSec: 30, focus: ["坏 bundle 回归用例", "5% 灰度门禁"] },
      { kind: "say", role: "pm", move: "close", en: "Good — RUM alerting owned, canary gate with DevOps, and a bad-bundle regression case. Next time the page tells us in seconds. Thanks.", zh: "好——RUM 告警有 owner，跟 DevOps 的灰度门禁，坏 bundle 回归用例。下次页面几秒内告诉我们。谢谢。" },
    ],
  }},
  "postmortem-qa": { version: "v5", task: {
    kind: "meeting", title: "复盘 · 测试", setting: "逃逸缺陷事故复盘会，blameless。你是测试。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "devops", label: "DevOps 工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Postmortem. Blameless. The escaped duplicate-charge defect — let's be honest about why tests missed it. Process, not people. Backend, your view.", zh: "复盘。对事不对人。逃逸的重复扣款缺陷——诚实说测试为什么没拦住。流程，不是人。后端你的看法。" },
      { kind: "say", role: "backend", move: "update", en: "The race only shows at production data volume — staging was too thin, so this was a setup gap, not anyone's mistake.", zh: "竞态只在生产数据量下出现——staging 太薄，所以这是设置缺口，不是谁的错。" },
      { kind: "act", expect: "update", brief: "Answer honestly why tests missed it (process gaps, not people), propose a case-review checklist item, and own replay fixtures.", timeLimitSec: 45, focus: ["诚实归因流程", "检查项", "fixture 认领"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Staging was too thin — how do we make it catch this next time? I'd rather invest in the setup than chase escapes.", zh: "staging 太薄——下次怎么让它拦住？我宁愿投入设置，别追着逃逸跑。" },
      { kind: "act", expect: "answer", brief: "Propose production-like data plus failure injection in regression.", timeLimitSec: 30, focus: ["类生产数据", "失败注入"] },
      { kind: "say", role: "pm", move: "close", en: "Good — production-like data, failure injection in regression, and the case-review checklist item, all owned. We verify next retro. Thanks.", zh: "好——类生产数据、回归失败注入、用例评审检查项，都有 owner。下次总结会验证。谢谢。" },
    ],
  }},
  "postmortem-project-manager": { version: "v5", task: {
    kind: "meeting", title: "复盘 · 沟通线", setting: "事故复盘会，你负责沟通线复盘。你是项目经理。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "devops", label: "DevOps 工程师", voice: "Katerina" }, { key: "product", label: "产品经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Postmortem. The technical recovery took 35 minutes — but I want to review the communication line too, because that's a separate failure.", zh: "复盘。技术恢复用了 35 分钟——但我也想复盘沟通线，因为那是另一个失败。" },
      { kind: "say", role: "product", move: "update", en: "Stakeholders got the first note two hours later, and customers heard on social media before us. That's a trust problem.", zh: "干系人两小时后才拿到首份说明，客户从社交媒体先于我们知道。这是信任问题。" },
      { kind: "act", expect: "update", brief: "Review the comms line as a second incident: contrast recovery vs comms lag, name the gaps, commit a status template, cadence, and escalation tree.", timeLimitSec: 45, focus: ["恢复vs沟通时延", "沟通缺口", "模板/节奏/升级树"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Why a separate comms postmortem? Isn't fixing the tech enough? Help me understand why this needs its own review.", zh: "为什么单独沟通复盘？修好技术不够吗？帮我理解为什么这需要单独复盘。" },
      { kind: "act", expect: "answer", brief: "Explain silence damages trust independently; comms has its own causes and fixes.", timeLimitSec: 30, focus: ["沉默独立损害信任", "沟通自有根因"] },
      { kind: "say", role: "product", move: "close", en: "Good — status template, 30-minute cadence, and escalation tree owned. Silence damages trust independently, so we fix both lines. Thanks.", zh: "好——状态模板、30 分钟节奏、升级树有 owner。沉默独立损害信任，所以两条线都修。谢谢。" },
    ],
  }},
  // ---- demo (Feature Demo 会) ----
  "demo-product-manager": { version: "v5", task: {
    kind: "meeting", title: "Demo · 产品", setting: "向 stakeholder 做功能 demo。你是产品经理。",
    roles: [{ key: "stakeholder", label: "业务方", voice: "Ryan" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "stakeholder", move: "open", en: "Demo time. Show us the export feature and why it matters — I care about the outcome for customers, not a feature list.", zh: "Demo 时间。展示导出功能和它的价值——我关心对客户的结果，不是功能清单。" },
      { kind: "say", role: "backend", move: "update", en: "The API is live and stable in staging, so what you'll see is real, not a mockup.", zh: "API 已上线、staging 稳定，所以你看到的是真的，不是原型。" },
      { kind: "act", expect: "update", brief: "Demo as a story: problem context, the user flow, one metric, and a scoped feedback ask — outcomes not activities.", timeLimitSec: 45, focus: ["叙事线", "一个数字", "限定反馈请求"] },
      { kind: "say", role: "stakeholder", move: "question", to: "learner", en: "Does this actually move the renewal risk we talked about? I want to connect what I'm seeing to the business case.", zh: "这真能改善我们说的续约风险吗？我想把看到的跟商业理由联系起来。" },
      { kind: "act", expect: "answer", brief: "Tie the demo to the metric and evidence honestly, without overclaiming.", timeLimitSec: 30, focus: ["关联指标证据", "不过度声称"] },
      { kind: "say", role: "stakeholder", move: "close", en: "Clear — I can see the outcome and the metric. Send the feedback link and I'll route it. Thanks, that was useful.", zh: "清楚——我能看到结果和指标。发反馈链接我来转。谢谢，很有用。" },
    ],
  }},
  "demo-fullstack": { version: "v5", task: {
    kind: "meeting", title: "Demo · 全栈纵切", setting: "向 stakeholder demo 下单纵切。你是全栈。",
    roles: [{ key: "stakeholder", label: "业务方", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "backend", label: "后端工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "stakeholder", move: "open", en: "Demo. Walk us through the order flow end to end — and I'd like to see what happens when things go wrong, not just the happy path.", zh: "Demo。端到端走一遍下单流程——我想看出错时会怎样，不只是主路径。" },
      { kind: "say", role: "qa", move: "update", en: "Regression is green for the slice, so the flow you'll see is tested.", zh: "纵切回归绿，所以你看到的流程是测过的。" },
      { kind: "act", expect: "update", brief: "Demo: context line, live happy path, one rehearsed error path with recovery, one metric, and a specific feedback ask.", timeLimitSec: 60, focus: ["叙事", "错误路径演示", "数字+反馈请求"] },
      { kind: "say", role: "stakeholder", move: "question", to: "learner", en: "What happens if payment fails mid-way? Show me — that's the part I actually need to trust.", zh: "支付中途失败会怎样？演示给我看——那才是我真正需要信任的部分。" },
      { kind: "act", expect: "answer", brief: "Narrate the rehearsed failure path and the recovery the user sees.", timeLimitSec: 30, focus: ["失败路径", "用户看到的恢复"] },
      { kind: "say", role: "stakeholder", move: "close", en: "The recovery story is exactly what I needed to see. Thanks — that builds real confidence.", zh: "恢复故事正是我需要看到的。谢谢——这建立了真正的信心。" },
    ],
  }},
  "demo-frontend": { version: "v5", task: {
    kind: "meeting", title: "Demo · 前端", setting: "向 stakeholder demo 新结算页。你是前端。",
    roles: [{ key: "stakeholder", label: "业务方", voice: "Ryan" }, { key: "design", label: "设计师", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "stakeholder", move: "open", en: "Demo. Show the new checkout — I want to see it as a user would, and hear what improved.", zh: "Demo。展示新结算页——我想以用户视角看，听听改进了什么。" },
      { kind: "say", role: "design", move: "update", en: "The flow is five steps down to three, so it's meaningfully shorter for first-time users.", zh: "流程从五步减到三步，对首次用户明显更短。" },
      { kind: "act", expect: "update", brief: "Demo as a user story: first-time path, before/after numbers, one a11y or perf highlight, and a scoped feedback question.", timeLimitSec: 45, focus: ["用户故事", "before/after", "限定反馈问题"] },
      { kind: "say", role: "stakeholder", move: "question", to: "learner", en: "Is it usable on a cheap phone and with a keyboard? I care about the people who aren't on the latest device.", zh: "便宜手机和键盘能用吗？我关心那些不用最新设备的人。" },
      { kind: "act", expect: "answer", brief: "Show the keyboard path and give the low-end perf number honestly.", timeLimitSec: 30, focus: ["键盘路径", "低端性能数字"] },
      { kind: "say", role: "stakeholder", move: "close", en: "Good — I can see the keyboard path and the perf number. Where do I send feedback? Thanks.", zh: "好——我能看到键盘路径和性能数字。反馈发哪？谢谢。" },
    ],
  }},
  "demo-backend": { version: "v5", task: {
    kind: "meeting", title: "Demo · 后端 API", setting: "向消费方团队 demo 导出 API。你是后端。",
    roles: [{ key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "frontend", move: "open", en: "Demo. We're integrating the export API — show us the contract, and especially the error cases we'll have to handle.", zh: "Demo。我们要接导出 API——展示契约，特别是我们必须处理的错误情况。" },
      { kind: "say", role: "qa", move: "update", en: "I'll need the error semantics for my test cases, so don't skip the 403 and 429.", zh: "我需要错误语义写用例，所以别跳过 403 和 429。" },
      { kind: "act", expect: "update", brief: "Demo: contract in one line, live happy call plus a 403 and 429, limits and SLA, and an integration ask with a date.", timeLimitSec: 45, focus: ["契约一句话", "错误现场演示", "边界SLA+集成请求"] },
      { kind: "say", role: "frontend", move: "question", to: "learner", en: "When I get a 429, how do I retry correctly? Walk me through the retry-after semantics so I don't hammer you.", zh: "拿到 429 我怎么正确重试？讲讲 retry-after 语义，别让我猛敲你。" },
      { kind: "act", expect: "answer", brief: "Explain the retry-after semantics and propose joint debugging.", timeLimitSec: 30, focus: ["retry-after 语义", "联调提议"] },
      { kind: "say", role: "pm", move: "close", en: "Good — contract, error cases, limits, and the integration date are clear. Let's book the joint debugging. Thanks.", zh: "好——契约、错误情况、边界、集成日期都清楚。约联调吧。谢谢。" },
    ],
  }},
  "demo-devops": { version: "v5", task: {
    kind: "meeting", title: "Demo · 平台能力", setting: "向工程团队 demo 平台能力。你是 DevOps。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Demo. Show us what the new platform gives us — I care about whether I can ship safely, not tool names.", zh: "Demo。展示新平台给我们什么——我关心能不能安全发布，不是工具名字。" },
      { kind: "say", role: "qa", move: "update", en: "I care about rollback speed for releases, so show me that actually working.", zh: "我关心发布的回滚速度，所以演示它真的能用。" },
      { kind: "act", expect: "update", brief: "Demo: live deploy→fail→rollback timed, two before/after metrics, what teams get and what you need, closing on proven recovery.", timeLimitSec: 45, focus: ["现场演练计时", "before/after 指标", "收益+要求"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Is that rollback time real or a best case? I want to know it's drilled, not a slide number.", zh: "那回滚时间是真实的还是最好情况？我想知道是演练过的，不是幻灯片数字。" },
      { kind: "act", expect: "answer", brief: "Show it's a drilled, timed result and commit to the drill cadence.", timeLimitSec: 30, focus: ["演练计时真实", "演练节奏承诺"] },
      { kind: "say", role: "pm", move: "close", en: "Convincing — a drilled, timed rollback is what I needed to see. What's the migration plan? Thanks.", zh: "有说服力——演练过、计时的回滚正是我需要看到的。迁移计划是什么？谢谢。" },
    ],
  }},
  // ---- debug-help (求助 Debugging 会) ----
  "debug-help-backend": { version: "v5", task: {
    kind: "meeting", title: "求助 · 后端", setting: "调试求助会。你是后端，排查间歇 500。",
    roles: [{ key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "qa", label: "测试工程师", voice: "Katerina" }, { key: "fullstack", label: "全栈工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "devops", move: "open", en: "Debug huddle. Backend, what are you stuck on? Give us the symptom and what you've ruled out so we can help efficiently.", zh: "调试求助。后端卡在哪？给我们现象和你排除了什么，我们好高效帮忙。" },
      { kind: "say", role: "qa", move: "update", en: "I can repro the 500 on large exports — about 0.8% of calls — so it's real, not a one-off.", zh: "我能复现大导出 500——约 0.8% 调用——所以是真的，不是偶发。" },
      { kind: "act", expect: "update", brief: "Ask for help well: symptom with rate, ruled-out items, hypothesis and missing evidence, and a specific timeboxed ask.", timeLimitSec: 30, focus: ["现象量化", "已排除项", "具体请求带时间盒"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "You ruled out disk and registry — what makes you suspect the query timeout? Walk me through the evidence.", zh: "你排除了磁盘和 registry——凭什么怀疑查询超时？讲讲证据。" },
      { kind: "act", expect: "answer", brief: "Cite the trace evidence and ask for a slow-query log pull.", timeLimitSec: 30, focus: ["trace 证据", "慢查询日志请求"] },
      { kind: "say", role: "fullstack", move: "close", en: "Good — let's pull the slow-query logs together and correlate. Thanks for bringing the evidence, that saves us an hour.", zh: "好——一起拉慢查询日志关联。谢谢带着证据来，省了我们一小时。" },
    ],
  }},
  "debug-help-fullstack": { version: "v5", task: {
    kind: "meeting", title: "求助 · 全栈", setting: "调试求助会。你是全栈，排查跨层间歇 bug。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "frontend", label: "前端工程师", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Debug huddle. Fullstack, the intermittent order bug? Tell us what you've ruled out and what you need.", zh: "调试求助。全栈，间歇订单 bug？说说你排除了什么、需要什么。" },
      { kind: "say", role: "frontend", move: "update", en: "About 2% of paid orders stay 'processing' on my side, so the payment succeeds but the UI doesn't settle.", zh: "我这边约 2% 已支付订单停在「处理中」，所以支付成功了但 UI 没落定。" },
      { kind: "act", expect: "update", brief: "Ask for help: symptom with rate, ruled-out causes, the race hypothesis and missing trace correlation, and a timeboxed ask of backend.", timeLimitSec: 30, focus: ["现象量化", "已排除", "trace 关联请求"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "What exactly do you need from my traces to confirm the race? Tell me the fields and I'll pull them.", zh: "你要我 trace 里的什么来确认竞态？告诉我字段我来拉。" },
      { kind: "act", expect: "answer", brief: "Specify callback-ID-to-order-ID correlation and propose an hour together today.", timeLimitSec: 30, focus: ["关联字段", "今日一小时"] },
      { kind: "say", role: "qa", move: "close", en: "Good — let's correlate callback IDs to order IDs together for an hour today. Thanks for the clear ask.", zh: "好——今天一起花一小时把回调 ID 关联到订单 ID。谢谢请求清晰。" },
    ],
  }},
  "debug-help-frontend": { version: "v5", task: {
    kind: "meeting", title: "求助 · 前端", setting: "调试求助会。你是前端，排查仅生产白屏。",
    roles: [{ key: "devops", label: "DevOps 工程师", voice: "Jennifer" }, { key: "backend", label: "后端工程师", voice: "Katerina" }, { key: "qa", label: "测试工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "devops", move: "open", en: "Debug huddle. Frontend, the prod-only white screen? Give us the environment matrix so we know where it does and doesn't happen.", zh: "调试求助。前端，仅生产白屏？给我们环境矩阵，知道哪里发生哪里不发生。" },
      { kind: "say", role: "qa", move: "update", en: "It's Safari 17 only — staging and local are clean, so it's something about the production build or that browser.", zh: "只有 Safari 17——staging 和本地干净，所以是生产构建或那个浏览器的什么问题。" },
      { kind: "act", expect: "update", brief: "Ask for help: env matrix, tried items, evidence-backed hypothesis, and the specific access you need (sourcemap/canary) with impact.", timeLimitSec: 30, focus: ["环境矩阵", "已试项", "具体访问请求+影响"] },
      { kind: "say", role: "devops", move: "question", to: "learner", en: "Why do you need sourcemaps — can't you repro locally? Help me understand what's blocking you.", zh: "为什么要 sourcemap——本地不能复现吗？帮我理解什么卡住你。" },
      { kind: "act", expect: "answer", brief: "Explain the minified trace is unreadable without sourcemaps and local build differs.", timeLimitSec: 30, focus: ["minified 不可读", "本地构建差异"] },
      { kind: "say", role: "backend", move: "close", en: "Good — I'll enable sourcemap upload so you can read the trace. Thanks for narrowing it down.", zh: "好——我开 sourcemap 上传让你能读 trace。谢谢缩小了范围。" },
    ],
  }},
  "debug-help-qa": { version: "v5", task: {
    kind: "meeting", title: "求助 · 测试", setting: "调试求助会。你是测试，排查 flaky 用例。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "devops", label: "DevOps 工程师", voice: "Katerina" }, { key: "fullstack", label: "全栈工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Debug huddle. QA, the flaky callback test? Give us the failure rate and the evidence, and let's figure out if it's the test or the product.", zh: "调试求助。QA，flaky 回调用例？给我们失败率和证据，搞清楚是测试还是产品的问题。" },
      { kind: "say", role: "devops", move: "update", en: "CI load varies a lot run to run, so a timing-sensitive test would show up as flaky there.", zh: "CI 负载每次差异很大，所以对时序敏感的测试在那会表现为 flaky。" },
      { kind: "act", expect: "update", brief: "Ask for help: failure rate and log evidence, race-vs-wait hypotheses and how to distinguish, a timeboxed dev ask, and the no-disable stance.", timeLimitSec: 30, focus: ["失败率+证据", "假设可区分", "不 disable"] },
      { kind: "say", role: "backend", move: "question", to: "learner", en: "Why not just disable it and move on? It's blocking the pipeline — I want to hear why that's the wrong call.", zh: "为什么不直接 disable 继续？它卡着流水线——我想听听为什么那是错的。" },
      { kind: "act", expect: "answer", brief: "Explain if it's a real race the test is doing its job; disabling hides a product bug.", timeLimitSec: 30, focus: ["真竞态则测试有价值", "disable 掩盖缺陷"] },
      { kind: "say", role: "fullstack", move: "close", en: "Good — let's walk the sequence together and distinguish a real race from a short wait. Thanks for not just disabling it.", zh: "好——一起走时序，区分真竞态和等待不足。谢谢没有直接 disable。" },
    ],
  }},
  "debug-help-devops": { version: "v5", task: {
    kind: "meeting", title: "求助 · DevOps", setting: "调试求助会。你是 DevOps，排查部署失败。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "platform", label: "平台团队", voice: "Katerina" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Debug huddle. DevOps, the staging deploy failures? Give us the timeline and what you've checked so we can help.", zh: "调试求助。DevOps，staging 部署失败？给我们时间线和你查了什么，我们好帮忙。" },
      { kind: "say", role: "platform", move: "update", en: "Registry status is green on our side, so the problem isn't an obvious registry outage.", zh: "我们这边 registry 状态绿，所以问题不是明显的 registry 宕机。" },
      { kind: "act", expect: "update", brief: "Ask for help: failure timeline, checked-and-ruled-out items, the bandwidth hypothesis, a specific platform ask, and impact plus escalation plan.", timeLimitSec: 30, focus: ["时间线", "已排除", "平台请求+升级"] },
      { kind: "say", role: "platform", move: "question", to: "learner", en: "What makes you think it's cross-region bandwidth and not our registry? Show me the comparison.", zh: "凭什么认为是跨区带宽不是我们 registry？给我看对比。" },
      { kind: "act", expect: "answer", brief: "Cite that other services pull fine and the image is 2.1GB, ask to confirm bandwidth or enable cache.", timeLimitSec: 30, focus: ["对比证据", "确认带宽/开缓存"] },
      { kind: "say", role: "pm", move: "close", en: "Good — let's confirm the bandwidth or enable a local cache. Thursday's window depends on it, so we'll escalate if needed. Thanks.", zh: "好——确认带宽或开本地缓存。周四窗口靠它，必要时升级。谢谢。" },
    ],
  }},
  // ---- flagship meetings unified into the composition layer (review phase 4, P2-B) ----
  "standup-frontend": { version: "v6", task: {
    "kind": "meeting",
    "title": "每日站会 · 结算页冲刺",
    "setting": "冲刺第 8 天每日站会，PM 主持，后端 / 测试 / 前端依次更新，穿插提问。你是前端。",
    "roles": [
      {
        "key": "pm",
        "label": "项目经理",
        "voice": "Ryan"
      },
      {
        "key": "backend",
        "label": "后端工程师",
        "voice": "Jennifer"
      },
      {
        "key": "qa",
        "label": "测试工程师",
        "voice": "Katerina"
      }
    ],
    "turns": [
      {
        "kind": "say",
        "role": "pm",
        "move": "open",
        "en": "Quick standup — checkout sprint, day eight. Around the room: yesterday, today, blockers. Thirty seconds each, and let's flag anything that needs a decision. Backend, start us off.",
        "zh": "快速站会——结算页冲刺第八天。挨个来：昨天、今天、阻塞。每人三十秒，需要决定的事标出来。后端先来。"
      },
      {
        "kind": "say",
        "role": "backend",
        "move": "update",
        "en": "Yesterday I froze the payments schema and shipped the mock, so frontend should be unblocked on types. Today I finish the refund endpoint. No blockers from my side.",
        "zh": "昨天我冻结了支付 schema、给了 mock，前端类型应该不卡了。今天完成退款端点。我这边没阻塞。"
      },
      {
        "kind": "say",
        "role": "qa",
        "move": "update",
        "en": "Twenty-four cases written for payments, eighteen executed, all green so far. Today I finish execution. My blocker is staging — it failed two deploys last night and it's still shaky.",
        "zh": "支付用例写了二十四条，执行十八条，目前全绿。今天跑完。我的阻塞是 staging——昨晚两次部署失败，现在还不稳。"
      },
      {
        "kind": "say",
        "role": "qa",
        "move": "question",
        "to": "backend",
        "en": "Backend, is the staging instability your deploy or the platform? I need to know for Thursday's test entry — if it's not stable I can't start on time.",
        "zh": "后端，staging 不稳是你的部署还是平台？我周四测试准入需要知道——不稳定我就没法准时开始。"
      },
      {
        "kind": "say",
        "role": "backend",
        "move": "answer",
        "to": "qa",
        "en": "It's the platform image-pull timeout, not my change — DevOps is on it. I'll confirm by noon so you can plan around it.",
        "zh": "是平台镜像拉取超时，不是我的改动——DevOps 在跟。我中午前确认，你好围着排。"
      },
      {
        "kind": "act",
        "expect": "update",
        "brief": "Give your 30-second frontend update: yesterday / today / one blocker with a specific ask and deadline.",
        "timeLimitSec": 30,
        "focus": [
          "昨天/今天/阻塞",
          "请求带时间"
        ]
      },
      {
        "kind": "say",
        "role": "pm",
        "move": "question",
        "to": "learner",
        "en": "Frontend, if the schema mock slips, does the checkout milestone slip? Give me options, not just problems — I need to know what we can do.",
        "zh": "前端，要是 schema mock 延了，结算页里程碑会延吗？给我选项，别只抛问题——我要知道我们能做什么。"
      },
      {
        "kind": "act",
        "expect": "answer",
        "brief": "State the impact and two options (mock-first vs re-sequence) with your recommendation.",
        "timeLimitSec": 45,
        "focus": [
          "影响讲清",
          "两个选项",
          "推荐与理由"
        ]
      },
      {
        "kind": "say",
        "role": "pm",
        "move": "close",
        "en": "Good. I'll log the staging risk and the mock decision, and we'll keep an eye on the entry date. Same time tomorrow — let's get to it.",
        "zh": "好。我记下 staging 风险和 mock 决定，准入日期持续盯着。明天同一时间——开工。"
      }
    ]
  } },
  "kickoff-backend": { version: "v6", task: {
    "kind": "meeting",
    "title": "项目动员会 · 导出平台",
    "setting": "导出平台动员会，PM 主持，产品讲问题、前端讲依赖，你代表后端提案并参与问答。",
    "roles": [
      {
        "key": "pm",
        "label": "项目经理",
        "voice": "Ryan"
      },
      {
        "key": "pm-product",
        "label": "产品经理",
        "voice": "Katerina"
      },
      {
        "key": "frontend-lead",
        "label": "前端负责人",
        "voice": "Jennifer"
      },
      {
        "key": "qa-lead",
        "label": "测试负责人",
        "voice": "Kiki"
      }
    ],
    "turns": [
      {
        "kind": "say",
        "role": "pm",
        "move": "open",
        "en": "Kickoff for the export platform. Goal: agree the plan, dates, and owners today. Product first to frame the problem, then each workstream. Let's leave with commitments, not just discussion.",
        "zh": "导出平台动员会。目标：今天定计划、日期、owner。产品先框定问题，然后各工作流。我们离开时要有承诺，不只是讨论。"
      },
      {
        "kind": "say",
        "role": "pm-product",
        "move": "update",
        "en": "The problem: enterprise customers can't export by department, and we've lost three deals over it. The MVP is CSV by department; themes and advanced filters are explicitly out for now.",
        "zh": "问题：企业客户没法按部门导出，我们为此丢了三个单。MVP 是按部门 CSV；主题和高级筛选明确先不做。"
      },
      {
        "kind": "say",
        "role": "frontend-lead",
        "move": "update",
        "en": "Frontend needs frozen tokens and API mocks before integration, but we can start components in week one against the mocks. So backend, the freeze timing matters to us.",
        "zh": "前端联调前需要冻结 token 和 API mock，但第一周可以对着 mock 先做组件。所以后端，冻结时机对我们很重要。"
      },
      {
        "kind": "act",
        "expect": "update",
        "brief": "Propose contract-first: week-1 freeze plus mocks, the two-step migration, and the no-breaking commitment.",
        "timeLimitSec": 45,
        "focus": [
          "contract-first",
          "两步迁移",
          "兼容承诺"
        ]
      },
      {
        "kind": "say",
        "role": "qa-lead",
        "move": "question",
        "to": "learner",
        "en": "Backend, how do we test the migration lock without touching production data? I need that drivable in staging, not a risk we discover on release day.",
        "zh": "后端，迁移锁表怎么测又不碰生产数据？我要在 staging 可驱动，不是发布日才发现的风险。"
      },
      {
        "kind": "act",
        "expect": "answer",
        "brief": "Explain the staging rehearsal with resettable data and the off-peak window.",
        "timeLimitSec": 45,
        "focus": [
          "staging 演练",
          "可重置数据",
          "低峰窗口"
        ]
      },
      {
        "kind": "act",
        "expect": "ask",
        "to": "pm",
        "brief": "Ask the PM to lock the contract-freeze date today so downstream teams can plan.",
        "timeLimitSec": 30,
        "focus": [
          "请求定日期",
          "说明下游影响"
        ]
      },
      {
        "kind": "say",
        "role": "pm",
        "move": "answer",
        "to": "learner",
        "en": "Agreed — freeze is end of week one, I'll log it. The migration window we'll set after the DBA review, so we're not guessing at the lock impact.",
        "zh": "同意——冻结定在第一周末，我记下。迁移窗口等 DBA 评审后定，这样锁表影响不是猜的。"
      },
      {
        "kind": "say",
        "role": "pm",
        "move": "close",
        "en": "Plan agreed: freeze week one, demo week two, release week four. Owners in the minutes, escalation path clear. Let's build.",
        "zh": "计划达成：第一周冻结、第二周 demo、第四周发布。owner 进纪要，升级路径清楚。开干。"
      }
    ]
  } },
  "design-critique-backend": { version: "v6", task: {
    "kind": "meeting",
    "title": "API 设计评审 · 导出接口",
    "setting": "导出 API 设计评审，产品主持，前端与测试质询，你代表后端答辩并向产品提问。",
    "roles": [
      {
        "key": "pm-product",
        "label": "产品经理",
        "voice": "Katerina"
      },
      {
        "key": "frontend",
        "label": "前端工程师",
        "voice": "Jennifer"
      },
      {
        "key": "qa",
        "label": "测试工程师",
        "voice": "Ryan"
      }
    ],
    "turns": [
      {
        "kind": "say",
        "role": "pm-product",
        "move": "open",
        "en": "Design review for the export API. Backend walks the contract, then we challenge it against the customer story. I want us to catch problems before freeze, not after.",
        "zh": "导出 API 设计评审。后端讲契约，然后我们对照客户故事挑刺。我要冻结前抓住问题，不是之后。"
      },
      {
        "kind": "say",
        "role": "frontend",
        "move": "question",
        "to": "learner",
        "en": "Your error codes don't distinguish forbidden from not-found — my UI can't branch on them. Can we fix that before the contract freezes? Otherwise I'm guessing.",
        "zh": "你的错误码不区分无权限和不存在——我 UI 没法分支。契约冻结前能改吗？不然我只能猜。"
      },
      {
        "kind": "act",
        "expect": "answer",
        "brief": "Acknowledge the gap, propose distinct 403/404, and commit to it before freeze.",
        "timeLimitSec": 45,
        "focus": [
          "承认缺口",
          "403/404 替代",
          "冻结前承诺"
        ]
      },
      {
        "kind": "say",
        "role": "qa",
        "move": "update",
        "en": "I'll need failure cases for the row cap and the async job, so the contract should define the 429 retry semantics — not leave them implicit.",
        "zh": "我需要行数上限和异步任务的失败用例，所以契约要定义 429 重试语义——别留成隐含的。"
      },
      {
        "kind": "act",
        "expect": "ask",
        "to": "pm-product",
        "brief": "Ask product how to message the row cap to customers without losing trust.",
        "timeLimitSec": 30,
        "focus": [
          "对客口径",
          "上限即保护"
        ]
      },
      {
        "kind": "say",
        "role": "pm-product",
        "move": "answer",
        "to": "learner",
        "en": "Frame it as protection: 'large exports run as a job so nothing times out.' I'll align the customer note so we're telling one consistent story.",
        "zh": "包装成保护：「大导出走任务，不会超时。」我对齐客户说明，这样我们讲一个一致的故事。"
      },
      {
        "kind": "say",
        "role": "pm-product",
        "move": "close",
        "en": "Good — 403/404 split, 429 semantics, and cap-as-protection messaging agreed. Freeze Friday. Thanks, that's a much clearer contract.",
        "zh": "好——403/404 拆分、429 语义、上限即保护口径达成。周五冻结。谢谢，契约清楚多了。"
      }
    ]
  } },

};
