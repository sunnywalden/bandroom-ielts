# Bandroom V3 完整交付报告

- **交付日期**：2026-12-02
- **主干基线**：`4b48867`（交付 PR：[PR #95](https://github.com/sunnywalden/bandroom-ielts/pull/95)、[PR #96](https://github.com/sunnywalden/bandroom-ielts/pull/96)、[PR #97](https://github.com/sunnywalden/bandroom-ielts/pull/97)）
- **线上 Worker 版本**：`d2127b8e-ffd1-45e1-9d2c-e7c4e6945d38`（Worker `bandroom`，P1 阶段曾部署 `765bab72-dc68-4412-a781-1b9a0ac04337`）
- **决策约束遵循**：严格遵守 [OPEN-DECISIONS.md](OPEN-DECISIONS.md) 全部 9 项锁定决策与公开仓脱敏红线（不含真实姓名、邮箱、雇主、Access AUD 或私钥；发音 T2 音素断言保持关闭；职场轨道无雅思/CEFR 分数与编造同事反馈）。

---

## 1. BACKLOG 完成总览（P0 → P1 → P2）

| 编号 | 事项 | 阶段 | PR / 合并提交 | 线上与开关状态 | 说明与验收状态 |
| --- | --- | --- | --- | --- | --- |
| A1 | 无代码分诊 | P0 | —（运维只读核查） | 完成 | 核实 Access team/AUD/D1 `users` 一致，记录留存于私有配置，未入公开仓 |
| A2 | 身份解析返回 reason | P0 | PR #95 (`384f8c8`) | `BANDROOM_AUTH_REASON="1"`、`BANDROOM_LOG_PEPPER` Secret | `resolveAuthDetailed()` 区分 `no_assertion`/`jwt_invalid` (401) 与 `not_allowed`/`pending_approval`/`suspended`/`identity_conflict` (403) 及 503 |
| A3 | 白名单自动开通 | P0 | PR #95 (`384f8c8`) | `0018_access_allowlist.sql` 已应用；`BANDROOM_ALLOWLIST_PROVISION="1"` | 仅授予 `workplace` 权益，不写入同意，同邮箱跨 `(iss, sub)` 拒绝为 `identity_conflict` |
| A4 | AuthGate | P0/P2 | PR #95 (`384f8c8`) + PR #97 (`4b48867`) | 已上线 | 统一 `redirect: "manual"`、站内安全回跳、按 reason 中文卡片、非 PII `报告问题` 诊断片段 |
| B1 | 全局只读场景库 | P0 | PR #95 (`384f8c8`) | `0019_workplace_global_catalog.sql` 已应用；`BANDROOM_GLOBAL_CATALOG="1"` | `workplace_scenarios_global` 读取加 SHA 校验；租户私有 ID 优先，不进入 DSR 删除 |
| B2 | 种子与空态 | P0/P1 | PR #95 (`384f8c8`) + PR #96 (`45a4e2c`) | D1 已幂等写入 **107** 条（107 distinct id / 107 distinct sha256） | 使用 `seedableWorkplaceContent`；真目录为空时展示同步中并记录 `catalog_empty` |
| C1 | 评审状态可见 | P0/P1 | PR #95 (`384f8c8`) + PR #96 (`45a4e2c`) | 已上线 | `GET /api/workplace/review-status` 只读返回执行器在线、排队数与 ETA；支持离线保留说明 |
| C2 | 云端评审执行器 | P1/P2 | PR #96 (`45a4e2c`) | `bandroom-workplace-review` Queue + DLQ + `AI` 绑定 + `BANDROOM_EXECUTOR="hybrid"` | 仅处理 `context_kind="workplace"`；转写档标注「基于转写文本，未做声学分析」；日成本上限 ¥20 (`DAILY_BUDGET_CAP_MICRO_CNY`)；`hybrid` 下本机在线时口语延迟 45s 入云队列（真机音频探针待真实音频验证） |
| D1 | starter、中文脚手架、倍速持久化 | P1 | PR #96 (`45a4e2c`) | `0020_workplace_profile_and_goals.sql` 已应用；8 个 `starter` 包已种子 | `workplace_profile` 默认 `zhMode=null`（UI 显示仅英文）；严格限制倍速 `0.85 \| 1 \| 1.15`（拒绝 `0.8`）；`GET` 不自动写库 |
| D2 | 管理角色包 (`engineering-manager`) | P1 | PR #96 (`45a4e2c`) | 已编写并单测，**按决策 4 暂未入种子** | 共 8 包，保留于 `lib/workplace/content/review-manifest.ts` 审校门禁之后，待真人审校签署后重跑种子发布 |
| D3 | 海外求职轨道（面试 + 写作体裁） | P1 | PR #96 (`45a4e2c`) | 已编写并单测，**按决策 4 暂未入种子** | 共 10 面试 + 6 写作包，`writing-studio.tsx` 已适配 4 种体裁结构提示；待审校签署后发布 |
| E1 | DevOps / AI 基础设施包 | P1 | PR #96 (`45a4e2c`) | 已编写并单测，**按决策 4 暂未入种子** | 共 8 包，含推理服务故障/评估对比等无敏感实体脚本；待审校签署后发布 |
| E2 | 会前排练生成 (`quickprep`) | P1 | PR #96 (`45a4e2c`) | 已上线 | 三行要点生成 30 秒开场草稿与追问，含 prompt-injection/邮箱 fail-closed 过滤与模板回退 |
| E3 | 每用户雅思目标与双轨周分钟数 | P1 | PR #96 (`45a4e2c`) | `learner_goals` 已迁移并上线 | 缺行保持 `8.5 / 9 / 8.5 / 7.5` 与总分 `8.5`；职场页面完全隔离雅思分数 |
| F1 | 路由化信息架构与新手引导 | P1 | PR #96 (`45a4e2c`) | 已上线 | `/workplace`「今天」首页、`/workplace/library`（URL + `popstate` 同步）、`phrasebook`/`progress`/`settings`/`s/[id]`/`feedback/[attemptId]`，保留 `?ia=legacy` 回退 |
| F2 | 移动端与 PWA | P2 | PR #97 (`4b48867`) | `/manifest.json`、SVG 图标与响应式 CSS 已上线 | 360px 单列布局、`>= 44px` 触控区、底部固定录音栏、IndexedDB 离线句库与断网录音重传队列 |
| F3 | 成长路径与间隔复习 | P2 | PR #97 (`4b48867`) | 已上线 | 1/3/7/14 天句库间隔复习、「今日」到期复习卡片、按 `estMinutes` 周预算排程、角色成长路径图（已完成/进行中/建议下一步） |
| G1 | 入口保持现状 | P0–P2 | — | 零入口与域名变更 | 按决策 5 维持现有 `workers.dev` 与 Cloudflare Access，不改 `BANDROOM_PUBLIC_ORIGIN` |
| G2 | 同意 v2 与 DSR 自助/演练 | P2 | PR #97 (`4b48867`) | `BANDROOM_CONSENT_VERSION="voice-processing-v2"` 已启用 | 设置页与首次语音前披露 Cloudflare Workers / Workers AI / DashScope CN 及管理员 Break-Glass 审计；提供一键 JSON 导出与两步永久删除；`tests/dsr-drill.test.mjs` 通过全表删除与全局表保留演练 |
| G3 | 可观测性、只读 `/admin` 与测试矩阵 | P2 | PR #97 (`4b48867`) | `/admin`、`X-Request-Id`、`scripts/review-latency-report.mjs` 已上线 | `/admin` 非管理员 403 fail-closed；延迟脚本新增 P95 SLO（文字 ≤ 30s、语音 ≤ 90s）与 `--check-slo`；产出 [TEST-MATRIX.md](TEST-MATRIX.md) |

---

## 2. 生产基础设施与环境变量清单

- **Cloudflare Queues**：`bandroom-workplace-review` (`91731cf25bb341d78f7c7694fa11c5e5`)，DLQ `bandroom-workplace-review-dlq` (`71a97bd70f4342a0915e43616439de35`)。
- **Cloudflare Workers AI 绑定**：`env.AI`（用于转写-only 云端评审路径中的 `@cf/openai/whisper-large-v3-turbo`）。
- **D1 数据库 (`bandroom-prod`)**：迁移 `0000`–`0020` 全部应用；`workplace_scenarios_global` 共 `107` 条（99 基础 + 8 `starter`）。
- **Secrets（仅名称核对，不导出值）**：`ANALYSIS_SIGNING_KEY`、`BANDROOM_BACKUP_KEY`、`BANDROOM_COACH_CLIENT_ID`、`BANDROOM_LOG_PEPPER`、`BANDROOM_OWNER_EMAIL`、`BANDROOM_OWNER_USER_ID`、`BANDROOM_PUBLIC_ORIGIN`、`BANDROOM_RUNNER_CLIENT_ID`、`CF_ACCESS_APP_AUD`、`CF_ACCESS_TEAM_DOMAIN`、`DASHSCOPE_API_KEY`。
- **配置文件备份与快速回滚**：
  - `wrangler.prod` 备份文件保留于本机 `~/.config/bandroom/`（含 `pre-v3-p0`、`pre-v3-p1`、`pre-v3-p2`）。
  - 回滚开关：`BANDROOM_EXECUTOR="local"`（停用云队列评审）、`BANDROOM_CONSENT_VERSION="voice-processing-v1"`（回退同意版本）、`BANDROOM_AUTH_REASON="0"` / `BANDROOM_ALLOWLIST_PROVISION="0"` / `BANDROOM_GLOBAL_CATALOG="0"`。

---

## 3. 自动化与线上实测验证证据

### 3.1 P2 合入前全量自动化验证（基线 PR #97）

- **前端/全栈 Node 测试 (`npm run test:review`)**：全部退出码 `0`
  - `npm run test:workplace`（含 `workplace-content`、`workplace-profile`、`quickprep`、`goals-api`、`cloud-executor`、`content-rules-parity` 50 样本一致性、`p2-ops-privacy` 4/4、`workplace-ui.mjs` **26/26** 等）：全部通过
  - `npm run test:multitenant`（含 `179` 项多租户/鉴权/计费/配额/Consent/DSR 单元测试 + `dsr-drill.test.mjs` 1/1 + `tenant-isolation` + `claim-any` + `tenant-identity` + `grounded-completion` 35 + `auth-gate-ui` 6/6）：全部通过
  - `state-api` (`2500`)、`review-tasks` (`77`)、`review-tools` (`173`)、`realtime-review` (`9/9`)、`writing-loop`、`recording-recovery`、`coach-audio`、`feedback-api`、`backup --miniflare`：全部通过
- **独立与安全测试**：
  - `tests/auth-recovery-ui.mjs`：**3/3** 通过
  - `tests/migration.test.mjs`：**102** 项迁移断言通过
  - `tests/public-release-guard.mjs`：**2/2** 公开仓脱敏守卫通过
  - `pytest runner/tests -q`：**417 passed in 6.08s**
  - `tsc --noEmit`：P2 新增/修改文件 **0 错误**（全库仅存 4 个 P0/P1 既有类型提示，不影响运行时与打包）
  - `npm run build`：5/5 构建阶段通过（客户端 2044 模块），输出含 `/admin` 与全部 `/workplace/*` 路由

### 3.2 线上 Worker (`d2127b8e-ffd1-45e1-9d2c-e7c4e6945d38`) 实测检查

- `GET /`、`GET /admin`（未认证）：HTTP `302` 重定向至 Access 登录。
- `GET /api/session`（Service Token 认证）：HTTP `200`，响应头含 `X-Request-Id`，`consent.required = "voice-processing-v2"`。
- `GET /manifest.json` & `GET /icon-192.svg`：HTTP `200`（`start_url = "/workplace"`, `display = "standalone"`, `image/svg+xml`）。
- `GET /admin`：HTTP `200`；`GET /api/admin/metrics`（非管理员 Service Token）：HTTP `403 error=admin_scope_required`，fail-closed 有效。
- `POST /mcp` (`tools/list`)：HTTP `200`，返回 `18` 个工具。
- 延迟报告 (`scripts/review-latency-report.mjs --config dist/server/wrangler.prod.json --database bandroom-prod --since-hours 72`)：`tasks = 8`（样本 `< 20` 标记为 `indicative`），`text` 就绪耗时 P95 = `25.2s`（≤ `30s`），`slo.ok = true`。

---

## 4. VERIFICATION Checklist 状态与人工/真机待办项

对照 [VERIFICATION.md](VERIFICATION.md) #1–#13 与运维流程，下列项目受限于无人类浏览器 Access 会话或物理手机设备，需由产品负责人/管理员在线上实操验收：

1. **VERIFICATION #1–#4（人类测试邮箱 Access 首次登录核验）**：在 Cloudflare Access 与 `/api/admin/allowlist` 录入真实测试学习者邮箱并清除 Cookie 后首次访问 `/workplace`，确认直接激活且看到全部 107 个已发布场景（无 `publish_scenario` 工具词、无管理员介入）。
2. **VERIFICATION #6（真实 WebM / MP4 音频云端 Whisper 探针）**：停用本地 Runner 的职场语音领取后，用真实设备提交 1 条 WebM（Android/桌面 Chrome）与 1 条 M4A/MP4（iOS Safari）录音；若 Workers AI `@cf/openai/whisper-large-v3-turbo` 返回稳定转写并完成反馈（P95 ≤ 90s），保持 `BANDROOM_EXECUTOR="hybrid"`；如出现容器解码兼容问题，按决策 2 保留本机语音路径或切回 `"local"`，不做额外转码立项。
3. **VERIFICATION #9（F2 真机移动端闭环与 Lighthouse PWA 可安装性）**：在物理 iOS Safari（iPhone 主屏安装 + 录音回放）及 Android Chrome 上完成从进入 `/workplace` → 360px 竖屏录音/提交/查看反馈 → 离线查看句库的完整闭环验证。
4. **VERIFICATION #12（云端单日预算与账单对账）**：启用 `hybrid` 运行 1 周后，访问只读 `/admin` 核对每日消耗（上限 ¥20）与实际云厂商账单偏差在 2 倍以内。
5. **决策 4（D2 / D3 / E1 内容审校与增量发布）**：完成 `engineering-manager`（8 包）、海外求职轨道（16 包）、DevOps AI（8 包）内容审校后，将对应条目填入 `lib/workplace/content/review-manifest.ts` 并执行 `node scripts/seed-workplace.mjs` 写入 D1，目录总量将从 107 增至 139。

---

## 5. 2026-12-03 追加交付：录音提前结束 + 评审时延

- **提前结束录音**：`app/speaking-recorder.tsx` / `app/speaking.tsx` / `app/workplace/PracticeView.tsx` 提供「结束录音」与「结束录音并上传」按钮，录音不再必须等到限时倒计时。生产验收：45s 任务在第 6 秒点「结束录音」后立即进入试听/上传，提交按钮可用。
- **评审时延与可靠性**：
  - `HYBRID_SPOKEN_WAIT_MS` 45s → 15s（本机 runner 实测约 6s 领取），云端接管少等 30s。
  - Queue 消费者对未到期/租约未结束的任务按 `next_at`/`lease_until` 重投，不再直接 ack 丢消息；生产 cron 增加 `* * * * *`，每分钟对到期/租约过期的职场任务兜底入队（保留 `0 3 * * *` 做 retention/metrics）。
  - 本机 runner 的可重试失败（含 `ipa_notation_outside_tier_section`）经 MCP `fail_review_task` 立即入队；云端以 fence+1 越过 runner 的 5 分钟 backoff 接管（`claimRunnerFailure`）。
  - `getReviewStatus` 把 `retry_wait` 的实际 backoff 计入 ETA，并在状态行显示「含 N 项重试等待」，不再给出 2 分钟而实际停 5 分钟。
  - `runner/prompts/workplace_grounded_audio.txt` 与云端提示词显式禁止输出 IPA 符号，消除该重试类失败。
- **验证**：`npm run test:workplace` 27/27；`npm run test:review` 全链通过；`cloud-executor` + `review-status` 新增 runner 失败接管、backoff 重投、ETA backoff、provider arrears 用例；`review-tools` 177 checks 通过；`pytest runner/tests -q` 420 passed；`tsc --noEmit` 仅剩 4 个既有跨文件类型提示；`npm run build` 成功；Worker 部署版本 `64f77d62-7a00-41c6-986e-6d501acfb8a8`（cron `* * * * *` + `0 3 * * *` 已确认）。
- **阻塞项（需 owner 操作）**：线上诊断发现 DashScope 账户返回 `HTTP 400 {"type":"Arrearage","code":"Arrearage"}`（账户欠费/余额不足）。本机 runner 与云端执行器都已 fail-closed 并标记 `model_provider_arrears`；界面显示「评审模型额度不足，录音已保留；充值后重新提交即可」。充值前无法完成新的模型评审，代码侧不能绕过。
