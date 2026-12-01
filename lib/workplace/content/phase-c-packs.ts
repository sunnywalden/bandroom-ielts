// V2 Phase C2 — 19 high-leverage role-depth packs (owner approved 2026-12-01).
// Deepens Project Manager (7->12, writing 3->8), Product Manager (9->13),
// QA (12->14, adding release-signoff), and Dev roles (13->15 each), and gives
// ALL 7 switchable roles dedicated high-pressure `conversation` Q&A drills.
// All meeting scripts live in meetings.ts (Phase 4 single-architecture rule).
import type { ScenarioInput } from "../scenario";

export const phaseCPacks: ScenarioInput[] = [
  // ---- Project Manager (+5 -> 12 packs, writing 3 -> 8) ----
  {
    id: "escalation-project-manager",
    version: "v1",
    surface: "escalation",
    roleLens: "project-manager",
    situation: {
      zh: "你是项目经理，需要提前一周向 VP 升级一个关键路径延期：第三方支付审核额外卡了 4 个工作日，不采取措施上线将顺延 3 天。你要开门见山先讲结论和影响，给出两个带代价的缓解选项（缩减次要渠道保原期 vs 保留全范围顺延 3 天），并给出你的推荐和最晚拍板时间，不粉饰、不甩锅。",
      en: "Upward escalation to the VP — third-party payment compliance review added four business days on the critical path. Without a scope trade, launch slips three days. Lead with the headline, present two costed options with a clear recommendation, and ask for a decision by Thursday noon.",
    },
    phraseBank: [
      ["I'm escalating early so we still have options before launch week.", "我提前升级是为了在发布周前还留有决策余量。"],
      ["The bottom line is a three-day slip on launch unless we trim scope.", "核心结论是：除非缩减范围，否则上线将顺延三天。"],
      ["Option A holds the date by deferring …; Option B keeps full scope and moves launch to …", "方案 A 通过延后…保住日期；方案 B 保留全范围并将上线调至…"],
      ["My recommendation is Option A because … — could you sign off by Thursday noon?", "我推荐方案 A，因为…——能否在周四中午前拍板？"],
    ],
    collocations: [
      ["critical path", "关键路径"],
      ["upward escalation", "向上升级"],
      ["costed options", "带代价的选项"],
      ["decision deadline", "决策截止时间"],
    ],
    registerLadders: [
      {
        direct: "We're late because compliance is slow. Tell me what to cut.",
        softened: "Compliance took four extra days, so launch is at risk. Here are two options for you to pick.",
        diplomatic: "Flagging a critical-path risk early while we still have room to steer: compliance review added four days, which puts our Friday launch at a three-day slip. Option A holds Friday by deferring secondary wallets to next sprint; Option B ships full scope on Wednesday. I recommend Option A to protect our partner commitment — can we confirm by Thursday noon?",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds to the VP: lead with the bottom-line slip risk, state the root cause without blame, compare two costed options, give your recommendation, and name the decision deadline.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "status-update",
        brief: "Write an executive escalation note: headline impact, factual cause, Option A vs Option B with trade-offs, clear recommendation, and explicit decision deadline.",
        wordRange: [90, 150],
        structureHints: ["Headline & impact", "Factual cause", "Option A vs B with costs", "Recommendation & deadline"],
      },
      {
        kind: "conversation",
        title: "高管延期升级 · 追问演练",
        roles: [
          { key: "vp", label: "工程 VP" },
          { key: "product", label: "产品总监" },
        ],
        turns: [
          { kind: "counterpart", role: "vp", en: "Wait — why am I hearing about a four-day compliance delay right now? Can't engineering just work the weekend and keep both the date and full scope?", zh: "等等——为什么我现在才听说合规慢了四天？工程周末加个班，不能既保日期又保完整范围吗？", intent: "压力质疑：施压加班保双全" },
          { kind: "learner", brief: "Explain honestly that the blocker is external compliance sign-off (weekend engineering cannot remove it), show when it surfaced, and hold firm on the two real options.", timeLimitSec: 45, focus: ["事实回应加班无效", "说明暴露时机", "守住真实选项"] },
          { kind: "counterpart", role: "product", en: "If we defer secondary wallets to next sprint, what's the customer impact and when exactly do they land?", zh: "如果我们把次要钱包延到下个迭代，对客户影响有多大？确切什么时候能上线？", intent: "追问缩减范围的代价与兑现时间" },
          { kind: "learner", brief: "Quantify the share of volume affected, confirm primary cards still launch on Friday, and commit a concrete follow-up date for secondary wallets.", timeLimitSec: 35, focus: ["量化影响比例", "核心路径不受损", "补齐确切日期"] },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "When escalating a milestone slip to an executive, what should come first?",
        choices: [
          "A detailed day-by-day history of every email exchanged with the vendor.",
          "The bottom-line impact on the date, two costed options, a recommendation, and when you need a decision.",
          "An apology promising the team will work harder without changing dates.",
        ],
        answer: 1,
        why: "高管升级遵循结论先行（BLUF）：先给对日期的净影响，再给可拍板的选项、推荐和截止时间；冗长流水账和无成本承诺都无法支持决策。",
      },
    ],
    successCriteria: [
      "结论先行，量化延期天数与关键路径影响",
      "客观陈述外部原因，不甩锅、不情绪化",
      "给出两个带代价的真实选项并附明确推荐",
      "明确决策截止时间与不拍板的默认后果",
    ],
    rubricRef: "workplace-escalation-v1",
    provenance: "original",
  },
  {
    id: "stakeholder-pushback-project-manager",
    version: "v1",
    surface: "stakeholder-pushback",
    roleLens: "project-manager",
    situation: {
      zh: "你是项目经理，在迭代中途业务干系人要求硬塞一个“紧急报表导出”需求且不接受调整原发布日期。你要礼貌而坚定地守住交付契约：不直接说“不行”，而是把隐性代价摊在台面上（要么换掉当前某项需求，要么整体顺延一周，要么排入下迭代），要求由决策者做显式取舍并记入决定日志。",
      en: "Mid-sprint scope defense — a business stakeholder demands an urgent report export without moving the release date. Protect the delivery commitment without sounding obstructive: surface the exact trade-off (swap out existing scope, slip one week, or queue next sprint) and put the choice back on the sponsor.",
    },
    phraseBank: [
      ["We can definitely take this on — let's decide what moves to make room for it.", "我们完全可以承接——一起定一下腾出哪块来做。"],
      ["Adding this without a trade puts our committed release date at risk.", "不做置换直接加塞，会让已承诺的发布日期失守。"],
      ["Here are the three concrete trade-offs on the table …", "摆在桌面上的三个具体取舍方案是…"],
      ["Once you pick the option, I'll log the change and update the plan.", "您选定方案后，我就记入变更日志并更新排期。"],
    ],
    collocations: [
      ["explicit trade-off", "显式取舍"],
      ["scope swap", "范围置换"],
      ["change log", "变更日志"],
      ["committed capacity", "已承诺产能"],
    ],
    registerLadders: [
      {
        direct: "Sprint is locked. Wait until next month.",
        softened: "Our capacity is full this sprint, so we'd need to drop something else to fit this in.",
        diplomatic: "I want to help get this report out — since engineering is at 100% committed capacity for Friday's release, adding it means we either swap out the audit log export, move the release by five days, or start it Monday as top priority next sprint. Which trade-off works best for the business?",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds: acknowledge the business urgency, state that sprint capacity is fully committed, offer three explicit trade-offs, and ask the sponsor to choose.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "status-update",
        brief: "Write a concise scope-change decision memo summarizing the mid-sprint request, capacity impact, three trade-off options, and decision deadline.",
        wordRange: [80, 140],
        structureHints: ["Request summary", "Capacity & date impact", "Three options", "Decision owner & deadline"],
      },
      {
        kind: "clarify-mcq",
        prompt: "Which framing defends sprint scope most effectively without creating an adversarial tone?",
        choices: [
          "Say yes now and quietly hope engineering finishes early.",
          "State 'yes, if we trade': show committed capacity and ask the stakeholder which item to swap or delay.",
          "Refuse to discuss it until the next quarterly planning cycle.",
        ],
        answer: 1,
        why: "“Yes, if we trade” 既表达协作姿态，又把范围-时间-产能的物理约束显性化，把取舍责任交回决策方。",
      },
    ],
    successCriteria: [
      "先承接业务诉求，语气协作不对抗",
      "点明当前迭代产能已满，拒绝静默吸收工作量",
      "给出置换/顺延/排下迭代等清晰选项与代价",
      "明确请决策方拍板并留痕决定日志",
    ],
    rubricRef: "workplace-stakeholder-pushback-v1",
    provenance: "original",
  },
  {
    id: "release-gate-project-manager",
    version: "v1",
    surface: "release-gate",
    roleLens: "project-manager",
    situation: {
      zh: "你是项目经理，主持上线前 24 小时的 Go/No-Go 发布评审会。后端与 DevOps 已绿灯，但 QA 发现一个 Safari 17 上的 sev-2 样式错位问题。你要主持对齐发布门禁标准：核对已知风险影响面、确认回滚预案与值班 owner、最终在 Go / Conditional Go / No-Go 之间形成带签核人的书面结论。",
      en: "Chairing the T-24h Go/No-Go release gate. Backend and DevOps are green, while QA logged a sev-2 Safari layout issue. Drive a structured readiness call: verify blast radius, confirm rollback owner and trigger, and close with an explicit signed decision (Go / Conditional Go / No-Go).",
    },
    phraseBank: [
      ["Let's run through the release readiness checklist role by role.", "我们按角色逐项核对发布就绪清单。"],
      ["Before we call Conditional Go, what's the exact rollback trigger and owner?", "在定为有条件放行前，确切的回滚触发条件和负责人是谁？"],
      ["Is everyone comfortable signing off under these documented conditions?", "在写明这些前提条件下，各方都确认签核放行吗？"],
      ["I'm recording Conditional Go with the hotfix due Monday 10 a.m.", "我记录为有条件放行，热修截止周一上午十点。"],
    ],
    collocations: [
      ["Go/No-Go gate", "发布放行门禁"],
      ["Conditional Go", "有条件放行"],
      ["rollback trigger", "回滚触发条件"],
      ["release sign-off", "发布签核"],
    ],
    registerLadders: [
      {
        direct: "Looks fine enough, let's ship it tomorrow.",
        softened: "Most checks are green except one Safari bug — can we ship and fix it Monday?",
        diplomatic: "We're green on backend, migrations, and rollback drills, with one open sev-2 on Safari affecting 4% of traffic. I'm proposing a Conditional Go provided QA confirms checkout still completes, DevOps holds a 5-minute rollback path, and frontend owns the Monday hotfix. Do QA, Engineering, and Product all sign off?",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds chairing Go/No-Go: summarize gate status across teams, state the open sev-2 condition and rollback owner, and call for explicit sign-off from each lead.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "release-signoff",
        brief: "Write the official Go/No-Go release sign-off summary: decision (Conditional Go), verified gates, open sev-2 blast radius, rollback trigger & owner, and sign-off roster.",
        wordRange: [90, 150],
        structureHints: ["Decision (Go/Conditional Go/No-Go)", "Verified gates", "Open risks & mitigation", "Rollback trigger & sign-offs"],
      },
      {
        kind: "clarify-mcq",
        prompt: "What makes a 'Conditional Go' release decision disciplined rather than reckless?",
        choices: [
          "Calling it conditional so nobody feels blamed if production breaks.",
          "Explicitly documenting the blast radius, measurable rollback trigger, on-call owner, and hotfix deadline with all leads signing off.",
          "Skipping QA sign-off to hit the marketing date.",
        ],
        answer: 1,
        why: "有条件放行必须绑定可核查边界：影响面、回滚阈值、值班 owner、热修截止时间及各方显式签核。",
      },
    ],
    successCriteria: [
      "逐项核对研发/测试/运维就绪状态，不遗漏未闭环风险",
      "明确放行结论（Go / Conditional Go / No-Go）与前提条件",
      "指定量化回滚触发条件与值班责任人",
      "当场确认各方签核并书面留痕",
    ],
    rubricRef: "workplace-release-gate-v1",
    provenance: "original",
  },
  {
    id: "facilitation-project-manager",
    version: "v1",
    surface: "facilitation",
    roleLens: "project-manager",
    situation: {
      zh: "你是项目经理，在跨组设计对齐会上，两位资深工程师已经就底层缓存实现细节争论了 8 分钟，会议只剩 10 分钟但上线排期和接口契约还没拍板。你要礼貌而果断地打断跑题讨论，把实现细节放进 Parking Lot（指定会后跟进人），迅速把讨论拉回今天必须产出的两项决策。",
      en: "Facilitating a cross-team alignment call — two senior engineers have debated cache implementation details for eight minutes, leaving only ten minutes to lock the contract and release timeline. Politely interrupt, move the deep dive to a parking lot with an owner, and steer back to the two required decisions.",
    },
    phraseBank: [
      ["Jumping in for a second to protect our time — we have ten minutes left.", "打断一下，帮大家守住时间——我们还剩十分钟。"],
      ["That's an important deep dive; let's park it in the parking lot and set up a 15-minute breakout.", "这个深入讨论很重要，我们先放到 Parking Lot，会后约个 15 分钟小会。"],
      ["To leave with what we came for, let's lock two decisions right now: …", "为了带着今天的目标离开，我们现在先拍板两个决定：…"],
      ["Just to recap before we wrap — Alice owns X by Wednesday, right?", "结束前复盘确认一下——Alice 周三前负责 X，对吧？"],
    ],
    collocations: [
      ["parking lot", "搁置议题池"],
      ["timebox a topic", "给议题限时"],
      ["steer back to agenda", "拉回议程"],
      ["recap action items", "复盘确认行动项"],
    ],
    registerLadders: [
      {
        direct: "Stop arguing about Redis. We're out of time.",
        softened: "Sorry to interrupt, we're running low on time — can we take the Redis debate offline?",
        diplomatic: "Jumping in quickly to watch the clock — both points on cache eviction matter, and I don't want to rush them. Could we park the cache deep dive for a 15-minute breakout after this call, and use our last ten minutes to lock the API freeze date and QA entry milestone?",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~35 seconds: politely interrupt a rabbit-hole technical debate, validate its importance, park it with a follow-up breakout, and refocus the room on the two decisions needed before the hour ends.",
        timeLimitSec: 35,
      },
      {
        kind: "written-artifact",
        genre: "status-update",
        brief: "Write crisp meeting minutes & decision log: two decisions locked, action items with owners and dates, and the parked topic with breakout owner.",
        wordRange: [75, 130],
        structureHints: ["Decisions locked", "Action items (owner + date)", "Parking lot breakout"],
      },
      {
        kind: "conversation",
        title: "会议控场与礼貌打断 · 攻防演练",
        roles: [
          { key: "backend", label: "资深后端" },
          { key: "devops", label: "资深运维" },
        ],
        turns: [
          { kind: "counterpart", role: "backend", en: "Actually, hold on — we can't pick an API freeze date until we settle whether cache invalidation uses pub-sub or TTL, because that changes the whole schema!", zh: "等一下——缓存失效是用 pub-sub 还是 TTL 没定下来之前，我们没法敲定 API 冻结日期，因为这会影响整个 schema！", intent: "抗拒被 park，主张细节决定排期" },
          { kind: "learner", brief: "Acknowledge the dependency, timebox the specific schema-impacting question to 2 minutes right now, and still park the internal implementation details.", timeLimitSec: 35, focus: ["区分接口影响与内部实现", "2分钟精准限时", "坚持拆离实现细节"] },
          { kind: "counterpart", role: "devops", en: "Fine, the response contract doesn't change either way — it's purely internal caching. So who's booking the breakout and when do we confirm the freeze date?", zh: "行，不管哪种方案返回契约都不变——纯属内部缓存。那谁来约小会，冻结日期什么时候确认？", intent: "松口配合，追问落地安排" },
          { kind: "learner", brief: "Assign the breakout owner and time, lock the API freeze date now, and confirm the recap.", timeLimitSec: 30, focus: ["确认小会 owner 与时间", "当场锁定冻结日", "闭环复述"] },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "What is the best way to interrupt a technical rabbit hole during a time-boxed alignment meeting?",
        choices: [
          "Let it run until the clock runs out so senior engineers feel respected.",
          "Acknowledge the point's value, note the remaining time, park it with a concrete breakout owner, and pivot back to the agenda decision.",
          "Mute participants and declare the schedule unilaterally.",
        ],
        answer: 1,
        why: "高质量控场 = 尊重内容价值 + 亮出剩余时间 + 给出可落地的 Parking Lot 跟进方式 + 明确当前唯一需要拍板的议题。",
      },
    ],
    successCriteria: [
      "打断措辞礼貌自然，肯定讨论价值不让人丢面子",
      "用剩余时间作客观锚点，而非个人权威压制",
      "给出明确的 Parking Lot 与会后小会安排",
      "清晰收敛回本次会议必须达成的核心决策",
    ],
    rubricRef: "workplace-facilitation-v1",
    provenance: "original",
  },
  {
    id: "dependency-sync-project-manager",
    version: "v1",
    surface: "dependency-sync",
    roleLens: "project-manager",
    situation: {
      zh: "你是项目经理，你的项目强依赖兄弟团队（身份认证组）提供一个 OAuth Scope 字段，对方说“本季度没排进 Roadmap”。你要跨团队协商依赖：讲清对公司共同目标的业务影响、提出最小化变更方案降低对方成本（甚至提供我方提交 PR 由对方 Review），并敲定明确答复日期或联合升级路径。",
      en: "Cross-team dependency negotiation — the Auth team says the OAuth scope field you need isn't on their Q4 roadmap. Negotiate constructively: connect to the shared company goal, propose a minimal-effort path (including contributing the PR for their review), and agree a firm commit date or joint escalation.",
    },
    phraseBank: [
      ["We're tied to the same Q4 enterprise goal, and this one scope field is our last external blocker.", "我们服务于同一个 Q4 企业客户目标，这个 scope 字段是我们最后一个外部阻塞。"],
      ["To keep your team's load light, could our engineer draft the PR for your team to review?", "为了尽量不占你们人力，能否由我们工程师起草 PR、你们来做 Review？"],
      ["What's the smallest change on your side that unblocks our integration by next Wednesday?", "你们这边最小改动的方案是什么，能帮我们在下周三前解除阻塞？"],
      ["If capacity still doesn't fit, let's escalate jointly to our directors tomorrow so neither team absorbs hidden risk.", "如果人力实在排不开，我们明天联合向两边总监升级，避免哪边默默背风险。"],
    ],
    collocations: [
      ["cross-team dependency", "跨团队依赖"],
      ["shared roadmap goal", "共同路线图目标"],
      ["contribute a PR", "跨组提交 PR"],
      ["joint escalation", "联合升级"],
    ],
    registerLadders: [
      {
        direct: "You have to prioritize this or our launch fails.",
        softened: "This blocks our Q4 launch — is there any way your team can squeeze it in next week?",
        diplomatic: "I know your Q4 roadmap is packed. Because this OAuth field unblocks three enterprise launches tied to our shared Q4 target, could we reduce the lift on your side — our backend engineer can submit the PR against your guidelines if your lead can review it by Tuesday? If that still collides with higher priorities, let's align with both directors tomorrow.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds with the sister team's PM/Lead: anchor on the shared business goal, offer a low-lift option (contributed PR), and propose a commit date or joint escalation.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "status-update",
        brief: "Write a cross-team dependency request note: shared goal & impact, exact technical ask, low-lift offer (PR contribution), needed-by date, and joint escalation fallback.",
        wordRange: [80, 140],
        structureHints: ["Shared goal & impact", "Exact ask", "Low-lift offer", "Needed-by date & fallback"],
      },
      {
        kind: "clarify-mcq",
        prompt: "When a sister team says your dependency is not on their roadmap, which next step creates the highest chance of unblocking?",
        choices: [
          "Copy their VP on an angry email immediately.",
          "Tie the ask to a shared company goal, offer to shrink their lift (e.g. contribute the PR), and propose a transparent joint escalation if priorities still conflict.",
          "Wait two weeks and ask again right before launch.",
        ],
        answer: 1,
        why: "跨组推动依赖靠共同目标 + 降低对方成本 + 透明联合升级（而非背后打小报告或消极等待）。",
      },
    ],
    successCriteria: [
      "锚定双方共同业务目标，而非只讲己方困难",
      "主动提出降本方案（最小接口或跨组贡献 PR）",
      "明确 needed-by 日期与对里程碑的影响",
      "若产能冲突，提出透明联合升级而非施压指责",
    ],
    rubricRef: "workplace-dependency-sync-v1",
    provenance: "original",
  },

  // ---- Product Manager (+4 -> 13 packs) ----
  {
    id: "stakeholder-pushback-product-manager",
    version: "v1",
    surface: "stakeholder-pushback",
    roleLens: "product-manager",
    situation: {
      zh: "你是产品经理。在季度评审会上，销售 VP 突然要求马上做一个“定制白标主题”以签下一家大客户，并称“就改改 CSS 很简单”。你要稳住立场说 No：先验证商业价值与真实机会成本（挤占已在排期中影响 40 家客户的结算稳定性改造），给出现有配置的替代方案，并约定用数据复评的 revisit 条件。",
      en: "High-stakes stakeholder pushback — the VP of Sales interrupts a quarterly review demanding custom white-label themes to close one enterprise deal, claiming 'it's just CSS.' Push back diplomatically: anchor on opportunity cost across 40 customers, offer an existing workaround, and set an objective revisit threshold.",
    },
    phraseBank: [
      ["I hear how important this deal is — let's look at the opportunity cost side by side.", "我理解这单的重要性——我们把机会成本摆在一起看。"],
      ["Doing custom theming now would displace checkout reliability work affecting forty accounts.", "现在做定制主题会挤掉影响四十家客户的结算稳定性改造。"],
      ["In the short term, our logo + brand-color config covers 80% of what they're asking for.", "短期来看，现有的 Logo 和品牌色配置能覆盖他们 80% 的诉求。"],
      ["If three enterprise prospects cite full white-labeling as a deal-breaker, we'll pull it into Q2 planning.", "如果有三家企业潜客把全量白标列为硬门槛，我们就在 Q2 规划里拉进来。"],
    ],
    collocations: [
      ["opportunity cost", "机会成本"],
      ["deal-breaker", "交易硬门槛"],
      ["revisit threshold", "复评触发阈值"],
      ["roadmap displacement", "路线图挤占"],
    ],
    registerLadders: [
      {
        direct: "No, we don't build one-off features for single sales deals.",
        softened: "Custom themes would take a lot of engineering time away from our main roadmap.",
        diplomatic: "I definitely want to help close this account. The trade-off is that full white-labeling is six weeks of engineering, which would displace the reliability upgrade protecting forty live customers. Can we demo our existing brand-color kit for this deal, and set a revisit trigger for Q2 if three enterprise deals require full theming?",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds to the VP of Sales: validate the deal importance, name the concrete opportunity cost, offer an immediate workaround, and define an objective revisit trigger.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "prd-summary",
        brief: "Write a crisp prioritization decision memo documenting why custom white-labeling is deferred, the opportunity cost, the sales workaround, and the quantitative revisit trigger.",
        wordRange: [85, 145],
        structureHints: ["Decision & context", "Opportunity cost", "Immediate workaround", "Revisit trigger"],
      },
      {
        kind: "conversation",
        title: "高管与销售插话推回 · 3 轮高压演练",
        roles: [
          { key: "sales", label: "销售 VP" },
          { key: "eng", label: "工程总监" },
        ],
        turns: [
          { kind: "counterpart", role: "sales", en: "Come on, this is a half-million-dollar logo. My prospect says it's just changing a few stylesheets — why are we letting process block revenue?", zh: "拜托，这可是五十万美元的大标杆客户。客户说就是改几行样式的事——为什么我们要让流程挡住营收？", intent: "用营收施压并低估工程成本" },
          { kind: "learner", brief: "Reframe without arguing about CSS: quantify the real engineering cost and the revenue at risk from the forty existing accounts, then offer the brand-color workaround.", timeLimitSec: 45, focus: ["用留存营收对冲单笔营收", "不陷入 CSS 争论", "给出即时替代方案"] },
          { kind: "counterpart", role: "eng", en: "To back that up, full theming touches four micro-frontends and accessibility testing — that's six weeks, not two days. What do you want me to keep the team focused on?", zh: "补充一句，全量主题涉及四个微前端和无障碍测试——需要六周不是两天。产品这边要我让团队保哪块？", intent: "工程佐证成本，请产品明确优先级" },
          { kind: "learner", brief: "Confirm reliability work stays P0, commit to joining the prospect call to position the workaround, and lock the 3-deal revisit trigger for Q2.", timeLimitSec: 35, focus: ["确认 P0 不动摇", "主动支持销售见客户", "锁定复评门槛"] },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "When Sales claims a custom feature is 'just CSS' to win a big deal, what is the strongest PM response?",
        choices: [
          "Explain CSS architecture in technical detail to prove Sales wrong.",
          "Show the explicit opportunity cost against existing customer impact, offer a usable workaround, and set a quantitative trigger to revisit.",
          "Promise to sneak it into the sprint if engineering finds spare time.",
        ],
        answer: 1,
        why: "顶级 PM 用商业机会成本、可落地替代方案和客观复评门槛做产品决策，既不与销售争论实现细节，也不做空头承诺。",
      },
    ],
    successCriteria: [
      "认可商业诉求，语气不带防卫或说教感",
      "用具体客户数/工期量化路线图挤占的机会成本",
      "提供当下可用的替代方案支持拿单",
      "给出可量化的 revisit 触发条件",
    ],
    rubricRef: "workplace-stakeholder-pushback-v1",
    provenance: "original",
  },
  {
    id: "release-gate-product-manager",
    version: "v1",
    surface: "release-gate",
    roleLens: "product-manager",
    situation: {
      zh: "你是产品经理，发布前一天发现一个仅影响 3% 旧版 Safari 用户的导出按钮对齐瑕疵（功能可用，无数据丢失）。你要与 QA、工程一起做产品侧 Go/No-Go 判断：基于用户影响面与业务窗口权衡，主张有条件放行并明确写出客户沟通口径、监控指标和周一热修承诺。",
      en: "Product Go/No-Go sign-off — a cosmetic alignment issue affects 3% of traffic on older Safari with zero data loss and full functional completion. Weigh user impact vs launch window with QA and Engineering, argue cleanly for Conditional Go, and commit customer comms, telemetry watch, and a Monday fix.",
    },
    phraseBank: [
      ["From a user-impact lens, checkout still completes with zero data loss.", "从用户影响视角看，结算仍可完整走通且无数据丢失。"],
      ["This touches under 3% of sessions, so delaying launch costs more customer value than shipping with a Monday fix.", "这影响不到 3% 的会话，推迟上线损失的客户价值大于周一热修的代价。"],
      ["I'll align support notes and watch conversion on Safari hourly after launch.", "我会对齐客服口径，并在上线后按小时紧盯 Safari 转化率。"],
      ["If Safari completion drops more than 1%, I'll back an immediate rollback.", "如果 Safari 完成率下跌超过 1%，我支持立即回滚。"],
    ],
    collocations: [
      ["user-impact lens", "用户影响视角"],
      ["launch memo", "上线通告备忘录"],
      ["telemetry watch", "指标监控"],
      ["rollback threshold", "回滚阈值"],
    ],
    registerLadders: [
      {
        direct: "It's tiny, nobody uses old Safari anyway. Ship it.",
        softened: "It only affects 3% of users and doesn't break checkout, so I think we should launch.",
        diplomatic: "I appreciate QA catching this before launch. Because core checkout succeeds with zero data loss and the layout shift is limited to 3% of sessions on older Safari, I recommend a Conditional Go: we ship tomorrow, monitor Safari completion hourly with a 1% drop rollback trigger, and land the polish fix Monday morning.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds at Go/No-Go: thank QA for the evidence, weigh user impact quantitatively, propose Conditional Go with an explicit metric rollback trigger, and commit customer/support readiness.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "release-signoff",
        brief: "Write a Product release sign-off & launch readiness note: user impact assessment, Conditional Go rationale, post-launch metric guardrails, rollback trigger, and support note.",
        wordRange: [85, 145],
        structureHints: ["User impact & blast radius", "Conditional Go rationale", "Metric guardrails & rollback trigger", "Support & Monday fix plan"],
      },
      {
        kind: "clarify-mcq",
        prompt: "What makes a Product Manager's argument for Conditional Go credible to QA and Engineering?",
        choices: [
          "Minimizing the bug as 'cosmetic' and dismissing QA's concern.",
          "Validating QA's finding, quantifying user impact, defining a hard metric rollback threshold, and committing a dated follow-up fix.",
          "Saying Marketing already booked the blog post so we have no choice.",
        ],
        answer: 1,
        why: "产品侧签核赢得工程与测试信任的关键在于尊重质量证据、给出量化回滚红线并亲自承担上线后监控与客户沟通责任。",
      },
    ],
    successCriteria: [
      "肯定 QA 发现并基于事实量化用户影响面",
      "清晰区分功能完好与视觉瑕疵，不轻视风险",
      "给出可量化的指标监控与自动回滚红线",
      "明确客服口径与周一热修闭环",
    ],
    rubricRef: "workplace-release-gate-v1",
    provenance: "original",
  },
  {
    id: "customer-discovery-product-manager",
    version: "v1",
    surface: "customer-discovery",
    roleLens: "product-manager",
    situation: {
      zh: "你是产品经理，正在和一位北美企业客户做 20 分钟英文用户发现访谈（Customer Discovery）。客户刚说“你们要是能加个一键导出 PDF 就太好了”。你要避免直接顺着问“那你愿意付费吗”这类引导问题，而是用非引导的开放式追问挖出背后的真实工作流、上次发生的痛苦场景和现有土办法。",
      en: "Running a 20-minute English customer discovery call. The customer just asked for 'one-click PDF export.' Avoid leading questions or pitching; probe with open, past-behavior questions to uncover their actual workflow, the last time it hurt, and what workaround they currently use.",
    },
    phraseBank: [
      ["Walk me through the last time you had to pull that report — what happened step by step?", "能带我还原一下你上次拉这份报表的过程吗——一步步发生了什么？"],
      ["What did you end up doing once the export didn't give you what you needed?", "导出没满足需求时，你最后是怎么解决的？"],
      ["Who else sees that file after you send it, and what decision do they make from it?", "你发出去之后还有谁会看这份文件，他们据此做什么决定？"],
      ["Just to make sure I'm not putting words in your mouth — what was the hardest part of that?", "为了确保我没有替你下结论——整件事里最费劲的是哪一步？"],
    ],
    collocations: [
      ["non-leading probe", "非引导式追问"],
      ["past-behavior question", "过往真实行为提问"],
      ["current workaround", "现有替代土办法"],
      ["underlying workflow", "底层真实工作流"],
    ],
    registerLadders: [
      {
        direct: "Would you use one-click PDF export if we built it?",
        softened: "Why do you need PDF export — is CSV not working well for your team?",
        diplomatic: "That's super helpful context — before we jump to PDF formatting, could you walk me through the last time you had to share these numbers? Who was in the room, what workaround did you use, and where did the friction actually show up?",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~40 seconds during a discovery call: acknowledge the PDF request without promising it, ask two open past-behavior questions to uncover the workflow and workaround, and avoid any leading phrasing.",
        timeLimitSec: 40,
      },
      {
        kind: "written-artifact",
        genre: "prd-summary",
        brief: "Write a customer discovery synthesis note: verbatim user workflow observation, current workaround & time cost, validated root problem (distinct from the requested feature), and open hypothesis to test next.",
        wordRange: [85, 145],
        structureHints: ["Observed workflow (past behavior)", "Workaround & cost", "Root problem vs feature ask", "Next validation step"],
      },
      {
        kind: "conversation",
        title: "英文客户发现访谈 · 非引导追问演练",
        roles: [
          { key: "customer", label: "企业客户运营负责人" },
          { key: "designer", label: "产品设计师" },
        ],
        turns: [
          { kind: "counterpart", role: "customer", en: "Honestly, if you guys just add a one-click PDF button on the dashboard, my Monday mornings would be so much easier. Can you put that on your roadmap?", zh: "说实话，你们只要在看板上加个一键导出 PDF 的按钮，我周一早上就能轻松太多了。能排进你们路线图吗？", intent: "直接提解决方案诉求并试探承诺" },
          { kind: "learner", brief: "Acknowledge warmly without committing to the roadmap, and ask them to walk you through last Monday's exact workflow and who consumes the report.", timeLimitSec: 40, focus: ["不直接承诺排期", "追问上周一真实行为", "询问下游受众与用途"] },
          { kind: "counterpart", role: "customer", en: "Well, I screenshot three charts into slides every Monday because my CFO only wants to see regional churn trends — CSV has too many raw rows for her.", zh: "其实我每周一都在把三张图截图贴到 PPT 里，因为我们 CFO 只想看各区流失趋势——CSV 原始行太多她不看。", intent: "暴露真实底层需求（高管摘要视图而非 PDF 本身）" },
          { kind: "counterpart", role: "designer", en: "Quick follow-up from the design side — before we jump ahead, should we ask how often those numbers change after she pastes them into slides, or summarize what we heard first?", zh: "设计这边插一句——在往下跳之前，我们是先问问这些数字贴进 PPT 后多久变一次，还是先中性复述确认一下？", intent: "设计师协作成员提醒避免跳跃到方案" },
          { kind: "learner", brief: "Reflect back what you heard neutrally to the customer, then probe how long the Monday prep takes and what breaks when numbers change, without pitching a solution yet.", timeLimitSec: 35, focus: ["中性复述验证理解", "深挖耗时与变化痛点", "忍住不推销方案"] },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "Which customer-discovery question yields the most reliable product evidence?",
        choices: [
          "Would you pay extra if we launched a PDF export feature?",
          "Walk me through the last time you prepared that Monday report — what tools did you open and where did you get stuck?",
          "Don't you think an automated PDF summary would save you hours?",
        ],
        answer: 1,
        why: "依据 Mom Test 原则，问过去已发生的具体行为和土办法能得到真实证据，而假设性未来承诺和引导式提问几乎必得客套假阳性。",
      },
    ],
    successCriteria: [
      "礼貌承接功能诉求，但绝不当场承诺排期",
      "使用开放式、过去真实行为提问（非引导、非假设）",
      "挖出底层工作流、下游受众与现有土办法代价",
      "中性复述确认理解，不急于推销自家方案",
    ],
    rubricRef: "workplace-customer-discovery-v1",
    provenance: "original",
  },
  {
    id: "metric-storytelling-product-manager",
    version: "v1",
    surface: "metric-storytelling",
    roleLens: "product-manager",
    situation: {
      zh: "你是产品经理，在周度业务复盘会上用英语汇报一次新版结算页 A/B 实验结果：转化率提升 +2.4%（p < 0.01，样本量 4.2 万），但客单价轻微下降 -0.6%（未达统计显著），同时移动端跳出率下降 1.8%。你要讲清“结论 → 关键数字与统计置信度 → 护栏指标核对 → 为什么决定全量发布及后续观察点”。",
      en: "Presenting an A/B experiment readout at weekly business review: checkout conversion lifted +2.4% (p < 0.01, N = 42k), AOV shifted -0.6% (not statistically significant), and mobile bounce dropped 1.8%. Tell a crisp data story: headline decision, primary metric + confidence, guardrail check, and ship/monitor plan.",
    },
    phraseBank: [
      ["The headline call is to ship the new checkout to 100% starting Monday.", "核心结论是从周一开始将新版结算页全量推至 100%。"],
      ["Primary conversion lifted 2.4 percentage points across 42,000 sessions with high statistical confidence.", "在 4.2 万样本下，核心转化率提升了 2.4 个百分点且具有高统计显著性。"],
      ["On guardrails, AOV dipped 0.6%, which is within noise and not statistically significant.", "护栏指标方面，客单价小幅波动 -0.6%，处于噪声区间内、无统计显著性。"],
      ["We'll keep a 5% holdout for two weeks to verify retention doesn't regress.", "我们会保留 5% 的长期对照组观察两周，确认留存无回退。"],
    ],
    collocations: [
      ["statistically significant", "具有统计显著性"],
      ["guardrail metric", "护栏指标"],
      ["percentage points", "百分点"],
      ["long-term holdout", "长期对照组"],
    ],
    registerLadders: [
      {
        direct: "Conversion went up 2.4% so we won. Let's roll out.",
        softened: "The test shows a 2.4% conversion lift with a small AOV dip, so I think we should ship.",
        diplomatic: "We're recommending a full rollout of the streamlined checkout on Monday. Across 42,000 sessions, conversion rose 2.4 percentage points (p < 0.01) and mobile bounce fell 1.8 points. Average order value moved -0.6%, which isn't statistically significant, so we'll hold a 5% control group for two weeks to watch net revenue per user.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds at business review: lead with the ship recommendation, state primary lift + sample size, address the AOV guardrail honestly, and name the post-launch holdout check.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "prd-summary",
        brief: "Write a 1-paragraph experiment readout summary: rollout call, primary metric & sample size, guardrail metrics (distinguishing signal vs noise), and holdout monitoring plan.",
        wordRange: [80, 140],
        structureHints: ["Rollout decision", "Primary metric + N + confidence", "Guardrail signal vs noise", "Holdout plan"],
      },
      {
        kind: "clarify-mcq",
        prompt: "How should you present a -0.6% guardrail movement that is NOT statistically significant?",
        choices: [
          "Leave it off the slide so leadership doesn't get distracted.",
          "Report it transparently, explain it falls within noise (not statistically significant), and commit a holdout check to monitor net revenue.",
          "Claim AOV dropped because of seasonality with no evidence.",
        ],
        answer: 1,
        why: "诚实的数据叙事绝不隐藏护栏波动，而是清晰区分统计信号与噪声，并给出留存/净收入的后续观察护栏。",
      },
    ],
    successCriteria: [
      "结论先行，明确全量/回滚/续测建议",
      "准确口述主指标变化、单位（百分点/百分比）与样本量",
      "诚实交代护栏指标波动并区分统计显著与噪声",
      "说明全量后的 holdout 或指标监控闭环",
    ],
    rubricRef: "workplace-metric-storytelling-v1",
    provenance: "original",
  },

  // ---- QA (+2 -> 14 packs, adding Works-on-my-machine + Release Go/No-Go signoff) ----
  {
    id: "escalation-qa",
    version: "v1",
    surface: "escalation",
    roleLens: "qa",
    situation: {
      zh: "你是测试工程。你报了一个支付回调偶发重复扣款的 bug（在 staging 压测下 3/10 次复现），但后端开发回复“我本地跑 20 次都没问题，应该不是代码问题”。你要冷静、对事不对人地展开证据博弈：亮出环境差异（并发数、网络延迟注入、日志 trace ID）、提议 15 分钟结对抓包复现，并在无解前明确升级至工程 Lead 协调排查。",
      en: "'Works on my machine' pushback — you logged a duplicate-charge race bug (3/10 repro under staging load), and backend replied 'works fine locally.' Hold ground without friction: present environment deltas (concurrency, latency injection, trace IDs), propose a 15-minute pairing repro, and clarify the escalation path if unresolved today.",
    },
    phraseBank: [
      ["Totally fair that it passes locally — the difference is concurrency and latency on staging.", "本地能过完全合理——差异在于 staging 的并发度和延迟注入。"],
      ["I'm seeing a 3-in-10 repro rate under 50 concurrent webhooks; here are three trace IDs.", "在 50 并发回调下复现率是 3/10，这里有三条对应的 trace ID。"],
      ["Could we pair for 15 minutes on staging so we're looking at the exact same logs?", "我们能在 staging 上结对看 15 分钟吗，这样两边看的是同一份日志？"],
      ["Because duplicate charges are sev-1, I'll need to flag this to the eng lead by 4 p.m. if we haven't isolated it.", "因为重复扣款属于 sev-1，如果下午四点前没定位出来，我需要升级给工程 Lead 协同排查。"],
    ],
    collocations: [
      ["reproduction rate", "复现率"],
      ["environment delta", "环境差异"],
      ["trace ID", "链路追踪 ID"],
      ["pairing repro", "结对复现"],
    ],
    registerLadders: [
      {
        direct: "It doesn't matter that it works on your laptop. It's broken on staging.",
        softened: "It passes locally, but I can reproduce it 3 out of 10 times on staging with logs attached.",
        diplomatic: "Makes sense that single-threaded local runs stay green — I only trigger the duplicate charge under 50 concurrent webhooks with network jitter on staging (3/10 repro, trace IDs attached). Could we pair for 15 minutes at 2 p.m. to step through the idempotency key logs? Since duplicate billing blocks release, I'll loop in the eng lead at 4 p.m. if we're still stuck.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds to the backend engineer: validate why local passes, contrast the staging concurrency/evidence (3/10 + trace IDs), propose a 15-minute pairing session, and state the 4 p.m. escalation boundary.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "ticket",
        brief: "Update the bug ticket after a 'works on my machine' comment: environment delta table, 3/10 repro conditions, trace IDs, severity rationale, and pairing/escalation next step.",
        wordRange: [85, 145],
        structureHints: ["Local vs staging delta", "Repro rate & load steps", "Attached trace IDs", "Pairing & escalation cutoff"],
      },
      {
        kind: "conversation",
        title: "“本地没问题”证据博弈 · QA 攻防演练",
        roles: [
          { key: "backend", label: "后端工程师" },
          { key: "lead", label: "工程 Lead" },
        ],
        turns: [
          { kind: "counterpart", role: "backend", en: "I ran the webhook test twenty times locally and got zero duplicates. Honestly, staging has been flaky all week — can we close this as an environment issue?", zh: "我本地把回调测试跑了二十遍，一次重复都没出现。说实话 staging 这周一直不稳——咱们能按环境问题关掉这个单吗？", intent: "试图按环境抖动关闭缺陷" },
          { kind: "learner", brief: "Decline closing without blame: contrast single-thread local vs 50-concurrency staging, cite the 3/10 rate and trace IDs showing two DB writes for one idempotency key, and propose a 15-minute pairing check.", timeLimitSec: 45, focus: ["对比环境差异不指责", "给出 3/10 与双写 trace 证据", "提议 15 分钟结对"] },
          { kind: "counterpart", role: "lead", en: "Two DB writes on one idempotency key is definitely not staging flake. QA, does this block Thursday's release and what proof do you need to re-verify once patched?", zh: "同一个幂等键出现两次写库绝不是环境抖动。QA，这阻塞周四发布吗？修完之后你需要什么验证才给过？", intent: "Lead 介入确认阻塞级别与回归验收标准" },
          { kind: "learner", brief: "Confirm sev-1 release blocker because of customer billing impact, and specify the concrete exit check (0 duplicates across 100 concurrent runs on staging).", timeLimitSec: 35, focus: ["确认 sev-1 阻塞理由", "给出可量化回归准出标准"] },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "How should QA respond when a developer says 'works on my machine, probably staging flake'?",
        choices: [
          "Close the ticket to keep collaboration smooth.",
          "Contrast the exact environment/load delta, attach concrete trace IDs & repro rate, propose quick pairing, and keep the ticket open on evidence.",
          "Escalate straight to the VP claiming the developer refuses to fix bugs.",
        ],
        answer: 1,
        why: "高质量 QA 靠环境差异证据、复现率和 trace 日志说话，对事不对人地守住质量事实。",
      },
    ],
    successCriteria: [
      "不指责个人，先认可本地通过的客观条件差异",
      "用量化复现率、并发条件与 trace ID 支撑缺陷真实性",
      "提出建设性的 15 分钟结对排查动作",
      "明确质量红线与升级时间点",
    ],
    rubricRef: "workplace-escalation-v1",
    provenance: "original",
  },
  {
    id: "release-gate-qa",
    version: "v1",
    surface: "release-gate",
    roleLens: "qa",
    situation: {
      zh: "你是测试负责人，上线前夜 PM 问“能不能带着这个未完全定位的支付超时 bug 先上线，周一再热修？”。你要顶住排期压力守住发布门禁：不情绪化对抗，而是把证据拆成三项——影响面（约 12% 跨境卡支付失败）、用户可见后果（无清晰报错导致重复点击）、以及缺乏 feature flag 隔离与快速回滚验证——据此给出 No-Go 或带硬条件的 Conditional Go 方案。",
      en: "Holding the release gate under schedule pressure — the night before launch, PM asks 'can we ship with this intermittent payment timeout and hotfix Monday?' Stand firm constructively using evidence: 12% cross-border card failure rate, silent retry risk, and unverified rollback — propose No-Go or a flag-gated Conditional Go.",
    },
    phraseBank: [
      ["I want us to hit tomorrow's launch too — here's the exact risk we'd be accepting if we ship as-is.", "我也想赶上明天上线——这是按现状发布我们必须承担的确切风险。"],
      ["This isn't cosmetic: 12% of cross-border test cards time out without an error state.", "这不是外观瑕疵：12% 的跨境测试卡会超时且没有任何错误提示。"],
      ["I can't sign off on a full Go, but I can support a Conditional Go if we gate cross-border cards behind a feature flag.", "全量放行我无法签核，但如果用 feature flag 隔离跨境卡，我可以支持有条件放行。"],
      ["My sign-off condition is verified flag rollback in staging plus zero sev-1 failures on domestic cards.", "我的签核条件是在 staging 验证过开关回滚，且国内卡零 sev-1 失败。"],
    ],
    collocations: [
      ["release sign-off", "发布签核"],
      ["feature-flag isolation", "特性开关隔离"],
      ["blast radius", "影响范围"],
      ["exit criteria", "准出标准"],
    ],
    registerLadders: [
      {
        direct: "No-Go. I refuse to sign off on broken payments.",
        softened: "12% of cross-border cards fail without an error message, so I think we should hold the release.",
        diplomatic: "I know tomorrow's launch date matters to the whole team. Looking at the evidence, 12% of cross-border cards time out silently, and we haven't verified rollback yet — so I can't sign off on a full Go. If engineering puts cross-border behind a kill-switch flag and we verify domestic cards stay 100% green tonight, I can sign off on a Conditional Go.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds at the Go/No-Go meeting: resist 'ship and hotfix Monday' calmly using blast radius & silent-failure evidence, state why full Go fails exit criteria, and offer a flag-gated Conditional Go path.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "release-signoff",
        brief: "Write QA's formal Release Sign-off Report: Go/Conditional Go/No-Go verdict, tested vs untested scope, open sev-1/sev-2 risk register with blast radius, and explicit sign-off conditions.",
        wordRange: [95, 160],
        structureHints: ["Sign-off verdict", "Tested vs untested scope", "Open risk & blast radius", "Explicit conditions & rollback verification"],
      },
      {
        kind: "conversation",
        title: "发布守门 Go/No-Go 压力博弈 · QA 演练",
        roles: [
          { key: "pm", label: "产品经理" },
          { key: "devops", label: "DevOps 工程师" },
        ],
        turns: [
          { kind: "counterpart", role: "pm", en: "Marketing already scheduled the launch announcement for 9 a.m. Can't we just ship tonight, watch the dashboards, and hotfix the cross-border timeout on Monday?", zh: "市场部已经把明早九点的发布公告排好了。今晚不能先上线盯着监控，周一再热修那个跨境超时吗？", intent: "用外部发布窗口施压要求放行" },
          { kind: "learner", brief: "Hold the gate calmly: cite the 12% silent timeout rate and risk of double-charging, refuse blind full Go, and propose gating cross-border behind a feature flag so domestic can still launch.", timeLimitSec: 45, focus: ["用 12% 静默超时事实回应", "拒绝盲目全量放行", "给出开关隔离的折中方案"] },
          { kind: "counterpart", role: "devops", en: "We can flip the cross-border flag off in two minutes, and we have a clean rollback snapshot for domestic. If we run that drill in staging right now, what else do you need to sign off?", zh: "跨境开关我们两分钟就能关掉，国内卡也有干净的回滚快照。如果我们现在就在 staging 演练一遍，你签核还需要确认什么？", intent: "运维提供技术保障，询问明确签核条件" },
          { kind: "learner", brief: "State the exact verifiable sign-off checklist (flag verified off in staging, 100% pass on domestic smoke suite, written Conditional Go with Monday fix owner).", timeLimitSec: 35, focus: ["可验证的签核清单", "明确书面条件与责任人"] },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "Under schedule pressure to 'ship now and hotfix Monday,' what turns QA from a 'blocker' into a trusted release partner?",
        choices: [
          "Saying 'No' without explaining risk or alternatives.",
          "Quantifying the exact user/financial blast radius, holding exit criteria honestly, and proposing a scoped risk-isolated Conditional Go path (e.g., feature flag).",
          "Approving the release verbally while writing a secret email blaming PM.",
        ],
        answer: 1,
        why: "顶级 QA 守门人既绝不拿核心资金/数据红线妥协，又能给出特性开关隔离等工程可落地的有条件放行路径。",
      },
    ],
    successCriteria: [
      "用量化失败率与静默失败后果支撑守门立场",
      "顶住排期压力但不情绪对抗",
      "提出带硬条件的隔离放行替代路径（如 feature flag）",
      "明确签核所需的具体验证项与书面留痕",
    ],
    rubricRef: "workplace-release-gate-v1",
    provenance: "original",
  },

  // ---- Dev Roles (+2 each -> 15 packs for FE / BE / FS / DevOps) ----
  {
    id: "stakeholder-pushback-frontend",
    version: "v1",
    surface: "stakeholder-pushback",
    roleLens: "frontend",
    situation: {
      zh: "你是前端工程师。在 PR Review 里，一位 Senior 工程师要求你把刚写好的结算表单全量重构为另一套状态库，理由是“以后可能更整洁”，但这会推迟上线两天且当前实现已覆盖全部单测。你要不带防卫心地礼貌推回：肯定对方关注可维护性的意图，用量化风险与上线窗口说明为何本 PR 保持最小变更，并提议建 follow-up issue 在发布后评估。",
      en: "Non-defensive PR pushback — a Senior engineer asks you to rewrite your working checkout form onto a new state library for 'future cleanliness,' adding two days right before freeze. Push back constructively: appreciate the maintainability goal, explain why keeping this PR scoped protects release stability, and offer a tracked follow-up.",
    },
    phraseBank: [
      ["Good point on long-term maintainability — I want to keep this clean too.", "关于长期可维护性提得很好——我也希望代码干净。"],
      ["Swapping state libraries right before freeze expands our regression surface by two days.", "在冻结前换状态库会把回归面扩大两天。"],
      ["Could we keep this PR scoped to the feature fix and track the refactor in a dedicated follow-up issue?", "能否让这个 PR 聚焦在功能本身，把重构记成一个独立的后续 issue？"],
      ["Are there any concrete bugs or blockers in the current implementation before we merge?", "在合并前，当前实现里还有具体的 bug 或阻塞点吗？"],
    ],
    collocations: [
      ["regression surface", "回归风险面"],
      ["scoped PR", "范围收敛的 PR"],
      ["follow-up refactor", "后续重构单"],
      ["non-blocking suggestion", "非阻塞建议"],
    ],
    registerLadders: [
      {
        direct: "That's out of scope. I'm not rewriting the whole form before launch.",
        softened: "Rewriting the state layer would delay us by two days, so I'd prefer to do it later.",
        diplomatic: "I appreciate the push for cleaner state management. Since we freeze tomorrow and this form already passes all 24 unit and a11y tests, swapping libraries now adds two days of regression risk. Could we merge this scoped PR if there are no functional blockers, and I'll open a follow-up ticket to evaluate the migration next sprint?",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~40 seconds responding to a Senior engineer's refactor request: validate the maintainability intent, explain the pre-freeze regression risk, ask if any functional blocker exists, and propose a tracked follow-up.",
        timeLimitSec: 40,
      },
      {
        kind: "written-artifact",
        genre: "review-comment",
        brief: "Write a calm, non-defensive GitHub PR comment replying to the broad refactor request: acknowledge intent, cite test coverage & freeze risk, ask for any blocking issues, and link a follow-up refactor plan.",
        wordRange: [75, 135],
        structureHints: ["Acknowledge intent", "Scope & regression risk", "Check for true blockers", "Follow-up ticket commitment"],
      },
      {
        kind: "clarify-mcq",
        prompt: "When pushing back on a Senior engineer's broad refactor comment right before code freeze, what keeps the thread constructive?",
        choices: [
          "Ignore the comment and ask another reviewer to approve.",
          "Acknowledge the maintainability value, distinguish functional blockers from future refactors, cite the freeze regression cost, and log a tracked follow-up.",
          "Immediately rewrite everything overnight without telling the PM.",
        ],
        answer: 1,
        why: "成熟的工程沟通区分“当前阻塞缺陷”与“后续架构优化”，用发布回归风险和可追踪的 follow-up 化解分歧。",
      },
    ],
    successCriteria: [
      "肯定对方对长期可维护性的关注，无防卫情绪",
      "用测试覆盖与冻结前回归风险支撑保持 PR 收敛",
      "明确确认当前实现是否有真实阻塞缺陷",
      "主动提出可追踪的后续重构 issue",
    ],
    rubricRef: "workplace-stakeholder-pushback-v1",
    provenance: "original",
  },
  {
    id: "customer-discovery-frontend",
    version: "v1",
    surface: "customer-discovery",
    roleLens: "frontend",
    situation: {
      zh: "你是前端工程师，在跨职能产品复盘上用 60 秒讲清前端性能实测与用户卡顿观察（Walkthrough）：优化后首屏 LCP 从 3.8 秒降到 1.6 秒、JS 包体积缩减 34%，并解释低端安卓机上仍剩的 220ms 交互延迟（INP）以及下一阶段分片水合方案。重点是让非技术干系人听懂数字背后的用户体感。",
      en: "60-second metrics & UX walkthrough at a cross-functional review — present your real frontend performance gains (LCP down from 3.8s to 1.6s, bundle cut 34%) and transparently explain the remaining 220ms INP lag on low-end Android plus next sprint's mitigation, in plain user-impact terms.",
    },
    phraseBank: [
      ["In plain terms, pages now become usable in 1.6 seconds instead of 3.8 seconds.", "用直白的话说，页面现在 1.6 秒就能用，而以前要等 3.8 秒。"],
      ["We cut the JavaScript bundle by 34%, which directly lifted mobile completion.", "我们把 JS 包体积缩减了 34%，直接带动了移动端完成率。"],
      ["The remaining gap is a 220-millisecond tap delay on low-end Android devices.", "剩下的缺口是低端安卓机上 220 毫秒的点击延迟。"],
      ["Next sprint we'll defer non-critical widgets so checkout taps respond under 100ms.", "下迭代我们会延迟加载非核心组件，让结算点击响应压到 100 毫秒以内。"],
    ],
    collocations: [
      ["bundle size reduction", "包体积缩减"],
      ["perceived load time", "体感加载时长"],
      ["interaction latency", "交互延迟"],
      ["low-end devices", "低端机型"],
    ],
    registerLadders: [
      {
        direct: "LCP is 1.6s, bundle dropped 34%, INP is still 220ms.",
        softened: "We improved LCP from 3.8s to 1.6s by cutting bundle size 34%, though low-end Android still lags.",
        diplomatic: "Quick walkthrough of the user-facing impact: by trimming our JS bundle 34%, checkout now loads in 1.6 seconds instead of 3.8. The one gap left is a 220ms tap lag on budget Android phones — next sprint we'll lazy-load secondary widgets to bring that under 100ms.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~50 seconds for mixed PM/Eng audience: translate LCP (3.8s→1.6s) and bundle (-34%) into user impact, state the remaining 220ms Android INP gap honestly, and explain next sprint's fix without jargon.",
        timeLimitSec: 50,
      },
      {
        kind: "written-artifact",
        genre: "prd-summary",
        brief: "Write a cross-functional performance readout: before/after numbers translated into user experience, remaining low-end device gap, and next-step mitigation target.",
        wordRange: [75, 130],
        structureHints: ["User-impact headline", "Before/after metrics", "Remaining gap honestly stated", "Next target"],
      },
      {
        kind: "clarify-mcq",
        prompt: "When walking non-engineering stakeholders through frontend metrics, what makes numbers land best?",
        choices: [
          "Reading raw profiler flame-graph numbers without context.",
          "Pairing each metric with its before/after delta and what a real user actually feels on screen.",
          "Only showing the green metrics and omitting the Android lag.",
        ],
        answer: 1,
        why: "跨职能汇报的核心是把技术指标翻译成用户体感（如等待 3.8s → 1.6s），同时诚实暴露残余短板和下一步目标。",
      },
    ],
    successCriteria: [
      "准确口述前后对比数字与单位（秒、百分比、毫秒）",
      "把技术指标翻译为非技术听众易懂的用户体感",
      "诚实交代低端机型残余延迟缺口，不报喜不报忧",
      "给出清晰的下一阶段量化优化目标",
    ],
    rubricRef: "workplace-customer-discovery-v1",
    provenance: "original",
  },
  {
    id: "escalation-backend",
    version: "v1",
    surface: "escalation",
    roleLens: "backend",
    situation: {
      zh: "你是后端工程师。你发现核心订单服务在峰值压测下数据库 CPU 飙到 92%、P99 延迟从 120ms 跳到 1.4s，按当前增长趋势下周大促会触发雪崩。你要向工程经理和产品提前升级容量风险：用清晰数字呈现风险、给出短期止血（读库扩容 + 缓存兜底）与长期根治（索引与分片）两步方案，并请求今天就审批扩容预算。",
      en: "Backend capacity escalation — peak load tests pushed DB CPU to 92% and P99 latency from 120ms to 1.4s, risking an outage during next week's campaign. Escalate with exact numbers, separate short-term mitigation (read replica + cache) from long-term indexing work, and ask for budget sign-off today.",
    },
    phraseBank: [
      ["Under 2x peak load, P99 latency jumps from 120 milliseconds to 1.4 seconds.", "在两倍峰值压测下，P99 延迟从 120 毫秒跳到了 1.4 秒。"],
      ["At 92% DB CPU, we have almost zero headroom for next week's campaign.", "数据库 CPU 到 92% 时，下周大促几乎没有余量。"],
      ["Short-term we can add a read replica today to buy 3x headroom; long-term we'll fix the query plan.", "短期我们今天加一个只读副本换取 3 倍余量；长期我们优化查询计划。"],
      ["I need sign-off on the replica cost by 5 p.m. so we can soak-test tomorrow.", "我需要今天下午五点前批复副本预算，明天就能做稳定性烤机测试。"],
    ],
    collocations: [
      ["P99 latency", "P99 尾延迟"],
      ["capacity headroom", "容量余量"],
      ["read replica", "只读副本"],
      ["soak test", "长稳压测"],
    ],
    registerLadders: [
      {
        direct: "The DB will crash next week unless you buy bigger servers today.",
        softened: "Load tests show DB CPU at 92% and P99 at 1.4s, so we should add a read replica before the campaign.",
        diplomatic: "Flagging a capacity bottleneck ahead of next week's campaign: at 2x expected traffic, DB CPU hits 92% and P99 jumps from 120ms to 1.4s. Adding one read replica today buys us 3x headroom in time for tomorrow's soak test while we finish the query-plan fix next sprint. Could you approve the replica spend by 5 p.m.?",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds: state the exact load-test numbers (92% CPU, 120ms→1.4s P99), explain campaign impact, separate short-term mitigation from long-term fix, and request approval by 5 p.m.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "status-update",
        brief: "Write a capacity escalation note: measured bottlenecks with units, blast radius during the campaign, short-term vs long-term plan, and cost approval ask with deadline.",
        wordRange: [80, 140],
        structureHints: ["Measured metrics", "Campaign impact", "Short-term vs long-term fix", "Approval ask & deadline"],
      },
      {
        kind: "clarify-mcq",
        prompt: "What makes a backend capacity escalation actionable for engineering leadership?",
        choices: [
          "Saying 'the database feels slow lately' without load-test numbers.",
          "Citing exact P99/CPU thresholds, linking them to next week's traffic event, separating immediate headroom from root fix, and naming a clear approval cutoff.",
          "Waiting until alerts fire during the campaign to ask for replicas.",
        ],
        answer: 1,
        why: "有效的容量升级 = 精确压测指标 + 业务事件后果 + 短期止血/长期根治拆解 + 带截止时间的审批请求。",
      },
    ],
    successCriteria: [
      "精准口述容量与延迟数字及单位（92%、120ms→1.4s、2x）",
      "清晰关联到下周大促的业务风险后果",
      "区分短期止血扩容与长期查询根治两步方案",
      "明确预算审批人、截止时间与明日验证计划",
    ],
    rubricRef: "workplace-escalation-v1",
    provenance: "original",
  },
  {
    id: "stakeholder-pushback-backend",
    version: "v1",
    surface: "stakeholder-pushback",
    roleLens: "backend",
    situation: {
      zh: "你是后端工程师。Staff 工程师在架构评审上提议把导出任务从现有的队列直接改造成全新的事件总线方案，认为更通用。但你的测算显示迁移要增加 3 周工期并引入新的分布式一致性风险。你要礼貌而有据地对资深提案表达异议：肯定其长期通用性，量化当前吞吐量下现有队列已满足 5 倍增长，提议先保留简单方案并设定明确的演进阈值。",
      en: "Disagreeing diplomatically with a Staff engineer — they propose replacing your existing queue with a brand-new event bus for 'future generality,' adding three weeks and consistency overhead. Push back on evidence: validate the long-term vision, show current queue handles 5x projected load, and propose a concrete scale threshold to revisit.",
    },
    phraseBank: [
      ["I see why an event bus pays off once we have five downstream consumers.", "我理解等以后有五个下游消费方时，事件总线很有收益。"],
      ["At today's volume — 400 exports per hour — our existing queue still has 5x headroom.", "按目前每小时 400 次导出的体量，现有队列还有 5 倍余量。"],
      ["Introducing a new broker now adds three weeks plus duplicate-delivery complexity we don't need yet.", "现在引入新消息总线会多花三周，还会带来眼下用不上的重复投递复杂度。"],
      ["Could we keep the queue behind a thin interface and trigger the migration if we pass 2,000 jobs/hour?", "我们能否先在薄抽象层后保留队列，等超过每小时 2000 任务再触发迁移？"],
    ],
    collocations: [
      ["thin abstraction layer", "薄抽象层"],
      ["operational complexity", "运维复杂度"],
      ["migration trigger", "架构演进触发阈值"],
      ["projected load", "预期负载"],
    ],
    registerLadders: [
      {
        direct: "That's over-engineered. A new event bus is a waste of three weeks.",
        softened: "An event bus feels heavy for 400 jobs an hour; can we stick with the current queue?",
        diplomatic: "I like how an event bus decouples multiple consumers long term. Looking at our numbers — 400 jobs/hour with only one consumer — the existing queue gives us 5x headroom without three weeks of migration and delivery-ordering complexity. What if we hide the queue behind a thin publisher interface and trigger the event-bus move once we cross 2,000 jobs/hour or add a third consumer?",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds disagreeing with a Staff proposal: acknowledge when the event bus makes sense, cite exact throughput headroom (400 vs 2,000 jobs/hr), name the 3-week complexity cost, and propose a thin interface + scale trigger.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "review-comment",
        brief: "Write an RFC/PR architecture comment pushing back on the premature event-bus migration: validate long-term merits, compare load vs cost, and propose the thin interface + quantitative trigger.",
        wordRange: [85, 145],
        structureHints: ["Validate long-term merit", "Current load & headroom", "Migration/complexity cost", "Thin interface + scale trigger"],
      },
      {
        kind: "clarify-mcq",
        prompt: "What makes architectural disagreement with a Staff engineer persuasive rather than dismissive?",
        choices: [
          "Labeling the proposal 'over-engineered' in public.",
          "Naming the exact conditions where their design wins, contrasting them with today's measured numbers, and proposing a reversible path with a quantitative trigger.",
          "Agreeing in the meeting and quietly ignoring it in code.",
        ],
        answer: 1,
        why: "高情商技术异议 = 承认对方方案在什么规模下成立 + 拿今天实测数据做对比 + 留出可逆接口与客观演进阈值。",
      },
    ],
    successCriteria: [
      "先肯定资深提案在更大规模下的合理性，对事不对人",
      "用量化吞吐量与余量（400/h、5x）支撑务实方案",
      "清晰点出工期与运维复杂度代价",
      "提出可逆抽象接口与量化的演进触发条件",
    ],
    rubricRef: "workplace-stakeholder-pushback-v1",
    provenance: "original",
  },
  {
    id: "stakeholder-pushback-fullstack",
    version: "v1",
    surface: "stakeholder-pushback",
    roleLens: "fullstack",
    situation: {
      zh: "你是全栈工程师，负责端到端导出纵切。业务方希望把原本异步邮件通知改成“页面实时进度条 + 取消重试”，你测算需要额外打通 WebSocket 和状态持久化，会多花 5 天。你要用 60 秒讲清跨层改动成本与指标权衡，提议先发 3 秒轮询 MVP 保住本周演示，并扛住产品和后端的现场追问。",
      en: "Cross-layer scope negotiation — stakeholders ask to swap async email alerts for a live progress bar with cancel/retry. Walk through the end-to-end cost (WebSocket + state persistence = 5 extra days), propose a 3-second polling MVP to keep this week's demo intact, and handle live Q&A.",
    },
    phraseBank: [
      ["Across frontend and backend, live cancel/retry adds five days because it requires persistent job states.", "跨前后端来看，实时取消重试要多五天，因为需要持久化任务状态。"],
      ["A 3-second polling progress bar delivers 90% of the UX in one day with zero new infra.", "用 3 秒轮询做进度条一天就能交付 90% 的体验，还零新增基建。"],
      ["Let's ship the polling MVP for Friday's demo and only add WebSockets if users run jobs over two minutes.", "我们先发轮询 MVP 保住周五演示，如果用户任务普遍超两分钟再上 WebSocket。"],
      ["Where are you seeing the biggest drop-off — waiting without feedback, or actually canceling jobs?", "你观察到流失最大的是干等没反馈，还是真的需要中途取消？"],
    ],
    collocations: [
      ["end-to-end lift", "端到端工作量"],
      ["polling fallback", "轮询兜底方案"],
      ["state persistence", "状态持久化"],
      ["90% of the UX", "九成用户体验"],
    ],
    registerLadders: [
      {
        direct: "WebSockets take five extra days. Just use polling.",
        softened: "Real-time cancel/retry needs WebSockets and state persistence, so a polling MVP is much faster.",
        diplomatic: "I love making progress visible so users aren't staring at a blank screen. Full WebSocket cancel/retry touches both layers and adds five days; a 3-second polling bar ships in one day and covers 90% of jobs under 60 seconds. Could we ship polling for Friday's demo and track cancel clicks to decide if we need WebSockets next sprint?",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds: explain the cross-layer cost of full WebSocket cancel/retry, pitch the 1-day polling MVP with user-impact rationale, and propose measuring actual cancel demand before investing further.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "review-comment",
        brief: "Write an async design thread comment comparing WebSocket cancel/retry vs 3-second polling MVP across effort, infra risk, and UX coverage, with a clear recommendation.",
        wordRange: [80, 140],
        structureHints: ["UX goal alignment", "Option comparison (cost & infra)", "Recommended polling MVP", "Validation signal for v2"],
      },
      {
        kind: "conversation",
        title: "全栈跨层方案权衡 · 现场追问演练",
        roles: [
          { key: "pm", label: "产品经理" },
          { key: "devops", label: "DevOps 工程师" },
        ],
        turns: [
          { kind: "counterpart", role: "pm", en: "Wait — if we only do polling without a cancel button, won't enterprise users complain when they accidentally export the wrong date range?", zh: "等等——如果我们只做轮询不做取消按钮，企业客户不小心选错日期范围导出时不会吐槽吗？", intent: "追问砍掉取消按钮的用户体验缺口" },
          { kind: "learner", brief: "Offer a cheap UX safeguard (row-count preview & confirm step before starting) that prevents accidental exports in 2 hours instead of 5 days of backend job cancellation.", timeLimitSec: 40, focus: ["低成本前置预防方案", "对比 2 小时 vs 5 天成本", "保住核心体验"] },
          { kind: "counterpart", role: "devops", en: "From infra's side, won't 3-second polling hammer the status endpoint if 500 users export at once?", zh: "从基建这边看，如果 500 个用户同时导出，3 秒一次轮询不会把状态接口打爆吗？", intent: "运维质疑轮询对服务端的压力" },
          { kind: "learner", brief: "Quantify the QPS (~167 req/s read-only cached status), propose exponential backoff after 15 seconds, and confirm zero DB load.", timeLimitSec: 35, focus: ["量化 QPS", "指数退避策略", "缓存零压库"] },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "What makes a fullstack MVP counter-proposal persuasive to both Product and Infrastructure?",
        choices: [
          "Cutting UX quality purely to finish coding faster.",
          "Addressing the core user anxiety cheaply (progress bar + pre-flight confirm) while proving bounded infra QPS and zero new stateful complexity.",
          "Building WebSockets anyway and letting tests slip.",
        ],
        answer: 1,
        why: "全栈工程师的核心价值是跨层找最高性价比杠杆：既解决用户核心焦虑，又同时控住后端基建复杂度。",
      },
    ],
    successCriteria: [
      "清晰拆解前后端跨层真实工期与状态复杂度",
      "提出高性价比 MVP 替代方案（1 天交付核心体验）",
      "用具体数字或退避策略打消性能与体验顾虑",
      "给出数据验证信号决定二期是否演进",
    ],
    rubricRef: "workplace-stakeholder-pushback-v1",
    provenance: "original",
  },
  {
    id: "release-gate-fullstack",
    version: "v1",
    surface: "release-gate",
    roleLens: "fullstack",
    situation: {
      zh: "你是全栈工程师，在纵切功能上线门禁会上汇报端到端发布就绪度：主链路（下单 → 支付 → 回执）全部绿灯，但发现一个极端弱网下回执页需刷新才显示的边界情况。你要如实交代已验证范围、边界复现条件、前端降级提示文案，以及一键关闭新纵切回退旧流程的回滚步骤。",
      en: "Fullstack end-to-end release readiness sign-off — the order→payment→receipt vertical slice is green, with one edge case on poor mobile networks where the receipt view needs a manual refresh. Report tested scope honestly, show the fallback prompt, and walk through your 1-flag rollback path.",
    },
    phraseBank: [
      ["The happy path and error states are green end to end across web and API.", "Web 和 API 端到端主链路与异常态均已全绿。"],
      ["One known edge case: on packet loss above 20%, the receipt banner shows a manual refresh button.", "一个已知边界：丢包超 20% 时，回执条会给出手动刷新按钮兜底。"],
      ["Zero payment state is lost; the order is still persisted and emailed.", "支付状态零丢失，订单仍正常落库并发送确认邮件。"],
      ["Rollback is a single feature-flag flip that routes traffic back to the legacy flow in under 60 seconds.", "回滚只需切一个特性开关，60 秒内即可切回旧流程。"],
    ],
    collocations: [
      ["vertical slice", "端到端纵切"],
      ["graceful fallback", "优雅降级"],
      ["feature-flag flip", "特性开关切换"],
      ["zero data loss", "零数据丢失"],
    ],
    registerLadders: [
      {
        direct: "Everything works except flaky Wi-Fi, and we can turn off the flag if needed.",
        softened: "End-to-end tests pass; poor network needs a refresh button, and rollback is one flag.",
        diplomatic: "Signing off on the vertical slice as ready for Conditional Go: happy-path and retry flows are 100% green end to end. One documented edge case occurs above 20% packet loss, where users see a manual refresh prompt with zero data loss and email confirmation intact. If receipt load errors exceed 0.5%, we flip one flag back to legacy within 60 seconds.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds at Go/No-Go: report end-to-end coverage, transparently disclose the poor-network edge case and fallback, confirm zero data loss, and state the 60-second flag rollback trigger.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "release-signoff",
        brief: "Write a fullstack release readiness sign-off: verified end-to-end scope, known edge case & graceful fallback, monitoring guardrail, and 60-second rollback runbook.",
        wordRange: [85, 145],
        structureHints: ["End-to-end verified scope", "Edge case & graceful fallback", "Monitoring guardrail", "Rollback trigger & runbook"],
      },
      {
        kind: "clarify-mcq",
        prompt: "Why should a fullstack engineer proactively disclose a minor poor-network edge case at Go/No-Go?",
        choices: [
          "To delay the launch unnecessarily.",
          "So QA, Support, and On-call know the exact symptom, fallback behavior, and rollback trigger before real users ever encounter it.",
          "Only if QA already noticed it first.",
        ],
        answer: 1,
        why: "主动披露已知边界与降级兜底能让值班和客服心里有底，这正是高信任度工程发布的标志。",
      },
    ],
    successCriteria: [
      "清晰交代端到端已验证范围（前端 + API）",
      "主动、量化披露弱网边界条件与优雅降级体验",
      "明确核心资金/数据零丢失保证",
      "给出可量化触发阈值与 60 秒回滚开关路径",
    ],
    rubricRef: "workplace-release-gate-v1",
    provenance: "original",
  },
  {
    id: "escalation-devops",
    version: "v1",
    surface: "escalation",
    roleLens: "devops",
    situation: {
      zh: "你是 DevOps 工程师。周四生产发布窗口依赖安全团队审批密钥轮换变更单，目前已经卡了 48 小时未批。若今天下午 3 点前没批下来，将无法按安全合规要求在发布前完成灰度预演。你要升级给工程经理和安全负责人：说明合规硬约束、给出 3 点硬截止时间、提议加速通道或顺延发布窗口 24 小时，并提前通知各方避免周四临时爆雷。",
      en: "DevOps approval escalation — Thursday's production window depends on a security secret-rotation approval stuck for 48 hours. Without sign-off by 3 p.m. today, pre-release canary verification cannot finish compliantly. Escalate clearly: state the hard compliance gate, 3 p.m. cutoff, fast-track ask, or 24-hour window shift.",
    },
    phraseBank: [
      ["We're 48 hours into waiting on security sign-off for the secret-rotation ticket.", "密钥轮换工单等安全审批已经卡了 48 小时。"],
      ["Our hard cutoff is 3 p.m. today so we have time to run the canary check before Thursday's window.", "硬截止是今天下午三点，这样才来得及在周四窗口前跑完灰度验证。"],
      ["We cannot bypass the rotation gate compliantly — if it misses 3 p.m., we shift the window 24 hours.", "合规上我们不能绕过轮换门禁——如果过了三点没批，我们就把窗口顺延 24 小时。"],
      ["I'll notify Product and QA at 3:15 p.m. either way so nobody gets surprised tomorrow.", "不管批没批下来，我下午三点十五都会同步产品和测试，绝不让大家明天措手不及。"],
    ],
    collocations: [
      ["hard cutoff", "硬截止时间"],
      ["compliance gate", "合规门禁"],
      ["canary verification", "灰度验证"],
      ["maintenance window", "维护/发布窗口"],
    ],
    registerLadders: [
      {
        direct: "Security hasn't approved our ticket so Thursday's release is canceled.",
        softened: "We're still waiting on security approval; if it doesn't come by 3 p.m., we'll have to move Thursday's window.",
        diplomatic: "Escalating a release-window dependency early: secret-rotation ticket #412 has been pending security review for 48 hours. Because compliance requires canary verification before cutover, 3 p.m. today is our hard cutoff. Could we expedite review this afternoon, or agree now to shift the window 24 hours and notify teams at 3:15 p.m.?",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~40 seconds: state the 48-hour approval stall, explain why the compliance gate cannot be bypassed, set the 3 p.m. cutoff, and commit to proactive team notification at 3:15 p.m.",
        timeLimitSec: 40,
      },
      {
        kind: "written-artifact",
        genre: "incident-note",
        brief: "Write a release-dependency escalation alert: ticket status, compliance constraint, 3 p.m. hard cutoff, expedited review ask, and 24-hour window-shift fallback + comms time.",
        wordRange: [75, 135],
        structureHints: ["Stalled dependency", "Compliance constraint", "3 p.m. cutoff & ask", "24h shift fallback & comms"],
      },
      {
        kind: "conversation",
        title: "安全审批卡点与合规底线 · DevOps 攻防演练",
        roles: [
          { key: "pm", label: "项目经理" },
          { key: "sec", label: "安全负责人" },
        ],
        turns: [
          { kind: "counterpart", role: "pm", en: "Can't we just deploy with the old keys Thursday morning and rotate the secrets next week once security catches up?", zh: "周四早上不能先用旧密钥上线，等下周安全有空了再轮换吗？", intent: "试探绕过合规门禁保排期" },
          { kind: "learner", brief: "Hold the compliance line calmly without sounding rigid: explain the audit/expiry risk of old keys, restate why 3 p.m. is the real cutoff, and ask Security for a 15-minute expedited review.", timeLimitSec: 40, focus: ["守住合规底线", "说明旧密钥失效/审计后果", "促成快速评审"] },
          { kind: "counterpart", role: "sec", en: "Sorry for the queue backlog — if you send me the diff proving zero plaintext secrets in logs, I can sign off by 2:30 p.m. Does that still save Thursday?", zh: "抱歉队列积压了——如果你把证明日志无明文密钥的 diff 发我，我两点半前能批。这样还来得及保周四吗？", intent: "安全给加速路径，确认时间是否足够" },
          { kind: "learner", brief: "Confirm 2:30 p.m. saves Thursday's window, commit to sending the diff in 10 minutes, and confirm the 3:15 p.m. go-ahead update to the channel.", timeLimitSec: 30, focus: ["确认时间足够保周四", "10 分钟内交付证据", "承诺频道同步"] },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "What should DevOps do when asked to bypass a mandatory security approval to hit a release window?",
        choices: [
          "Quietly bypass it and hope nobody audits it.",
          "Hold the compliance boundary calmly, state the exact cutoff time, propose an expedited review with the needed proof, and pre-agree the fallback window shift.",
          "Refuse to speak to PM until the ticket is closed.",
        ],
        answer: 1,
        why: "优秀的 DevOps 既绝不碰合规红线，又能主动递证据促成安全加急审批并预置透明的顺延方案。",
      },
    ],
    successCriteria: [
      "客观陈述审批停滞时长与关联工单，不指责兄弟团队",
      "守住安全合规底线，解释为何不可绕过",
      "明确 3 点硬截止时间与加速评审所需材料",
      "给出顺延 24 小时的透明通知节奏",
    ],
    rubricRef: "workplace-escalation-v1",
    provenance: "original",
  },
  {
    id: "release-gate-devops",
    version: "v1",
    surface: "release-gate",
    roleLens: "devops",
    situation: {
      zh: "你是 DevOps 工程师，在 Go/No-Go 评审上签核生产发布运维就绪度：说明金丝雀灰度步骤（5% → 25% → 100%，每步观察 15 分钟）、三条自动回滚触发红线（5xx 报错率 > 0.5%、P99 > 600ms、或支付队列积压 > 500）、以及双人值班与 3 分钟回滚演练结果。",
      en: "DevOps Go/No-Go readiness sign-off — walk the team through your canary rollout stages (5% → 25% → 100%, 15-minute bake each), three automated rollback triggers (5xx > 0.5%, P99 > 600ms, queue depth > 500), and verified 3-minute rollback drill.",
    },
    phraseBank: [
      ["We're rolling out in three canary steps: 5%, 25%, then 100%, with a 15-minute bake at each stage.", "我们分三步金丝雀放量：5%、25%、100%，每步稳定观察 15 分钟。"],
      ["Auto-rollback fires if 5xx exceeds 0.5%, P99 crosses 600ms, or queue depth passes 500.", "如果 5xx 超 0.5%、P99 破 600ms 或队列积压超 500，将触发自动回滚。"],
      ["We timed the rollback drill on staging this morning — full recovery took 2 minutes 40 seconds.", "今早我们在 staging 实测了回滚演练——完整恢复耗时 2 分 40 秒。"],
      ["Primary and backup on-call are assigned, and the deploy channel is pinned for live updates.", "主备值班人员已就位，发布频道已置顶用于实时同步。"],
    ],
    collocations: [
      ["canary rollout", "金丝雀灰度放量"],
      ["bake time", "观察稳定期"],
      ["automated rollback", "自动回滚"],
      ["on-call roster", "值班名单"],
    ],
    registerLadders: [
      {
        direct: "Infra is ready. We'll do a canary and roll back if alerts fire.",
        softened: "We're set for a 5/25/100 canary rollout with automated rollback triggers and staging drill passed.",
        diplomatic: "DevOps signs off as Go for tomorrow's window. We'll ramp 5% → 25% → 100% with 15-minute bakes, guarded by automated rollback if 5xx exceeds 0.5%, P99 passes 600ms, or queue depth tops 500. This morning's staging rollback drill completed in 2 minutes 40 seconds, and both primary and backup on-call are confirmed.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "In ~45 seconds at Go/No-Go: state the canary steps & bake times, list the three quantitative auto-rollback triggers, cite this morning's timed rollback drill, and confirm on-call coverage.",
        timeLimitSec: 45,
      },
      {
        kind: "written-artifact",
        genre: "release-signoff",
        brief: "Write the DevOps Go/No-Go sign-off checklist: rollout stages & bake durations, automated rollback thresholds, verified staging rollback timing, and primary/backup on-call owners.",
        wordRange: [85, 145],
        structureHints: ["Canary stages & bake time", "Quantitative rollback triggers", "Verified rollback drill timing", "On-call & comms channel"],
      },
      {
        kind: "clarify-mcq",
        prompt: "Why does citing '2 minutes 40 seconds on this morning's staging drill' beat saying 'rollback should be fast'?",
        choices: [
          "It sounds more technical.",
          "A timed drill proves rollback actually works on the current artifact instead of assuming a stale script still runs.",
          "It eliminates the need for canary stages.",
        ],
        answer: 1,
        why: "在生产运维中，未经实测演练的回滚预案只是假设；带耗时证据的预演才是可靠签核。",
      },
    ],
    successCriteria: [
      "清楚交代灰度比例阶梯与每步观察时长",
      "给出可量化的自动回滚触发红线（错误率/延迟/积压）",
      "引用经过实测的回滚演练耗时证据",
      "明确主备值班人与发布频道同步机制",
    ],
    rubricRef: "workplace-release-gate-v1",
    provenance: "original",
  },
];
