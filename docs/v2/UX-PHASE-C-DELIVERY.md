# UX Phase C · 角色纵深与留存飞轮 — 完整交付证据（2026-12-01）

- 状态：**已交付**（代码合并 + 生产部署 + 生产 D1 内容发布 + 生产 Runner 同步 + 生产核验全链路完成）
- 代码：PR #87 · `main` @ `e2e853e`（`feat(workplace): deliver UX Phase C — 99-pack role depth, 92 rich v7 meetings, Weekly Pack, 5-Min Quick Prep, and sanitized custom context`）
- 路线图依据：`docs/v2/UX-ENHANCEMENT-ROADMAP.md` §2 Phase C（C1–C4）与 §0 已拍板决策
- 前序：Phase A（PR #85 · `001c7b2`）、Phase B（PR #86 · `47955aa`）均已上线
- 生产浏览器验收：[UX-PHASE-C-ACCEPTANCE.md](UX-PHASE-C-ACCEPTANCE.md)（2026-12-01，含周排练包卡片缺陷修复 PR #89 · `ad13a6e`）

---

## 1. 交付范围（C1–C4）

| 专项 | 交付内容 | 关键文件 |
|---|---|---|
| **C1 · 台词自然度全量升级** | 73 场既有会议统一升级 `v6 → v7`（不可变红线：旧版本行保留），新增 19 场 Phase C 会议（`v1`），共 92 场；425 条 `say` 平均 **40.78 词**（门禁 ≥40），学习者主动提问 `act/ask` 覆盖 **72.8%（67/92）**（门禁 ≥50%），永久回归门禁入库 | `lib/workplace/content/meetings.ts`、`phase-c-meetings.ts`、`tests/workplace-content.test.mjs` |
| **C2 · 四大角色内容纵深（80 → 99 包）** | PM 7→12（写作 3→8）、PdM 9→13、QA 12→14（新增 `release-signoff` 体裁）、FE/BE/FS/DevOps 各 13→15；7 个新增 surface（escalation / stakeholder-pushback / release-gate / customer-discovery / facilitation / dependency-sync / metric-storytelling）；全 7 角色「问答强化」conversation 覆盖（11 个） | `lib/workplace/content/phase-c-packs.ts`、`scenario.ts`、`writing-studio.tsx` |
| **C3 · 本周排练包 + 5 分钟临阵磨枪** | `/api/workplace/assignments` 接入 `/workplace`：角色匹配 3 包周循环（foundation → working → advanced）；⚡ Quick Prep 视图（top3 短语 + 委婉语 TTS + 2 分钟录音直达 grounded 评审 + 一键复制小抄） | `app/workplace/page.tsx`、`app/api/workplace/assignments/route.ts` |
| **C4 · V3.0 脱敏自定义明天会议背景** | fail-closed PII/URL/IP/secret/电话/提示注入守卫，客户端 + `POST /api/workplace/attempt` 双重强制（HTTP 422）；冻结至 `WorkplaceReviewContext.customBrief`；5 个职场 runner prompt 将其列为不可信数据（IELTS prompt 逐字节不变，服务端权威 `successCriteria` 不受影响） | `lib/workplace/custom-context.ts`、`review-context.ts`、`runner/prompts/workplace_*.txt` |

## 2. 合并后 main 上的自动化门禁（2026-12-01 复跑）

| 门禁 | 结果 |
|---|---|
| `npm run test:review`（含 workplace 122 + speaking + IELTS + 158 项多租户/安全/MCP 快照 + backup/miniflare） | **EXIT=0 · 453 tests / 453 pass / 0 fail** |
| `npm run test:pronunciation-coach` | **EXIT=0 · 41 tests / 41 pass / 0 fail** |
| `pytest runner/tests` | **417 passed**（含新增 customBrief 不可信门禁；IELTS prompt 逐字节不变断言通过） |
| `pnpm run build` | 通过（vinext build，部署产物） |

C1/C2 指标在合并后 main 上独立复核：99 包 / 92 会议 / 425 say · 平均 40.78 词 · ask 覆盖 72.8%；角色包数 FE 15 · BE 15 · FS 15 · DevOps 15 · QA 14 · PM-project 12 · PM-product 13。

## 3. 生产部署（Cloudflare Worker）

- 部署前配置备份：`~/.config/bandroom/wrangler.prod-20261201T151115Z-ux-phase-c.json`（与 Phase B 上线配置逐字节一致，mode 600）
- `wrangler deploy --config dist/server/wrangler.prod.json` → **EXIT=0**
- **Current Version ID：`617cd6f5-2d27-4551-a50a-319a7377fc8b`**
- URL：`https://bandroom.sunnywalden0209.workers.dev`（schedule `0 3 * * *` 保留）

## 4. 生产 D1 内容发布（owner 目录，经 `/mcp` 服务令牌）

- 99 包全量 `publish_scenario`（幂等 per `(user,id,version)`），逐包 `read_workplace_scenario` SHA256 回读校验一致。
- 本次交付新增 **92 行：73 包 @v7 + 19 包 @v1**；7 个 async-message 包版本未变（@v2，`alreadySaved=true` 幂等命中）。
- 终轮全量校验：`packs total=99 fresh=87 alreadySaved=12`（5 个 v7 行在首轮已落库）；目录回读 `catalog rows=481 distinctIds=99 missing=0`（481 行含历史不可变版本）。
- 旧版本行（v5/v6 等）按不可变红线原样保留。
- 发布脚本与完整日志：`bandroom/delivery-ux-phase-c/publish-and-verify.mjs`（项目根迭代证据区）。
- 过程备注：首轮第 5 包出现一次写入后瞬时服务端错误；回读确认行已正确落库（SHA 一致），脚本升级为「回读 SHA 为准 + 瞬时错误自动重试」后全量通过（`PHASE C PROD PUBLISH + VERIFY: ALL OK`）。

## 5. 生产 Runner 同步（`~/.bandroom-runner-prod`）

- 备份：`backup-20261201T151115Z-pre-phase-c/`（被覆盖的 6 个文件原件）
- 同步 6 个变更文件：5 个职场 prompt（`workplace_conversation_rubric` / `workplace_grounded_audio` / `workplace_meeting_rubric` / `workplace_speaking_rubric` / `workplace_text_rubric`，各 +1 行 customBrief 不可信规则）+ `tests/test_workplace_grounded_gate.py`
- `config.prod.toml` 保持生产原样（含凭据，不覆盖）；同步后 mirror 与仓库 runner 仅差该文件
- mirror 内门禁：`pytest runner/tests/test_workplace_grounded_gate.py` → **17 passed**
- `launchctl kickstart -k gui/$(id -u)/com.bandroom.coach-runner` 平滑重启：PID 66867 → 83709，`daemon_started` / `run_started` 正常，无 fatal

## 6. 生产数据面核验（服务令牌 + 未登录对照）

- 未登录 `/` → **302 → Cloudflare Access**（Access 墙完好）
- `/mcp` `tools/list` → **19 工具**（快照一致）
- 本地构建 `dist/client/_next/static/**` + `vinext-client-entry-manifest.json` 全量资产与线上逐字节 SHA256 一致（**18/18**，主页面 chunk `page-peTOAQrB.js`）
- 线上 `/workplace` 与 `/` 入口 HTML 引用的资产（各 11 项）全部来自本次构建，陈旧资产 = 0
- 服务令牌对全部学习者作用域路由 fail-closed（`403 owner_scope_required`）：`GET /api/workplace/recording`、`GET /api/workplace/catalog`、`GET /api/workplace/assignments`、`PUT /api/workplace/state`、`POST /api/workplace/tts`、`POST /api/workplace/assignments`、`POST /api/workplace/attempt`

## 7. 红线保持

- T2 音素断言保持关闭；无假发音分 / CEFR / IELTS band 映射；剧本台词不冒充真实同事反应
- 已发布 `(id, version)` 不可变：v7 为新版本行，v5/v6 原样保留
- IELTS 轨道零回归：`test:review` 全绿，IELTS runner prompt 逐字节不变（pytest 断言）
- 凭据不出现在本文档与日志；配置备份 mode 600

## 8. 后续（V3.0 前瞻，不在本次范围）

- `architect` / `designer` / `interview` 角色包后置至 V3.0
- C4 脱敏自定义背景已落地守卫与评审链路；真人会前日记 / 留存观测按路线图 §3 指标体系推进
