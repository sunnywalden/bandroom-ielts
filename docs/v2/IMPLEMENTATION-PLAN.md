# Bandroom V2 实施方案 — 首个纵切（M0 地基 + M1 全栈×站会）

- 状态：草案 v0.1 · 2026-11-30
- 上游：`docs/v2/SYSTEM-DESIGN.md`
- 交付单元：M0 地基 + M1「全栈 × 站会」端到端纵切（一个完整、可测试、可部署的增量）。M2–M4 为后续路线。

## 0. 交付范围与边界

**本次交付（完整增量）**：
- 职场场景契约 + 目录/分配仓储 + migration 0017 + `context_kind` 路由。
- 轨道 entitlement 门 + 职场 review 上下文 + 职场内容规则（TS 侧）。
- admin `publish-scenario` + MCP `read_workplace_scenario`/`publish_scenario`。
- 职场提交端点 `/api/workplace/attempt`（共享 `submitReview` 下游）。
- runner rubric 选择 + workplace prompts + Python 内容规则。
- 职场 UI：track switcher + 场景地图 + 场景卡 + 练习 + 任务型反馈渲染。
- 「全栈 × 站会」原创合成场景包（口语 + 状态更新写作）。
- 定向测试套件 `test:workplace` 并入 `test:review`；IELTS 零回归。
- 部署（flag 关闭→owner 开通）+ 24h 观察窗开启。

**本次不含（如实标注，后续里程碑）**：
- M2 五轨道全面铺开、其余协作面场景包。
- M3 多轮对话（V2.1，migration 0018 + dialogue 状态机 + UI）。
- G1-W **完整**预注册门运行（本次搭好 harness 与 pilot 冻结集；完整运行需模型预算与 owner 触发，结果如实标 `[indicative]`）。
- 24h 观察窗 **verdict**（部署即开窗，verdict 在窗口结束后出，不在本次伪造）。
- backup format 5 完整 round-trip（M4）；本次新表先入 retention/DSR 覆盖。

## 1. 有序工作分解

### M0 地基（后端脊柱，自包含可测）

| # | 任务 | 文件 | 测试 |
|---|---|---|---|
| 0.1 | 场景契约 + zod + SHA | `lib/workplace/scenario.ts` | `tests/workplace-scenario.test.mjs` |
| 0.2 | schema 新表 + context_kind 列 | `db/schema.ts` | migration.test |
| 0.3 | migration 0017 | `drizzle/0017_workplace_catalog.sql` | `tests/migration.test.mjs` |
| 0.4 | 目录/分配仓储 | `lib/workplace/catalog.ts` | `tests/workplace-catalog.test.mjs` |
| 0.5 | 轨道门 | `lib/workplace/entitlement.ts` | `tests/workplace-entitlement.test.mjs` |
| 0.6 | 职场 review 上下文 | `lib/workplace/review-context.ts` | `tests/workplace-review-context.test.mjs`（+ IELTS 字节不变断言） |
| 0.7 | 职场内容规则 TS | `lib/workplace/content-rules.ts` | `tests/workplace-honesty.mjs` |
| 0.8 | task statement 写 context_kind | `lib/review-tasks.ts` | review-jobs-order 扩展 |
| 0.9 | admin 发布端点 | `app/api/admin/publish-scenario/route.ts` | workplace-catalog（admin scope+审计） |
| 0.10 | 目录/分配读端点 | `app/api/workplace/catalog/route.ts`、`assignments/route.ts` | workplace-catalog |
| 0.11 | MCP 工具 + scope | `lib/coach.ts`、`lib/mcp-scope.ts` | tools-list-snapshot 更新 |

### M1 纵切（端到端）

| # | 任务 | 文件 | 测试 |
|---|---|---|---|
| 1.1 | 职场提交端点 | `app/api/workplace/attempt/route.ts` | `tests/workplace-pipeline.mjs` |
| 1.2 | runner rubric 选择 | `runner/workplace_rubric.py` | `runner/tests/test_workplace_rubric.py` |
| 1.3 | workplace prompts | `runner/prompts/workplace_text_rubric.txt`、`workplace_speaking_rubric.txt` | prompt 存在性 + 内容规则 |
| 1.4 | Python 内容规则 | `runner/content_rules.py` | `runner/tests` |
| 1.5 | orchestrator context_kind 路由 | `runner/orchestrator.py` | runner 集成 |
| 1.6 | 站会场景包（原创合成） | `lib/workplace/content/standup-fullstack.ts` | scenario 契约校验 |
| 1.7 | UI track switcher + 场景地图 | `app/workplace/*`、studio 集成 | browser-fixture |
| 1.8 | UI 场景卡 + 练习 + 反馈 | `app/workplace/*` | browser-fixture |
| 1.9 | test:workplace 脚本 | `package.json` | 并入 test:review |

## 2. 关键实现约束

- **IELTS 零回归**：`app/api/state/route.ts`、`transition.ts`、`lib/review-context.ts` 不改一字节；`review-context.test.mjs` 增 IELTS 分支字节不变断言。
- **共享下游**：职场提交调 `submitReview()`；`createReviewTaskStatement` 仅多写 `context_kind`（默认 ielts）。
- **day=0** 职场保留；轨道靠 `context_kind` 区分。
- **录音前缀** `workplace/{userId}/{id}`，metadata `purpose:'workplace'`。
- **fail-closed**：旧 runner 遇 workplace 任务不支持则 fail；缺 env / 缺 entitlement 拒绝。
- **内容服务端权威**：successCriteria/rubric 从目录读，忽略客户端传入。
- **诚实性**：职场口语不产 band scorecard；content-rules 双侧拦截 band 映射/虚构同事/无引用。

## 3. 站会场景包（原创合成，示例）

- surface `standup`，roleLens `fullstack`，provenance `original`。
- situation zh/en：30 秒站会，昨日/今日/blocker，跨时区队友。
- phraseBank：`Yesterday I wrapped up…` / `Today I'm planning to…` / `I'm blocked on… and could use a hand with…` / `Quick heads-up:…`。
- registerLadder（求助三档）：direct / softened / diplomatic。
- tasks：`spoken-turn`（30s）+ `written-artifact`（genre `status-update`，60–100 词，Done→Next→Blocked）。
- successCriteria：完成时态说昨日 / 将来时态说今日 / blocker 影响+具体帮助 / ~30s 简洁。
- rubricRef：`workplace-standup-v1`。

## 4. 交付闭环（每步遵循）

```
分支 feat/v2-workplace-m0m1
  → 定向测试（test:workplace + test:review + test:multitenant + pronunciation）
  → 修复引入的失败
  → PR（标准授权 push/merge）
  → 部署（prod wrangler 配置先备份 ~/.config/bandroom/；flag 关闭）
  → 开 24h 观察窗（verdict 窗口结束后出）
  → 证据包 acceptance-v2-m0m1/
```

## 5. 退出标准（本次增量的「完整交付」判据）

- [ ] `test:workplace` 全绿（契约/目录/上下文/内容规则/entitlement/管线 parity）。
- [ ] `test:review` + `test:multitenant` + pronunciation 套件全绿（IELTS 零回归）。
- [ ] IELTS reviewContext 分支字节不变断言通过。
- [ ] 职场提交 → review_tasks(context_kind='workplace') → runner rubric 选择 → 反馈，端到端可跑（miniflare + runner 单元）。
- [ ] 站会场景包过契约校验；UI 可走 场景地图→场景卡→练习→反馈。
- [ ] 部署成功（flag 关闭，零用户可见变化）；观察窗开启。
- [ ] 证据包封存；G1-W pilot harness 就绪（完整运行如实标后续）。

## 6. 后续路线（不在本次）

- M2：五角色透镜 × 核心协作面场景包 + 异步写作体裁 + reports track 拆分 + G1-W 完整门。
- M3：V2.1 对话排练（migration 0018 + 状态机 + UI + 轮次预算）。
- M4：backup format 5 round-trip + DSR/retention 审计 + 安全 review + 性能 + wiki + owner-attested 签名 + owner sign-off。
