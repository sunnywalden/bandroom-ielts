# V2 交互式语音排练 — 模拟真实场景 · 多角色互动

Owner request 2026-11-30: 把 /workplace 的「说（即将开通）」变成可用的语音排练，
并支持模拟真实会议场景的多角色互动。标准流程：设计 → 实现 → 测试 → 交付。

## 目标与非目标

**目标**
1. 语音通道接通：现有 `spoken-turn` 任务可录音 → 上传 → 提交 → grounded 反馈。
2. 多角色对话模拟：新增 `conversation` 任务类型 —— 剧本驱动的会议模拟，
   系统扮演多个同事角色（前端 / QA / PM…），学习者按回合语音回应。
3. 复用既有管线：submitReview → review_jobs → runner MCP → feedback，
   以及 SessionRecorder 组件与 T1 prosody / T3 self-listen grounded 路径。

**非目标**
- 不做自由对话 AI（对手台词全部为 authored 剧本，确定性、可审计、零幻觉）。
- 不做 T2 音素断言（已退役，绝不重开）。
- 不做实时语音流式识别；沿用整段录音上传 + runner 转写评审。
- IELTS 轨道零改动（数据级与提示词级零回归）。

## 诚实性护栏（最高优先）

- 对手台词在 UI 上**显式标注「模拟角色 · 剧本」**，永远不呈现为真实同事反应。
- runner 对话 rubric 明确：剧本是模拟上下文，不是观察；禁止声称学习者
  「说服了团队 / 同事感到满意」，禁止把剧本台词归因为真实人物反应。
- 反馈仍只断言学习者自己的输出（clarity / register / precision /
  actionability / structure），证据引用学习者转写原文；
  `workplaceContentViolation` 四条规则（band / level / fabricated colleague /
  uncited evidence）原样适用，新增测试覆盖对话场景。
-  prosody 只作观察性描述；无发音分数、无 band。

## 架构

### PR A — 语音通道（spoken-turn 启用）

1. `lib/audio-format.ts`：从 `app/api/audio/route.ts` 抽出纯函数 `audioFormat`
   （行为逐字节不变，IELTS 路由改为 import；既有音频测试守护）。
2. `app/api/workplace/recording/route.ts`（新路由，purpose-bound）：
   - POST 音频字节；header `X-Bandroom-Account` / `X-Bandroom-Scenario`
     （必须存在于该学员目录）/ 可选 `X-Bandroom-Turn`。
   - consentGate → 格式校验 → 音频配额 → R2 `workplace/{userId}/{id}`，
     customMetadata `{purpose:"workplace", scenarioId, turnIndex?, digest}`。
   - `onlyIf` 幂等 + head 比对（镜像 /api/audio 模式）。
   - attempt API 已校验该 metadata（purpose + scenarioId），无需改动即可绑定。
3. UI：`app/workplace/page.tsx` 练习视图对 spoken-turn 渲染 SessionRecorder
   （limit = timeLimitSec），onClip → 上传 → recordingId → 提交按钮启用；
   提交体 `{recordingId, response:""}`。场景页 🎙 按钮解除 disabled。
4. 测试：`tests/workplace-recording.mjs`（内存 SQLite + mock BUCKET 夹具，
   镜像 coach-audio.mjs）：上传成功 / metadata 绑定 / scenario 不存在拒绝 /
   格式拒绝 / 幂等重传 / consent fail-closed。

### PR B — 多角色对话模拟（conversation）

1. 契约（`lib/workplace/scenario.ts`，additive）：
   ```
   conversationTurn =
     | { kind:"counterpart"; role; en; zh; intent }   // 模拟同事台词
     | { kind:"learner"; brief; timeLimitSec; focus } // 学习者回合
   conversationTask = { kind:"conversation"; title; roles:[{key,label}];
                        turns:[...] }  // 3–12 回合，≥2 个对手角色，
                                       // 以 counterpart 开场，learner ≤4
   ```
2. attempt API：可选 `turnIndex`；conversation 任务必须指向 learner 回合；
   recording metadata turnIndex 绑定；conditions 记录 turnIndex。
3. `lib/workplace/review-context.ts`：conversation 分支输出
   `conversation: { title, roles, history（截至本回合前的剧本）,
   learnerTurn:{index,brief,timeLimitSec,focus} }` —— 服务端权威切片，
   客户端无法注入 rubric / 剧本。
4. runner：新提示词 `workplace_conversation_rubric.txt`（诚实性护栏同上）；
   `content_rules.rubric_name(track, context_kind, task_kind=None)` additive
   扩展，IELTS 选择路径逐字节不变；镜像测试。
5. UI：对话视图 —— 聊天气泡（对手：角色名 + 「模拟」徽标 + en + zh），
   学习者回合卡片内嵌 SessionRecorder；逐回合提交 → 反馈 → 推进；
   末回合后显示逐回合反馈汇总（不做总体 proficiency 断言）。
6. 内容：3 个旗舰包升级 v2 追加 conversation 任务（kickoff-backend /
   standup-frontend / design-critique-backend），每包 2–3 个学习者回合、
   2–3 个对手角色。已发布 (id,version) 不可变 → v1 行保留，v2 新发布；
   UI 目录按 id 去重显示最新版本。
7. 测试：剧本契约（多角色 / 交替 / 上限）、context 切片权威性与边界、
   attempt turnIndex 校验、runner rubric 选择与诚实性、80 包矩阵不变。

## 交付与验证

- PR A、PR B 分别合并（standing authorization）；一次 build + deploy
  （workers.dev，现有 prod config，时间戳备份）。
- v2 包经 /mcp coach 路径 publish_scenario 发布；D1 复核版本与 SHA。
- API 级测试 + bundle 校验为证据；浏览器 UI 走 Access 墙 —— 按 skill
  约定停在墙前请 owner 自验（或 owner 提供已登录会话）。
