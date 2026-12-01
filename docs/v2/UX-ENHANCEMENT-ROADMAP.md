# Bandroom V2 职场英语轨道 · 下一阶段 UX & 产品设计专项提升规划（定稿 v1.0）

- 状态：已拍板（Owner 2026-12-01 确认：无真人调研环节，待决策项全部采用推荐项，立即按 Phase A → B → C 分阶段推进）
- 交付进度：Phase A（PR #85）/ Phase B（PR #86）/ Phase C（PR #87）均已完成「合并 → 部署 → 生产核验」闭环；Phase C 完整交付证据见 [UX-PHASE-C-DELIVERY.md](UX-PHASE-C-DELIVERY.md)（2026-12-01）
- 基线：`.sites-checkout` @ `f826924`（main · 80 场景包 / 7 角色 / 73 场会议 · 2026-11-30 生产验收通过）
- 关联：`docs/v2/PRD.md`、`docs/v2/SCENARIO-DESIGN-REVIEW.md`、`docs/v2/ROLE-JOURNEY-AUDIT.md`、`docs/v2/MEETING-SIM-DESIGN.md`

---

## 0. 已拍板产品决策（Locked Decisions · 2026-12-01）

1. **执行路径**：不设真人调研环节，直接进入 **Phase A（P0 止血与激活破冰）→ Phase B（核心闭环升级）→ Phase C（角色纵深与留存飞轮）** 逐阶段交付；每阶段均走分支 → 自动化门禁（`test:workplace` + `test:review`）→ PR 合并 → Cloudflare Worker 部署 → 生产核验的既定闭环。
2. **定位与角色边界**：
   - 职场轨道正式定位为 **「面向研发、产品、项目与测试四大 IT 协作角色 · 练明天就要用的那句话」**（前端/后端/全栈/DevOps + 项目经理 + 产品经理 + 测试工程均为一等公民）。
   - 优先补齐项目经理（7→12 包，写作 3→8+）、产品经理（9→13 包，补齐高压追问与数据叙事）、测试工程（12→14 包，补齐发布守门谈判与 `release-signoff` 写作体裁）以及全角色「问答强化」覆盖。
   - `architect` / `designer` / `interview` 明确保持后置至 V3.0，不在 V2.5 分散聚焦。
3. **V3.0 差异化前瞻**：Phase B 完成固定场景体验闭环后，将 **「脱敏自定义明天会议背景排练」** 列为 V3.0 核心留存破局项（强制脱敏约束与成本/诚实性护栏先行）。
4. **不变的产品红线**：绝不映射 IELTS band、绝不给假发音分或 CEFR/水平声称、绝不虚构同事反应、T2 音素断言永久退役、已发布 `(id, version)` 不可变、IELTS 轨道零回归。

---

## 1. 现状法医级诊断（基于 `f826924` 全量源码与生产验收证据）

1. **首屏排序错位与工程元信息泄露（P0）**：默认 `role='all'` 且目录按 `id` 字母序返回，未按 `tier.surfaces` 排序 → 首屏前 6 张全是「异步消息」；`/workplace` 右上角仍悬浮冗余的 `职场英语 →`；卡片暴露 `v2`/`v5` 与 `workplace-standup-v1`；无角色持久化、无 URL 路由、无历史进度标识。
2. **5 场入口级站会剧本逻辑 Bug 与台词/主动提问不足（P0）**：
   - `standup-fullstack` / `standup-qa` / `standup-devops` / `standup-product-manager` 在学习者交完 `act/update` 后才出现同事点名 `"over to you"` / `"your update"`；
   - `standup-project-manager` turn 2 由 `qa` 角色念出 PM 问 QA 的台词；
   - 全量 73 场 307 条 `say` 平均 24.0 词（95.8% < 40 词），仅 7/73 场（9.6%）含学习者主动提问 `act/ask`。
3. **会议模拟同步阻塞等待且截断收尾（P0）**：提交回合后强制锁死 `pending` 等待 15–30s 评审完成却不展示中间反馈；最后一轮结束直接跳转反馈页，导致 `say/close` 主持人收尾永远不可见。
4. **反馈纯文本墙、自听断链与视觉诚实性矛盾（P0）**：
   - 7 段反馈堆在单个 `white-space: pre-wrap` 绿框中，末尾混杂 `default_insufficient_labels / headroom` 等 ML 统计术语；
   - 第六节提示「在 X.XX 秒处的 word 自听对比」却无原录音回听与标准参考音播放器；
   - 顶部标准列表一律打绿勾 `✓`，与教练实际判定的「部分观察 / 本次未观察」冲突。
5. **练习态脱离语言脚手架（P1）**：进入 `practice` 后短语库、搭配、Register 阶梯与成功标准全部消失；学阶段无 TTS/复制/收藏。
6. **听力字幕剧透与手动点播疲劳（P1）**：会议中英双语全展开、需逐条点击 ▶，无自动连播与语速切换。
7. **写作二稿未复用 IELTS `WritingLoop`（P1）**：当前仅为裸 `<textarea>`，缺失词数计数、结构 checklist、原生协作体裁壳与首稿/二稿 diff 闭环。
8. **历史档案、就绪度自评与 `assignments` / `reports` 缺口（P1）**：后端 `/api/workplace/assignments` 已建但未接 UI；PRD 承诺的「明天敢不敢用」主观就绪度自评与 `reports` 职场进度 Tab 尚未接入。

---

## 2. 分阶段实施蓝图（Phase A / B / C）

### Phase A · P0 止血与体验破冰（本次立即交付）

- **A1 · Role-First 首页与导航精修**
  - 按 `tier.surfaces` 稳定排序（每日站会 → Code Review → 求助 Debugging → 异步消息），解决 6 张「异步消息」霸占首屏。
  - 角色筛选持久化至 `localStorage` + URL 查询参数（`?role=&level=&scenario=&view=`），支持浏览器前进/后退与刷新不丢状态；首次进入提供轻引导选角条。
  - 修复冗余导航：`<TrackNav />` 感知当前路径，在 `/workplace` 显示清晰的「← 返回 IELTS 备考」而非重复的「职场英语 →」。
  - 隐藏面向用户的内部版本号 `v2/v5` 与 `rubricRef`；文案正式升级为覆盖研发/项目/产品/测试四大协作角色。
  - 卡片展示本地/最近练习状态徽章与顶部「继续上次排练」快捷入口。
- **A2 · 5 场入口级站会剧本 Bug 清零 + 自动化连贯性 Lint**
  - 修复 `standup-fullstack`、`standup-qa`、`standup-devops`、`standup-product-manager`、`standup-project-manager` 5 场剧本的时序与说话人错误，并按不可变红线升级版本 `v5 → v6` 重新发布。
  - 在 `tests/workplace-content.test.mjs` 新增剧本连贯性 Lint 门禁（禁止 `act` 后接 `"over to you / your turn / your update"` 类交棒语、禁止角色自我呼喊），永久防回归。
- **A3 · 无阻塞会议实战流 + 完整 `say/close` 收尾**
  - 默认启用 **连贯实战模式**：提交当前 `act` 录音后异步入队后台评审（不阻塞 UI），自动平滑推进至下一段同事发言直至完整呈现并可播放最后的 `say/close` 主持人收尾，随后一键进入逐回合复盘页（在后台轮询并逐轮回填反馈）。
  - 保留可选开关 **「逐轮等反馈模式」**（原地展示本轮结构化反馈后再继续），满足入门学习者按步纠偏诉求。
- **A4 · 证据化反馈工作台 + T3 自听对比闭环 + 折叠诚实性披露**
  - 新增 `GET /api/workplace/recording`（与 `/api/audio` 同级安全隔离：UserScope + Workplace entitlement + ConsentGate + tenant R2 前缀 + Byte-Range 播放）；`/api/workplace/feedback` 返回任务 `stage` 与对应 `recordingId`。
  - 新增纯函数解析器 `app/workplace/feedback-view.ts`：结构化解析「任务成功三态观察」「精确引文」「Register 改写」「修改原因」「下一步微练」「第六节自听时间点」与「第七节/T1 可靠性统计」。
  - 顶部任务成功标准按真实三态渲染：**`✓ 观察到`（绿）/ `◐ 部分观察`（琥珀）/ `○ 本次未观察`（灰）**，彻底消除全绿勾视觉撒谎。
  - 第六节自听对比直接挂载 **[▶ 听我的片段]**（精确锚定 `X.XXs ± 0.75s` 播放 `/api/workplace/recording?id=...`）+ **[▶ 听词典参考音]**（复用 `referenceAudioFor` 诚实来源链）。
  - 将 `Wilson 95% / headroom / 阈值倍数` 等统计细节折叠进 **「ⓘ 发音画像与 T1 可靠性技术说明」** `<details>` 抽屉（100% 完整保留，不减损诚实性，显著降噪）。
  - 异步等待态复用 IELTS `runningLabel` 细粒度中文阶段提示，替换生硬的 `queued · 每 2.5 秒轮询一次`。
- **A5 · 练习态折叠「本场小抄」抽屉**
  - 在 `practice` 视图内提供可展开/收起的「本场短语 · 语气三档 · 成功标准」参考抽屉，解决练前看完、进场全忘的断点。

### Phase B · 核心体验闭环（下一阶段）

- **B1 · 会议听力渐进脚手架**：三档字幕开关（盲听 / 仅英文 / 中英对照）+「自动连播到我发言」+ `0.85x / 1.0x / 1.15x` 语速调节。
- **B2 · 10 秒原位微练闭环 + `AttemptCompare`**：把教练第五节「下一步」变成可当场 10 秒跟录复练的迷你卡片并支持前后对比。
- **B3 · 职场原生异步写作工作台**：复用 IELTS `WritingLoop`（原文高亮锚点 + 问题卡 + 二稿 `diffWords`）+ PR Diff / Jira Ticket / Slack Update 原生体裁容器 + 实时词数/结构提示。
- **B4 · 短语/Register TTS 试听 + 个人「上会句库」**：扩展 `/api/workplace/tts` 支持已发布短语/阶梯安全合成与 R2 缓存；一键收藏常用句与一键复制。
- **B5 · 职场历史档案、主观就绪度自评与 `reports.tsx` 双轨看板**：接入「明天敢不敢用」主观自评（明确标注主观非分数）、历次反馈/录音回看、以及 `runner` Whisper IT 专业词表 `initial_prompt` 优化。

### Phase C · 角色纵深与留存飞轮 + V3.0 前瞻

- **C1 · 73 场会议台词自然度全量升级**：平均词数稳定 ≥40 词，主动提问 `act/ask` 覆盖率由 9.6% 提升至 ≥50%。
- **C2 · 四大角色高杠杆内容纵深**：
  - 项目经理（7→12 包）：高管延期升级、跨组依赖催办、会议控场/Parking Lot、Release Go/No-Go，写作扩充至 8+；
  - 产品经理（9→13 包）：高管/销售强势插话推回、数据/A/B 叙事、客户发现访谈、One-Pager；
  - 测试工程（12→14 包）："Works on my machine" 举证博弈、发布守门谈判、新增 `release-signoff` 体裁；
  - 开发工程（13→15 包）：PR 争议和平谈判、带指标/日志 60s Walkthrough；全 7 角色补齐「问答强化」。
- **C3 · 「5 分钟临阵磨枪」与本周排练包**：接入 `/api/workplace/assignments`，形成周循环。
- **C4 · V3.0 脱敏自定义明天会议背景排练**：允许用户输入 3 行脱敏要点定制专属排练简报（前置脱敏校验 + 成本护栏 + G1-W 机器盲评复验）。

---

## 3. 核心指标与护栏（自动化 + 行为观测）

- **北极星**：每周完成闭环排练并提升主观就绪度的会话数。
- **硬护栏**：诚实性规则违规 = 0（`workplaceContentViolation`）、`criteria_gaps = 0`、剧本连贯性 Lint 100% 通过、IELTS `test:review` 零回归、T2 音素断言保持关闭。
