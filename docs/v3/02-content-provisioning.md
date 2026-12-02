# P0-2 内容供给与空态

- 状态：设计 · 2026-12-02 · 基线 `4ec5f83`
- 任务：B1 B2
- 相关：登录放行之后如果没有 entitlement，界面是锁定卡而不是空目录，见 [01-auth.md](01-auth.md)

## 问题与目标

- 场景在 `workplace_scenarios`。主键是 `(user_id, id, version)`，`(user_id, sha256)` 唯一。【代码】`drizzle/0017_workplace_catalog.sql`。`docs/v2/SYSTEM-DESIGN.md` 曾把这张表写成全局目录，实现与迁移注释都是每用户一行，以代码为准。
- 源码注册表当前 **99** 包：frontend 15、backend 15、fullstack 15、devops 15、qa 14、project-manager 12、product-manager 13。【代码核实】`lib/workplace/content/`。交付报告写 owner 目录当时有 481 行（含历史不可变版本）、`distinctIds=99`【文档】`docs/v2/UX-PHASE-C-DELIVERY.md`。本次未查询生产 D1，481 这个数保持【文档】。
- 每增加一个用户就要再发布一遍。`publishScenario` 把行写进目标 `user_id`【代码】`lib/workplace/catalog.ts`。
- `readScenario(userId, id, version?)` 重算 SHA，与列上的 `sha256` 以及 payload 内的 `sha256` 不一致则返回 null。冻结评审快照引用该 SHA。这个不可变性保留。`listCatalog` **不**重算 SHA，浏览路径要在 B1 一并补上。【代码核实】
- 目标：用户一旦被激活并拥有 workplace entitlement，不需要管理员逐包发布就能看到全部默认场景包。自定义或私有场景仍走现有 `publishScenario`。

attempt、recording、tts、assignments 已经通过 `readScenario` 取内容【代码】`app/api/workplace/*/route.ts`。全局回退做在 `readScenario` / `listCatalog` 里，这些路由不用各改一遍。快照里的 `scenarioSha256` 继续有效。

## 数据模型

迁移编号取落地时的下一个空号（0017 已占用；v2 实施方案曾预留 0018 给未落地的对话功能）。

```sql
CREATE TABLE IF NOT EXISTS workplace_scenarios_global (
  id TEXT NOT NULL, version TEXT NOT NULL, sha256 TEXT NOT NULL,
  surface TEXT NOT NULL, role_lens TEXT NOT NULL, level TEXT,
  payload_json TEXT NOT NULL, provenance TEXT NOT NULL DEFAULT 'original',
  created_at TEXT NOT NULL,
  PRIMARY KEY (id, version)
);
CREATE UNIQUE INDEX IF NOT EXISTS wsg_sha ON workplace_scenarios_global (sha256);
CREATE INDEX IF NOT EXISTS wsg_surface ON workplace_scenarios_global (surface, role_lens);
```

现有 `workplace_scenarios` **没有** `level` 列，难度在 payload 里。【代码】`db/schema.ts` 与 0017。全局表上的 `level` 是冗余筛选列，必须和 payload 一致，不能单独成真相来源。

| 模块 | 改动 |
|---|---|
| `lib/workplace/catalog.ts` | `listCatalog`：某个 `id` 只要该用户有行，就只用该用户行里的最高版本；全局表只补充用户完全没有的 `id`。不用「两边一起取最高版本」，否则较新的全局包会盖住用户的私有旧版本。`readScenario(userId, id, version)` 在带了 version 时精确匹配该版本，不跟着种子漂到更新的版本。先用户行、后全局行，两处都重算 SHA。`publishScenario` 保持不变。浏览路径对全局行同样 SHA 失败关闭。 |
| 租户防护 | 【代码核实】`scripts/tenant-db-allowlist.mjs` 是允许引用无作用域 `getDb()` 的 **文件** 列表，不是表名单。`lib/tenant-db.ts` 的 `TENANT_TABLES` 要求 `workplace_scenarios` 的语句带 `user_id`。全局表没有 `user_id`，所以：不要把它加入 `TENANT_TABLES`；用独立模块查询它；该模块若调用 `getDb()`，把这个文件加入 allowlist 并在 `tests/tenant-access-guard.test.mjs` 登记理由。再补一条测试：全局读取不能返回另一个用户的 `workplace_scenarios` 行，用户行也不能借全局表被跨租户写。 |
| 已有 owner 的 481 行 | 不迁移、不删除。清理的前提是：每条评审快照引用的 SHA 仍能由「该用户行或全局行」读到。做不到就保留 owner 行。 |
| `GET /api/workplace/catalog` | 返回 `{ scenarios, meta: { count, source: { global, user } } }`，让界面区分「真的没有」和「没加载」。 |

## 种子发布（B2）

1. `scripts/seed-workplace.mjs` 读取 `lib/workplace/content/index.ts` 的 `workplaceContent`，逐包走现有 `parseScenario`（校验与 SHA）。
2. `POST /api/admin/seed-scenarios`（`requireAdminScope` 或服务令牌，并过 `crossOrigin`）批量写入全局表。主键 `(id, version)` 冲突且 SHA 相同：已存在。同一 SHA 被另一个 `id` 占用：记为校验失败，不当成成功跳过。校验失败的包不插入。已插入的行不 UPDATE；改内容必须升版本。
3. 部署流程在 `wrangler deploy` 成功后跑一次种子；脚本输出进审计日志。种子失败不得让已有全局行回滚成空。`BANDROOM_GLOBAL_CATALOG` 默认 `0`，种子至少成功一次之后才打开。
4. CI 检查：注册表里每个 `(id, version)` 的 SHA 与预期全局行一致，防止改了内容却没有升版本。
5. 迁移只建新表和新索引，不改 `workplace_scenarios` 的现有行。

## 空态与首次使用

学习者界面不再出现 `publish_scenario`、`sign_in_required`、`rubricRef` 这类内部词。

| 状态 | 文案方向 | 主操作 |
|---|---|---|
| 未登录 / 会话过期 | 「登录已过期，请重新登录后继续」 | 重新登录 |
| 已登录但未开通 | 「这个邮箱还没有开通职场英语，请联系管理员」，显示脱敏邮箱 | 换邮箱登录 / 把邮箱复制给管理员 |
| 待批准 | 「已提交，等待批准」 | 刷新状态 |
| 已开通但目录为空（不应发生） | 「内容库正在同步，请稍后重试」，并上报 `catalog_empty` | 重试 / 反馈 |
| 已开通、第一次进入 | 四步：选角色 → 每周时间与目标日期 → 同意语音条款 → 麦克风检查，然后推荐「今天 5 分钟」的一个入门包 | 开始第一次排练 |

首次引导的字段与 [04-b1-manager-content.md](04-b1-manager-content.md) 的 `workplace_profile` 共用，不要做两套档案。语音同意的文案版本见 [07-access-privacy-observability.md](07-access-privacy-observability.md)，只在第一次录音前出现。

## 验收、回滚、工作量

| 项 | 内容 |
|---|---|
| 验收 | 新激活的白名单用户第一次打开 `/workplace`，不经人工发布即可看到注册表中的默认包（当前 99）。同一 `(id, version)` 的 SHA 与种子源一致。用户私有 id 不会被更新的全局版本盖住；带 version 的读取不漂到新版本。已冻结的历史评审仍能按原 SHA 读到用户行或全局行。`tests/workplace-catalog.test.mjs` 增加：全局回退、私有 id 优先、SHA 篡改拒绝、跨租户隔离、SHA 撞车算失败。 |
| 回滚 | `BANDROOM_GLOBAL_CATALOG=0` 时只读用户行。全局表是新表，可保留。 |
| 工作量 | B1 2.5 人日；B2 2 人日【推断】。 |
