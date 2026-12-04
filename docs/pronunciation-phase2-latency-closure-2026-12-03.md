# Phase 2 同步纠音时延优化 — 正式结项报告

- **日期**：2026-12-03（America/Los_Angeles，PST，UTC−8）
- **状态**：**生产主门禁达标通过（PASS）**，已全量上线生产并完成验证。
- **范围与口径**：仅使用实际测得并已落盘的数据，沿用同一百分位算法 `xs[ceil(p × N) − 1]`（N=5/10 时 `p95 = max`）。

## 1. 结项结论

Bandroom Phase 2 同步纠音主门禁要求：10 秒跟读「松手 → 浏览器收到结果」**P50 ≤ 2.5s 且 P95 ≤ 3.6s**。

生产环境升级至 **`c811cc53-df65-4824-ab08-4409e63f5c7d`**（`main` `cc6d93d`，启用方案 A 异步幂等落盘 + 方案 C 浏览器短时 STS Token 直连 Azure Speech SDK 流式 WSS + 方案 D 探针）后，实测（N=10）：

- **P50 = `979 ms`**（低于 2500 ms 门禁 **1,521 ms**；较优化前生产 `2689 ms` 降低 **−1,710 ms / −63.6%**）
- **P95 (max) = `1415 ms`**（低于 3600 ms 门禁 **2,185 ms**；较优化前生产 `4359 ms` 降低 **−2,944 ms / −67.5%**）
- **min / max = `855 ms / 1415 ms`**，10/10 次均在 1.42 秒内返回，彻底消除 3–4 秒慢尾。
- **评分口径 100% 一致**：同测试样本下 `pronScore = 49.2`、`prosodyScore = 75.8`，与现行 REST `default` 基线（`49.2`）精确对齐。

## 2. 端到端优化演进数据对比

| 阶段 / 环境 / 版本 | 传输路径 | N | 松手→结果 P50 | 松手→结果 P95 | min / max | 备注与结论 |
|---|---|---:|---:|---:|---|---|
| QA WS 旧基线 (`5bb60aef`) | `/api/pronunciation/drill-ws` (REST) | 10 | 2,377 ms | 3,565 ms | 2,302 / 3,565 | QA 贴线通过 |
| 生产 WS 无 Placement (`3d3c3b26`) | `/api/pronunciation/drill-ws` (REST) | 5 | 3,319 ms | 4,175 ms | 2,775 / 4,175 | 未达标 |
| 生产 WS + Placement (`6dd0bbac`) | `/api/pronunciation/drill-ws` (REST) | 5 | 2,689 ms | 4,359 ms | 2,654 / 4,359 | 未达标（Azure 尾段 2.34–4.06s + 同步 D1 ~210ms） |
| QA 方案 A (`4ac22db`, `default`) | `drill-ws` + `waitUntil` 异步 D1 | 5 | 2,509 ms | 3,346 ms | 2,227 / 3,346 | `persistMs = 0 ms` 验证生效；D1 对账 8/8 `settled_at` 完整 |
| QA 方案 B (`4ac22db`, `no_prosody`) | `drill-ws` 关闭韵律 | 3 | 2,287 ms | 2,687 ms | 2,235 / 2,687 | `pronScore` 骤降 10.4 分（49.2→38.8），**予以淘汰** |
| **生产 Phase C (`c811cc53`, 现行)** | **浏览器 STS + Speech SDK 直连 WSS** | **10** | **979 ms** | **1,415 ms** | **855 / 1,415** | **大幅达标（PASS），保留 `drill-ws` 自动降级** |

## 3. 分阶段排查与技术闭环记录

### 3.1 方案 D（零成本 Placement 出口探针，`/api/pronunciation/placement-probe`）
- **QA 实测（3 次，0 Azure 费用）**：`cf-placement: remote-SEA`，`ingressColo: LAX → egressColo: SEA`（`placementDiverged: true`），热连接至 Azure `westus2` RTT 低至 **12 ms**（冷 TLS 握手 98–100 ms），D1 `SELECT 1` 为 **37–81 ms**。
- **生产实测（`c811cc53`，0 Azure 费用）**：`cf-placement: remote-SEA`，`LAX → SEA`，`azureRttMs: 100 ms`，`d1PingMs: 31 ms`。
- **结论**：闭合移交报告 §5.3 悬案，证实 `placement.region=azure:westus2` 已真正调度至西雅图 `SEA`，Placement 红利已吃满。

### 3.2 方案 A（D1 异步幂等落盘 + `REVIEW_QUEUE` 补偿，提交 `4ac22db`）
- 新增迁移 `drizzle/0022_pronunciation_async_settle.sql`（`drill_assessments.settled_at`）与 `lib/pronunciation-async-settle.ts`。
- 单次 `d1.batch()` 原子插入 `drill_assessments` 并以 `user_id` + 预扣日 `utc_day` + `settled_at IS NULL` 条件退回 `user_usage_daily` 与 `user_cost_ledger` 差额；WS 路径先挂 `ctx.waitUntil` 再发帧，D1 异常自动投递 `REVIEW_QUEUE`（`kind: "pronunciation_drill_settle_v1"`）重试。
- **QA 实测与 D1 强对账**：8/8 次 `persistMs = 0 ms, async = 1`，测后查 QA D1 得 `settled_rows = 8`、`sum_audio_ms = 65720`（精确按实际时长退差，100% 落盘）。该幂等底座被方案 C 100% 复用。

### 3.3 方案 B（Azure 参数瘦身 A/B，提交 `4ac22db`）
- QA 对照证实关闭韵律（`no_prosody`）虽省 ~200 ms，但 `pronScore` 由 `49.2` 骤降至 `38.8` 且丢失韵律反馈，同时 REST 尾段地板仍在 2.0–2.45 s，无法消除慢尾。数据闸门果断淘汰方案 B，切入方案 C。

### 3.4 方案 C（Phase C0 + C1 浏览器 Speech SDK 直连 + R1–R7 评审闭环，提交 `cc6d93d`）
- **后端控制面**：新增 `drizzle/0023_pronunciation_direct_sessions.sql`（`drill_sessions` 表）、`lib/azure-sts.ts`（7 分钟 Worker 内存缓存 Azure 10 分钟 STS Token，严禁打日志）、`lib/pronunciation-direct.ts` 及 4 个路由（`drill-token`、`drill-session/reserve`、`settle`、`abort`）。
- **评审项 R1–R7 全量闭环**：
  - **R1**：前端本地 VAD 检测到真实人声后**先 `reserve` 返回 200 再向 Azure 推流**（内存预缓冲，零超额穿透）；全程静音 0 ms 本地拦截，0 Azure、0 配额、0 限流（同步修复移交报告 §8 静音误触 429 问题）。
  - **R2**：Token/SDK/握手失败自动无缝回退 `/api/pronunciation/drill-ws` 并重放已缓冲 PCM；支持 `NEXT_PUBLIC_DRILL_TRANSPORT=sdk|ws` 秒级回滚。
  - **R3**：`drill_sessions` 注册进 `lib/tenant-db.ts`（`TENANT_TABLES`）与 `lib/dsr.ts`（DSR 导出与可恢复删除）；采用 120 秒惰性过期，零跨租户 cron，全量通过 `tenant-access-guard`。
  - **R4**：`drill-token` 独立 20次/分限流桶 + 7 分钟缓存；`settle` 按 Azure 原始 `Duration` 强制抬高 `audioMs` 下界防伪报逃费。
  - **R5**：`EndSilenceTimeoutMs = 1800` 容忍句中换气，松手主动 `pushStream.close()` 触发即时出分；`'use client'` + 纯动态加载 SDK（SSR bundle 零侵入）；修正 JS SDK `paConfig.enableProsodyAssessment = true` 布尔属性赋值。
  - **R6**：`abort` 单事务 CAS 幂等退款，且可重试上游错误（`azure_timeout` / `azure_network_error` / `azure_service_error`）写入 `executor_circuit_state` 熔断器。
  - **R7**：统一 `transport: "azure_sdk_direct"` 与全阶段 `timings` 口径。

## 4. 生产实测原始记录（2026-12-04 UTC，N=10）

- **环境**：`bandroom.sunnywalden0209.workers.dev`，版本 `c811cc53-df65-4824-ab08-4409e63f5c7d`
- **松手→结果逐次数组 (ms)**：`[994, 1415, 977, 883, 855, 1249, 908, 979, 1043, 1285]`
- **统计结果**：`P50 = 979 ms`，`P95 = 1415 ms`，`min = 855 ms`，`max = 1415 ms`，`gatePass = true`
- **SDK 识别延迟 (`sdkRecognitionLatencyMs`)**：`P50 = 1283 ms`，`P95 = 1718 ms`，逐次 `[1297, 1718, 1279, 1185, 1157, 1552, 1209, 1283, 1346, 1587]`
- **评分**：`pronScore = 49.2`，`prosodyScore = 75.8`（10/10 次完全稳定）
- **自动化回归**：`npm run test:pronunciation` **61/61 通过**，`npm run test:multitenant` **179/179 + 全套隔离与 `tenant-access-guard` 通过**，`tsc --noEmit` 0 新增报错。

## 5. 生产上线与回滚留档

| 项 | 值 |
|---|---|
| 现行生产 Worker 版本 | `c811cc53-df65-4824-ab08-4409e63f5c7d`（`2026-12-04T00:13:55.672Z`，启动 14 ms） |
| 生产代码提交 | `main` `cc6d93d`（合并方案 A/B/D `4ac22db` 与方案 C `7ed89b4`） |
| Bindings / Crons / Access | 全部 25 项 bindings（含 `REVIEW_QUEUE` Producer+Consumer、`DB`、`BUCKET`、`AI`、9 `vars`、12 secrets）、两条 crons、placement `azure:westus2` 完整保留；Access 与生产计数器未动 |
| 已应用生产 D1 迁移 | `0022_pronunciation_async_settle.sql` ✅、`0023_pronunciation_direct_sessions.sql` ✅ |
| 迁移前 D1 Time Travel 书签 | `00000922-00000190-00005136-4d34bea810f019f62ec62beb1039d0ca` |
| Worker 一键回滚基线 | `6dd0bbac-aa80-4b2d-915d-f58b3ff47ad7` |
