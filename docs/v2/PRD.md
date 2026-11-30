# Bandroom V2 PRD — IT 职场英语轨道

- 状态：草案 v0.1 · 2026-11-30
- 基线：`.sites-checkout` @ `aaae86f`（main）
- 关联：`outputs/bandroom-v2-workplace-english-plan.html`（五角色规划）、`docs/v2/SYSTEM-DESIGN.md`、`docs/v2/IMPLEMENTATION-PLAN.md`
- 发布说明：本 PRD 原应发布至项目 issue tracker 并打 `needs-triage` 标签；当前 GitHub MCP 连接失败（400），暂以仓库内文档交付，连接恢复后补发布。

## Problem Statement

Bandroom 的目标用户是**中文母语的技术工程师**（全栈 / 架构 / 测试工程）。他们的英语痛点不只是 IELTS 考试，更是**每天反复发生的日常沟通（day-to-day communication）**：今天要用英语开的站会、要写的那条 code review 评论、要向同事求助的那个 debugging 问题、要向 stakeholder 澄清的那个模糊需求、要在 triage 里说清的 bug。这些是高频、真实、明天就要用的职场实践，不是考试或一次性演讲。现有平台只有 IELTS 备考一条轨道，无法支撑「排练下一次日常沟通」的需求；而市面上多数职场英语工具会给出虚假的发音分数或「达到某级水平」的断言，缺乏一个**诚实、有证据、不夸大**的教练。

## Solution

在同一个 Bandroom 平台上增加第二条功能轨道：**IT 职场英语学习**，**主要面向技术工程师，注重职场实践（day-to-day communication）**。平台功能逻辑上分为「雅思备考」与「IT 职场英语」两大轨道，共用一个平台底座（身份隔离、review 管线、grounded 诚实性引擎、运营设施、MCP、UI 原语）。

职场轨道以**协作面（surface）× 角色透镜（role lens）**组织练习库，**优先覆盖技术工程师的日常高频沟通**，角色透镜（全栈 / 架构 / 测试工程为主，PM / UI 设计为辅）用于贴合不同职责的语气与措辞。每个场景提供情境简报、目标语言库（含 register 阶梯：direct → softened → diplomatic）、练习任务（口语单轮 / 写作体裁 / 澄清 MCQ）和**任务型成功标准**（clarity / register / precision / actionability / structure，而非 IELTS band）。反馈复用现有 grounded coaching 管线，只断言可测量、可引用的内容，永不给假发音分数、永不映射 band。

首个交付增量（M0+M1）打通「全栈 × 站会」单场景端到端——站会正是最典型的工程师日常沟通：场景卡 → 口语/写作提交 → 现有管线 + 职场 rubric → 任务型反馈卡。

### 目标用户与场景优先级（owner 2026-11-30 澄清）

- **主要用户**：技术工程师（全栈、架构、测试工程）。PM / UI 设计师为次要透镜。
- **核心 = day-to-day communication**，按发生频率排序优先交付：
  1. **每日高频**：standup / 状态同步、code review 评论与回应、求助 debugging / 技术讨论、异步消息（Slack / email / ticket）。
  2. **高频**：需求澄清 / 对齐、triage / bug 报告。
  3. **次要 / 低频（后置）**：feature demo、技术面试、incident postmortem、design critique / ADR pitch。
- 技术面试**不属于 day-to-day**，移出首批核心，留待后续按需。
- 设计原则：练「明天就要用的那句话」，而非「一场正式演讲」。

## User Stories

### 学习者 · 通用
1. As a 学习者, I want 在 IELTS 备考与职场英语两条轨道间切换, so that 我能在一个平台里同时准备考试和排练职场任务。
2. As a 学习者, I want 职场轨道按我的角色（PM/QA/设计/架构/全栈）组织内容, so that 练到的语言贴合我的真实职责。
3. As a 学习者, I want 按协作面（站会/triage/code review/设计评审/需求澄清）浏览场景, so that 我能针对明天要开的那个会做排练。
4. As a 学习者, I want 每个场景有中英双语情境简报, so that 我用母语理解情境、用英语练习目标表达。
5. As a 学习者, I want 看到目标短语库与搭配, so that 我有可用的语言素材而不是凭空造句。
6. As a 学习者, I want 看到 register 阶梯（direct/softened/diplomatic 三档同义表达）, so that 我学会按场合调整语气。
7. As a 学习者, I want 用现有的录音流程提交口语练习, so that 我不必学习新的操作方式。
8. As a 学习者, I want 用现有的写作二稿循环提交职场写作, so that 我能基于反馈迭代改进。
9. As a 学习者, I want 反馈引用我自己的原文, so that 我知道教练在评价哪一句、可信可核对。
10. As a 学习者, I want 反馈按任务型维度（clarity/register/precision/actionability/structure）给出, so that 我知道「把事说清」而非「考了多少分」。
11. As a 学习者, I want 看到任务成功 checklist, so that 我能对照可观察行为判断自己是否达标。
12. As a 学习者, I want 口语反馈只显示 grounded prosody 观察与 self-listen, so that 我不会被虚假的发音分数误导。
13. As a 学习者, I want 练习后记录「明天敢不敢用」的自评就绪度, so that 我能追踪自己的主观信心变化。
14. As a 学习者, I want 自评就绪度被明确标注为主观自评, so that 我不会把它误当成测量出的能力。
15. As a 学习者, I want 在 reports 里按轨道查看进度, so that 我能分别看到备考与职场两条线的趋势。
16. As a 学习者, I want 职场轨道用「每周排练包」而非 Day N 节奏, so that 它不会和我的 IELTS 日程互相干扰。
17. As a 学习者, I want 未开通职场轨道时看到带说明的锁定态, so that 我知道这个功能存在以及如何开通。

### 学习者 · 全栈工程师
18. As a 全栈工程师, I want 排练每日 standup（昨日进展+今日计划+blocker 求助）, so that 我能在真实站会上简洁准确地发言。
19. As a 全栈工程师, I want 练习写 code review 评论并区分 nit 与 blocker, so that 我的评论建设性且语气得当。
20. As a 全栈工程师, I want 练习用英语求助 debugging, so that 我能清楚描述问题、已尝试的方案和需要的帮助。
21. As a 全栈工程师, I want 排练 feature demo 的 walkthrough, so that 我能有节奏地演示并回答观众问。
22. As a 全栈工程师, I want 练习 behavioral 面试的 STAR 叙事, so that 我能结构化地讲清一个经历。

### 学习者 · 测试专家
23. As a 测试专家, I want 练习精确报 bug（steps/expected/actual）, so that 开发能据此复现。
24. As a 测试专家, I want 在 triage 场景里论证 severity 与 priority, so that 我能用证据支撑判断而非情绪。
25. As a 测试专家, I want 练习向开发追问复现细节, so that 我能礼貌而精确地获取缺失信息。
26. As a 测试专家, I want 练习写测试总结报告与 release sign-off 说明, so that 我的异步写作结构清晰、可执行。

### 学习者 · 产品经理
27. As a 产品经理, I want 排练用英语主持 sprint review, so that 我能引导议程并总结决策。
28. As a 产品经理, I want 练习礼貌而坚定地推回 scope creep, so that 我能守住边界又不破坏关系。
29. As a 产品经理, I want 练习写 PRD one-pager 与状态更新邮件, so that 我的异步沟通结构化、可执行。
30. As a 产品经理, I want 练习向 stakeholder 澄清模糊需求并确认验收标准, so that 我能减少返工。

### 学习者 · UI 设计师
31. As a UI 设计师, I want 在 design critique 场景陈述设计 rationale, so that 我能解释决策而非只展示结果。
32. As a UI 设计师, I want 练习给出与接收设计反馈, so that 我能建设性地讨论方案。
33. As a UI 设计师, I want 练习为 accessibility 决策辩护, so that 我能用理由支撑包容性设计。
34. As a UI 设计师, I want 练习写 handoff 标注与异步 Figma 评论, so that 我的交付说明清晰无歧义。

### 学习者 · 架构师
35. As a 架构师, I want 排练讲清一个 trade-off（ADR pitch）, so that 我能让团队理解决策的代价与收益。
36. As a 架构师, I want 练习对资深提案表达异议而不失礼, so that 我能 diplomatic 地 disagree。
37. As a 架构师, I want 练习 incident postmortem 叙事, so that 我能清晰复盘而不指責个人。
38. As a 架构师, I want 练习描述容量/延迟数字, so that 我能准确表达量级与单位。

### 学习者 · 多轮对话（V2.1）
39. As a 学习者, I want 与 AI interlocutor 进行多轮对话排练, so that 我能练听懂回应与话轮转换。
40. As a 学习者, I want AI interlocutor 永久标注「AI 角色扮演」, so that 我不会误以为在和真人对话。
41. As a 学习者, I want 对话有轮次预算提示, so that 我知道还剩多少轮、不会无限消耗。
42. As a 学习者, I want 每轮发言获得内联反馈, so that 我能即时修正下一轮。

### 教练 / Runner
43. As a coach runner, I want 按 context_kind 与 genre 选择职场 rubric, so that 我用正确的评分维度评价职场任务。
44. As a coach runner, I want 职场口语复用 grounded audio（T1+T3）路径, so that 诚实性边界与 IELTS 完全一致。
45. As a coach runner, I want 职场内容规则拦截虚构同事言论与 band 等价断言, so that 我不会产出夸大反馈。
46. As a coach runner, I want 模型调用仍在 claim lease 之前, so that 慢模型不占用 lease。
47. As a coach runner, I want 对话轮次也走逐轮 review task 与 checkpoint, so that 跨运行durability 与单轮一致。

### 管理员 / Owner
48. As an admin, I want 经 publish_scenario 发布场景包并留审计, so that 内容发布可追溯、可回滚。
49. As an admin, I want 场景内容带版本 SHA 与来源声明, so that 冻结快照引用的内容不可变、可验证。
50. As an owner, I want 职场轨道默认 owner-only entitlement, so that 质量门未过门前不扩大暴露。
51. As an owner, I want 成本按轨道拆分进 cost ledger, so that 我能监控职场轨道的模型开销。
52. As an owner, I want 职场质量声明先过 G1-W 门, so that 任何 PASS 都有预注册证据、不伪造。
53. As an owner, I want 新表与新 R2 前缀进 retention/DSR/backup, so that 数据治理覆盖完整。
54. As an owner, I want IELTS 轨道零回归, so that 共享引擎的变更不破坏现有备考体验。

## Implementation Decisions

### 平台分层（已确认）
- 平台功能 = 雅思备考 + IT 职场英语两大轨道，共用一个底座。差异只在三层：内容契约、评分维度、界面框架。底座（身份隔离、review 管线、grounded 引擎、运营、MCP、UI 原语）零改动。

### 深模块（可在隔离中测试、接口稳定）
- **职场场景契约模块**：封装 `WorkplaceScenario` 形状、zod 校验、内容寻址 SHA、register 阶梯。接口：解析/校验场景、计算 SHA、读取场景。 rarely changes。
- **场景目录与分配仓储模块**：封装 `workplace_scenarios`（全局目录）与 `workplace_assignments`（per-user 排练计划）的 D1 访问。接口：发布场景、读场景、分配场景、列出分配。
- **职场 review 上下文模块**：扩展现有冻结快照函数，增加 workplace 分支，输出含 scenarioSha256/roleLens/taskBrief/successCriteria/rubricRef。IELTS 分支字节级不变。
- **职场 rubric 选择模块**（runner）：按 context_kind + genre 选 prompt。接口稳定。
- **职场内容规则模块**：扩展双侧（TS + Python）内容规则，拦截虚构同事言论、无引用断言、band 等价断言。
- **轨道 entitlement 门模块**：封装职场访问检查（API + UI 双层）。

### 契约与 schema
- 新增 `WorkplaceScenario` 类型：id/version/sha256/surface/roleLens/situation(zh+en)/phraseBank/collocations/registerLadders/tasks/successCriteria/rubricRef/provenance。
- 任务类型：spoken-turn / written-artifact（genre: ticket/prd-summary/status-email/review-comment/incident-note/postmortem）/ clarify-mcq。
- 新增表 `workplace_scenarios`、`workplace_assignments`；V2.1 增 `workplace_dialogues`/`workplace_dialogue_turns`。
- `review_tasks` 增 `context_kind` 列（默认 'ielts'）+ 索引；`review_tasks.kind` 保持 text|speaking 不变。
- `learner_states.state` JSON 增 `workplace` 命名空间；乐观并发 revision 不变。
- `userEntitlements` 增 `workplace` flag（默认关闭）；cost ledger / tenant metrics 增 track 维度。
- 迁移全部 additive + 默认值，向后兼容；migration 0017 起。

### API / MCP
- 新增 `/api/workplace/*`（目录读、分配、attempt 提交复用 `/api/state`）；admin publish_scenario。
- MCP 增量工具：`read_workplace_scenario`、`publish_scenario`（V2.1 加对话工具）；claim/complete/checkpoint/receipt/audio 工具零改动，payload 携带 contextKind。
- `mcp-scope` 矩阵更新；tools-list 快照有意更新并留审计；owner-only 边界不变。
- 身份：Access JWT → userId 服务端推导，无客户端 userId；场景内容仅 admin/coach 可写。

### Runner
- 新增 workplace_text_rubric / workplace_speaking_rubric prompts（V2.1 加 dialogue）；按 context_kind+genre 选择。
- grounded audio（T1 waveform_only + T3）原样复用；职场口语增 register/fluency 观察项但诚实性 scope 不变。
- content_rules.py 扩展职场规则；模型调用仍在 claim lease 之前。

### 运营 / 安全
- R2 增 `workplace/`、`workplace-dialogue/` 前缀；retention sweep 与 DSR 覆盖；backup format 4→5（import fail-closed）。
- 凭据仍在仓库外，缺 env fail-closed；公开 main 去个人化，场景内容原创/合成。
- 部署维持 workers.dev + Access（owner 2026-11-30 决定暂不切自定义域名）。

### 诚实性（产品红线）
- 职场反馈断言任务型维度且必须引用学习者原文；不映射 band、不声称「达到某级水平」、不做音素断言（T2 退役）、不虚构同事/会议反应。
- AI interlocutor 永久披露；自评就绪度明确标注主观；质量声明先过 G1-W，underpowered 标 `[indicative]`，永不伪造 PASS。

## Testing Decisions

好的测试只测**外部行为**，不测实现细节：给定输入契约/提交，断言可观察输出（快照内容、路由选择、违规拦截、隔离边界），不断言内部函数调用顺序。

将测试的模块与 prior art：
- **场景契约模块**：zod 校验、SHA 唯一性、register 阶梯形状。Prior art：`tests/content-rules.test.mjs`、`tests/catalogue.test.mjs`。
- **目录与分配仓储**：publish 审计、per-user 隔离、内容寻址。Prior art：`tests/tenant-db.test.mjs`、`tests/admin.test.mjs`。
- **职场 review 上下文**：快照含 scenarioSha256、不可变、IELTS 分支字节不变。Prior art：`tests/review-context.test.mjs`。
- **管线 parity**：workplace task 的 lease/fence/checkpoint/receipt/cold==resumed 与 IELTS 一致；context_kind 路由。Prior art：`tests/review-jobs-order.test.mjs`、`tests/speaking-workflow.mjs`、`tests/grounded-completion.mjs`。
- **职场内容规则**：虚构同事言论/无引用/band 等价断言双侧拦截；职场口语零音素断言。Prior art：`tests/content-rules.test.mjs`、`runner/tests`。
- **安全/隔离**：新表进 tenant-isolation/tripwire；entitlement 双层 gate；tools-list 快照；security-matrix；retention/DSR 覆盖。Prior art：`tests/tenant-isolation.test.mjs`、`tests/tenant-tripwire.test.mjs`、`tests/security-matrix.mjs`、`tests/tools-list-snapshot.mjs`、`tests/retention.test.mjs`、`tests/dsr.test.mjs`。
- **对话（V2.1）**：话轮状态机确定性、轮次预算、逐轮 checkpoint、AI 披露、成本帽。
- **浏览器**：track switcher → 场景卡 → 录音 → 反馈闭环。Prior art：`tests/browser-fixture.mjs`（Access 墙时停下交 owner）。
- **回归硬约束**：每里程碑部署前 `test:review` + `test:multitenant` + pronunciation 套件全绿；新增 `test:workplace` 并入 `test:review`。
- **G1-W 质量门**：预注册、跨家族机器盲评、critical-majority、证据封存；PASS 标 `G1-W-automated(machine-panel)`，非 human-blind；underpowered 标 `[indicative]`；不重开 T2、不改 IELTS G1 历史。成本帽沿用 ≤¥100/单次。

## Out of Scope

- **M2 五轨道全面铺开**：本 PRD 覆盖完整 V2 愿景，但首个交付增量只做 M0 地基 + M1「全栈 × 站会」单场景纵切 + 一个写作体裁。其余角色轨道与协作面的场景包内容在 M2 交付。
- **M3 多轮对话排练（V2.1）**：对话状态机、对话 UI、interlocutor 在 M3 交付；本增量不含。
- **实时语音角色扮演**：不在 V2 承诺内（同家族音频模型不是独立裁判，诚实性边界不允许）。
- **T2 音素断言**：永久退役，V2 任何场景不重开。
- **IELTS band 映射**：职场反馈永不映射 band。
- **自定义域名切换**：owner 已决定暂不切换。
- **G1/G5 正式人工盲测/多方签名**：仍是独立项目，需 owner 资源；V2 用 G1-W 机器门 + G5-owner-attested 本地签名（reduced-trust 标签）。
- **真实公司材料**：场景内容必须原创/合成，禁止抓取真实公司材料或真实同事姓名。

## Further Notes

- 最大长杆是**内容**（五轨道场景包撰写 + owner 审校），不是工程量；工程全部为增量扩展。
- 交付节奏：每里程碑走 分支 → 定向测试 → PR → 部署 → 24h 观察窗 → 证据包 的既有闭环；标准授权覆盖 push/PR/deploy，force-push 需当次明确指示。
- 回滚 = 关 entitlement flag 即回纯 IELTS；additive migration 无需 down。
- **定位澄清（owner 2026-11-30）**：主要面向技术工程师，注重职场实践 = day-to-day communication。场景按发生频率优先交付（站会 / code review / 求助 debugging / 异步消息 > 需求澄清 / triage > demo / 面试 / postmortem）。技术面试非日常，移出首批核心。
- 待 owner 拍板：M2 角色透镜优先级（推荐全栈+测试工程）、G1-W pilot 预算、对话轮次预算默认值（推荐 ≤8 轮/对话、≤3 对话/日）。
