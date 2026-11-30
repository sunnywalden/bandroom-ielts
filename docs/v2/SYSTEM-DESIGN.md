# Bandroom V2 系统设计方案 — IT 职场英语轨道

- 状态：草案 v0.1 · 2026-11-30
- 基线：`.sites-checkout` @ `aaae86f`
- 上游：`docs/v2/PRD.md` · 下游：`docs/v2/IMPLEMENTATION-PLAN.md`
- 定位：主要面向技术工程师，注重 day-to-day communication。首个纵切 = 全栈 × 站会。

## 1. 设计原则

1. **一个引擎，两条轨道**：平台功能 = 雅思备考 + IT 职场英语。差异只在内容契约、评分维度、界面框架三层；底座共享。
2. **独立上游，共享下游**（核心决策）：职场轨道有自己的提交/校验端点，但复用 `submitReview()` 及其下游全部管线。IELTS 提交路径（`app/api/state/route.ts` + `transition.ts`）**字节级不动**，零回归可证明。
3. **增量契约**：所有 schema 变更 additive + 默认值；`review_tasks.kind` 保持 `text|speaking`；新增 `context_kind` 区分轨道。
4. **内容即数据**：场景包内容寻址（SHA），冻结快照引用 SHA，不可变；仅 admin/coach 可写。
5. **诚实性同源**：职场反馈复用 grounded 引擎（T1 prosody + T3 self-listen），T2 退役不变；任务型维度替代 band；双侧 content-rules 拦截夸大。

## 2. 为什么「独立上游、共享下游」

现有 IELTS 提交路径与 Day 课程深度耦合，已核实：
- `app/api/state/route.ts` 校验 `state.day ∈ [11,62]`、`validTransition(prior, state, lesson)`、从 `state.entries[day]` 提取 `reviewAttempts`、录音 metadata 的 `purpose/phase/day` 匹配。
- 这些校验全部围绕 IELTS `Lesson` 契约与日程，**不适合**承载职场场景。

而下游是轨道无关的：
- `submitReview(userId, submissionKey, requestHash, revision, state, snapshot, analysisVersion)`（`lib/review-jobs.ts`）原子批处理：插 `review_jobs`（受 `learner_states.revision` 守卫）→ 更新 `learner_states` → `createReviewTaskStatement` 建 `review_tasks`。
- `review_tasks` 的 lease / fence / claim-any / checkpoint / receipt / `analysis_artifacts` / `teacher_feedback` 全部不关心内容语义。

**结论**：职场轨道新建上游端点构造 `FrozenReview` 快照，调用同一个 `submitReview()`。下游零改动（仅 `createReviewTaskStatement` 多写一个 `context_kind` 列）。这样 IELTS 回归风险被隔离在上游之外。

## 3. 模块分解（深模块 + 稳定接口）

| 模块 | 职责（封装） | 稳定接口 | 隔离测试 |
|---|---|---|---|
| **场景契约** `lib/workplace/scenario.ts` | `WorkplaceScenario` 形状、zod 校验、内容寻址 SHA、register 阶梯、任务类型 | `parseScenario(raw)` / `scenarioSha(scenario)` / `isWorkplaceTask` | 纯函数，无 IO |
| **目录与分配仓储** `lib/workplace/catalog.ts` | `workplace_scenarios`（全局目录）+ `workplace_assignments`（per-user）D1 访问 | `publishScenario` / `readScenario(id,sha)` / `assignScenario` / `listAssignments(userId)` | miniflare D1 |
| **职场 review 上下文** `lib/workplace/review-context.ts` | 由场景+任务构造冻结上下文 | `workplaceReviewContext(scenario, taskIndex)` → `{contextKind:'workplace', scenarioId, scenarioSha256, surface, roleLens, taskBrief, successCriteria, rubricRef, registerLadders, genre}` | 纯函数 + 快照不可变 |
| **职场提交** `app/api/workplace/attempt/route.ts` | 鉴权/entitlement/consent、校验、录音核对、构造快照、调 `submitReview` | `POST`（上游端点） | miniflare 集成 |
| **轨道门** `lib/workplace/entitlement.ts` | 职场访问检查（API+UI 双层） | `hasWorkplaceEntitlement(userId)` / `requireWorkplaceScope()` | 单元 + security-matrix |
| **职场内容规则** `lib/workplace/content-rules.ts` + `runner/content_rules.py` | 拦截虚构同事言论/无引用/band 等价断言 | `workplaceContentViolation(input)` | 纯函数双侧 |
| **rubric 选择** `runner/workplace_rubric.py` | 按 `context_kind + genre` 选 prompt | `select_rubric(context_kind, genre)` | 纯函数 |
| **UI surfaces** `app/workplace/*` | track switcher / 场景地图 / 场景卡 / 反馈渲染 | 组件 | browser-fixture |

深模块判据：场景契约、review 上下文、内容规则、rubric 选择都是「大量功能封装在简单稳定接口后」，可独立测试、接口 rarely changes。提交端点与仓储是 IO 边界，用 miniflare 集成测试。

## 4. 提交流程（序列）

```
Browser                Worker /api/workplace/attempt        D1/R2            Runner(/mcp)
  │  POST {scenarioId,sha,taskIndex,                        │                  │
  │   response|recordingId,revision,submissionKey}          │                  │
  ├──────────────────────────►│                            │                  │
  │              requireUserScope(write)                    │                  │
  │              hasWorkplaceEntitlement ──► users/entitlements                │
  │              consentGate (若录音) ─────► consent_events  │                  │
  │              readScenario(id,sha) ───► workplace_scenarios               │
  │              校验 SHA / taskIndex / genre               │                  │
  │              (录音) head workplace/{uid}/{id} ──► R2    │                  │
  │              workplaceReviewContext(scenario,task)      │                  │
  │              构造 ReviewAttempt{stage:speak|write,field:workplace*,day:0}  │
  │              submitReview(...) ──────► review_jobs + learner_states + review_tasks(context_kind='workplace')
  │  ◄── receipt {revision,attemptId,sourceId}              │                  │
  │                            │   claim_review_tasks(context_kind) ─────────►│
  │                            │                            │   select_rubric('workplace',genre)
  │                            │                            │   (口语) grounded audio T1+T3
  │                            │                            │   workplaceContentViolation 校验
  │                            │   complete_review_task ───►│ teacher_feedback + analysis_json + receipt
  │  GET feedback ◄────────────┴────────────────────────────┴──────────────────┘
```

要点：
- `submitReview` 的 `state` 参数是 `learner_states` 全量 JSON；职场进度写入 `state.workplace` 命名空间，与 IELTS `state.entries/day` 共存于同一行、同一 revision 计数器（既有乐观并发模型）。
- `day=0` 为职场保留值，不与 IELTS `[11,62]` 冲突；轨道由 `context_kind` 区分，不靠 day。
- 录音存 `workplace/{userId}/{id}`（区别于 IELTS `speaking/`），metadata 带 `purpose:'workplace'`、`scenarioId`、`sha`。

## 5. 数据模型与迁移（0017 起，全部 additive）

```sql
-- 0017_workplace_catalog.sql
CREATE TABLE workplace_scenarios (
  id TEXT NOT NULL, version TEXT NOT NULL, sha256 TEXT NOT NULL,
  surface TEXT NOT NULL, role_lens TEXT NOT NULL,
  payload_json TEXT NOT NULL, provenance TEXT NOT NULL DEFAULT 'original',
  created_at TEXT NOT NULL,
  PRIMARY KEY (id, version)
);
CREATE UNIQUE INDEX workplace_scenarios_sha ON workplace_scenarios(sha256);

CREATE TABLE workplace_assignments (
  user_id TEXT NOT NULL, scenario_id TEXT NOT NULL, scenario_version TEXT NOT NULL,
  week_key TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'assigned', created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, scenario_id, week_key)
);

-- review_tasks 增轨道列（默认 ielts，向后兼容）
ALTER TABLE review_tasks ADD COLUMN context_kind TEXT NOT NULL DEFAULT 'ielts';
CREATE INDEX review_tasks_context_due ON review_tasks(context_kind, state, next_at, id);
```

```sql
-- 0018_workplace_dialogue.sql（V2.1，M3）
CREATE TABLE workplace_dialogues (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, scenario_id TEXT NOT NULL,
  role_script_json TEXT NOT NULL, turn_budget INTEGER NOT NULL,
  turns_used INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL DEFAULT 'active',
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE workplace_dialogue_turns (
  id TEXT PRIMARY KEY, dialogue_id TEXT NOT NULL, user_id TEXT NOT NULL,
  turn_index INTEGER NOT NULL, speaker TEXT NOT NULL,           -- 'interlocutor' | 'learner'
  review_task_id TEXT,                                          -- learner 轮绑定 review_task
  payload_json TEXT NOT NULL, created_at INTEGER NOT NULL
);
```

其他变更（非新表）：
- `learner_states.state` JSON 增 `workplace` 命名空间（无 schema 变更，JSON 内）。
- `userEntitlements` 增 `workplace` flag（沿用现有 entitlement 机制，默认关闭）。
- `userCostLedger` / `tenantMetricsDaily` 增 track 维度（additive 列或 JSON 字段）。
- R2 增 `workplace/`、`workplace-dialogue/` 前缀；`lib/retention.ts` sweep 与 `lib/dsr.ts` 导出覆盖；backup format 4→5（含新表，import fail-closed）。

`createReviewTaskStatement`（`lib/review-tasks.ts`）INSERT 增 `context_kind` 列，值取自 `snapshot.context.contextKind ?? 'ielts'`。其余 claim/lease/fence 查询不变；claim-any 可选按 `context_kind` 过滤。

## 6. 契约定义

### 6.1 WorkplaceScenario（`lib/workplace/scenario.ts`）
```ts
export type RegisterLadder = { direct: string; softened: string; diplomatic: string };
export type WorkplaceTask =
  | { kind: "spoken-turn"; brief: string; timeLimitSec: number }
  | { kind: "written-artifact"; genre: "status-update"|"ticket"|"prd-summary"|"review-comment"|"incident-note"|"postmortem";
      brief: string; wordRange: [number, number]; structureHints: string[] }
  | { kind: "clarify-mcq"; prompt: string; choices: [string,string,string]; answer: number; why: string };
export type WorkplaceScenario = {
  id: string; version: string; sha256: string;
  surface: "standup"|"code-review"|"debug-help"|"async-message"|"requirement-clarify"|"triage"
         | "demo"|"interview"|"postmortem"|"design-critique";
  roleLens: "fullstack"|"architect"|"qa"|"pm"|"designer";
  situation: { zh: string; en: string };
  phraseBank: [string,string][]; collocations: [string,string][];
  registerLadders: RegisterLadder[];
  tasks: WorkplaceTask[];
  successCriteria: string[];        // 任务型 checklist，非 band
  rubricRef: string; provenance: "original"|"synthetic";
};
```
首批 surface 优先 `standup / code-review / debug-help / async-message`（每日高频），其次 `requirement-clarify / triage`。`interview` 非 day-to-day，后置。

### 6.2 ReviewAttempt 映射
职场提交构造一个 `ReviewAttempt`（`app/feedback-model.ts`）：
- `stage`: `'speak'`（spoken-turn）或 `'write'`（written-artifact / clarify-mcq）。
- `field`: `'workplaceSpeak'` / `'workplaceWrite'` / `'workplaceClarify'`。
- `day`: `0`（职场保留）；`kind`: `'subjective'`（mcq 为 `'objective'`）。
- `recordingId`: spoken-turn 录音；`response`: 文本 / mcq 选项索引。
- `id`: `"v2:" + crypto.randomUUID()`（与 IELTS 同构，进 hash）。

`submitReview` 据 `stage==='speak' && recordingId` 判 `kind='speaking'`，否则 `'text'`——职场口语/写作自然落入现有两种 task kind。

### 6.3 冻结上下文（`workplaceReviewContext`）
返回对象并入 `FrozenReview.context`，含 `contextKind:'workplace'` + scenarioSha256 + taskBrief + successCriteria + rubricRef + registerLadders + genre。IELTS 的 `reviewContext()`（`lib/review-context.ts`）**不改一字节**。

## 7. API 与 MCP

### 7.1 REST（`app/api/workplace/*`，全部过 route-guard）
- `GET /api/workplace/catalog`：读场景目录（entitlement gate）。
- `GET /api/workplace/assignments`：读 per-user 排练计划。
- `POST /api/workplace/attempt`：提交（上游端点，见 §4）。
- `POST /api/admin/publish-scenario`：admin/coach 发布，审计同 `publish_lesson`（`logAdminAudit`）。

### 7.2 MCP（`/mcp`，增量）
- `read_workplace_scenario`（owner/runner 读场景，scope 矩阵登记）。
- `publish_scenario`（admin/coach，owner-only 边界不变）。
- claim/complete/checkpoint/receipt/audio 工具**零改动**；payload 携带 `contextKind`。
- V2.1：`read_dialogue_state` / `append_dialogue_turn`。
- `lib/mcp-scope.ts` 矩阵更新；`tests/tools-list-snapshot.mjs` 有意更新并在 PR 说明 diff。

## 8. Runner 设计

- `runner/workplace_rubric.py`：`select_rubric(context_kind, genre)` → prompt 路径。
- 新增 prompts：`workplace_text_rubric.txt`（写作体裁，按 genre 细化）、`workplace_speaking_rubric.txt`（口语，任务维度 + register 观察）。V2.1 加 `workplace_dialogue.txt`。
- **口语 grounded 路径原样复用**：T1 waveform_only calibrated prosody + T3 self-listen 候选；**不产出 band scorecard**（`SpeakingScorecardData` 是 IELTS band 形状，职场不用）。职场口语反馈 = 任务维度观察 + prosody 描述 + self-listen 候选，无音素断言。
- 写作反馈复用 issue-card / 二稿 / delta 机制（`lib/writing-feedback.ts`），维度标签换为 clarity/register/precision/actionability/structure。
- `runner/content_rules.py` 扩展 `workplaceContentViolation`：禁虚构同事言论、禁 band 等价断言、引用须来自学习者原文；与 TS 侧 `lib/workplace/content-rules.ts` 双侧校验。
- 模型调用仍在 claim lease **之前**（慢模型不占 lease）；cost reserve 沿用 `reserve_cost(cost, cap)`，track 标签进 cost ledger。

## 9. 诚实性强制（双侧）

| 断言 | 允许 | 拦截 |
|---|---|---|
| 任务维度反馈 | 引用学习者原文的证据句 | 无引用断言（`citationViolation` 扩展） |
| 口语 | T1 prosody 观察 + T3 self-listen | 音素断言（T2 退役）、band 映射 |
| 水平声明 | 任务成功 checklist | 「达到某级职场英语水平」 |
| 对话 | AI 角色扮演永久披露 | 伪装真人、虚构同事反应 |
| 质量门 | G1-W 预注册证据 | 伪造 PASS、underpowered 不标 `[indicative]` |

## 10. 安全 / 隔离 / 运营

- 身份：Access JWT → userId 服务端推导，无客户端 userId；新端点过 `requireUserScope`/`requireAdminScope`。
- 隔离：新表全部进 `tenant-isolation` / `tenant-tripwire`；`getTenantDb(userId)` 租户作用域不变。
- 内容注入防护：场景仅 admin/coach 可写；学习者提交不能携带 rubric/successCriteria（服务端从目录读，忽略客户端传入）。
- consent / DSR / retention 覆盖新表与新 R2 前缀；backup format 5 import 缺 env fail-closed。
- 凭据仓库外（`~/.config/bandroom/`）；公开 main 去个人化，场景原创/合成。
- 部署维持 workers.dev + Access。

## 11. 迁移 / 回滚 / Feature Flag

- 迁移 additive + 默认值；`context_kind` 默认 `'ielts'`，旧任务/旧 runner 不受影响。
- Feature flag = `workplace` entitlement（默认关闭）。关闭时 UI 锁定态、API 拒绝；回滚 = 关 flag 即回纯 IELTS，无需 down-migration。
- 每次部署前备份 prod wrangler 配置（既有约定）；部署后开 24h 观察窗。
- runner 兼容：旧 runner 读到 `context_kind='workplace'` 任务时，若不支持应 `fail_review_task` 而非误用 IELTS rubric（fail-closed）；新 runner 按 §8 选择。

## 12. 测试架构

- 纯函数模块（场景契约 / review 上下文 / 内容规则 / rubric 选择）：单元，只测外部行为。
- IO 边界（仓储 / 提交端点）：miniflare 集成。
- 管线 parity：workplace task 的 lease/fence/checkpoint/receipt/cold==resumed 与 IELTS 一致（复用 `review-jobs-order`/`speaking-workflow`/`grounded-completion` 模式）。
- IELTS 零回归：`review-context.test.mjs` 断言 IELTS 分支字节不变；`test:review`+`test:multitenant` 全绿。
- 安全：新表进 isolation/tripwire/security-matrix/tools-list-snapshot；entitlement 双层 gate。
- 浏览器：track switcher → 场景卡 → 录音 → 反馈（browser-fixture，Access 墙停下交 owner）。
- G1-W：预注册跨家族机器盲评，证据封存 `acceptance-v2-*/`，诚实标签。

## 13. 风险与缓解

| 风险 | 缓解 |
|---|---|
| 共享 `learner_states` 单行跨轨道并发冲突 | 沿用既有 revision 乐观并发；冲突返回 409 客户端重试（与 IELTS 一致） |
| 旧 runner 误处理 workplace 任务 | fail-closed：不支持则 fail_review_task，不误用 IELTS rubric |
| 职场口语误用 band scorecard | 职场 rubric 不产出 `SpeakingScorecardData`；content-rules 拦截 band 映射 |
| 内容质量未过门即扩大暴露 | entitlement 默认 owner-only；G1-W 过门前不开放 |
| 对话成本失控（V2.1） | 轮次预算 + quota + cost ledger track 标签三重控制 |
| IELTS 回归 | 上游隔离 + 字节不变断言 + 全量回归套件部署前提 |
