# P2-7 大陆访问、隐私、可观测与测试

- 状态：设计 · 2026-12-02 · 基线 `4ec5f83`
- 任务：G1 G2 G3
- 本节的大陆访问是测试步骤和决策门，不是网络结论。本环境没有大陆线路。

## 大陆访问（G1）

需要这条链路可用的时间段，是人还在国内、又必须用学习空间的那段时间。下面只比较选项。

| 选项 | 优点 | 风险与限制 |
|---|---|---|
| A 保持 workers.dev + Access | 零改动 | `workers.dev` 与 `cloudflareaccess.com` 都要可达。样例配置要求关闭 workers.dev、改用自定义域名【代码】`wrangler.own.jsonc` 第 10–18 行。交付报告里的生产入口仍是 workers.dev 主机【文档】，私有配置与样例不一致【待核实】 |
| B 自定义域名接到 Worker | 避开 workers.dev。样例已按此设计。`BANDROOM_PUBLIC_ORIGIN` 与 `isCanonicalOrigin` 已围绕配置的源站【代码】`lib/route-guard.ts` 第 115–138 行 | Access 团队域名仍是 `cloudflareaccess.com`，登录页是否可达【待核实】 |
| C 应用内登录（邮箱验证码或通行密钥） | 不再依赖 `cloudflareaccess.com` | 要自己做发信、防滥用和会话，安全面变大。只在 A、B 实测失败后考虑 |
| D 离线与预缓存 | 登录成功后，网络差时仍能看句库和已缓存的 TTS | 不解决登录。依赖 F2 的 PWA |

实测步骤：

1. 在大陆网络用真机浏览器打开登录页、完成 OTP、打开 `/workplace`、录一段、播放一句 TTS。同时用多地拨测看 DNS、TLS、首字节，对象分别是 workers.dev 主机、`cloudflareaccess.com` 和候选自定义域名。记录成功率与耗时。
2. 决策门：A 的成功率与耗时可接受则停止。否则做 B 再测。仍失败再评估 C。
3. 迁移时保留 workers.dev 路由，直到新域名稳定。Access 应用要同时覆盖新域名。`crossOrigin`（`app/api/shared.ts`）拒绝 Origin 与请求 URL 不一致的浏览器写请求；`isCanonicalOrigin` 拒绝 Host 与 `BANDROOM_PUBLIC_ORIGIN` 不一致的授权类请求（review-transfer、analysis-bundle）。换域名时这两处配置要一起改，否则写接口会 403 `invalid_origin` 或 `untrusted_origin`。【代码】

## 隐私与第二位使用者的同意（G2）

| 事项 | 现状 | 设计 |
|---|---|---|
| 同意版本 | `voice-processing-v1`。服务端同意门失败即关闭。Owner 种子用 `COALESCE`，不会在重新登录时覆盖已撤回的同意。【代码】`lib/consent.ts`、`lib/auth-adapter.ts` 约第 204–213 行 | 升级到 `voice-processing-v2`，写明处理方与用途。版本号可回退到 v1 文案 |
| 处理方 | 音频与文本会送到阿里云 DashScope（`dashscope.aliyuncs.com`）【代码】TTS 路由与 runner 配置。同意页是否已经写明【待核实】 | 同意页列出：Cloudflare（存储与计算）、阿里云 DashScope（语音合成与文本模型）、Workers AI（转写，仅云端化之后）。保留期沿用现有 90 天政策的产品表述，并链到导出与删除 |
| 谁能看见录音 | 管理员默认内容不可见；跨租户读取需要审计过的 break-glass。【代码】`lib/route-guard.ts` 注释 | 同意页用一句话写明：管理员默认看不到录音，例外会留下记录 |
| 云端化之后的数据流 | 录音今天经本机 runner 流转【文档】 | 云端执行器不再经过个人电脑。文案里写明这一变化 |
| 数据所在地 | TTS 使用中国大陆 DashScope 接口【代码】 | 人到新加坡之后是否改国际站点，是数据落地与延迟问题【待核实】。本文不做法律结论 |
| 删除与导出 | `app/api/dsr`、`lib/dsr.ts`、备份已存在【代码】。导出表清单和删除步骤都 **没有** `workplace_scenarios`、`workplace_assignments`、`user_entitlements`，R2 也只列了 `speaking/` 与 `review-checkpoints/`，没有 `workplace/{userId}/`【代码核实】`lib/dsr.ts` 的 `exportDsr` 与 `speakingPrefix` | 设置页提供入口。演练的清单必须包含：用户自己的职场场景行与分配、`workplace_profile`、`learner_goals`、`user_entitlements`、R2 前缀 `workplace/{userId}/`，以及上面已有的雅思对象。全局场景表和 `access_allowlist` 是共享策略，不随某个用户删除。用户行的删除仍走 `revokeUser` 墓碑，这样白名单里留下的邮箱不能把同一个 `(iss, sub)` 再开成新租户。建这些表的同一次改动就要把它们加进导出和删除，不能等演练那一周 |

## 可观测性（G3）

- 结构化事件：`auth_resolution{reason}`、`catalog_empty`、`review_enqueued`、`review_completed{executor, tier, latencyMs}`、`review_failed{code}`，写入 Workers Logs。`recordAnalysisEvent` 已能写 `analysis_events`【代码】`lib/review-tasks.ts`。认证失败发生在有用户之前，不能假定每条都能带 `user_id`。
- SLO：评审 P95、失败率、队列深度、本机 runner 心跳。超过阈值通知操作者（渠道未定）。`scripts/review-latency-report.mjs` 已存在【代码】。
- 管理员只读页：租户状态分布、近 24 小时 reason 计数、执行器模式与心跳、每日成本占上限的比例。现有 `/api/admin/metrics`、`/api/admin/cost`、`/api/admin/queue` 是 API，没有页面【代码核实：`app/` 下无管理 UI】。
- 每个错误态带「报告问题」，附上 reason 与请求 ID，不附邮箱。

`lib/metrics.ts` 已有每日聚合，由 `worker/index.ts` 的 scheduled 调用【代码】。G3 是在其上增加事件与告警，不是替换。

## 测试矩阵

| 层 | 新增 | 现有基础【代码】 |
|---|---|---|
| 单元 | auth reason 矩阵（含 identity_conflict、suspended 不被白名单覆盖、不开检测器权益、不写 consent）；SHA 篡改拒绝；私有 id 优先；TS 与 Python 校验器一致性；按级别词数门禁 | `tests/auth-adapter.test.mjs`、`tests/workplace-catalog.test.mjs`、`tests/workplace-content.test.mjs` |
| 集成 | 全局目录回退；执行器只领 workplace；userId 不一致则不调用模型；同一 fence 不重复记账；hybrid；熔断与退避 | `tests/lease-integration.test.mjs`、`tests/review-tasks.mjs`、`tests/review-tools.mjs` |
| 界面 | AuthGate 各状态；403 不再一律变成登录卡或锁定卡；回跳拒绝外站；会话过期；360px；内部词扫描 | `tests/workplace-ui.mjs`、`tests/auth-recovery-ui.mjs`、`tests/browser-fixture.mjs` |
| 真机 | iOS Safari、Android Chrome 的录音与播放；大陆网络 | 无自动化，需人工 |
| 门禁 | 新测试并入 `pnpm run test:workplace` 与 `pnpm run test:review` | `package.json` 已有这两个脚本。2026-12-01 验收记录写 `test:review` 453/453【文档】。那不是当前的计数，落地时以当次运行为准 |

## 验收、回滚、工作量

| 项 | 内容 |
|---|---|
| 验收 | 有一份大陆实测记录（成功率、耗时、选定方案）。第一次录音前看到同意 v2。删除演练的清单含职场录音前缀和新增的每用户表，且不含全局场景表。上述事件能在日志里检索。 |
| 回滚 | 域名切换前保留旧入口。同意版本回退只影响新的同意文案，不删除历史事件。观测只增不改旧指标的含义。 |
| 工作量 | G1 实测 1 人日，迁移 0–8；G2 3–4（含把已有职场对象补进 DSR）；G3 3–4【推断】。 |
