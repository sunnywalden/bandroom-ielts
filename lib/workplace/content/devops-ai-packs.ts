// V3 E1: DevOps / AI Infrastructure & On-call Handoff pack (8 scenarios,
// gated by editorial review manifest per Decision 4).
// Focuses on GPU/quota escalations, AI gateway rollout gates, inference latency
// postmortems, eval pipeline dependencies, token budgets, and on-call shift handoffs.
import type { ScenarioInput } from "../scenario";

export const devopsAiPacks: ScenarioInput[] = [
  {
    id: "handoff-oncall-ai-devops",
    version: "v1",
    surface: "handoff",
    roleLens: "devops",
    level: "working",
    tags: ["ai-infra", "oncall"],
    estMinutes: 6,
    situation: {
      zh: "跨时区 AI 网关 On-call 交接会：亚洲夜班切到下一班次值班同事。推理池仍有 1 台节点处于排空状态，另一个备用模型端点在观察期。5 分钟口头 + 书面交接讲清当前告警态、谁在跟进、触发升级阈值是什么。",
      en: "Follow-the-sun AI gateway on-call handoff: pass active alerts, one draining GPU worker, active fallback routes, and exact escalation thresholds cleanly to the incoming engineer.",
    },
    phraseBank: [
      ["No active P0s right now; one node is draining cleanly.", "目前没有 P0 故障；有一台节点正在优雅排空。"],
      ["Traffic is split 80/20 onto fallback route B until …", "在…之前，流量按 80/20 分流到备用路由 B。"],
      ["If 5xx rate crosses 1% for 5 minutes, page …", "如果 5xx 错误率连续 5 分钟超过 1%，直接呼叫…"],
    ],
    collocations: [
      ["active mitigation", "进行中的止血措施"],
      ["escalation trigger", "升级呼叫阈值"],
      ["clean shift transfer", "无遗漏交班"],
    ],
    registerLadders: [
      {
        direct: "Things are mostly fine, maybe watch worker-3.",
        softened: "Watch inference latency tonight and check the fallback flag.",
        diplomatic: "Overall health is green; inference node-3 is drained for driver patching, and fallback routing stays active at 20% until 09:00 UTC. Escalate to ML platform only if P99 exceeds 4s for 5 minutes.",
      },
    ],
    tasks: [
      {
        kind: "meeting",
        title: "Cross-shift AI infra handoff",
        setting: "5-minute incoming/outgoing SRE shift handoff call.",
        roles: [
          { key: "incoming", label: "Incoming SRE (模拟)" },
          { key: "sreLead", label: "On-call Lead (模拟)" },
          { key: "learner", label: "You · Outgoing DevOps" },
        ],
        turns: [
          {
            kind: "say",
            role: "incoming",
            move: "open",
            en: "Morning! I am online and ready to take the primary incident pager. Walk me through active alert status, any degraded GPU workers, temporary routing overrides, and anything noisy during your shift.",
            zh: "早！我已上线准备接主值班。请帮我同步当前告警水位、降级或排空中的 GPU 节点、临时路由配置以及你这一班遇到的异常波动。",
          },
          {
            kind: "act",
            expect: "update",
            brief: "Summarize overall alert state, the draining node, fallback route, and exact wake-up trigger for the incoming shift.",
            timeLimitSec: 45,
            focus: ["先报总体健康度", "交代排空/分流态", "说清触发人工干预的具体阈值"],
          },
          {
            kind: "say",
            role: "sreLead",
            move: "question",
            to: "learner",
            en: "Once inference worker-3 completes draining and reboots with the patched driver in forty minutes, should incoming restore full 100% primary weight automatically or verify synthetic eval checks first?",
            zh: "40 分钟后 3 号推理节点排空并换好驱动重启完成后，接班同学应该直接自动切回 100% 主权重，还是先过一遍合成评测校验再恢复？",
          },
          {
            kind: "act",
            expect: "answer",
            brief: "Specify the exact verification gate before restoring traffic weight cleanly.",
            timeLimitSec: 30,
            focus: ["给出明确切回前的验证动作"],
          },
          {
            kind: "say",
            role: "incoming",
            move: "close",
            en: "Running the synthetic health probe before shifting traffic back onto primary endpoints makes sense. Both dashboard alerts and runbook steps are open on my screen — rest well.",
            zh: "流量切回主端点前先跑通合成健康探针很稳妥。告警看板和应急手册都在我屏幕上打开了，安心休息。",
          },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "What turns a vague shift handoff into a safe one?",
        choices: [
          "Telling the next shift 'let me know if anything explodes'.",
          "Explicit health state, ongoing mitigations, exact numerical thresholds to escalate, and verified runbook links.",
          "Sharing raw Grafana screenshots with no summary.",
        ],
        answer: 1,
        why: "交接必须让接班同学不用翻 100 条聊天记录就知道「现在稳不稳、什么情况必须叫人、怎么回切」。",
      },
    ],
    successCriteria: [
      "开头先交代整体告警级别与未闭环事项",
      "说清当前节点排空/分流与恢复前提条件",
      "给出量化的升级或人工介入触发阈值",
    ],
    rubricRef: "workplace-devops-v1",
    provenance: "original",
  },
  {
    id: "handoff-shift-drain-devops",
    version: "v1",
    surface: "handoff",
    roleLens: "devops",
    level: "foundation",
    tags: ["ai-infra", "oncall"],
    estMinutes: 5,
    situation: {
      zh: "写一段异步交接 Slack 备忘（Async Handoff Note）：无需拉会，按「Status / Open Work / Watchlist / Thresholds」4 段清楚留言给下一个时区。",
      en: "Write a crisp 60–100 word async SRE handoff message covering Status, Ongoing Change, Watchlist, and Rollback/Page threshold.",
    },
    phraseBank: [
      ["Shift Handoff (UTC 08:00): All clear except …", "交班同步（UTC 08:00）：除…外其余正常"],
      ["Ongoing: draining worker pool B cleanly.", "进行中：正在平滑排空工作池 B。"],
      ["Rollback command is pinned in the incident thread.", "回滚命令已置顶在事故串联贴里。"],
    ],
    collocations: [
      ["pinned runbook", "置顶操作手册"],
      ["smooth drain", "平滑排空"],
      ["page threshold", "呼救阈值"],
    ],
    registerLadders: [
      {
        direct: "Worker B is restarting, watch it.",
        softened: "Worker B is draining now; page me if latency jumps.",
        diplomatic: "Shift Handoff — Status: Green (1 non-urgent maintenance item). Ongoing: kernel patch drain on inference-B finishes ~09:15 UTC. Watch: cache hit ratio (currently 94%). Action trigger: if P95 > 2.5s for 5m, revert weight via pinned script.",
      },
    ],
    tasks: [
      {
        kind: "written-artifact",
        genre: "incident-note",
        brief: "Write a 60–100 word async SRE shift handoff note using clear Status / Ongoing / Watch / Action Trigger sections.",
        wordRange: [60, 100],
        structureHints: ["Headline status", "Active maintenance + ETA", "Exact numeric threshold + action"],
      },
      {
        kind: "clarify-mcq",
        prompt: "Why write exact timestamps with timezone (like UTC) in handoffs?",
        choices: [
          "Cross-timezone engineers never need to guess whether '9 AM' means Singapore, London, or Pacific.",
          "It looks more technical.",
          "Slack formats UTC automatically.",
        ],
        answer: 0,
        why: "跨时区交班不带时区写时间点是最常见的误操作导火索之一。",
      },
    ],
    successCriteria: [
      "分段清晰呈现状态、进行中动作和观察项",
      "时间附带时区（如 UTC）",
      "写出可立即执行的触发阈值与回滚动作",
    ],
    rubricRef: "workplace-devops-v1",
    provenance: "original",
  },
  {
    id: "design-critique-ai-gateway-devops",
    version: "v1",
    surface: "design-critique",
    roleLens: "devops",
    level: "advanced",
    tags: ["ai-infra", "architecture"],
    estMinutes: 7,
    situation: {
      zh: "AI 模型网关架构评审会：应用团队提议网关层做全局同步重试和 30 秒统一超时。你作为 DevOps/SRE 提出关键运维风险：上游大模型限流时，盲目重试会放大队列积压与账单雪崩。练习有理有据地提出现实约束并给出方案建议。",
      en: "AI Gateway architecture critique: push back calmly on global synchronous retries with concrete reliability reasoning (retry amplification, token spend spikes, worker pool starvation) and propose jittered fallback + budget circuit breakers.",
    },
    phraseBank: [
      ["My concern isn't the happy path; it's retry amplification under upstream 429s.", "我担心的不是正常路径，而是上游 429 限流下的重试放大效应。"],
      ["A 30-second synchronous hold pins worker concurrency and stalls unrelated traffic.", "30 秒同步等待会占满并发槽位，把无关流量一并拖死。"],
      ["What if we cap retries to once on transient 5xx and fail over fast to queue/fallback?", "如果只对瞬时 5xx 最多重试一次，429 时快速降级进队列或备选路线呢？"],
    ],
    collocations: [
      ["retry amplification", "重试放大效应"],
      ["worker saturation", "工作池饱和阻塞"],
      ["fail fast", "快速失败降级"],
    ],
    registerLadders: [
      {
        direct: "30s sync retries are a terrible idea and will crash our cluster.",
        softened: "Global sync retries could overload our workers during timeouts.",
        diplomatic: "On normal days 30s timeouts look harmless, but during provider 429 storms synchronous retries double concurrency and spike token cost. Pairing fast failover with bounded async queue retries protects both workers and budget.",
      },
    ],
    tasks: [
      {
        kind: "meeting",
        title: "Critiquing AI gateway retry loops",
        setting: "Technical RFC critique with App Tech Lead and Platform Architect.",
        roles: [
          { key: "app", label: "App Lead (模拟)" },
          { key: "arch", label: "Platform Architect (模拟)" },
          { key: "learner", label: "You · DevOps Engineer" },
        ],
        turns: [
          {
            kind: "say",
            role: "app",
            move: "open",
            en: "To keep web and mobile client SDK integrations super straightforward across squads, our proposed AI gateway configuration holds incoming requests open up to thirty seconds and synchronously executes three full retries whenever the upstream foundation model endpoint returns 429 rate-limit errors or tail timeouts.",
            zh: "为了尽量减轻业务端和移动端 SDK 接入心智，我们提出的 AI 网关配置会在单请求内最长同步等待 30 秒，并且在遇到上游大模型接口返回 429 限流或长尾超时时，就地同步完整重试三次。",
          },
          {
            kind: "say",
            role: "arch",
            move: "question",
            to: "learner",
            en: "Looking from gateway queue reliability, worker memory limits, and upstream burst traffic behavior, where exactly does synchronous 3x client retrying fail first if one upstream provider region starts degrading or throttling heavily right during peak hours?",
            zh: "从网关工作池并发容量、内存稳态和上游突刺流量的视角看，一旦高峰期某家上游区域出现持续限流降级，这种同步阻塞重试三次会在系统哪个环节最先发生级联雪崩？",
          },
          {
            kind: "act",
            expect: "answer",
            brief: "Explain thread/worker saturation, queue backup, and cost risk clearly, then suggest an alternative (fail-fast + async retry or fallback model).",
            timeLimitSec: 55,
            focus: ["客观解释失效机制（非反对而反对）", "点出重试放大与成本风险", "给出可替代机制（快速降级+异步队列）"],
          },
          {
            kind: "say",
            role: "app",
            move: "transition",
            en: "Seeing the math on occupied worker slots makes total sense — interactive chat UI requests shouldn't stall behind saturated pools, and double-paying LLM completion bills on timed-out orphan retries during a minor upstream brownout is definitely not an operational trade-off anyone wants.",
            zh: "把并发槽位占用算清楚确实很直观——交互式产品请求不能被占满的工作池拖死，上游短暂抖动时还要为早已超时的孤儿重试请求重复付推理账单也完全不划算。",
          },
          {
            kind: "say",
            role: "arch",
            move: "close",
            en: "Let's strictly separate short fail-fast interactive timeouts with fast fallback routing from bounded background queue retries guarded by our D1 circuit breaker state. Please update the RFC architecture diagram and error budget numbers before tomorrow afternoon's formal release sign-off.",
            zh: "那我们明确拆两条路：交互接口设短超时快速降级切备路由，长批处理则进入带熔断状态护栏的有界异步队列。请于明天下午正式放行签核前更新 RFC 架构图和错误预算数字。",
          },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "Why explain exact failure mechanics ('spins worker pool -> cascading 503') instead of saying 'that violates best practice'?",
        choices: [
          "Cause-and-effect helps application engineers share ownership of reliability trade-offs cleanly.",
          "Best practices are secret.",
          "Only architects are allowed to speak.",
        ],
        answer: 0,
        why: "用「并发耗尽 -> 级联 503」的因果链路说明隐患，应用开发一听就理解为什么要改，不会变成口号争吵。",
      },
    ],
    successCriteria: [
      "用因果机制解释同步长重试的雪崩隐患",
      "语气尊重协作、肯定对方想简化的初衷",
      "提出快速降级或异步/熔断替代方案",
    ],
    rubricRef: "workplace-devops-v1",
    provenance: "original",
  },
  {
    id: "release-gate-model-rollout-devops",
    version: "v1",
    surface: "release-gate",
    roleLens: "devops",
    level: "advanced",
    tags: ["ai-infra", "release"],
    estMinutes: 7,
    situation: {
      zh: "新模型版本灰度放行评审（Model Rollout Go/No-Go）：业务方想今晚直接切 100% 流量到新模型。但金丝雀测试中 JSON 格式合规率掉了 2%，且偶现超时长尾。你需要明确给出 'No-Go for 100%' 建议，提议稳妥灰度比例并写清签核记录。",
      en: "Model rollout Go/No-Go gate: product wants 100% traffic cutover tonight, while canary metrics show a 2% JSON schema regression and tail latency drift. Hold the line for Conditional Hold / 10% canary and write the sign-off record.",
    },
    phraseBank: [
      ["Recommendation: Hold 100% cutover; stay at 10% canary while we fix schema drift.", "建议：暂停 100% 全量切换；维持 10% 金丝雀同时修复 JSON 格式漂移。"],
      ["Here are the exact canary metrics blocking Go:", "以下是阻断全量放行的金丝雀实测指标："],
      ["Auto-rollback fires if schema errors pass 0.5% or P95 crosses 3.2s.", "一旦格式错误超 0.5% 或 P95 超 3.2 秒，立即触发自动回滚。"],
    ],
    collocations: [
      ["schema regression", "结构化输出退化"],
      ["conditional hold", "有条件暂缓放行"],
      ["auto-rollback threshold", "自动回滚红线"],
    ],
    registerLadders: [
      {
        direct: "We cannot ship this model, it breaks JSON.",
        softened: "Maybe let's keep canary at 10% because of JSON issues.",
        diplomatic: "Decision: Hold 100% cutover tonight. While average speed improved, canary runs show a 2% malformed-JSON spike that triggers customer retries. We stay at 10% with strict parser guards and revisit tomorrow at 10:00 SGT once below 0.3%.",
      },
    ],
    tasks: [
      {
        kind: "written-artifact",
        genre: "release-signoff",
        brief: "Write an 85–135 word Release Go/No-Go sign-off holding 100% rollout and proposing a guarded 10% canary + clear rollback trigger.",
        wordRange: [85, 135],
        structureHints: ["Explicit decision (Hold 100% / Keep 10% canary)", "Evidence from canary evaluation", "Rollback trigger + next review timestamp"],
      },
      {
        kind: "clarify-mcq",
        prompt: "What must every AI model rollout gate verify besides mean latency?",
        choices: [
          "Logo alignment on the console.",
          "Tail latency (P95/P99), structured-output contract pass rate, and automated fallback triggers.",
          "Developer preference only.",
        ],
        answer: 1,
        why: "AI 上线不只看平均耗时，结构化 JSON 解析稳定性与长尾抖动直接决定线上失败率。",
      },
    ],
    successCriteria: [
      "明确给出暂缓全量放行（Conditional Hold / No-Go）结论",
      "摆出实测退化指标依据（如格式错率/长尾）",
      "定义清晰的自动回滚阈值与复评时间",
    ],
    rubricRef: "workplace-devops-v1",
    provenance: "original",
  },
  {
    id: "postmortem-inference-latency-devops",
    version: "v1",
    surface: "postmortem",
    roleLens: "devops",
    level: "advanced",
    tags: ["ai-infra", "postmortem"],
    estMinutes: 7,
    situation: {
      zh: "无指责事故复盘（Blameless Postmortem）：上周一次提示词长度暴涨触发了上下文缓存未命中，导致推理延迟 P95 飙升并连累上游队列积压。撰写一份对事不对人的事故复盘摘要，重点写清系统原因与带期限/责任人的防护措施。",
      en: "Write a blameless postmortem summary for an inference P95 spike triggered by unexpected prompt bloat and cache miss: timeline, systemic root cause, and owner-bound preventions.",
    },
    phraseBank: [
      ["Blameless finding: no guard capped uncompressed prompt tokens before inference.", "无指责根因：推理前缺少对未压缩提示词 token 上限的系统校验。"],
      ["Customer queue delay peaked for 22 minutes until traffic was capped.", "在限流生效前的 22 分钟里，任务队列出现延迟峰值。"],
      ["Action item (Platform / by Friday): enforce token budget pre-check + cache alarm.", "行动项（平台组 / 周五前）：强制落盘前 token 预算预检及缓存命中告警。"],
    ],
    collocations: [
      ["systemic gap", "系统护栏缺失"],
      ["owner and due date", "责任人与截止日"],
      ["non-blaming tone", "无指责客观口吻"],
    ],
    registerLadders: [
      {
        direct: "The prompt engineer shipped huge context prompts and crashed inference.",
        softened: "Long prompts hit a bug in our cache and caused latency spikes.",
        diplomatic: "At 14:10 UTC, a prompt change doubled average token length without triggering payload rejection, dropping KV-cache hit rate and stalling workers for 22 minutes. Action items add hard token caps at gateway level and low-hit alerts (Owner: Gateway Squad, Due: May 15).",
      },
    ],
    tasks: [
      {
        kind: "written-artifact",
        genre: "postmortem",
        brief: "Write a 90–145 word blameless postmortem note covering timeline/impact, systemic cause (zero individual blame), and 2 owner-bound action items.",
        wordRange: [90, 145],
        structureHints: ["Concise impact window", "Systemic cause (why systems allowed it)", "2 concrete action items with team/owner + due date"],
      },
      {
        kind: "clarify-mcq",
        prompt: "What distinguishes a truly blameless postmortem from sugarcoated criticism?",
        choices: [
          "Treating human input as expected and fixing why the system lacked pre-checks, isolation, or alarms.",
          "Hiding which service changed.",
          "Writing zero action items.",
        ],
        answer: 0,
        why: "真正无指责不是隐瞒变更，而是假设“任何人都有可能发大变更”，因此把系统护栏补齐让失误不再造成故障。",
      },
    ],
    successCriteria: [
      "准确交代影响时长与现象，全篇无责怪个人",
      "指向缺失的系统防线作为根本原因",
      "列出带明确归属与截止日的改进事项",
    ],
    rubricRef: "workplace-devops-v1",
    provenance: "original",
  },
  {
    id: "escalation-gpu-quota-devops",
    version: "v1",
    surface: "escalation",
    roleLens: "devops",
    level: "advanced",
    tags: ["ai-infra", "capacity"],
    estMinutes: 6,
    situation: {
      zh: "向基础架构负责人与财务/商务升级 GPU / 推理配额紧急申请：大客户流量预测下周翻倍，常规自助配额工单停在审批队列 4 天没动。用简明业务风险语言请求加急审批或临时备用配额方案。",
      en: "Urgent cloud GPU/inference quota escalation: self-serve ticket stalled 4 days while projected traffic doubles next week. Escalate neutrally with demand math, business deadline, and fallback path.",
    },
    phraseBank: [
      ["Escalating quota ticket #881 ahead of next week's traffic step-up.", "在下周流量爬坡前加急升级配额工单 #881。"],
      ["Without extra capacity by Thursday, queue wait times breach our SLA.", "如果周四前没拿到新增额度，排队耗时将击穿 SLA。"],
      ["Fallback option if vendor quota slips: authorize secondary region burst spend.", "若主供应商额度延后，备选方案是批复次区域弹性扩容预算。"],
    ],
    collocations: [
      ["capacity headroom", "容量余量"],
      ["traffic step-up", "阶跃式流量增长"],
      ["secondary burst option", "跨区备用扩容选项"],
    ],
    registerLadders: [
      {
        direct: "Procurement is slow and we are going to run out of GPUs.",
        softened: "We need help speeding up GPU quota approval this week.",
        diplomatic: "Flagging capacity risk early: standard quota request #881 awaits vendor clearance while onboarding doubles peak RPS Monday. Requesting executive outreach today or temporary approval to burst excess jobs onto Region B.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "Record a concise 40-second escalation update naming ticket status, deadline risk, and your 2 options (expedite vs Region B burst).",
        timeLimitSec: 40,
      },
      {
        kind: "clarify-mcq",
        prompt: "Why bundle a secondary burst fallback alongside your quota expedite ask?",
        choices: [
          "If vendor provisioning slips outside anyone's control, leadership can approve a safe backup plan immediately.",
          "To prove Region B is cheaper.",
          "To avoid filing tickets in the future.",
        ],
        answer: 0,
        why: "在外部供应商不受控时，自带一个多区域备用选项能帮团队把握主动权。",
      },
    ],
    successCriteria: [
      "定量说明即将到来的容量缺口与截止日",
      "清晰附上等待中的工单号或上下文",
      "自带备用突发扩容选项供决策",
    ],
    rubricRef: "workplace-devops-v1",
    provenance: "original",
  },
  {
    id: "dependency-sync-eval-pipeline-devops",
    version: "v1",
    surface: "dependency-sync",
    roleLens: "devops",
    level: "working",
    tags: ["ai-infra", "cross-team"],
    estMinutes: 6,
    situation: {
      zh: "模型评估流水线跨团队依赖对齐会：应用团队改了日志脱敏字段，导致线下评测与稳定性大盘缺指标。DevOps 与 ML/应用开发同步改版接口契约、过渡双写窗口与上线次序。",
      en: "Cross-team dependency sync on the model evaluation pipeline: schema renames broke staging eval metrics. Coordinate dual-write backward compatibility and deploy sequence cleanly.",
    },
    phraseBank: [
      ["Both upstream and downstream agree we cannot break staging metrics mid-sprint.", "上下游都同意不能在迭代中途弄断测试环境大盘。"],
      ["Let's emit both old and new fields for one week as a transition bridge.", "我们先双写新旧字段一周作为过渡桥梁。"],
      ["Once eval dashboards read clean on v2, we drop the legacy key on Tuesday.", "等评测看板完全稳跑 v2 后，周二再删掉旧字段。"],
    ],
    collocations: [
      ["dual-write bridge", "双写平滑过渡"],
      ["deploy sequence", "发布先后依赖顺序"],
      ["contract verification", "契约校验"],
    ],
    registerLadders: [
      {
        direct: "You broke our eval pipeline by renaming JSON keys.",
        softened: "Your schema rename broke our eval script, let's fix it.",
        diplomatic: "The renamed telemetry field leaves staging evals blind for release gating. If your team emits both old and new keys for 5 days, we can cut the eval job over safely first and avoid blocking your sprint.",
      },
    ],
    tasks: [
      {
        kind: "meeting",
        title: "Eval schema transition sync",
        setting: "Short 3-team dependency sync between DevOps, ML Eval, and Backend.",
        roles: [
          { key: "ml", label: "ML Eval Eng (模拟)" },
          { key: "be", label: "Backend Eng (模拟)" },
          { key: "learner", label: "You · DevOps" },
        ],
        turns: [
          {
            kind: "say",
            role: "ml",
            move: "open",
            en: "Staging nightly quality evaluation runs reported zero matched trace samples since yesterday evening because the updated request sanitizer payload renamed several log keys without adding any backward alias.",
            zh: "昨晚起测试环境夜间质量回归跑出来零匹配样本，因为新改版的请求脱敏日志模块直接改了键名而没有留下任何向后兼容别名。",
          },
          {
            kind: "say",
            role: "be",
            move: "question",
            to: "learner",
            en: "Our team has another production authentication patch scheduled for Friday morning — should we revert our telemetry field rename immediately or modify the sanitizer to emit both keys temporarily?",
            zh: "我们小组周五早上还有另一项核心认证补丁要上——现在应该直接回滚脱敏日志字段改名，还是改成在过渡期同时发出新旧两个字段？",
          },
          {
            kind: "act",
            expect: "answer",
            brief: "Recommend the safest backward-compatible rollout order (dual-write bridge -> verify eval -> deprecate old key cleanly) with timeline.",
            timeLimitSec: 40,
            focus: ["给出不拖慢对方迭代的兼容路径（双写过渡）", "排清发布验证先后次序", "定出旧字段下线时间点"],
          },
          {
            kind: "say",
            role: "be",
            move: "close",
            en: "Dual-emitting both legacy and updated schema fields takes one small backwards-compatible PR today, keeping our Friday release unblocked while preserving every nightly eval dashboard cleanly.",
            zh: "今天发一个向后兼容的小改动同时输出新旧字段非常简单，既不堵我们周五发布，也把夜间评测大盘稳稳保住。",
          },
        ],
      },
      {
        kind: "clarify-mcq",
        prompt: "Why use expand-and-contract (dual write then delete) across team boundaries?",
        choices: [
          "So producer and consumer deploy independently without brittle lock-step coordination.",
          "It cuts storage bills in half.",
          "It removes the need for tests.",
        ],
        answer: 0,
        why: "扩展-收缩（先兼容双写、确认消费切走后再下线旧键）是跨团队系统耦合度最低的安全做法。",
      },
    ],
    successCriteria: [
      "不指责变更方而直切兼容过渡方案",
      "排清上下游切换与校验次序",
      "明确旧字段安全退役节点",
    ],
    rubricRef: "workplace-devops-v1",
    provenance: "original",
  },
  {
    id: "metric-storytelling-token-budget-devops",
    version: "v1",
    surface: "metric-storytelling",
    roleLens: "devops",
    level: "working",
    tags: ["ai-infra", "cost"],
    estMinutes: 6,
    situation: {
      zh: "向技术及业务管理层汇报 AI 推理成本优化与预算防护成效（Token Budget Metric Storytelling）：别只扔一张折线图说“降了成本”，用结构化叙事讲清「为什么过去波动、新护栏如何止住失控尾支出、在画质不降级前提下节省的资源窗口」。",
      en: "Present monthly AI inference & token-cost metrics cleanly: explain why spikes happened, what the per-tenant guardrail protected, and where real optimization headroom still sits.",
    },
    phraseBank: [
      ["Mean spend looked flat, while unguarded retry spikes drove 35% of weekly variance.", "平均消耗看似平稳，但无防护重试毛刺贡献了 35% 的周度波动。"],
      ["Capping daily per-user reserve ceilings eliminated runaway tail bills cleanly.", "按日按租户做预扣上限护栏后，彻底消除了失控账单长尾。"],
      ["Next opportunity: prompt caching covers 60% of static system rubrics.", "下一步空间：提示词缓存可覆盖 60% 的静态系统指令开销。"],
    ],
    collocations: [
      ["cost guardrail", "成本护栏"],
      ["variance driver", "波动主因"],
      ["measured headroom", "可量化的下一阶段空间"],
    ],
    registerLadders: [
      {
        direct: "Costs went down 20% this month.",
        softened: "Our cloud LLM spend dropped because we added rate limits.",
        diplomatic: "Inference spend stabilized within ¥20/day ceilings despite 40% volume growth because idempotent fence guards eliminated duplicate retries. Next month, caching shared system prompts targets another measurable reduction without altering review quality.",
      },
    ],
    tasks: [
      {
        kind: "spoken-turn",
        brief: "Tell a 45-second metric story from baseline variance -> cost guardrail -> next optimization lever cleanly without overclaiming.",
        timeLimitSec: 45,
      },
      {
        kind: "clarify-mcq",
        prompt: "What makes a cost/reliability metric readout credible to leadership?",
        choices: [
          "Only showing the best-looking week.",
          "Explaining baseline drivers, confirming quality guardrails stayed intact, and scoping the next bottleneck.",
          "Adding unverified future savings.",
        ],
        answer: 1,
        why: "同时给出「成本降了 + 质量未退化 + 下一步瓶颈在哪」，说明系统被真正看懂了。",
      },
    ],
    successCriteria: [
      "点明驱动波动或成本的关键机制根因",
      "说明防错/预算护栏如何兼顾质量底线",
      "提出下一步真实可量化的优化杠杆",
    ],
    rubricRef: "workplace-devops-v1",
    provenance: "original",
  },
];
