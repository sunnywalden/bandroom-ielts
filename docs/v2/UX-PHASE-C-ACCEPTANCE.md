# UX Phase C · 生产浏览器验收走查（2026-12-01）

- 方式：owner 授权，驱动 owner 已登录 Chrome（CDP，`--remote-debugging-port` 模式）对 `https://bandroom.sunnywalden0209.workers.dev` 真实会话走查；数据面经 owner 会话 `fetch` 生产 API 交叉核验。
- 基线：Phase C 部署 Version `617cd6f5-2d27-4551-a50a-319a7377fc8b`（`main` @ `e2e853e`）。
- 截图与脚本：项目根 `bandroom/delivery-ux-phase-c/`（`accept-*.png`、`cdp_bridge.py`、`b`）。

## 1. 走查结论：通过（含 1 项已修复缺陷）

| 验收面 | 结果 | 证据 |
|---|---|---|
| **首页目录（C2）** | ✅ 99 张 `button.scard`；7 个新 surface 中文标签全在（风险升级与延期 / 干系人推回与博弈 / 发布 Go/No-Go 门禁 / 用户访谈与体感复盘 / 会议控场与打断 / 跨组依赖协商 / 数据与实验叙事）；tier 排序 每日高频→高频→次要·低频，首卡每日站会 | DOM 计数 + `accept-home-weekly.png` |
| **角色与持久化（A1 回归）** | ✅ 8 角色 chips；`?role=&scenario=` URL 路由；继续上次排练横幅；已练过徽标；路径感知导航「← IELTS 备考」 | DOM |
| **本周排练包（C3）** | ✅ 一键生成 3 场（入门→进阶→高阶）；`GET /api/workplace/assignments?weekKey=2026-W49` 返回 3 行持久化（async-message-devops@v2 / code-review-frontend@v7 / design-critique-frontend@v7）；**发现并修复卡片空白缺陷，见 §2** | API + DOM |
| **5 分钟临阵磨枪（C3）** | ✅ 三段式：STEP1 核心 3 句 + diplomatic TTS / STEP2 限时 30s 录音直连 grounded / STEP3 一键复制小抄；周包卡「⚡ 5 分钟磨枪」直达 | `accept-c4-custom-context.png` |
| **脱敏自定义背景（C4）** | ✅ 客户端守卫双向：含邮箱输入 → `⚠ 脱敏校验未通过：请移除邮箱地址，改用角色名`；干净输入 → `✓ 脱敏校验通过`（不可信背景注记）+「✓ 已启用定制背景」；小抄卡并入主题/目标；会议页继承启用态 | `accept-c4-custom-context.png` |
| **会议 v7 实战（C1）** | ✅ standup-backend@v7 生产脚本 6 回合：say 55–63 词 + `pm/close` 收尾；模拟徽标 + 诚实注记「参与者发言为剧本模拟（合成音色，非真人）」；无阻塞注记「录音提交后后台评审，连贯推进整场会议（无 band · 无虚假同事反应）」；本场小抄抽屉 | 生产 catalog API + DOM |
| **听力脚手架（B1 回归）** | ✅ 盲听隐藏剧本（body 641 字）/ 中英对照展开（1851 字）；0.85×/1×/1.15×；自动连播到我发言；逐轮等反馈开关 | DOM 分段测量 |
| **主动提问覆盖（C1）** | ✅ 生产 D1 含 `act/ask` 的会议包 **67 个**（与 72.8% 指标一致） | 生产 catalog API |
| **release-signoff 写作（C2）** | ✅ QA release-gate-qa「✍️ 异步写作 · release-signoff」→ 签核工作台：体裁徽标 + 词数区间 95–160 + 4 项结构脚手架 + 快捷插入（Decision/Tested scope/Known risks/Rollback trigger）；插入芯片词数 0→4 联动；首稿→二稿词级对照 | `accept-c2-release-signoff.png` |
| **问答强化（C2）** | ✅ 生产 11 个 conversation 包覆盖全 7 角色；escalation-project-manager「🎭 问答强化 · 高管延期升级 · 追问演练（会议子模式）」→ VP 高压追问 + 限时 45s 回合 + 诚实注记 | 生产 catalog API + DOM |
| **IELTS 零回归** | ✅ `/` 正常加载 IELTS STUDY STUDIO（LESSON 15/62、口语实验室、session plan），导航「职场英语 →」方向正确 | DOM |

## 2. 发现并已修复的缺陷：周排练包卡片空白（PR #89）

- **现象**：一键生成 / 单包加入后，周包卡 `<b></b>` 为空、无角色/难度 meta、无「去排练 / ⚡ 磨枪」按钮；刷新后恢复正常。
- **根因**：`POST /api/workplace/assignments` 返回 `{ assigned: boolean }`（`assignScenario` 契约），UI 却 `res.data.assigned ?? fallbackRow`——`true ?? row === true`，把布尔推入 `weeklyAssignments`，`a.scenarioId` 为 undefined。GET 返回规范行对象，故刷新掩盖。UI 测试 mock 返回行对象，掩盖了契约不一致。
- **修复**：`pinScenarioToWeek` / `generateWeeklyPack` 改为从刚发出的请求构造本地 `WeeklyAssignment`（服务端布尔确认落库，GET 下次加载返回规范行）。测试 mock 收紧到真实 `{ assigned: true }` 契约 + 回归断言（每卡非空标题 + 保留操作）。
- **验证**：red-green（旧 UI 命中新断言失败；修复后 19/19）；`test:review` 453/453 EXIT=0；`test:pronunciation-coach` EXIT=0。
- **交付**：PR #89 · `main` @ `ad13a6e`，部署 Version 见 §3。POST 即时渲染路径以回归测试为证（不改动 owner 周包数据做线上复现）；刷新路径与幂等生成提示线上复验。

## 3. 修复部署与复验

- 配置备份：`~/.config/bandroom/wrangler.prod-20261201T155551Z-weekly-fix.json`（mode 600）
- 部署 Version ID：**`e1cd590a-e0f6-45c1-ae9d-0ec8b84e7199`**（`main` @ `ad13a6e`，PR #89）
- 线上复验（owner 会话浏览器）：周包 3 卡标题/操作完整（异步消息 / Code Review 评论 / 设计评审，GET 路径）；一键生成幂等提示「本周（2026-W49）排练包已包含推荐的 3 场进阶练习。」，卡片状态无损；17/17 静态资产与本地构建逐字节一致，入口 HTML 零陈旧引用，主 chunk 升级为 `page-kQXoWeav.js`。

## 4. 红线保持

T2 音素断言关闭；无 band / 无假发音分 / 无虚构同事反应（会议与问答页诚实注记均在）；IELTS 轨道零回归；凭据未进入截图/文档/日志。
