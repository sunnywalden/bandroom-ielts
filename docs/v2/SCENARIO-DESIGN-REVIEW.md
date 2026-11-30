# 职场场景系统 · 产品设计评审与重构蓝图

Owner 2026-11-30：系统性 review 所有场景设计，从产品设计层面系统性重构。
本评审基于对 80 包 / 13 surface / 7 角色 / 5 种任务类型的全量扫描。

## 0. 现状量化

- 80 包，任务分布：spoken-turn 76 / written-artifact 50 / meeting 73 / clarify-mcq 41 / conversation 3。
- 73 场会议，平均 **6 回合**；307 条模拟发言，平均 **12 个英文词**（最短 3 词）。
- 每包平均 4 条 successCriteria。
- 3 个旗舰包同时含 spoken-turn + conversation + meeting 三种口语模式。

## 1. 系统性问题（按产品影响排序）

### P0-A 内容失真：发言是电报体，不是人话
平均 12 词的发言（"Checkout components done. Today wire API. Blocked on schema."）
不是真实会议语言。真实发言 40–80 词，带上下文、数字、推理、语气词、后果。
**这是用户最直接的不满，也是产品可信度的根基。** 模拟发言失真 →  learner 学到的
不是「明天能用的那句话」，而是缩略笔记。

### P0-B 口语模式重叠，学习路径不清
spoken-turn（独白）/ conversation（攻防问答）/ meeting（会议模拟）三种口语模式
并存，但彼此关系未向用户说明。conversation 仅 3 包，定位尴尬。用户看到一排
🎙/🎭/🏛 按钮不知从何练起。**产品需要一条清晰的能力阶梯**，而非并列的按钮。

### P1-A 会议体量偏小
平均 6 回合的会议偏短，真实站会/评审有更多来回。受录音时限约束不必无限加长，
但发言充实后（P0-A）单回合信息量上升，会议自然更饱满。

### P1-B 无难度梯度
所有包同一难度感，无入门→进阶的脚手架。语言学习产品需要可感知的 progression。

### P1-C 反馈与成功标准对齐不足
口语 grounded 反馈目前侧重韵律（停顿/时长/语音占比），而 successCriteria 是
clarity / register / precision / actionability / structure。韵律是诚实的可测维度，
但**任务成功维度的评估需要在反馈中显式体现**，否则「练了任务、反馈只谈停顿」。

### P2-A 角色旅程不平衡
工程角色 13 包，PM 角色 7–9 包。参与矩阵（PM 不进代码/设计/用例）合理，但每个
角色的学习旅程应连贯、有代表性场景全覆盖。

### P2-B 内容架构不一致
会议脚本：70 包走 meetings.ts 组合层，3 旗舰内嵌于包文件。版本 churn（v1→v4）。
应统一到单一架构，降低维护与认知成本。

### P2-C Surface 分类有重叠
requirement-clarify / design-critique / test-case-review / code-review 都是「评审」，
边界靠情境区分。频率分层（每日/高频/低频）合理；interview 已搁置但仍在枚举中。

## 2. 重构蓝图（分阶段）

### 阶段一 · 内容真实性（P0-A，立即执行）
- 全部 307 条模拟发言重写为自然口语：40–70 词，含上下文/数字/推理/语气/后果。
- 中文对照同步自然化（不是逐字翻译，是自然的中文会议表达）。
- 保持会议结构（开场→更新→问答→学习者回合→收尾）与角色音色不变。
- 验收：抽样 Whisper 转写自然度 + 人工读感；平均词数 ≥ 40。

### 阶段二 · 学习路径与模式整合（P0-B）
- 确立口语阶梯：**短语库（学）→ 独白排练 spoken-turn（练）→ 会议模拟 meeting（用）**。
- conversation 攻防重新定位为会议模拟的「问答强化」子模式，或并入 meeting；
  不再作为独立并列按钮。UI 按阶梯呈现，而非平铺。
- 场景详情页用「学→练→用」三段式组织任务。

### 阶段三 · 教学法增强（P1）
- 难度梯度：每包标 level（foundation / working / advanced），UI 可按难度筛选。
- 反馈对齐：会议 rubric 在韵律之外，显式逐条对照 successCriteria 给出任务成功
  维度的观察（仍只引用学习者原文、不虚构同事反应）。

### 阶段四 · 架构与角色旅程（P2）
- 会议脚本统一到组合层（旗舰也迁移），单一版本策略。
- 角色旅程审计：确保每个角色有贯穿其真实职责的代表场景。

## 3. 本次执行范围

立即执行**阶段一**（内容真实性，用户最直接痛点）：全量发言自然化重写。
阶段二–四作为后续 PR 路线图，逐阶段交付（每阶段独立可验收）。

## 3.1 执行记录

### 阶段二 · 学习路径与模式整合（已交付）
- 场景地图顶部新增口语阶梯条：① 学短语 → ② 独白排练 → ③ 会议实战；
  卡片徽章由平铺模式（🎙/🎭/🏛/✍️）改为阶梯阶段徽章（① 学 / ② 练 / ③ 用）。
- 场景详情页按「学→练→用」三段式组织：
  ① 学：短语库 + 常用搭配（新增展示）+ Register 阶梯 + 理解自测（clarify-mcq）；
  ② 练：独白排练（spoken-turn）+ 问答强化（conversation，显式标注「会议子模式」）；
  ③ 用：会议模拟（meeting）+ 异步写作（written-artifact）。
- conversation 不再作为独立并列按钮：地图无 🎭 独立徽章，详情页与练习页
  均标注为会议模拟的问答强化子模式。数据契约与已发布内容不变（零回归）。
- 补齐 clarify-mcq 的 UI 通路（此前 41 包含 MCQ 任务但无入口）：学阶段
  「理解自测」→ 三选一 → 提交零基选项索引 → 教练对照 correctChoice 讲解。
- 验收：tests/workplace-ui.mjs（jsdom 挂载真实页面）5 绿；workplace 套件 87 绿；
  完整门禁 test:review EXIT=0。

### 阶段三 · 教学法增强（已交付）
- 难度梯度：scenario 契约新增可选 `level`（foundation / working / advanced，
  旧发布行不受影响）；注册表按书面 rubric 逐面赋值——
  foundation＝可预测的独白输出（standup / async-message，14 包）；
  working＝证据型评审与澄清（code-review / debug-help / triage / requirement-clarify /
  test-case-review / weekly-sync / demo / retro，47 包）；
  advanced＝高风险多方博弈（kickoff / design-critique / postmortem，19 包）。
  每个可切换角色都贯穿入门→进阶→高阶。地图新增难度筛选 chips + 卡片/详情难度徽章。
- 反馈对齐（P1-C 根因，两层）：
  1. 生产音频评审走 grounded 路径，其 prompt 此前是 IELTS 韵律专用
     （grounded_audio.txt），workplace rubric 从未到达音频评审。
  2. 更深一层：grounded 散文模型是纯文本调用，而音频提交的 response 为空，
     学习者的原话（Whisper 转录）此前根本不进入 prompt——模型只能谈停顿，
     无法评估任务成功。这才是「练了任务、反馈只谈停顿」的机制根因。
  修复：新增 workplace_grounded_audio.txt（保持一–五段契约与 T1/T2 诚实规则，
  「一、评估」强制逐条原文复制 successCriteria 作小标题 + 三态观察
  观察到/部分观察/本次未观察 + 学习者原文引文；剧本模拟诚实节；
  registerLadders 参照）；build_prompt 按 contextKind 选择并把 Whisper 转录
  作为「学习者原话」块注入 workplace prompt（IELTS 字节不变）。
- 确定性门禁：runner 新增 workplace_criteria_gaps（逐条原文覆盖检查，
  空白归一化）+ _produce_grounded 对 workplace 任务执行 workplace_violation
  与 criteria 覆盖检查（retryable，不合规者重生成而非保存）。
  音频引文门禁改为以转录为引用源（response 为空时不再空转）。
  四个 workplace text/audio rubric 同步加入显式逐条对照要求。
- 反馈页新增「任务成功标准对照」参考面板。
- 版本：meetings 层 v4→v5、旗舰 v5→v6、async v1→v2，全量 80 包重新发布。
- 验收：runner 411 绿（含新 gate 测试）；workplace 套件绿（UI 7）；
  完整门禁 test:review EXIT=0；真实模型 trial（prod config + Qwen + Stage A/B）
  反馈逐条覆盖 successCriteria、无 band、无虚构同事反应。

### 阶段四 · 架构与角色旅程（已交付）
- 会议脚本统一：三个旗舰（standup-frontend / kickoff-backend /
  design-critique-backend）内嵌会议迁移至 meetings.ts 组合层；包文件只留
  基础任务（base v1）。meetings.ts 成为全部 73 场会议的唯一来源。
- 单一版本策略：含会议的包，发布版本由 meetings.ts 拥有；纯异步包
  （async-message）版本留在包文件。迁移前后 80 包 (version, sha256) 逐一相等
  ——已发布行不可变，无需重新发布（生产目录零变化）。
- 角色旅程审计：docs/v2/ROLE-JOURNEY-AUDIT.md。7 角色均贯穿其参与的全部
  生命周期阶段且跨三档难度；缺项均为参与矩阵的有意边界（PM-project 无
  代码/设计/用例线、PM-product 无 incident 线、QA 不 demo）。
- 回归保护：新增架构测试（73 会议全在组合层、无内嵌、版本归口）+
  角色旅程测试（按参与矩阵推导应覆盖阶段，断言实际 ⊇ 应覆盖）+
  边界测试（有意排除不被静默填补）。
- 验收：workplace 套件绿；完整门禁 test:review EXIT=0；SHA 稳定性 80/80。

## 4. 不变的产品红线

- 模拟发言显式标注「模拟·剧本」，TTS 合成音色非真人。
- 反馈只断言可测可引用内容：无 IELTS band、无等级声称、无虚构同事反应、
  T2 音素断言退役、证据引用学习者原文。
- IELTS 轨道零回归；已发布 (id,version) 不可变。
