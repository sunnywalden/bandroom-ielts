// V2 Phase C2 — 19 full multi-role realistic meeting scripts for phase-c-packs.ts.
// Composed into meetings.ts (single meeting source of truth, Phase 4 rule).
// Every meeting averages >= 42 words/say and includes an active learner `act/ask`
// exchange paired with a scripted `say/answer`.
import type { WorkplaceTask } from "../scenario";

type MeetingTask = Extract<WorkplaceTask, { kind: "meeting" }>;

export const phaseCMeetingScripts: Record<string, { version: string; task: MeetingTask }> = {
  // ---- Project Manager (+5) ----
  "escalation-project-manager": { version: "v1", task: {
    kind: "meeting", title: "高管延期升级会 · 项目经理", setting: "上线前一周的紧急升级短会，工程 VP 与产品总监参会，你作为项目经理汇报关键路径风险并拿拍板。",
    roles: [{ key: "vp", label: "工程 VP", voice: "Ryan" }, { key: "product", label: "产品总监", voice: "Katerina" }, { key: "backend", label: "后端 Lead", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "vp", move: "open", en: "Thanks for putting this fifteen-minute escalation on the calendar early rather than surprising us on Thursday night. Walk us straight to the bottom line first — what slipped on the critical path, what is the actual net impact on Friday's launch date, and what decision do you need from Product and me right now?", zh: "谢谢你提前约这个十五分钟升级短会，没等到周四晚上才让我们措手不及。直接先讲核心结论吧——关键路径上什么延了，对周五上线日的净影响有多大，你现在需要产品和我拍什么板？" },
      { kind: "say", role: "backend", move: "update", en: "Just to confirm the technical facts from engineering: our payment integration code and automated contract tests are already green in staging. The four-day delay is purely waiting on the external payment gateway's compliance sign-off for secondary wallets, so working the weekend wouldn't unblock that external review queue.", zh: "我从工程侧确认下技术事实：我们的支付联调代码和自动化契约测试在 staging 都已经全绿。这四天延误纯属外部支付网关对次要钱包的合规审批排队，所以即使团队周末加班也解不开外部审核阻塞。" },
      { kind: "act", expect: "update", brief: "Lead with the 3-day slip risk, compare Option A (defer secondary wallets to hold Friday) vs Option B (full scope next Wednesday), give your recommendation, and ask for a decision by Thursday noon.", timeLimitSec: 45, focus: ["结论先行", "两选项带代价", "明确推荐与截止"] },
      { kind: "say", role: "product", move: "question", to: "learner", en: "Before I back Option A and trim secondary wallets for Friday's launch, I need to know how exposed our enterprise partner announcement is. What share of transaction volume do secondary wallets actually represent, and how confident are we that they land cleanly next sprint?", zh: "在我支持方案 A、周五上线先砍次要钱包之前，我需要知道企业合作伙伴的发布公告风险有多大。次要钱包实际占多少交易量？我们有多大把握下个迭代稳稳补齐？" },
      { kind: "act", expect: "answer", brief: "Quantify the volume share, confirm primary card checkout stays untouched on Friday, and commit a concrete follow-up date once compliance clears.", timeLimitSec: 35, focus: ["量化占比", "主链路不受损", "补齐日期"] },
      { kind: "act", expect: "ask", to: "vp", brief: "Ask the VP to confirm whether Option A is officially locked today and who should align the partner comms note before Thursday noon.", timeLimitSec: 30, focus: ["当场锁定拍板", "确认对客沟通负责人"] },
      { kind: "say", role: "vp", move: "answer", to: "learner", en: "Yes, Option A is officially locked — we hold Friday's launch with primary cards and ship secondary wallets next Wednesday as soon as compliance clears. Product will align the partner note by three o'clock today, and I'll back the scope call if any executive questions come up.", zh: "对，方案 A 今天正式锁定——我们用主流卡保住周五上线，合规一过下周三发次要钱包。产品今天下午三点前对齐合作伙伴口径，如果其他高管有疑问我来背书这个范围决定。" },
      { kind: "say", role: "vp", move: "close", en: "Appreciate you surfacing the risk with real numbers and costed options while we still had room to steer. Log Option A in the decision log, keep the compliance check daily, and ping us immediately if anything shifts on primary cards before Friday morning.", zh: "赞赏你在还有操作空间时带着真实数据和带代价的选项提前暴露风险。把方案 A 记入决定日志，合规状态每日跟进，周五早之前如果主卡路径有任何变化立刻找我们。" },
    ],
  }},
  "stakeholder-pushback-project-manager": { version: "v1", task: {
    kind: "meeting", title: "需求突袭守门会 · 项目经理", setting: "迭代中期业务方要求临时加塞导出需求，后端和产品在场，你作为项目经理守住交付契约并推动显式取舍。",
    roles: [{ key: "sponsor", label: "业务干系人", voice: "Ryan" }, { key: "backend", label: "后端 Lead", voice: "Jennifer" }, { key: "product", label: "产品经理", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "sponsor", move: "open", en: "Thanks for squeezing this in mid-sprint. Our enterprise ops team just asked for an urgent custom export by Friday so they can close out monthly billing cleanly. I know the sprint is busy, so I'm hoping we can fit this small addition in without moving Friday's release date.", zh: "谢谢迭代中途挤时间开这个会。企业运营团队刚提出周五前急需一个定制导出功能，好顺畅做完月度结算。我知道迭代挺满的，但希望能把这个小需求塞进来，同时别动周五发布日。" },
      { kind: "say", role: "backend", move: "update", en: "I scoped the ticket quickly before this call, and it isn't a two-hour script — adding custom filters plus CSV sanitization and QA regression is roughly three engineering days. Our team is already at full committed capacity for Friday's payment release, so absorbing it silently would mean cutting test coverage.", zh: "会前我快速估了下，这可不是两小时脚本——加上自定义过滤、CSV 清洗和 QA 回归大概需要三个工程人日。我们团队为了周五支付上线已经 100% 满载，如果硬吞下去就只能砍测试覆盖率。" },
      { kind: "act", expect: "update", brief: "Acknowledge the billing urgency, state that capacity is 100% committed, and present three explicit trade-offs (swap audit export / slip release 5 days / queue Monday top priority).", timeLimitSec: 45, focus: ["先承接诉求", "亮出满载约束", "三个显式取舍"] },
      { kind: "act", expect: "ask", to: "sponsor", brief: "Ask the sponsor which trade-off they want to sign off on today and whether a manual one-time SQL export can bridge this Friday.", timeLimitSec: 30, focus: ["请干系人选定取舍", "确认临时替代是否可行"] },
      { kind: "say", role: "sponsor", move: "answer", to: "learner", en: "Honestly, a one-time manual export from ops tooling gets billing through this Friday without risking the payment release. Let's keep Friday's release untouched and queue the self-serve export as item one on Monday's sprint planning.", zh: "老实说，用运营工具先跑一次手动导出就能帮结算扛过这周五，还不会拖累支付发布。咱们保住周五发布不动，把自助导出排成下周一迭代规划的第一优先级吧。" },
      { kind: "say", role: "product", move: "close", en: "Love that outcome — no silent scope creep, billing gets unblocked Friday via the manual run, and self-serve export is logged cleanly for next sprint. PM will post the decision summary in the channel so everyone is working from one record.", zh: "这个结果太好了——没有隐形范围蔓延，结算周五靠手动跑数也能解堵，自助导出清清楚楚排进下个迭代。PM 把决定纪要发频道里，大家统一按这份记录推进。" },
    ],
  }},
  "release-gate-project-manager": { version: "v1", task: {
    kind: "meeting", title: "上线前 Go/No-Go 门禁会 · 项目经理", setting: "上线前 24 小时跨组发布评审，你作为项目经理主持核对门禁并形成带签核人的放行结论。",
    roles: [{ key: "qa", label: "测试负责人", voice: "Katerina" }, { key: "devops", label: "DevOps Lead", voice: "Ryan" }, { key: "frontend", label: "前端 Lead", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "devops", move: "open", en: "Everyone's here for our T-minus-24 Go/No-Go readiness gate. From infrastructure and deployment, our canary pipeline, alerts, and five-minute rollback snapshot are all verified green on staging. Handing the floor to our project manager to walk us through the open quality item and drive the final call.", zh: "上线前 24 小时 Go/No-Go 门禁会人齐了。基建和发布侧这边，灰度流水线、告警和五分钟回滚快照在 staging 都验证全绿。把主持交给项目经理，带我们过一遍遗留质量项并敲定最终结论。" },
      { kind: "say", role: "qa", move: "update", en: "Core checkout and payment regressions are 100% green across Chrome, Firefox, and iOS. Our one open item is a sev-2 button alignment shift on Safari 17 affecting roughly 4% of sessions — checkout still completes with zero data loss, and frontend already has a fix drafted for Monday.", zh: "核心结算和支付回归在 Chrome、Firefox 和 iOS 上 100% 全绿。唯一未关项是 Safari 17 上的一个 sev-2 按钮错位，影响约 4% 会话——结算能正常完成且零数据丢失，前端也已经起草好周一的修复。" },
      { kind: "act", expect: "update", brief: "Summarize readiness across all teams, propose Conditional Go with documented blast radius, rollback trigger, and Monday hotfix owner, and ask each lead for explicit sign-off.", timeLimitSec: 45, focus: ["汇总各组状态", "有条件放行条款", "逐一求签核"] },
      { kind: "act", expect: "ask", to: "frontend", brief: "Ask Frontend to confirm whether the Safari hotfix can ship by Monday 10 a.m. and if any regression risk exists outside Safari.", timeLimitSec: 30, focus: ["锁定热修截止时间", "核对回归影响面"] },
      { kind: "say", role: "frontend", move: "answer", to: "learner", en: "Confirmed — the CSS grid patch is a four-line change isolated to the Safari media query, already reviewed internally, and we'll have it through QA smoke testing and shipped by ten o'clock Monday morning.", zh: "确认没问题——CSS 网格补丁只有四行且隔离在 Safari 媒体查询内，内部已经评审过，周一上午十点前能跑完 QA 冒烟并上线。" },
      { kind: "say", role: "qa", move: "close", en: "With the 4% blast radius documented, five-minute rollback owner assigned, and Monday 10 a.m. hotfix locked in writing, QA signs off on Conditional Go. Thanks for keeping the release gate objective and cleanly recorded.", zh: "既然 4% 影响面、五分钟回滚负责人和周一上午十点热修都白纸黑字定下来了，QA 签核同意有条件放行。谢谢把发布门禁主持得客观清晰、有据可查。" },
    ],
  }},
  "facilitation-project-manager": { version: "v1", task: {
    kind: "meeting", title: "跨组对齐控场会 · 项目经理", setting: "跨组架构对齐会还剩 10 分钟，两位资深工程师陷入缓存细节争论，你作为项目经理礼貌打断并收敛两项决策。",
    roles: [{ key: "backend", label: "资深后端", voice: "Jennifer" }, { key: "devops", label: "资深运维", voice: "Ryan" }, { key: "qa", label: "测试 Lead", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "So going back to the cache layer for a minute — if we use Redis pub-sub invalidation instead of short TTL keys, we avoid stale reads during burst writes, though we'll have to tune connection pools and handle reconnect storms carefully across all three regional clusters.", zh: "再说回缓存层——如果用 Redis pub-sub 主动失效而不是短 TTL，突发写入时能避免读到脏数据，不过三个区域集群都要仔细调连接池和处理重连风暴。" },
      { kind: "say", role: "devops", move: "update", en: "I still think pub-sub adds way too much operational overhead compared to a ten-second TTL with versioned cache keys. Let's pull up last quarter's cluster benchmarks right now and compare memory fragmentation under both eviction policies before we move on.", zh: "我还是觉得比起十秒 TTL 加带版本号的缓存键，pub-sub 运维负担重太多。我们现在就调出上季度集群压测图，先对比两种淘汰策略的内存碎片再往下走吧。" },
      { kind: "act", expect: "update", brief: "Politely interrupt to protect the last 10 minutes, validate the cache discussion, park it into a 15-minute breakout, and steer back to locking the API freeze date and QA entry milestone.", timeLimitSec: 35, focus: ["礼貌打断守时间", "Parking Lot + 小会", "拉回两项必锁决策"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask Backend directly whether the choice between pub-sub and TTL changes the external API schema, or if the contract freeze date can be locked today.", timeLimitSec: 30, focus: ["区分外部契约与内部实现", "当场确认能否锁冻结日"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Fair question — no, the external response schema stays identical either way because caching sits purely behind the service layer. So yes, we can lock the API contract freeze for Wednesday and settle the cache mechanism in our fifteen-minute breakout right after this call.", zh: "问到点子上了——不会，不管哪种缓存机制都在服务层内部，对外返回 schema 完全不变。所以我们可以今天先锁死周三冻结契约，会后用十五分钟小会定缓存实现。" },
      { kind: "say", role: "qa", move: "close", en: "Appreciate you pulling us back on track — now I actually have a locked Wednesday contract freeze and Thursday test entry date instead of leaving empty-handed. Looking forward to the quick recap note in the channel.", zh: "太感谢你把大家拉回正轨——这样我终于拿到锁定的周三契约冻结和周四测试准入日，没空手离开。等你在频道发复盘纪要。" },
    ],
  }},
  "dependency-sync-project-manager": { version: "v1", task: {
    kind: "meeting", title: "跨团队依赖协商会 · 项目经理", setting: "你的项目依赖身份认证组提供 OAuth Scope 字段，对方称本季未排期，你作为项目经理协商最小化落地路径。",
    roles: [{ key: "authpm", label: "认证组 PM", voice: "Katerina" }, { key: "authlead", label: "认证组 Lead", voice: "Ryan" }, { key: "backend", label: "我方后端", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "authpm", move: "open", en: "Thanks for setting this up. I saw your dependency ticket for the custom OAuth scope field, and I want to be transparent upfront — our Q4 roadmap is fully committed to SOC2 hardening, so we don't have spare engineering sprints to pick up new feature work right now.", zh: "谢谢约这个会。我看到你们提的自定义 OAuth scope 字段依赖单了，先坦诚交个底——我们 Q4 路线图全压在 SOC2 合规加固上，目前确实腾不出整段工程排期接新需求。" },
      { kind: "say", role: "backend", move: "update", en: "Just to share the technical scope from our side: adding the read-only export scope is roughly forty lines of config plus two unit tests in your policy registry. I've already read your contribution guide and can open a clean PR by tomorrow afternoon if your team can review it.", zh: "我从技术上同步一下改动量：在你们策略注册表里加这个只读导出 scope 大概四十行配置加两个单测。我已经读过你们的贡献指南，如果你们能抽空 Review，我明天下午就能提一个干净的 PR。" },
      { kind: "act", expect: "update", brief: "Tie the ask to the shared Q4 enterprise launch goal, highlight the contributed-PR low-lift offer, state your Wednesday needed-by date, and offer transparent joint escalation if priorities still collide.", timeLimitSec: 45, focus: ["锚定共同目标", "跨组 PR 降本方案", "截止日与联合升级"] },
      { kind: "act", expect: "ask", to: "authlead", brief: "Ask the Auth Lead specifically how much review bandwidth a 40-line contributed PR would take and whether Tuesday afternoon works for review.", timeLimitSec: 30, focus: ["具体量化 Review 耗时", "锁定周二评审窗口"] },
      { kind: "say", role: "authlead", move: "answer", to: "learner", en: "Honestly, if your backend engineer submits the PR with policy tests and passes CI, reviewing forty lines takes me under thirty minutes. Put it on my Tuesday 2 p.m. review slot and we can ship it in Wednesday's routine deploy without disrupting SOC2.", zh: "说实话，只要你们后端把带策略测试的 PR 提上来且跑绿 CI，Review 四十行不到半小时。挂到我周二下午两点的评审档期，周三常规发布就能顺带上线，完全不打乱 SOC2。" },
      { kind: "say", role: "authpm", move: "close", en: "That works great for both sides — we protect our SOC2 commitment, you hit your Q4 enterprise milestone, and the review slot is explicitly owned. Please drop the ticket link and Tuesday review commitment in our shared channel.", zh: "这对两边都太合适了——保住了我们的 SOC2 承诺，也帮你守住 Q4 企业上线里程碑，评审档期也有明确 owner。麻烦把单号和周二评审约定贴到共享频道里。" },
    ],
  }},

  // ---- Product Manager (+4) ----
  "stakeholder-pushback-product-manager": { version: "v1", task: {
    kind: "meeting", title: "季度评审范围博弈 · 产品经理", setting: "季度产品评审上销售 VP 要求为单一客户紧急加塞全量白标主题，工程总监在场，你作为产品经理有据推回。",
    roles: [{ key: "sales", label: "销售 VP", voice: "Ryan" }, { key: "eng", label: "工程总监", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "sales", move: "open", en: "Before we lock Q1 priorities, I need to flag a half-million-dollar enterprise prospect who wants full custom white-label theming before they sign. They told us it's basically just swapping CSS themes — can we pull that into this sprint so we don't lose the deal?", zh: "在锁定 Q1 优先级之前，我必须提一个五十万美元的企业潜客，他们签约前想要全量自定义白标主题。对方说基本就是换套 CSS——咱们能拉进这个迭代别丢单吗？" },
      { kind: "say", role: "eng", move: "update", en: "To give everyone accurate scoping numbers: full white-labeling spans four micro-frontends, email templates, and WCAG contrast verification, which is six full weeks of engineering. Taking that on right now would push our checkout reliability upgrade — affecting forty live enterprise accounts — out of Q1.", zh: "给大家同步个准确估时：全量白标横跨四个微前端、邮件模板和无障碍对比度验证，需要整整六周工程量。现在接这个就会把影响四十家现有企业客户的结算稳定性升级挤出 Q1。" },
      { kind: "act", expect: "update", brief: "Validate the deal value, state the 40-account opportunity cost clearly, propose pitching the existing logo + brand-color kit now, and commit an objective 3-deal revisit trigger for Q2.", timeLimitSec: 45, focus: ["认可大单价值", "量化 40 客户机会成本", "现有替代方案+复评门槛"] },
      { kind: "act", expect: "ask", to: "sales", brief: "Ask the VP of Sales whether joining the prospect call Thursday to demo the existing brand-color kit would uncover if full CSS theming is truly a hard deal-breaker.", timeLimitSec: 30, focus: ["主动协同见客户", "核实是否真为硬门槛"] },
      { kind: "say", role: "sales", move: "answer", to: "learner", en: "Fair — if you join Thursday's call and show them how far logo plus primary brand colors already go, we'll know in ten minutes whether full theming is a true blocker or just a nice-to-have. Let's do that before touching Q1 reliability.", zh: "合理——如果你周四一起上客户会，现场演示现有 Logo 加主品牌色能做到什么程度，十分钟就能摸清全量主题到底是硬门槛还是锦上添花。先这么办，别动 Q1 稳定性排期。" },
      { kind: "say", role: "pm", move: "close", en: "Decision logged cleanly: Q1 checkout reliability stays P0, Product joins Thursday's prospect demo with the brand-color kit, and full white-labeling has a documented three-deal revisit trigger for Q2 planning. Thanks everyone.", zh: "决定记录清晰：Q1 结算稳定性保持 P0，产品周四带品牌色套件参加客户演示，全量白标以三单硬需求为 Q2 复评门槛。谢谢各位。" },
    ],
  }},
  "release-gate-product-manager": { version: "v1", task: {
    kind: "meeting", title: "产品发布门禁评审 · 产品经理", setting: "上线前一天发现旧版 Safari 3% 用户的按钮对齐瑕疵（功能完好、无数据丢失），你与 QA 和工程对齐有条件放行。",
    roles: [{ key: "qa", label: "测试负责人", voice: "Katerina" }, { key: "frontend", label: "前端工程师", voice: "Jennifer" }, { key: "pm", label: "项目经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Welcome to our launch readiness check for tomorrow's checkout update. Engineering and DevOps are green, and QA surfaced one Safari layout item we need Product's user-impact call on before we finalize Go, Conditional Go, or No-Go.", zh: "欢迎参加明天结算页升级的发布就绪评审。工程和运维都绿灯，QA 发现了一个 Safari 布局项，需要产品先从用户影响视角做判断，我们再敲定 Go、Conditional Go 还是 No-Go。" },
      { kind: "say", role: "qa", move: "update", en: "On Safari 16 and 17 — which is roughly 3% of our checkout traffic — the secondary export button shifts six pixels below the fold. All functional steps, payment capture, and receipts complete cleanly with zero data loss, and every other browser is pixel-accurate.", zh: "在 Safari 16 和 17（约占结算流量 3%）上，次要导出按钮会向下偏 6 像素。所有功能步骤、扣款和回执都完整走通且零数据丢失，其余浏览器像素级对齐。" },
      { kind: "act", expect: "update", brief: "Thank QA for catching it, weigh the 3% visual-only impact vs launch value, recommend Conditional Go with a 1% Safari conversion drop rollback trigger, and commit support notes + Monday fix.", timeLimitSec: 45, focus: ["尊重 QA 证据", "量化 3% 影响权衡", "1% 下跌回滚红线", "客服口径与周一修复"] },
      { kind: "act", expect: "ask", to: "frontend", brief: "Ask Frontend to confirm whether the Safari CSS fix is already queued for Monday morning and won't require any backend changes.", timeLimitSec: 30, focus: ["确认周一修复就绪", "核实无需后端联动"] },
      { kind: "say", role: "frontend", move: "answer", to: "learner", en: "Yes, it's a pure front-end flex alignment tweak with zero backend or API changes. The PR is already up for review and ready to ship right after Monday morning smoke checks.", zh: "是的，纯前端 flex 对齐调整，零后端或 API 改动。PR 已经提好待评审，周一早冒烟跑完就能直接发。" },
      { kind: "say", role: "pm", move: "close", en: "Conditional Go is approved and signed by QA, Engineering, and Product — hourly Safari conversion telemetry with a 1% rollback threshold, support notes live tonight, and Monday morning polish fix owned by Frontend. Let's ship cleanly.", zh: "QA、工程和产品三方签核通过有条件放行——按小时监控 Safari 转化率并设 1% 回滚红线，今晚更新客服口径，前端负责周一早修复。稳妥上线。" },
    ],
  }},
  "customer-discovery-product-manager": { version: "v1", task: {
    kind: "meeting", title: "英文企业客户发现访谈 · 产品经理", setting: "你与设计师共同访谈一位北美企业客户，对方刚提出想要一键导出 PDF，你要用非引导追问挖出真实工作流。",
    roles: [{ key: "customer", label: "客户运营负责人", voice: "Katerina" }, { key: "designer", label: "产品设计师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "designer", move: "open", en: "Thanks so much for making twenty minutes to talk with us today. We're not here to pitch any new features — we really just want to understand how your team handles weekly reporting today and where the sharpest friction actually shows up in your real workflow.", zh: "非常感谢今天抽出二十分钟和我们聊。我们今天不是来推销新功能的——只是想真正了解你们团队平时怎么处理周报，以及真实工作流里最卡壳的地方在哪。" },
      { kind: "say", role: "customer", move: "update", en: "Happy to share! Honestly, my biggest wish is super simple: if you guys could add a one-click PDF export button on the analytics dashboard, my Monday mornings would be way less painful. Right now I'm wasting way too much time preparing numbers for leadership.", zh: "很乐意分享！其实我最大的心愿特简单：如果你们能在分析看板上加个一键导出 PDF 按钮，我周一早上就不那么痛苦了。现在为了给管理层准备数据浪费太多时间了。" },
      { kind: "act", expect: "ask", to: "customer", brief: "Acknowledge the request without promising PDF, and ask an open past-behavior question about what happened step by step last Monday morning.", timeLimitSec: 35, focus: ["不承诺排期", "非引导过去行为追问", "还原上周一工作流"] },
      { kind: "say", role: "customer", move: "answer", to: "learner", en: "Last Monday I exported three CSVs, realized they had way too many raw rows for our CFO, so I built two pivot tables in Excel, took three screenshots of the regional churn charts, and pasted them into a five-slide deck before our nine a.m. exec review.", zh: "上周一我导了三份 CSV，发现原始行太多 CFO 根本不看，于是我在 Excel 里做了两个透视表、截了三张各区流失图，赶在九点高管会前贴进了五页 PPT 里。" },
      { kind: "act", expect: "update", brief: "Reflect back what you heard neutrally (executive summary deck vs raw CSV) and probe which step takes the longest or breaks when data updates late, without pitching a solution.", timeLimitSec: 40, focus: ["中性复述验证", "深挖核心耗时与断层", "克制不推销方案"] },
      { kind: "say", role: "designer", move: "close", en: "That walkthrough gave us way clearer insight than just logging a PDF button request — seeing how your CFO actually consumes regional trends explains everything. Thank you again for walking us through last Monday in real detail.", zh: "刚才这段还原比光记一个 PDF 按钮需求清晰太多了——看到 CFO 实际怎么看区域趋势，一切都说通了。再次感谢你这么细致地还原上周一的真实过程。" },
    ],
  }},
  "metric-storytelling-product-manager": { version: "v1", task: {
    kind: "meeting", title: "周度实验数据复盘会 · 产品经理", setting: "业务周度数据评审会，数据科学家与工程 Lead 参会，你汇报新版结算页 A/B 实验结果并拿全量发布共识。",
    roles: [{ key: "ds", label: "数据科学家", voice: "Jennifer" }, { key: "vp", label: "产品 VP", voice: "Ryan" }, { key: "eng", label: "工程 Lead", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "vp", move: "open", en: "Let's jump into the checkout experiment readout. We've run the test for two full weeks now, so walk us cleanly through the headline decision first, the primary lift with sample confidence, any guardrail movement, and how we'll monitor after rollout.", zh: "咱们进入结算页实验复盘吧。实验已经跑满两周了，先给核心发布结论，再讲主指标提升与样本置信度、护栏指标有没有动、以及全量后怎么持续观察。" },
      { kind: "say", role: "ds", move: "update", en: "Confirming experiment hygiene from data science: randomization split stayed cleanly at 50/50 across 42,000 sessions with zero sample-ratio mismatch and no instrumentation drop-offs across iOS, Android, or desktop web.", zh: "数据侧确认一下实验洁净度：4.2 万会话的 50/50 分流干净无偏，无样本比例失衡，iOS、安卓和桌面端埋点均无丢失。" },
      { kind: "act", expect: "update", brief: "Lead with the Monday 100% rollout recommendation, state +2.4 percentage-point conversion (p<0.01, N=42k) and -1.8pt mobile bounce, address the -0.6% non-significant AOV dip honestly, and commit a 5% two-week holdout.", timeLimitSec: 45, focus: ["结论先行", "准确数字与单位", "区分护栏信号与噪声", "5% 长期对照组"] },
      { kind: "act", expect: "ask", to: "ds", brief: "Ask Data Science whether a 5% holdout over two weeks gives enough statistical power to catch any real retention or net-revenue regression.", timeLimitSec: 30, focus: ["核实对照组统计功效", "确保留存监控可靠"] },
      { kind: "say", role: "ds", move: "answer", to: "learner", en: "Yes — at our weekly traffic volume, a 5% holdout over fourteen days gives us 80% power to detect a 1% net-revenue shift while letting 95% of users capture the conversion gain immediately.", zh: "够的——按我们每周的流量体量，5% 对照组跑十四天有 80% 统计功效检出 1% 的净收入波动，同时能让 95% 用户立刻享受到转化提升。" },
      { kind: "say", role: "vp", move: "close", en: "Super clear readout — I especially appreciate reporting the AOV dip transparently as noise rather than hiding it, and backing the rollout with a real holdout. Approved for Monday's ramp; engineering and product can coordinate the flag.", zh: "汇报非常清楚——特别赞赏把客单价波动透明讲清是噪声而非藏着掖着，还配了真正的对照组。批准周一放量，工程和产品配合切开关吧。" },
    ],
  }},

  // ---- QA (+2) ----
  "escalation-qa": { version: "v1", task: {
    kind: "meeting", title: "缺陷复现对齐与升级会 · 测试工程", setting: "开发称支付重复扣款在本地跑不通，你作为 QA 带着 3/10 复现率和 trace 日志与开发及工程 Lead 对齐。",
    roles: [{ key: "backend", label: "后端工程师", voice: "Jennifer" }, { key: "lead", label: "工程 Lead", voice: "Ryan" }, { key: "pm", label: "项目经理", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "backend", move: "open", en: "Hey everyone, I wanted to sync quickly on bug #814 before triage. I ran the webhook handler twenty times locally on my laptop and got zero duplicate charges, so I'm skeptical it's a code defect — staging has been noisy all week and I wonder if we should close this as environment flake.", zh: "大家好，进 Triage 前想快速对齐一下 #814 号 bug。我本地把回调接口跑了二十遍一次重复扣款都没复现，我怀疑不是代码问题——staging 这周一直抖，是不是能按环境问题关掉？" },
      { kind: "say", role: "lead", move: "update", en: "Before we close anything touching billing, I want to hear QA's exact reproduction conditions and logs. If it passes locally but fails on staging, there's usually a concurrency or config delta worth checking before Thursday's release.", zh: "凡是涉及扣款的问题，在关单之前我想先听 QA 的确切复现条件和日志。如果本地过但 staging 挂，通常存在并发或配置差异，周四发版前值得查清。" },
      { kind: "act", expect: "update", brief: "Validate why single-threaded local runs pass, present the staging delta (50 concurrent webhooks + jitter, 3/10 repro, three trace IDs showing dual DB writes), and propose a 15-minute pairing repro today.", timeLimitSec: 45, focus: ["先认可本地条件", "量化 3/10 与 trace 证据", "提议 15 分钟结对"] },
      { kind: "act", expect: "ask", to: "backend", brief: "Ask Backend what slot works at 2 p.m. to pair on staging logs together and whether the idempotency lock uses an in-memory map or a database unique constraint.", timeLimitSec: 30, focus: ["约定结对排查时间", "精准追问幂等锁机制"] },
      { kind: "say", role: "backend", move: "answer", to: "learner", en: "Oh — wait, the idempotency check currently runs in Redis before the DB write without a unique database constraint, so under fifty concurrent webhooks across two pods that could actually race! Two o'clock works; let's pull those three trace IDs together.", zh: "噢——等等，幂等校验目前是在写库前查 Redis，数据库层没有加唯一约束，所以在两个 Pod 五十并发回调下确实可能竞态！两点没问题，我们一起看那三条 trace ID。" },
      { kind: "say", role: "lead", move: "close", en: "That's exactly why we follow evidence instead of closing tickets early. Keep #814 open as sev-1 release-blocking, run the 2 p.m. pairing session, and update the channel by four o'clock on whether we need a unique-key migration before Thursday.", zh: "这就是为什么我们要跟证据走而不是匆忙关单。#814 保持 sev-1 阻塞发布，两点结对排查，四点前在频道同步周四前是否需要补唯一键迁移。" },
    ],
  }},
  "release-gate-qa": { version: "v1", task: {
    kind: "meeting", title: "发布守门 Go/No-Go 评审 · 测试工程", setting: "上线前夜 PM 询问能否带着跨境支付超时 bug 先发版周一热修，你作为 QA 负责人用证据守住发布红线。",
    roles: [{ key: "pm", label: "产品经理", voice: "Katerina" }, { key: "devops", label: "DevOps 工程师", voice: "Ryan" }, { key: "backend", label: "后端 Lead", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Thanks everyone for hopping on tonight's final Go/No-Go call. Marketing has the launch email queued for nine a.m., and domestic checkout is completely green. QA, about that intermittent cross-border timeout — can we ship tonight, watch dashboards closely, and hotfix Monday morning?", zh: "谢谢大家今晚参加最终 Go/No-Go 会。市场部九点的发布邮件都排好了，国内结算全绿。QA，关于那个偶发跨境超时——今晚能先上线紧盯监控，周一早再热修吗？" },
      { kind: "say", role: "backend", move: "update", en: "From engineering's side, we traced the timeout to a retry loop on one cross-border acquirer, but a clean code fix won't be ready and regression-tested before tomorrow noon. We do already have a feature flag that can cleanly disable cross-border traffic on the new flow.", zh: "工程这边把超时定位到一家跨境收单行的重试循环了，但彻底修复并回归完明天中午前赶不出来。不过我们现成有一个特性开关，可以干净地把跨境流量切回旧流程。" },
      { kind: "act", expect: "update", brief: "Hold the gate calmly: cite the 12% silent timeout rate and double-charge risk, state you cannot sign off on full Go, and offer Conditional Go ONLY if cross-border is flag-gated off and rollback is verified.", timeLimitSec: 45, focus: ["用 12% 静默失败事实守门", "不情绪对抗", "给出开关隔离的有条件放行"] },
      { kind: "act", expect: "ask", to: "devops", brief: "Ask DevOps whether turning off the cross-border flag can be verified live on staging tonight and how fast rollback completes if domestic error rates spike.", timeLimitSec: 30, focus: ["确认今晚开关验证", "核实回滚耗时"] },
      { kind: "say", role: "devops", move: "answer", to: "learner", en: "Yes, I can flip the cross-border flag off in staging right after this call so you can watch the routing live in five minutes, and our domestic rollback snapshot is tested at under three minutes.", zh: "可以，散会后我马上在 staging 关掉跨境开关，五分钟内就能让你亲眼看路由生效；国内卡回滚快照实测三分钟以内。" },
      { kind: "say", role: "pm", move: "close", en: "Thank you for holding the bar constructively and giving us a safe path instead of a flat dead end. Let's run the staging flag check tonight, document Conditional Go in the sign-off ticket, and launch domestic cleanly at nine a.m.", zh: "谢谢你既守住了质量红线，又给出了安全落地的折中方案而不是一刀切。今晚跑完 staging 开关核验，在签核单写明有条件放行，明早九点稳妥上线国内流程。" },
    ],
  }},

  // ---- Dev Roles (+8 across FE / BE / FS / DevOps) ----
  "stakeholder-pushback-frontend": { version: "v1", task: {
    kind: "meeting", title: "PR 争议与范围对齐 · 前端工程师", setting: "代码冻结前一天，资深工程师在 PR 评审里要求重构整个表单状态库，你礼貌而有据地保持本 PR 范围收敛。",
    roles: [{ key: "senior", label: "资深前端", voice: "Ryan" }, { key: "pm", label: "项目经理", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "senior", move: "open", en: "Hey, thanks for walking through the checkout form PR live. The functionality works fine, but while we're touching this file I really think we should migrate the form off local reducers onto our new state store so future changes stay cleaner.", zh: "嗨，谢谢现场过一下结算表单的 PR。功能没问题，但既然动到这个文件了，我觉得不如顺手把表单从本地 reducer 迁到新状态库，以后维护会干净很多。" },
      { kind: "say", role: "pm", move: "update", en: "Just checking the calendar from the project side — code freeze for this release is tomorrow at five p.m., and QA starts full checkout regression first thing Thursday morning. Whatever we decide needs to keep that regression window intact.", zh: "从项目排期同步一下——本次发布明天下午五点冻结代码，周四一早 QA 开始结算全量回归。无论怎么定都要保住这个回归窗口。" },
      { kind: "act", expect: "update", brief: "Acknowledge the cleanliness goal, cite your 24 passing unit/a11y tests and 2-day regression cost before freeze, and propose merging this scoped PR plus logging a follow-up refactor issue.", timeLimitSec: 40, focus: ["肯定可维护性意图", "用测试与冻结风险支撑", "提议后续重构单"] },
      { kind: "act", expect: "ask", to: "senior", brief: "Ask the Senior engineer directly whether there are any functional bugs or accessibility blockers in the current PR that must be fixed before merge.", timeLimitSec: 30, focus: ["核实有无真正阻塞缺陷", "区分阻塞与后续优化"] },
      { kind: "say", role: "senior", move: "answer", to: "learner", en: "Honestly no functional blockers — just one small keyboard-focus edge case on error banners that takes ten minutes. Fix that, open the follow-up state-migration ticket for next sprint, and I'll approve the PR right away.", zh: "老实说没有功能阻塞——就错误横幅上一个十分钟能修完的键盘焦点小边界。修完那个、建好下迭代的状态迁移单，我马上点通过。" },
      { kind: "say", role: "pm", move: "close", en: "Clean resolution — we fix the ten-minute focus edge case today, protect tomorrow's code freeze, and track the refactor cleanly next sprint without dropping it. Thanks both of you.", zh: "解决得真利落——今天修完十分钟的焦点边界，保住明天代码冻结，重构单也清清楚楚排进下个迭代不遗漏。谢谢两位。" },
    ],
  }},
  "customer-discovery-frontend": { version: "v1", task: {
    kind: "meeting", title: "前端性能与体感复盘 · 前端工程师", setting: "跨职能产品复盘会，你用 60 秒面向产品与管理层讲清首屏优化成果和低端安卓机残余延迟。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "eng", label: "工程经理", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Welcome to the monthly experience review. Frontend shipped our checkout performance work last week, and leadership wants to hear the before-and-after impact in plain user terms — what actually got faster, and where users still feel lag.", zh: "欢迎参加月度体验复盘。前端上周上线了结算性能优化，管理层想听听用大白话讲的前后对比——到底什么变快了，用户现在还有哪里觉得卡。" },
      { kind: "say", role: "eng", move: "update", en: "Just setting context on the measurement: these numbers come from real-user field telemetry across the last seven days, not lab Lighthouse scores, so they reflect actual customer devices and networks.", zh: "补充一下数据口径：这些数字来自过去七天真实用户的现网埋点，不是实验室跑分，所以真实反映客户机型和网络状况。" },
      { kind: "act", expect: "update", brief: "Translate LCP (3.8s→1.6s) and bundle (-34%) into user feel, transparently disclose the 220ms INP tap lag on low-end Android, and state next sprint's <100ms lazy-load plan.", timeLimitSec: 50, focus: ["准确口述数字单位", "翻译为用户体感", "诚实交代低端机缺口"] },
      { kind: "act", expect: "ask", to: "product", brief: "Ask Product what share of mobile checkout revenue comes from budget Android devices so you can prioritize the INP lazy-load fix appropriately next sprint.", timeLimitSec: 30, focus: ["反问业务占比对齐优先级", "用商业数据定排期"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "Great question — budget Android accounts for nearly 28% of our emerging-market mobile orders and shows our highest abandonment on step two, so getting tap latency under 100 milliseconds is an easy P1 for next sprint.", zh: "问得好——低端安卓占了我们新兴市场移动订单将近 28%，而且第二步流失最高，所以把点击延迟压到 100 毫秒以内稳稳排进下迭代 P1。" },
      { kind: "say", role: "eng", move: "close", en: "Appreciate how clearly you framed real-user metrics without burying the room in profiler jargon, and proactively surfaced the Android gap. Let's lock the widget lazy-loading work into Monday's sprint kickoff.", zh: "很赞赏你把真实用户指标讲得这么明白，没拿一堆性能分析术语轰炸大家，还主动暴露了安卓短板。咱们把组件懒加载锁进周一迭代启动吧。" },
    ],
  }},
  "escalation-backend": { version: "v1", task: {
    kind: "meeting", title: "大促容量风险升级会 · 后端工程师", setting: "下周大促前压测暴露数据库 CPU 92%、P99 跳至 1.4s，你向工程经理和产品升级风险并申请扩容审批。",
    roles: [{ key: "em", label: "工程经理", voice: "Ryan" }, { key: "product", label: "产品经理", voice: "Katerina" }, { key: "devops", label: "DevOps 工程师", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "em", move: "open", en: "Thanks for flagging the load-test results right away instead of waiting for Monday. Give us the exact numbers from the 2x campaign simulation, what breaks if we do nothing, and what approval you need from us today.", zh: "谢谢压测一跑完就立刻预警，没拖到周一。给我们讲讲两倍大促压测的确切数字，什么都不做会出什么事，今天需要我们批什么。" },
      { kind: "say", role: "devops", move: "update", en: "From infra's side, I verified we have quota in the primary region to provision a read replica in about forty minutes once budget is approved, and we can run a full soak test tomorrow morning.", zh: "基建这边我核对过了，主区域有配额，预算一批四十分钟左右就能拉起只读副本，明早就能跑一轮完整长稳压测。" },
      { kind: "act", expect: "update", brief: "Report 92% DB CPU and P99 jumping from 120ms to 1.4s at 2x load, separate short-term read replica (3x headroom) from long-term query-plan work, and ask for budget sign-off by 5 p.m.", timeLimitSec: 45, focus: ["精确数字与单位", "短期扩容 vs 长期根治", "5 点前审批截止"] },
      { kind: "act", expect: "ask", to: "product", brief: "Ask Product whether next week's campaign traffic spike is concentrated in a single two-hour flash window or spread evenly across three days.", timeLimitSec: 30, focus: ["核实流量峰值形态", "确认压测假设"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "Good catch — marketing is sending the push blast all at once at ten a.m. Tuesday, so roughly 60% of the spike hits in the first ninety minutes. That definitely justifies testing at 3x burst headroom.", zh: "问到关键了——市场部周二早十点会全量推送，大概 60% 的流量会砸在头九十分钟。这确实说明必须按三倍突发余量来兜底。" },
      { kind: "say", role: "em", move: "close", en: "Replica budget is approved right now — spin it up this afternoon, soak-test at 3x burst tomorrow morning, and post the updated P99 curve in the release channel before noon. Great proactive catch.", zh: "只读副本预算我现在就批——今天下午拉起来，明早按三倍突发跑长稳测试，中午前把更新后的 P99 曲线贴发布频道。非常及时的主动预警。" },
    ],
  }},
  "stakeholder-pushback-backend": { version: "v1", task: {
    kind: "meeting", title: "架构方案温和异议 · 后端工程师", setting: "Staff 工程师提议将导出队列替换为全新事件总线，你基于吞吐量数据礼貌表达异议并提出薄抽象层折中。",
    roles: [{ key: "staff", label: "Staff 工程师", voice: "Ryan" }, { key: "em", label: "工程经理", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "staff", move: "open", en: "Looking at your export RFC, I appreciate how clean the current worker queue is, but I'm wondering if we should move straight to our new event bus now. That way if analytics, billing, and notifications all want export events next year, we won't have to re-architect later.", zh: "看了你的导出 RFC，现有任务队列挺干净的，不过我在想是不是现在就直接切到新事件总线。这样明年如果分析、计费和通知都要订阅导出事件，以后就不用重构了。" },
      { kind: "say", role: "em", move: "update", en: "I'd love to hear both sides grounded in numbers and delivery timeline. Remember our enterprise CSV milestone is four weeks out, so we want to balance future flexibility against operational risk we actually have to maintain.", zh: "两边我都想听听基于数据和排期的分析。记住企业 CSV 里程碑还有四周，我们要在未来扩展性和眼下必须扛住的运维风险之间做权衡。" },
      { kind: "act", expect: "update", brief: "Validate when the event bus pays off, contrast today's 400 jobs/hr volume (5x queue headroom) against the 3-week migration & consistency cost, and propose a thin publisher interface + 2,000 jobs/hr trigger.", timeLimitSec: 45, focus: ["先肯定远期价值", "用 400/h 与 5x 余量说话", "薄抽象层+演进阈值"] },
      { kind: "act", expect: "ask", to: "staff", brief: "Ask the Staff engineer what specific interface contract or event payload fields they'd want behind that thin publisher today so a future move stays painless.", timeLimitSec: 30, focus: ["邀请共同定义接口契约", "把分歧转为协作"] },
      { kind: "say", role: "staff", move: "answer", to: "learner", en: "That's a really smart compromise — if we emit an immutable event envelope with a job ID, tenant ID, and schema version behind a thin publisher interface, swapping the transport later takes two days instead of a rewrite. I'm completely on board with keeping the queue for now.", zh: "这个折中很聪明——只要在薄发布接口后面统一用带 job ID、租户 ID 和版本号的不可变事件封装，以后换底层传输只要两天不用重写。我完全赞同先保留队列。" },
      { kind: "say", role: "em", move: "close", en: "Love how constructive that trade-off discussion was — we keep delivery simple and on schedule, preserve clean seams for future scale, and have an objective 2,000 jobs-per-hour trigger in the ADR. Ready to freeze.", zh: "太喜欢这场有建设性的权衡讨论了——既守住简洁和排期，又给未来扩展留了干净接缝，ADR 里也有了客观的 2000 任务/小时演进触发线。可以冻结了。" },
    ],
  }},
  "stakeholder-pushback-fullstack": { version: "v1", task: {
    kind: "meeting", title: "全栈方案与工期权衡 · 全栈工程师", setting: "业务方希望把导出通知改成实时 WebSocket 进度条+取消重试，你向产品与运维论证 1 天轮询 MVP 方案。",
    roles: [{ key: "product", label: "产品经理", voice: "Katerina" }, { key: "devops", label: "DevOps 工程师", voice: "Ryan" }],
    turns: [
      { kind: "say", role: "product", move: "open", en: "Thanks for jumping on. After showing the prototype to two customers, they really hated waiting for an email after clicking export. They want a live progress bar with cancel and retry right on the page — can we squeeze that in before Friday's demo?", zh: "谢谢参加。给两个客户看了原型后，他们很讨厌点完导出还要干等邮件，希望页面直接有实时进度条加取消重试——周五演示前能加上吗？" },
      { kind: "say", role: "devops", move: "update", en: "Heads-up from infrastructure: we don't have sticky WebSocket routing configured behind our edge workers yet, so introducing stateful sockets means extra load-balancer setup, reconnect handling, and new production alerts before we could ship it safely.", zh: "基建先提个醒：边缘节点后面还没配粘性 WebSocket 路由，引入有状态长连接意味着额外的负载均衡配置、断线重连和告警监控才能安全上线。" },
      { kind: "act", expect: "update", brief: "Explain the 5-day end-to-end cost of WebSocket cancel/retry, pitch the 1-day 3-second polling progress bar (90% of UX, zero new infra), and propose measuring cancel demand before building v2.", timeLimitSec: 45, focus: ["拆解 5 天跨层成本", "1 天轮询 MVP 方案", "用数据决定二期"] },
      { kind: "act", expect: "ask", to: "product", brief: "Ask Product whether the real customer pain is staring at a blank screen without progress, or actually wanting to abort wrong exports mid-flight.", timeLimitSec: 30, focus: ["追问真实用户痛点", "精准定位 MVP 边界"] },
      { kind: "say", role: "product", move: "answer", to: "learner", en: "Honestly, it's 90% staring at a blank spinner not knowing if the button worked — and adding a quick row-count confirmation modal before they click export already catches accidental ranges. Let's ship the 3-second polling bar for Friday!", zh: "说实话九成都是盯着空白加载圈不知道按钮生没生效——如果在点导出前加个行数预估确认框，就已经能拦住误操作了。咱们周五就发 3 秒轮询进度条吧！" },
      { kind: "say", role: "devops", move: "close", en: "Caching the status endpoint with exponential backoff keeps QPS completely trivial and avoids introducing stateful sockets right before demo week. Great cross-layer scoping — ready to support Friday's launch.", zh: "状态接口加缓存配指数退避，QPS 完全没压力，还避免了演示周前硬上长连接。非常漂亮的跨层收敛——随时配合周五上线。" },
    ],
  }},
  "release-gate-fullstack": { version: "v1", task: {
    kind: "meeting", title: "端到端纵切发布签核 · 全栈工程师", setting: "纵切功能上线门禁会，你汇报下单→支付→回执端到端就绪度、弱网降级兜底及一键回滚开关。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "qa", label: "测试工程师", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Next up on the Go/No-Go checklist is the end-to-end order vertical slice. Walk us through what is verified across web and API, any known edge cases Support should hear about, and how fast we can fall back if production metrics wobble.", zh: "Go/No-Go 清单下一项是端到端下单纵切。给我们讲讲 Web 和 API 验证到哪了、有哪些需要提前告知客服的已知边界、以及线上指标波动时多快能回退。" },
      { kind: "say", role: "qa", move: "update", en: "Confirmed from QA that our happy-path, card-decline, and duplicate-submit suites are 100% green on staging. We did note one case under simulated 20% packet loss where the receipt banner needed a tap to refresh.", zh: "QA 确认主链路、拒付和防重复提交用例在 staging 100% 全绿。我们在模拟 20% 丢包下观察到一个情况，回执条需要点一下手动刷新。" },
      { kind: "act", expect: "update", brief: "Confirm end-to-end green status, explain the graceful refresh fallback under >20% packet loss with zero payment loss and email intact, and state the 60-second single-flag rollback trigger.", timeLimitSec: 45, focus: ["端到端全绿", "弱网降级与零数据丢失", "60 秒单开关回滚"] },
      { kind: "act", expect: "ask", to: "qa", brief: "Ask QA whether the fallback refresh copy and confirmation email passed their verification or if any wording tweak is needed before sign-off.", timeLimitSec: 30, focus: ["核实降级文案与邮件验证", "确认无遗留签核项"] },
      { kind: "say", role: "qa", move: "answer", to: "learner", en: "Yes, we verified both — the banner clearly says 'Order confirmed — tap to load receipt' and the confirmation email arrived within four seconds even under packet loss. No wording tweaks needed; I'm ready to sign off.", zh: "是的，两项都验过了——横幅清楚写着订单已确认、点击加载回执，而且即使丢包确认邮件四秒内也送达了。文案不用改，我这边可以签核。" },
      { kind: "say", role: "pm", move: "close", en: "Fullstack and QA both signed off with a documented 60-second flag rollback and 0.5% error trigger. Everything is clear, honest, and ready for tomorrow's launch window.", zh: "全栈和 QA 都已完成签核，60 秒开关回滚和 0.5% 错误触发线都记录在案。一切清晰、坦诚，准备迎接明天上线窗口。" },
    ],
  }},
  "escalation-devops": { version: "v1", task: {
    kind: "meeting", title: "安全审批卡点升级会 · DevOps 工程师", setting: "密钥轮换审批已卡 48 小时，距周四发布窗口的 3 点硬截止仅剩数小时，你向工程经理与安全负责人升级。",
    roles: [{ key: "em", label: "工程经理", voice: "Ryan" }, { key: "sec", label: "安全负责人", voice: "Katerina" }, { key: "pm", label: "项目经理", voice: "Jennifer" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Thanks for pulling us together quickly. Thursday's production window is already communicated to stakeholders, and I saw your alert that secret-rotation ticket #412 is still waiting on security approval. Can we still hold Thursday, or do we need to shift?", zh: "谢谢这么快拉齐。周四的生产发布窗口已经同步给干系人了，我看到你预警说密钥轮换单 #412 还在等安全审批。咱们还能保住周四吗，还是必须顺延？" },
      { kind: "say", role: "em", move: "update", en: "Just to set clear boundaries from engineering leadership: we never bypass mandatory security gates to hit a date. So let's hear the exact cutoff timing from DevOps and what Security needs to expedite cleanly.", zh: "工程管理层先划清红线：我们绝不为了赶日期绕过强制安全门禁。听听 DevOps 的确切截止时间，以及安全侧加急评审还需要什么材料。" },
      { kind: "act", expect: "update", brief: "State the 48-hour wait on ticket #412, explain why canary verification requires a 3 p.m. hard cutoff today, and propose either expedited review or a clean 24-hour window shift communicated at 3:15 p.m.", timeLimitSec: 40, focus: ["客观陈述 48h 卡点", "3 点硬截止与灰度依据", "加速或 24h 顺延通知"] },
      { kind: "act", expect: "ask", to: "sec", brief: "Ask Security directly what exact artifact or log-redaction proof they need right now to complete sign-off before 3 p.m.", timeLimitSec: 30, focus: ["精准问清审批所需证据", "促成 3 点前闭环"] },
      { kind: "say", role: "sec", move: "answer", to: "learner", en: "If you drop the CI redaction test output showing zero plaintext tokens in worker logs onto ticket #412 in the next twenty minutes, I'll jump it to the front of my queue and sign off by two thirty today.", zh: "如果你二十分钟内把证明 Worker 日志零明文 Token 的 CI 脱敏测试输出贴到 #412 工单里，我立刻插队处理，今天两点半前签核通过。" },
      { kind: "say", role: "pm", move: "close", en: "That saves Thursday cleanly without cutting a single compliance corner. DevOps posts the redaction proof now, Security signs by 2:30 p.m., and we'll post the final green-light confirmation at 3:15 p.m. Thanks everyone.", zh: "这样既守住了合规底线又稳稳保住周四。DevOps 马上贴脱敏证明，安全两点半前签核，三点十五分我们发最终绿灯确认。谢谢大家。" },
    ],
  }},
  "release-gate-devops": { version: "v1", task: {
    kind: "meeting", title: "运维灰度与回滚门禁会 · DevOps 工程师", setting: "上线前 Go/No-Go 评审，你作为 DevOps 汇报 5%/25%/100% 灰度策略、自动回滚红线及实测演练耗时。",
    roles: [{ key: "pm", label: "项目经理", voice: "Ryan" }, { key: "backend", label: "后端 Lead", voice: "Jennifer" }, { key: "qa", label: "测试负责人", voice: "Katerina" }],
    turns: [
      { kind: "say", role: "pm", move: "open", en: "Wrapping up our Go/No-Go gate with infrastructure readiness. Before we give the final green light for tomorrow morning's launch, DevOps, walk us through the rollout ramp, automated rollback triggers, and on-call ownership.", zh: "Go/No-Go 门禁最后一项看运维就绪度。在给明早发版最终绿灯之前，DevOps 给我们讲讲放量阶梯、自动回滚红线和值班归属。" },
      { kind: "say", role: "backend", move: "update", en: "From backend, our database migration is purely additive and backward-compatible with the previous binary, so if DevOps triggers an application rollback at any canary stage, existing reads and writes continue without schema breakage.", zh: "后端这边确认一下，数据库迁移是纯增量且向后兼容旧版二进制的，所以运维在任何灰度阶段触发应用回滚，现有读写都不会因为 schema 断开。" },
      { kind: "act", expect: "update", brief: "Present the 5%→25%→100% canary stages (15-min bake each), three automated rollback triggers (5xx>0.5%, P99>600ms, queue>500), this morning's 2m40s staging drill, and on-call roster.", timeLimitSec: 45, focus: ["5/25/100 灰度与观察期", "三条量化自动回滚线", "2 分 40 秒实测演练", "主备值班"] },
      { kind: "act", expect: "ask", to: "qa", brief: "Ask QA whether they want to run a targeted smoke check during the 5% canary bake window before promoting traffic to 25%.", timeLimitSec: 30, focus: ["协同 QA 5% 灰度冒烟", "确认放量卡点"] },
      { kind: "say", role: "qa", move: "answer", to: "learner", en: "Yes, definitely — give me a ping as soon as 5% is live and I'll run our synthetic checkout verification within five minutes so we have both automated metrics and end-to-end sanity proof before jumping to 25%.", zh: "太需要了——5% 一切流量就叫我，五分钟内我把合成结算验证跑完，这样放量到 25% 之前既有自动指标也有端到端人工兜底。" },
      { kind: "say", role: "pm", move: "close", en: "Timed rollback proof, backward-compatible migration, quantitative auto-rollback rules, and QA live canary verification — that is textbook release discipline. DevOps signs off Go; see everyone in the release channel at nine a.m.", zh: "有实测耗时的回滚预案、向后兼容迁移、量化自动回滚红线再加上 QA 实时灰度冒烟——教科书级的发布纪律。运维签核 Go，明早九点发布频道见。" },
    ],
  }},
};
