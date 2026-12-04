# Bandroom V3 修复与优化设计方案（P0/P1/P2）

- 状态：设计稿 v1 · 2026-12-02 · **只记录设计，本目录不改应用代码**
- 基线：`main` @ `4ec5f83`（`docs(v2): record UX Phase C production browser acceptance + weekly pack fix`）
- 来源：针对仓库现状与 `docs/v2`（PRD、会议设计、交付/验收报告）整理的修复方案；本目录在落地时按当前代码逐条复核了【代码】断言
- 上游：[`docs/v2/PRD.md`](../v2/PRD.md) · [`docs/v2/SYSTEM-DESIGN.md`](../v2/SYSTEM-DESIGN.md) · [`docs/v2/UX-PHASE-C-DELIVERY.md`](../v2/UX-PHASE-C-DELIVERY.md) · [`docs/v2/UX-PHASE-C-ACCEPTANCE.md`](../v2/UX-PHASE-C-ACCEPTANCE.md)
- 下游：[`BACKLOG.md`](BACKLOG.md)（可执行待办）· [`VERIFICATION.md`](VERIFICATION.md) · [`OPEN-DECISIONS.md`](OPEN-DECISIONS.md)

本套文档把登录、内容供给、评审可靠性、学习者内容、界面、大陆访问与隐私拆成可独立验收的工作流。实现时以 [`BACKLOG.md`](BACKLOG.md) 为任务单，以各工作流文档为设计约束。

## 与旧文「V3.0」的关系

`docs/v2/UX-ENHANCEMENT-ROADMAP.md` 里的「V3.0」指两件事：`architect` / `designer` / `interview` 内容后置，以及「脱敏自定义明天会议背景」。后者已在 Phase C4 落地（`lib/workplace/custom-context.ts`）。本目录的 V3 是 2026-12-02 的修复与优化方案，不收回那份后置决定里的 `architect` / `designer`；`interview` 求职轨道在 [04-b1-manager-content.md](04-b1-manager-content.md) 里重新立项。

## 标记

| 标记 | 含义 |
|---|---|
| 【代码】 | 在基线 `4ec5f83` 的实现里读到的事实，带文件位置 |
| 【文档】 | README、wiki、`docs/v2` 的自述，不等于线上现状 |
| 【推断】 | 根据代码和上下文做的判断，需要实测才能当结论 |
| 【你提供】 | 来自方案作者记录的操作者描述（Access 策略时序、团队域名、AUD） |
| 【待核实】 | 本仓库里没有证据，列为验证项 |
| 【代码核实】 | 本次对照当前树之后写下的结论；若与原稿不同，以本节为准 |

## 一句话

学习者看到的「登录按钮像没反应」「接口 `sign_in_required`」「目录是空的」来自两道分开的门，又被界面叠在一起：身份解析的任何失败都被收成匿名用户，目录又按用户逐份发布。先让失败说清原因，并让默认场景包不依赖逐用户发布；评审脱离本机 runner 放在这两件事之后。

## 登录根因（本次结论）

详细路径见 [01-auth.md](01-auth.md)。结论先写在这里：

1. `/workplace` 上同时出现「错误：sign_in_required」和「尚无已发布的场景」，对应的是目录接口返回了 **非 403 的失败 JSON**，页面把 `error` 原样写出来，同时 `scenarios` 仍是空数组，空态文案无条件渲染。【代码】`app/workplace/page.tsx` 第 351–378 行、第 1165–1166 行。
2. 字符串 `sign_in_required` 只在 `lib/route-guard.ts` 的四个 scope 函数里、且 **`context.user` 为空** 时以 401 返回。请求已经进了 Worker 并被编成 JSON。它不是 Access 边缘把浏览器 302 到登录页（那种情况下 `requestJSON` 更常解析失败，文案会变成 `catalog_load_failed` 或停在「加载中…」）。
3. `context.user` 为空，是因为 `resolveAuthContext` 把「没有 `Cf-Access-Jwt-Assertion`」以及 `accessJwtContext` / `resolveIdentity` / `resolveTenant` 的全部分支失败，都收成 `anonymous()`，且 **没有任何失败日志**。【代码】`lib/auth-adapter.ts`。
4. 职场 entitlement 不是这一屏的原因。未授权走的是 403 `workplace_not_entitled`，页面会换成锁定卡并直接 return，不会再画空目录。【代码】`lib/workplace/entitlement.ts`、`app/workplace/page.tsx` 第 352、949–955 行。非 owner 在没有显式 grant 时默认拒绝。【代码】`lib/entitlement.ts` `hasEntitlement`。所以身份一旦被放行，下一块屏是锁定卡，除非开通时同时 `grantEntitlement(..., "workplace")`。
5. 雅思壳上的「登录学习空间」是 `<a className="primary" href="/">`。【代码】`app/studio.tsx` 第 314–320 行。Access 会话仍有效时，这次导航不会重新发起登录，Worker 会再次解析同一枚 JWT，再次变成匿名，卡片原样回来。按钮文案写「会话已过期时会先跳转登录页」，只在 Access 会话真的失效时成立。
6. 2026-12-01 的 owner 浏览器验收在当时的 `workers.dev` 主机上看到了 99 张场景卡，说明 **当天、该主机、owner 身份** 的 Access JWT 验签与目录读取是通的。【文档】`docs/v2/UX-PHASE-C-ACCEPTANCE.md`。Owner 路径只比对 `BANDROOM_OWNER_EMAIL`，不走域名白名单，也不要求 D1 里已有 `active` 行（写 users 行失败仍返回 owner）。【代码】`resolveIdentity`。具体主机名不写入仓库。

**最可能的原因：** 在 owner 的 Access JWT 路径仍然有效的前提下，第二位使用者的登录邮箱不是 `BANDROOM_OWNER_EMAIL`。`resolveTenant` 要么因域名不在 `BANDROOM_ALLOWED_EMAIL_DOMAINS` 且不在管理员名单里直接返回 null，要么为允许域名插入 `status='pending'` 的行，随后 `resolveIdentity` 因 `status !== "active"` 返回 null。两条都会变成同一个 401 `sign_in_required`。AUD / 团队域名配错仍可能，但更弱：它会让 **同一 Worker 上的 owner** 一起验签失败，与 12 月 1 日验收不符，除非生产配置在那之后改过，或第二位使用者打到了另一个主机。这一点必须用 [A1 分诊](01-auth.md) 确认，不能靠这段判断直接改生产配置。【推断】

修复时不要按邮箱把新的 `(iss, sub)` 并进已有租户。邮箱在这套代码里不是身份键。见 [REVIEW.md](REVIEW.md) 与 [01-auth.md](01-auth.md)。

空目录是下一层、独立的问题：即便身份与 entitlement 都通过，`listCatalog` 仍只读该 `user_id` 的行，新用户没有已发布行。【代码】`lib/workplace/catalog.ts`。见 [02-content-provisioning.md](02-content-provisioning.md)。

## 代码核实后的更正

原稿里多数【代码】定位是对的（登录链接、401 折叠、目录按用户过滤、租约常数、99 包注册表、目标分常量）。下面这些以本次阅读为准：

| 原稿 | 核实结果 |
|---|---|
| 身份失败「9 种路径」 | 作为给学习者看的原因码分类可以用。源码里的 `return null` 多于 9 处，外加 `resolveAuthContext` 与 `getAuthContext` 的 `catch`。D1 查询抛错不是在 `resolveTenant` 里被 catch，而是冒泡到 `resolveAuthContext` 后变成匿名。另有：runner/coach 的 `common_name` 匹配但没配 `BANDROOM_OWNER_USER_ID`；claims 没有 email；`iss`/`sub` 为空。详见 [01-auth.md](01-auth.md) |
| `scripts/tenant-db-allowlist.mjs` 是「表白名单」 | 该文件是 **允许 `import { getDb }` 的源文件清单**。必须带 `user_id` 谓词的表在 `lib/tenant-db.ts` 的 `TENANT_TABLES`（含 `workplace_scenarios`）。全局表应留在 `TENANT_TABLES` 之外；读取它的模块若使用无租户 `getDb()`，才把 **那个文件** 加进 allowlist。见 [02-content-provisioning.md](02-content-provisioning.md) |
| 播放「只有 ▶」；中英并列常显 | 会议视图已有 `PLAY_RATES = [0.85, 1, 1.15]`，字幕模式已有 `blind` / `en` / `both`，默认是 `en`，且只存在组件 state 里，没有按用户持久化。【代码】`app/workplace/page.tsx` 第 84–85、238、1632–1642 行。验收记录也写了 0.85×/1×/1.15× 与盲听/中英对照。【文档】`UX-PHASE-C-ACCEPTANCE.md`。D1 只持久化现有三档，不增加 0.8×（决策 9），并把 starter 的中文默认写成全显 |
| 职场页登录卡标题是 IELTS STUDY STUDIO | 这行眉题在雅思壳的登录卡上：`app/studio.tsx` 第 315 行 `Bandroom · IELTS Study Studio`。`/workplace` 自己的 401 不渲染这张卡，只显示原始错误码和空目录；403 才是「职场英语轨道」锁定卡 |
| `feedback-view.ts` 缺第六、七节会导致解析失败【待核实】 | 已核实：不会抛错。`structured` 由第一节至第五节或成功标准匹配决定，第六、七节缺失只是空的自听/披露。云端转写档可以不写声学节，但要加测试把这个宽容行为固定住。见 [03-review-pipeline.md](03-review-pipeline.md) |
| 迁移固定为 `drizzle/0018` 与 `0019` | 当前最新迁移是 `drizzle/0017_workplace_catalog.sql`。`docs/v2/IMPLEMENTATION-PLAN.md` 曾把 0018 预留给尚未落地的对话状态机。实现时占用 **当时下一个未使用编号**，不要写死 |
| `docs/v2/SYSTEM-DESIGN.md` 把 `workplace_scenarios` 称作全局目录 | 与实现不符。0017 与 `catalog.ts` 的注释都是 **每用户一行**。本方案按代码，不按那句设计旧文 |
| runner「约 1 万行、launchd 每 5 分钟」 | `runner/*.py` 合计 12825 行（不含 tests）。`config.example.toml` 仍有 `interval_seconds = 300`（注释写 cron 每 5 分钟）；`runner/orchestrator.py` 另有常驻 daemon，用 KeepAlive 重启，不再依赖 300 秒一轮。两套都在，部署时以线上实际启动方式为准【待核实】 |
| 「453 项测试」 | 这是 2026-12-01 验收记录里 `test:review` 的结果（`UX-PHASE-C-ACCEPTANCE.md`），不是 `package.json` 里的常量。本次文档 PR 没有重跑 |
| 99 包 / 481 行 | 注册表 **99** 包已在源码复核（角色计数与交付报告一致）。481 行是交付报告对 **当时生产 D1** 的描述，本次未连生产库【文档】 |
| `listCatalog` 也会校验 SHA | 只有 `readScenario` 重算 SHA 并在不一致时返回 null。`listCatalog` 直接返回 payload。全局目录的浏览路径也要补上同样的失败关闭 |
| 会前排练是新视图 | `view === 'quickprep'` 已是「5 分钟临阵磨枪」，并且 C4 脱敏要点已经接到提交链路。E2 是在这个视图上加「根据三行要点生成开场稿」，不是新造一个 view |
| 职场录音是否复用 `recording-recovery`【待核实】 | 职场页没有引用 `app/speaking-recovery.tsx` 或 `listRecoverable`。`app/api/workplace/recording/route.ts` 只复用了 `uuid`。离线重传仍是未做的事 |
| `app/workplace/page.tsx` 1859 行、view 联合类型、`syncUrl` | 与当前文件一致（1859 行；`map \| phrasebook \| progress \| scenario \| quickprep \| practice \| feedback`） |

未改动的【代码】要点（抽查通过，工作流文档里保留原定位）：`signin-with-chatgpt` 302 到 `/`；`workplace_scenarios` 主键 `(user_id, id, version)` 与 `(user_id, sha256)` 唯一；`LEASE_MS` / `MAX_ATTEMPTS` / `MAX_AGE_MS` 在 `lib/review-tasks.ts` 第 3–5 行；`claimNextReviewTask` 不按 `context_kind` 过滤，索引 `review_tasks_context_due` 存在；`worker/index.ts` 只有 `fetch` 与每日 `scheduled`（样例 cron `0 3 * * *`）；`wrangler.own.jsonc` 样例 `workers_dev: false` 且 `observability.enabled: true`；`app/goals.ts` 写死 L8.5 R9 W8.5 S7.5、总分 8.5，并被 `reports.tsx`、`studio.tsx`、`lib/coach.ts` 引用；`SURFACES` 含 `interview` 但注册表没有该 surface 的包；`project-manager` 12 包、`devops` 15 包；内容树里没有 LLM / GPU / inference 关键词；`DEFAULT_QUOTAS` 为每日提交 40、模型调用 120、并发 2；`voice-processing-v1`；TTS 打 `dashscope.aliyuncs.com`；`public/` 没有 Web App Manifest（只有 `favicon.svg` 与 `engineering-review.html`）。

两位使用者要达成的事见 [USER-NEEDS.md](USER-NEEDS.md)。做任务单里的项时，用该文档的成功信号验收，不要另做文档里写明不做的事。

## 文档地图

| 文档 | 内容 |
|---|---|
| [01-auth.md](01-auth.md) | P0 登录与身份：原因码、白名单开通、AuthGate |
| [02-content-provisioning.md](02-content-provisioning.md) | P0 全局只读场景库、种子、空态 |
| [03-review-pipeline.md](03-review-pipeline.md) | P0 评审状态可见，P1 云端执行器 |
| [04-b1-manager-content.md](04-b1-manager-content.md) | P1 starter、中文脚手架、管理角色、海外求职 |
| [05-devops-rehearsal-ielts.md](05-devops-rehearsal-ielts.md) | P1 DevOps/AI 包、会前排练、每用户雅思目标 |
| [06-ui-ux.md](06-ui-ux.md) | P1/P2 信息架构、移动端、文案与错误态 |
| [07-access-privacy-observability.md](07-access-privacy-observability.md) | P2 大陆访问、同意 v2、可观测与测试矩阵 |
| [08-dual-track-ux-upgrade.md](08-dual-track-ux-upgrade.md) | P1/P2 双轨统一壳层、并列首页与前端架构评审闭环方案（PR 1–3） |
| [USER-NEEDS.md](USER-NEEDS.md) | 职场轨道的使用者、要完成的事、Must/Should/Could |
| [BACKLOG.md](BACKLOG.md) | P0/P1/P2 任务单：验收、模块、依赖、估算 |
| [VERIFICATION.md](VERIFICATION.md) | 13 项验证清单 |
| [OPEN-DECISIONS.md](OPEN-DECISIONS.md) | 九项产品选择，均已于 2026-12-02 由产品负责人定为安全默认 |
| [REVIEW.md](REVIEW.md) | 设计自审与闭环。每条发现都已改入正文，或写明不改的理由 |

## 分阶段路线图

时间锚点是 2026-12-02。人日是熟悉这套代码的工程师的粗估【推断】，合计约 65–90 人日，其中内容撰写约 18–24 人日。阶段是交付顺序，不是日历承诺。大陆迁移不在本方案内（决策 5）。C2 的 7–9 人日不含转码；探针失败则口语留在本机（决策 2）。

| 阶段 | 顺序 | 目标 | 包含 | 出口条件 |
|---|---|---|---|---|
| 0 | 最先 | 知道为什么 401 | A1 | 写下 Access 邮箱、AUD、D1 租户状态三者的对应关系 |
| 1 | 随后一批 | 两位使用者都能进来、看到内容、知道评审在不在 | A2 A3 A4 B1 B2 C1 | 白名单邮箱无需人工发布即可看到当时注册表里的每个默认包；学习者界面没有内部词；评审状态可见 |
| 2 | 状态可见之后 | 职场文字评审可以不依赖本机；起步级可用 | C2、D1、E3 | 职场文字达到 [03](03-review-pipeline.md) 的时延预算；口语仅在音频探针通过时走云端，否则留在本机；starter 与 zhMode 可用；雅思任务仍由本机 runner 完成 |
| 3 | 内容与壳 | 管理/求职内容与路由化体验 | D2、D3、E1、E2、F1、G2 | 管理、求职与 DevOps/AI 包已写完；有审校记录才发布，否则保持不可见；会前排练可用；路由化完成；同意 v2 上线 |
| 4 | 稳定 | 移动端、路径、观测。入口保持现状 | F2、F3、G3 | 360px 宽走完录音闭环；PWA 可安装；SLO 事件可检索。不改域名，不做应用内登录 |

入职排练（E 类）排在求职包（D3）前面。求职内容可以放在阶段 3。

## 工作项一览

完整验收标准、模块、依赖与回滚在 [`BACKLOG.md`](BACKLOG.md)。

| 编号 | 级别 | 名称 | 人日【推断】 | 依赖 |
|---|---|---|---|---|
| A1 | P0 | 无代码分诊：Access 邮箱 / AUD / 租户状态 | 0.5 | 无 |
| A2 | P0 | 身份解析返回 reason，失败不再折叠成匿名 | 2 | A1 |
| A3 | P0 | `access_allowlist` 自动开通并授予 workplace | 2.5 | A2 |
| A4 | P0 | AuthGate，替换 `href="/"` 登录链接 | 2.5 | A2 |
| B1 | P0 | 全局只读场景库 + 每用户回退 | 2.5 | 无 |
| B2 | P0 | 种子发布 + 空态 / 首次引导 | 2 | B1 |
| C1 | P0 | 职场页可见评审排队与执行器心跳 | 1.5 | 无 |
| C2 | P1 | 云端评审执行器（Queue + ASR + LLM），支持 hybrid | 7–9 | C1 |
| D1 | P1 | starter 级别、中文脚手架持久化、现有倍速写入档案 | 4 | B2 |
| D2 | P1 | engineering-manager 透镜与 1:1 / 绩效 / 汇报包 | 6–8 | D1 |
| D3 | P1 | 海外（如新加坡）求职轨道 | 8–10 | D1 |
| E1 | P1 | DevOps / AI 团队场景包与值班交接 | 4–6 | B2 |
| E2 | P1 | 会前 5 分钟排练：由要点生成开场稿 | 3–4 | C2 |
| E3 | P1 | 每用户雅思目标，替换写死的 `goals.ts` | 2.5 | A3 |
| F1 | P1 | 信息架构与 URL 路由化 | 5–6 | A4、B2 |
| F2 | P2 | 移动端、录音条、PWA、离线句库 | 4–5 | F1 |
| F3 | P2 | 路径图、间隔复习、按分钟的周计划 | 4–5 | F1、D1 |
| G1 | — | 不改入口（决策 5，已决定） | 0 | 无 |
| G2 | P2 | 隐私同意 v2、导出与删除自检 | 3–4 | A3 |
| G3 | P2 | 可观测性与测试矩阵 | 3–4 | A2、C2 |

本次没有另开 GitHub Issue：跟踪以 `BACKLOG.md` 为准。
