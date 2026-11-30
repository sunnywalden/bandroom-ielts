# 设计评审后续阶段 · 交付证据（2026-11-30）

路线图：docs/v2/SCENARIO-DESIGN-REVIEW.md §3.1。逐阶段独立交付。

## 阶段二 · 学习路径与模式整合

- PR #79（merge 2d259d2）→ Worker 270f70fd-aac4-4983-bb31-4a93f34eeac0。
- 门禁：tests/workplace-ui.mjs 5 绿（jsdom 挂载真实页面 + 真实发布内容 fixture）；
  workplace 套件 87 绿；完整 test:review EXIT=0。
- 生产核验：unauth root 302→Access；MCP tools/list 19；/workplace 200；
  页面 chunk page-Bn5Hhos9.js 与通过测试的构建字节一致（含阶梯字符串）。
- 服务令牌在 learner 路由正确 fail-closed（owner_scope_required）——
  浏览器目视验收需 owner 登录（Access 登录墙按技能规则停下询问）。

## 阶段三 · 教学法增强

- 难度梯度：80 包 level（foundation 14 / working 47 / advanced 19），
  7 角色均跨三档；meetings v5 / 旗舰 v6 / async v2 重新发布。
- 反馈对齐根因修复（两层）：workplace rubric 从未到达 grounded 音频路径；
  且音频提交 response 为空、Whisper 转录不进入 prompt。修复后转录作为
  「学习者原话」注入 workplace prompt，音频引文门禁以转录为引用源。
- 门禁：runner 416 绿（含 test_workplace_grounded_gate.py：prompt 选择、
  IELTS 字节不变、转录注入、criteria 覆盖、引文约定）；workplace 套件绿；
  完整 test:review EXIT=0。
- 真实模型 trial（prod config + qwen3.8-max + Stage A/B 声学管线 +
  qwen3-tts-flash 合成学习者发言，standup-backend@v5 会议 act）：

  反馈「一、评估」逐条原文对照（节选）：
  > 进展与计划简洁对照
  > 观察到。学习者用 "Yesterday I finished the order's endpoint and the
  > contract tests are green" 交代昨日进展，用 "Today I am writing the
  > migration script" 说明今日计划，结构清晰。
  >
  > 风险提前暴露并量化影响
  > 部分观察。学习者提前暴露了迁移脚本的风险（"I want to flag early that
  > it locks the table"），但量化信息在转录中缺失具体数字（"for about
  > minutes"），影响程度不够精确。
  >
  > 带上需要的决定与责任人
  > 观察到。学习者明确指出了责任人与所需决定："so I need DBA review and
  > a decision on the off-peak window before release day"。
  >
  > 不展开实现细节
  > 观察到。学习者仅提及 "migration script" 和 "locks the table"，
  > 未深入代码或底层逻辑细节。

  三态观察诚实（含对 Whisper 漏词的「部分观察」）；建议改写参照
  registerLadders diplomatic 档；韵律观察仅用已校准证据；
  criteria gaps=[]；无 band / 无水平声称 / 无虚构同事反应。

## 阶段四 · 架构与角色旅程

- 旗舰会议迁移至 meetings.ts（73 会议单一来源）；单一版本策略。
- SHA 稳定性：迁移前后 80 包 (version, sha256) 逐一相等 → 无需重新发布，
  生产目录零变化（不可变红线）。
- 角色旅程审计 docs/v2/ROLE-JOURNEY-AUDIT.md：7 角色旅程连贯，缺项为
  参与矩阵有意边界；新增架构/旅程/边界回归测试。
- 门禁：workplace 套件绿；完整 test:review EXIT=0。
- PR #81（merge 4a46a79）→ Worker f6337620-b3b0-407a-ae50-bc31543bb329。
- 生产核验：unauth 302；页面 chunk 与构建字节一致；目录 80 id、
  与统一后构建零 SHA 差异（无需重新发布，符合不可变红线）。

## 验收状态与待 owner 一步

三阶段均已部署并数据面核验；每阶段开 24h 观察窗（launchd 评估，
verdict 只在窗口结束后写）。功能验收已含真实模型 trial（阶段三）。
剩余一项需 owner 本人：Access 登录墙按技能规则不可绕过——owner 登录
生产 /workplace 后可做目视验收（阶梯 UI / 难度筛选 / 标准对照面板），
并提交一次真实录音 attempt 验证生产 runner 的新反馈管线端到端。
服务令牌在 learner 路由的 fail-closed（owner_scope_required）已验证正确。
