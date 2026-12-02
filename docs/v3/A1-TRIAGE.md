# A1 · 登录只读分诊记录

- 日期：2026-12-02
- 任务：[BACKLOG.md](BACKLOG.md) A1 · 依据 [01-auth.md](01-auth.md)
- 范围：只读。未改 Access 策略、未改 Worker 配置、未写 D1。
- 隐私：本记录不包含邮箱、账号 ID、Access 域名、AUD、service token 或任何凭据。需要区分身份时只写「用户 A / 用户 B」。

## 结论

**根因：第二位使用者（用户 B）的邮箱没有被任何租户策略命中，Worker 把它收成了匿名用户，于是 `/workplace` 收到 401 `sign_in_required`。**

生产 D1 的 `users` 表当天只有一行（用户 A，即部署者）。这否定了「首次登录写入 `pending` 后被拒绝」的第二种路径：允许域名首次登录会先插入 `pending` 行。没有行 = `resolveTenant` 在插入之前就返回了 null（`not_allowed`），随后 `resolveAuthContext` 把 null 折叠成匿名，`lib/route-guard.ts` 统一返回 401。

同时，生产 Worker 没有配置 `BANDROOM_ALLOWED_EMAIL_DOMAINS` 与 `BANDROOM_ADMIN_EMAILS`（secret 名称清单与配置变量中都不存在）。因此用户 B 既不是部署者邮箱，也没有允许域名，也没有管理员邮箱，必然走 `not_allowed`。

## 证据（只读）

| 检查 | 方法 | 结果 |
|---|---|---|
| Access 应用 AUD | Access apps API，只读 | 应用的 AUD 与 [01-auth.md](01-auth.md) 记录的方案值一致（只比对一致性，值不写入本记录） |
| Access 团队域名 | Access organizations API，只读 | 与方案记录一致（值不写入本记录） |
| Worker 的 `CF_ACCESS_APP_AUD` / `CF_ACCESS_TEAM_DOMAIN` | secret 名称清单（只列名称） | 两个 secret 都存在；用户 A 在 2026-12-01 的浏览器验收能正常读取目录，说明 Worker 实际验签配置与该 Access 应用一致 |
| 生产 D1 `users` | `SELECT`（role/status/consent，邮箱不记录） | 仅 1 行：用户 A，`role=admin`，`status=active`，`consent=voice-processing-v1`，创建于 2026-11-20 |
| 允许域名 / 管理员邮箱配置 | Worker secret 名称 + 生产配置变量名 | `BANDROOM_ALLOWED_EMAIL_DOMAINS`、`BANDROOM_ADMIN_EMAILS` 均未配置 |
| 用户 B 是否有 `pending` 行 | 同一条 `users` 查询 | 没有第二行 |
| 线上日志是否记录身份失败原因 | Worker 当前认证代码没有 `console.*`；生产 secret 清单无 `BANDROOM_AUTH_REASON` / `BANDROOM_LOG_PEPPER` | 今天的日志看不到身份失败。这正是 A2 要补的 |

## 根因链路（与代码一致）

1. 请求到达 Worker。
2. `resolveAuthContext` 读到 `Cf-Access-Jwt-Assertion` 并完成 JWKS 验签（用户 B 的邮箱同样通过验签）。
3. `resolveIdentity`：邮箱不等于 `BANDROOM_OWNER_EMAIL`，进入 `resolveTenant`。
4. `resolveTenant`：`allowedDomains=[]`、`adminEmails=[]`，`allowed=false`，直接返回 `null`，**不插入 users 行**。
5. `resolveIdentity` 得到 `null` → `accessJwtContext` 返回 `null` → `resolveAuthContext` 返回 `anonymous()`。
6. `requireUserScope` 看到 `context.user=null`，返回 401 `{error:"sign_in_required"}`。
7. `/workplace` 把 401 的 error 原文显示出来，同时目录为空，空态文案无条件渲染。

## 对应修复

- A2：把上述第 4–6 步的失败分类成 `not_allowed`（403）等 reason，不再全部折叠成匿名 401。
- A3：新增 `access_allowlist`，让白名单邮箱第一次登录即可 active 并只授予 `workplace`；这直接消除「没有行」的根因，同时保留 `(iss, sub)` 身份键与 owner 路径。
- A4：AuthGate 在未认证 / 未开通 / 待批准 / 暂停 / 身份冲突时显示对应中文，不再请求目录，也不再显示原始错误码。
- B1/B2：即使身份放行，新用户仍需要全局目录与种子，否则会看到空目录。

## 未决与风险

- 本记录没有读取 Access JWT 原文，也没有读取线上 Worker 的 secret 值；AUD/团队域名的一致性依据是「Access 控制台值 + 用户 A 实机验收成功」。
- `BANDROOM_OWNER_USER_ID` 是否存在只验证了 secret 名称存在；A2 会把这个缺失情形归为 `misconfigured`（503）。
- 用户 B 的邮箱具体域名不记录在案；写入白名单时由管理员在管理接口中提供，A1 不复制邮箱明文。
