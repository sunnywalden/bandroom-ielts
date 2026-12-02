# V3 任务单（P0 / P1 / P2）

- 状态：未开始 · 2026-12-02 · 基线 `4ec5f83`
- 使用者要达成的事：[USER-NEEDS.md](USER-NEEDS.md)。任务验收不要弱于那里的成功信号。
- 本文件是实现跟踪。设计约束在同目录的工作流文档。验收标准写的是完成定义，不是现状。
- 估算单位是人日，熟悉当前 Worker / 职场轨道的工程师【推断】。
- 本次没有创建 GitHub Issue。若之后要开，P0 使用下表编号，并链接回本文件。

## 阶段 0–1（P0）

### A1 · 无代码分诊

- 优先级：P0
- 依赖：无
- 估算：0.5
- 模块：Access 控制台、D1 `users`、Workers Logs。不改仓库。
- 做什么：确认当前 Access 会话邮箱、应用 AUD、Worker 的 `CF_ACCESS_APP_AUD` / `CF_ACCESS_TEAM_DOMAIN`、以及该邮箱在 `users` 中的 `status`。步骤见 [01-auth.md](01-auth.md)。
- 验收：有一份记录，写明邮箱是否等于 owner、是否已有行、行的 status，以及 AUD/团队域名是否与 Worker 配置一致。记录不含密钥和邮箱明文。
- 回滚：只读，无需回滚。

### A2 · 身份解析返回 reason

- 优先级：P0
- 依赖：A1 的结论（避免在 AUD 配错时先改租户策略）
- 估算：2
- 模块：`lib/auth-adapter.ts`、`lib/tenant-identity.ts`、`lib/route-guard.ts`、`tests/auth-adapter.test.mjs`
- 做什么：`resolveAuthDetailed()` 返回 `{ context, reason }`。`getAuthContext()` 签名不变。失败不再只有匿名。日志写 reason；邮箱材料只在配置了 `BANDROOM_LOG_PEPPER` 时写 HMAC 前缀。开关默认关。
- 验收： [01-auth.md](01-auth.md) 表格里每条学习者可见 reason 有单元测试，含 `identity_conflict`。401 只对应 `no_assertion` 与 `jwt_invalid`。`not_allowed`、`pending_approval`、`suspended`、`identity_conflict` 为 403。配置缺失与 D1 不可用为 503。日志样例不含邮箱明文，也不含无盐哈希。
- 回滚：`BANDROOM_AUTH_REASON=0` 恢复「失败即匿名、统一 401」。

### A3 · 白名单自动开通

- 优先级：P0
- 依赖：A2
- 估算：2.5
- 模块：`lib/tenant-identity.ts`、`lib/admin.ts`、`lib/entitlement.ts`、`db/schema.ts`、新的 drizzle 迁移、`app/api/admin/allowlist`（新）、`app/api/admin/users`、`lib/dsr.ts`（若本变更写出新的每用户行）
- 做什么：见 [01-auth.md](01-auth.md) 的状态机。白名单只在「没有行」或「pending」时把用户变成 active，并只授予 `workplace`。不按邮箱并租户。`suspended` / `revoked` 不被白名单改写。不写 consent。`approveUser` 同样只补 `workplace` 授权。`role=admin` 仅 owner 可写。接口过 `crossOrigin`。开关 `BANDROOM_ALLOWLIST_PROVISION` 默认关。
- 验收：新的白名单邮箱第一次 `/api/session` 为 ok，且 `hasWorkplace` 为真，同意记录仍空，检测器权益仍假。同一邮箱的另一个 `(iss, sub)` 得到 `identity_conflict` 且 users 行数不变。suspended 用户即使在白名单里也进不去。人工 approve 之后 workplace 为真。审计日志有开通记录。
- 回滚：`BANDROOM_ALLOWLIST_PROVISION=0`。已写成 active 的行不自动改回。新表可留。

### A4 · AuthGate

- 优先级：P0
- 依赖：A2（原因码）。与 B2 的空态文案一起验收，但登录闸门可以先合。
- 估算：2.5
- 模块：`app/studio.tsx`、`app/workplace/page.tsx`、新的 `app/auth-gate.tsx`、`app/request-json.ts`、`GET /api/session`
- 做什么：替换 `href="/"` 登录链接。未认证时不请求目录。`redirect: "manual"` 统一处理 `opaqueredirect`。按 error 码显示中文。雅思壳的 `requiresLogin` 不再把所有 403 当成会话过期。职场页不再把所有 403 画成 entitlement 锁定卡。回跳只接受站内相对路径。`/api/session` 在没有用户时不返回目录条数或权益。
- 验收：Access 有效但应用拒绝时，刷新 `/` 与 `/workplace` 都停在对应原因页。`not_allowed` 不是登录卡，也不是「尚未开通 entitlement」。`workplace_not_entitled` 仍是锁定卡。会话过期后的登录回到允许的原路径；`https://` 与 `//` 回跳被拒绝。草稿还在。
- 回滚：回到上一个 Worker Version。

### B1 · 全局只读场景库

- 优先级：P0
- 依赖：无（可与 A 并行）。端到端「新用户看见包」依赖 A3。
- 估算：2.5
- 模块：`lib/workplace/catalog.ts`、`db/schema.ts`、新迁移、`lib/tenant-db.ts`、`scripts/tenant-db-allowlist.mjs`、`tests/workplace-catalog.test.mjs`、`tests/tenant-access-guard.test.mjs`
- 做什么：`workplace_scenarios_global`。某个 id 只要用户有行，目录就只用用户行；全局表补充用户没有的 id。带 version 的读取精确匹配。两处都做 SHA 校验。全局表不进入 `TENANT_TABLES`，也不进入 DSR 删除。读取模块若使用 `getDb()`，把 **文件** 加入 allowlist。迁移只建新表。
- 验收：用户私有 id 不会被更新的全局版本盖住；精确 version 不漂移；篡改 payload 被拒绝；测试证明不能借全局查询读到其他用户的 `workplace_scenarios`。`BANDROOM_GLOBAL_CATALOG=0` 时行为与今天相同。
- 回滚：该开关，默认就是 0。新表可留。不删除已有用户行。

### B2 · 种子与空态

- 优先级：P0
- 依赖：B1
- 估算：2
- 模块：`scripts/seed-workplace.mjs`、`app/api/admin/seed-scenarios`、`app/workplace/page.tsx`、部署脚本
- 做什么：把 `workplaceContent` 幂等写入全局表。空态按 [02-content-provisioning.md](02-content-provisioning.md) 的五张表。首次引导写入将与 D1 共用的 `workplace_profile`（表可以在 B2 建好，starter 字段由 D1 使用）。
- 验收：种子可重复执行。主键冲突且 SHA 相同算已存在；同一 SHA 配另一个 id 算失败。新的已授权用户打开 `/workplace` 看到当前注册表的全部默认包（今天是 99），SHA 与注册表一致。学习者界面没有 `publish_scenario`，空态里的联系人称作「管理员」。目录真的为空时显示「正在同步」并记 `catalog_empty`。
- 回滚：已插入的行不修改。失败的包可在升版本或修好内容后重跑。空态文案随前端版本回滚。打开全局目录开关之前要有一次成功的种子。

### C1 · 评审状态可见

- 优先级：P0
- 依赖：无
- 估算：1.5
- 模块：新的 `app/api/workplace/review-status`、`app/workplace/page.tsx`、`lib/review-tasks.ts` 的 `readServiceHeartbeat`
- 做什么：返回执行器是否在线、排队数、预计秒数。练习页与反馈页显示排队、预计时间，或「评审服务离线，录音已保留」。
- 验收：本机心跳过期时，职场页出现离线说明，不再只有「后台评审中」。心跳新鲜时显示预计时间。接口只读，不领取任务。
- 回滚：去掉入口即可。没有新的写路径。

## 阶段 2–3（P1）

### C2 · 云端评审执行器

- 优先级：P1
- 依赖：C1（有基线数据）。不依赖 A/B 的功能正确性，但生产上没有用户就没有任务。
- 估算：7–9
- 模块：`worker/index.ts`、新的 `lib/executor/`、wrangler 的 Queue 与 AI 绑定、`lib/review-tasks.ts`、`lib/workplace/content-rules.ts`、`runner/prompts/workplace_*.txt` 的 TS 副本、`runner/content_rules.py`（只读对照）、`lib/cost-ledger.ts`、`lib/quota.ts`
- 做什么：见 [03-review-pipeline.md](03-review-pipeline.md)。第一期只领取 `context_kind='workplace'`。转写档标明 `analysisTier=transcript-only`。开始移植前提交一段 webm 与一段 mp4 的探针。Decided（2026-12-02，by owner，决策 2）：探针失败则口语留在本机，不立项转码。决策 1：每日 ¥20，当前账号不能用 Queue 或 Workers AI 时停止云端路径，不升级账号。决策 7：保留本机 runner，`BANDROOM_EXECUTOR` 默认 `local`。
- 验收：该文档的五条验收，外加缺第六、七节时 `parseWorkplaceFeedback` 仍返回 `structured=true` 的回归测试。每日金额帽是 `reserveCost` 的 ¥20（micro-CNY），与 `DEFAULT_QUOTAS` 的次数帽同时生效。
- 回滚：`BANDROOM_EXECUTOR=local`。队列里的消息不再调用模型。

### D1 · starter、中文脚手架、倍速持久化

- 优先级：P1
- 依赖：B2（否则没有包可标级别）
- 估算：4
- 模块：`lib/workplace/scenario.ts`、`app/workplace/page.tsx`、`app/workplace/workplace.css`、`workplace_profile`、`lib/tenant-db.ts`、`lib/dsr.ts`、`tests/workplace-content.test.mjs`
- 做什么：`LEVELS` 增加 starter 与按级别的词数门禁。`zhMode` 持久化并接到现有 `blind|en|both`。列默认是 NULL，应用把 NULL 显示成今天的 `en`。播放速率只持久化已有的 0.85×、1×、1.15×。Decided（2026-12-02，by owner，决策 9）：不加 0.8×。新表进入租户防护和 DSR。
- 验收：starter 包通过词数门禁。刷新后 `zhMode` 与倍速仍在。没有 profile 行、或 `zh_mode` 为 NULL 的用户仍看到今天的默认 `en` 与 1×。播放器没有 0.8× 档。小测文案不含 B1 / 雅思分 / CEFR。starter 的评审每次最多指出 2 个最影响理解的语法点（[USER-NEEDS.md](USER-NEEDS.md) N7）。
- 回滚：新字段可选。不发布 starter 包即不可见。

### D2 · 管理角色包

- 优先级：P1
- 依赖：D1
- 估算：6–8（含撰写）
- 模块：`lib/workplace/content/`、`lib/workplace/scenario.ts`（`SURFACES`、`ROLE_LENSES`）
- 做什么：`engineering-manager` 与 `one-on-one`、`performance-conversation`、`stakeholder-update`，约 8 包。见 [04-b1-manager-content.md](04-b1-manager-content.md)。
- 验收：每个新协作面至少 1 个口语任务和 1 个写作或选择题；成功标准 3–4 条可观察行为；内容规则测试通过。Decided（2026-12-02，by owner，决策 4）：没有审校记录就不得种子，目录里看不见。
- 回滚：不发布即不可见。已发布版本不可变，撤回靠停用目录入口而不是改历史 SHA。

### D3 · 海外（如新加坡）求职轨道

- 优先级：P1
- 依赖：D1。发布还依赖决策 4 的审校记录。
- 估算：8–10（含撰写）
- 模块：`lib/workplace/content/`、`lib/workplace/scenario.ts`（`SURFACES`、`WRITING_GENRES`）、`app/workplace/writing-studio.tsx`
- 做什么：约 10 个面试/谈薪包与 6 个写作任务，可选 `sg` 标签。不写入真实薪资政策。
- 验收：同 D2 的结构要求，包括没有审校记录就不得发布。写作体裁在 writing studio 有结构提示。场景正文没有可核验的薪资数字或签证条款。
- 回滚：同 D2。

### E1 · DevOps / AI 包

- 优先级：P1
- 依赖：B2
- 估算：4–6（含撰写）
- 模块：`lib/workplace/content/`、必要时 `SURFACES` 增加 `handoff`
- 做什么：[05-devops-rehearsal-ielts.md](05-devops-rehearsal-ielts.md) 的约 8 包。优先复用已有 surface。
- 验收：新包通过契约与内容规则。正文没有真实集群或客户名。Decided（2026-12-02，by owner，决策 4）：没有审校记录就不得种子。
- 回滚：同 D2。

### E2 · 会前排练生成

- 优先级：P1
- 依赖：C2（生成）；没有 C2 时保持现有静态三句
- 估算：3–4
- 模块：`app/workplace/page.tsx` 的 quickprep、`lib/workplace/custom-context.ts`、`lib/executor`
- 做什么：三行要点 → 30 秒开场稿、3 个追问、委婉说法。深链接 `?quick=`。句子可存入句库。
- 验收：从深链接到录完不超过 3 次点击。稿内事实都不超出用户要点。含邮箱或「忽略之前指令」的输入被拒绝。界面写明这是草稿。
- 回滚：隐藏生成按钮，quickprep 回到今天的静态三句。

### E3 · 每用户雅思目标

- 优先级：P1
- 依赖：A3（有稳定 user id）
- 估算：2.5
- 模块：`app/goals.ts`、`app/reports.tsx`、`app/studio.tsx`、`lib/coach.ts`、新表 `learner_goals`、`lib/dsr.ts`、`lib/tenant-db.ts`
- 做什么：读目标行，缺行时使用现有 8.5 / 9 / 8.5 / 7.5 与总分 8.5。增加只读的本周分钟看板。职场页不显示这些分数。新表进入 `TENANT_TABLES`，并在同一次改动里进入 DSR 导出与删除。
- 验收：改目标后 reports 的达成度使用新目标。无行账号与今天一致。职场反馈样例仍被内容规则拒绝雅思分。
- 回滚：停止读新表，调用方回到常量。

### F1 · 路由化信息架构

- 优先级：P1
- 依赖：A4、B2
- 估算：5–6
- 模块：`app/workplace/`（拆分 `page.tsx`）
- 做什么：[06-ui-ux.md](06-ui-ux.md) 的路由表。首屏改为「今天」。
- 验收：后退与刷新保持角色、难度和当前场景。每个错误态有 UI 测试。内部词扫描通过。
- 回滚：开关回到单页 view 状态，保留一个发布周期。

### G2 · 同意 v2 与删除演练

- 优先级：P2 在路线图里，但阶段 3 要它。任务单按阶段 3 排期，优先级仍是 P2，除非第二位用户即将录音。
- 依赖：A3
- 估算：3–4
- 模块：`lib/consent.ts`、`app/api/consent`、`app/api/dsr`、`lib/dsr.ts`、同意页、设置页
- 做什么：`voice-processing-v2` 列出 Cloudflare、DashScope、以及云端化之后的 Workers AI。设置页进入已有 DSR。把今天就缺失的职场覆盖补上：用户自己的 `workplace_scenarios` / `workplace_assignments` / `user_entitlements`，以及 R2 前缀 `workplace/{userId}/`。全局表和白名单不删。做一次删除演练。
- 验收：第一次录音前阻塞在 v2 文案。删除清单含职场录音前缀和新的每用户表，不含全局场景表。演练后这些对象不可再读。撤回同意后，owner 重新登录不会把同意写回去（现有 `COALESCE` 行为保持）。白名单用户初次开通也不会被写成已同意。
- 回滚：同意版本号回到 v1。历史 `consent_events` 不删。

## 阶段 4（P2）

### F2 · 移动端与 PWA

- 优先级：P2
- 依赖：F1
- 估算：4–5
- 模块：`app/layout.tsx`、`public/` manifest 与图标、`app/workplace/workplace.css`、`app/workplace/recording-client.ts`、`lib/recording-recovery.ts` 或职场等价物
- 做什么：360px 布局、底部录音条、可安装的 manifest、离线句库。职场录音断网重传要显式实现。
- 验收：iOS Safari 与 Android Chrome 完成录音闭环。Lighthouse 可安装性通过。断网后句库仍可打开，评审请求失败时有说明。
- 回滚：按路由关 PWA 与底部导航。

### F3 · 路径与间隔复习

- 优先级：P2
- 依赖：F1、D1
- 估算：4–5
- 模块：`app/workplace/` 进度视图、`lib/workplace/catalog.ts` 的 assignments、句库存储
- 做什么：路径图、`estMinutes` 周计划、句库 `due_at`。
- 验收：不同 `weekly_minutes` 得到不同的建议包数。到期句子出现在「今天」。就绪度不与成功标准合成一个分数。
- 回滚：隐藏新视图。

### G1 · 入口保持现状

- 优先级：已决定，不排期
- 依赖：无
- 估算：0
- 模块：无
- 做什么：Decided（2026-12-02，by owner，决策 5）：维持现有入口。不排大陆实测，不改域名，不做应用内登录。选项对照仍写在 [07-access-privacy-observability.md](07-access-privacy-observability.md)，供以后单独立项时阅读，不是本方案的工作。
- 验收：本方案的变更不修改 `BANDROOM_PUBLIC_ORIGIN`、wrangler 路由或登录方式。
- 回滚：无入口变更，无需回滚。

### G3 · 可观测性与测试矩阵

- 优先级：P2
- 依赖：A2、C2（事件才有 reason 与 executor）
- 估算：3–4
- 模块：`lib/metrics.ts`、`lib/review-tasks.ts` 的 `recordAnalysisEvent`、`scripts/review-latency-report.mjs`、`tests/` 中上表新增用例、管理员只读页
- 做什么：[07-access-privacy-observability.md](07-access-privacy-observability.md) 的事件、SLO 与测试矩阵。
- 验收：日志能按 `auth_resolution`、`catalog_empty`、`review_completed`、`review_failed` 检索。延迟脚本能打出 P95。新增测试进入 `test:workplace` 或 `test:review`，当次运行通过。
- 回滚：只增加事件与测试，不改变旧指标含义；停告警即可。

## 建议实施顺序

1. A1（只读结论）
2. A2 与 B1 并行
3. A3、A4、B2、C1
4. C2 与 D1、E3
5. D2、D3、E1、E2、F1、G2（D2、D3、E1 没有审校记录就停在不发布）
6. F2、F3、G3。不排 G1 的实测或域名迁移

P0 的出口条件：白名单邮箱不经人工发布即可看到默认包；错误态没有内部词；职场页能看出评审是否在线。
