# P0-1 登录与身份

- 状态：设计 · 2026-12-02 · 基线 `4ec5f83`
- 任务：A1 A2 A3 A4（见 [`BACKLOG.md`](BACKLOG.md)）
- 总览与根因结论：[README.md](README.md)

## 根因（代码核实）

| 现象 | 代码事实 | 含义 |
|---|---|---|
| 「登录学习空间」点下去像没反应 | 【代码】`app/studio.tsx` 第 314–320 行：`sync==='auth'` 时渲染 `<a className="primary" href="/">登录学习空间</a>`。同文件第 61 行把 401、403 和 `opaqueredirect` 都当成需要登录；第 62–63 行 `lockAccess` 把 sync 设为 `auth`。`app/signin-with-chatgpt/route.ts` 只 302 到 `/`，注释写明把交互登录交给边缘 Access | 链接只在 Access 会话真的失效、边缘愿意重新挑战时有用。会话有效而应用不认人时，导航到 `/` 等于再加载一次，JWT 不变，卡片不变 |
| 接口 401 `sign_in_required` | 【代码】`lib/route-guard.ts` 第 35、59、83、108 行：`if (!context.user) return json({ error: "sign_in_required" }, 401)`。四处分别是 owner / user / admin / break-glass 的入口 | 401 的条件是「没有解析出用户」，与浏览器里 Access 会话是否还在无直接关系 |
| 为什么没有用户 | 【代码】`lib/auth-adapter.ts`：`resolveAuthContext` 在没有 `Cf-Access-Jwt-Assertion` 时直接 `anonymous()`（约第 330 行）；`accessJwtContext` 任一校验失败返回 null，外层变成 `anonymous()`（约第 331–334 行）；`getAuthContext` 在 `headers()` 抛错时同样匿名（约第 363 行）。文件内没有 `console.*` | 外部只能看见同一个 401。原因码是 A2 要补的，不是可选的日志 |
| `/workplace` 把认证失败画成空目录 | 【代码】`app/workplace/page.tsx` 第 351–352 行：只有 HTTP 403 进入锁定卡并 return。第 378 行：其他失败 `setError(cat.data?.error ?? 'catalog_load_failed')`。第 1165–1166 行：有 error 就显示「错误：{error}」，`scenarios.length===0` 时另外显示「尚无已发布的场景。管理员可通过 publish_scenario …」 | 401 的 JSON 会让这两句同时出现。403 `workplace_not_entitled` 不会走到空目录文案 |
| 登录成功后目录仍可能是空的 | 【代码】`listCatalog` 按 `user_id` 过滤。发布入口是管理员对 **目标用户** 调用 publish。见 [02-content-provisioning.md](02-content-provisioning.md) | P0-2 必须和登录一起做，否则第二位用户过了门仍是空库 |
| 过了身份门仍可能进不了职场 | 【代码】`lib/entitlement.ts` `hasEntitlement`：没有未撤销的 grant 时，只有 `BANDROOM_OWNER_USER_ID` 默认拥有 `workplace`；其他人默认拒绝。`requireWorkplace` 返回 403 `workplace_not_entitled` | 这是 401 修好之后的下一道门，界面是锁定卡，不是 `sign_in_required`。A3 在自动开通时要调用已有的 `grantEntitlement` |

### 失败分类与建议 reason

下面是给产品和界面用的分类。实现时每种 reason 一条测试。源码里的 `return null` 比表中的行数多（header 解析、alg/kid、JWKS、importKey、验签、claims JSON、iss、aud、exp、nbf 各自返回）。它们在界面上可以并成表里的码，但日志里建议保留更细的 `reason`（例如 `jwks_unavailable` 与 `jwt_invalid` 分开）。

| 情形 | 代码位置与行为 | 建议 reason | 建议响应与界面 |
|---|---|---|---|
| 没有 `Cf-Access-Jwt-Assertion` | `resolveAuthContext` 直接 `anonymous()` | `no_assertion` | 401，整页去登录 |
| `CF_ACCESS_TEAM_DOMAIN` 或 `CF_ACCESS_APP_AUD` 未配置 | `accessJwtContext` 开头 return null（约第 243 行） | `misconfigured` | 503 + 管理员提示，不让学习者反复点重试 |
| 团队域名格式非法 / JWKS 拉取失败 / alg 或 kid 不对 | `issuerFor` 与 `fetchJwks` 等多处 return null 或 catch | `jwt_invalid` / `jwks_unavailable` | 401 可重试 / 503 |
| 签名、iss、aud、exp、nbf 任一不通过 | claims 校验 return null（约第 294–307 行） | `jwt_invalid` | 401，重新登录 |
| 邮箱等于 owner 邮箱，但没配 `BANDROOM_OWNER_USER_ID` | `resolveIdentity` 里 owner 分支 `if (!userId) return null`（约第 196 行） | `misconfigured` | 503 |
| runner / coach 的 `common_name` 命中客户端 ID，但没配 `BANDROOM_OWNER_USER_ID` | 同函数约第 186–190 行，在读邮箱之前返回 null。【代码核实：原稿的 9 行表未单列】 | `misconfigured` | 仅服务身份会走到；学习者界面不必展示 |
| claims 没有邮箱，或 `iss` / `sub` 为空 | `resolveIdentity` 无邮箱即返回；`resolveTenant` 在 `!db \|\| !email \|\| !iss \|\| !sub` 时返回 null | `jwt_invalid` | 401 |
| 邮箱不是 owner、不在 `BANDROOM_ADMIN_EMAILS`、域名不在 `BANDROOM_ALLOWED_EMAIL_DOMAINS` | `resolveTenant` 不插入行，返回 null（约第 82–86 行） | `not_allowed` | 403「该邮箱未开通」 |
| 允许的域名首次登录 | 非管理员插入 `status='pending'`（约第 90–91 行）；`resolveIdentity` 只放行 `active`（约第 229 行） | `pending_approval` | 403「等待管理员批准」 |
| 已有行但 `suspended` / `revoked` | 查到行后原样返回 status，适配器拒绝非 active | `suspended` | 403 |
| 没有 DB 绑定 | `resolveTenant` 开头 `!db` 返回 null | `backend_unavailable` | 503 |
| D1 抛错 | 【代码核实】`resolveTenant` 内部没有把查询异常收成 null。异常冒泡到 `resolveAuthContext` 的 catch，变成 `anonymous()`。Owner 邮箱路径里的 seed `INSERT` 有自己的 catch，失败仍返回 owner | `backend_unavailable` | 503 |
| `headers()` 抛错 | `getAuthContext` catch → `anonymous()` | `backend_unavailable` | 503 或 401；实现时与「没有断言」区分开 |
| 同一邮箱已有别的 `(iss, sub)` | 今天会在邮箱唯一约束上抛错，再被 catch 成匿名【代码】`resolveTenant` 的 `ON CONFLICT` 只覆盖 `(idp_iss, idp_sub)` | `identity_conflict` | 403。不改绑、不新建 |

同一邮箱、不同 `(iss, sub)`（例如 OTP 与 Google）不允许自动并成一个租户。Decided（2026-12-02，by Henry）：停在 `identity_conflict`，P0 不提供绑定操作。见 [OPEN-DECISIONS.md](OPEN-DECISIONS.md) 第 3 项。

## A1 不改代码的分诊

1. 改完 Access 策略先保存，等策略生效，再用无痕窗口验证。上次 OTP 失败被记为「策略没保存、没生效」的时序问题【你提供】。等待时长本身是【推断】。
2. 在已登录浏览器打开 `/cdn-cgi/access/get-identity`，看返回里的 email 与 aud，与 `BANDROOM_OWNER_EMAIL` 对比。该路径是 Access 的常见身份端点【待核实：以实际返回为准】。
3. Access 应用的 Application Audience (AUD) Tag 与 Worker 的 `CF_ACCESS_APP_AUD` 一致；团队域名与 `CF_ACCESS_TEAM_DOMAIN` 一致。方案记录的团队域名是 `flat-meadow-2ada.cloudflareaccess.com`，AUD 是 `e11e2d01f4e6976a15d2ac236646980ccd56d5e62ff65aa676689273e35b0ca5`（登录跳转 URL 的 kid 与之相同）【你提供】。本次文档没有访问生产控制台，也没有把这两个值当成已复核的线上事实。核对时只比较是否一致，不要把密钥贴进工单。
4. 查 D1：`SELECT email_normalized, role, status FROM users;`。已有行且 `pending` 时，现有管理 API 可以批准：`POST /api/admin/users/{id}`，body `{ "action": "approve" }`【代码】`app/api/admin/users/[id]/route.ts`。没有行则是域名白名单在插入前就拒绝了。
5. `wrangler.own.jsonc` 样例打开了 `observability.enabled`【代码】。Decided（2026-12-02，by Henry，决策 8）：样例不等于生产。A1 可以记下线上是否打开日志，这是事实记录，不是未决选择。当前认证代码不写失败原因，这一步大概率看不到身份失败，这正是 A2 要补的。

线上入口：交付报告使用 `bandroom.sunnywalden0209.workers.dev`【文档】。样例 `wrangler.own.jsonc` 却是 `workers_dev: false` 加自定义域名。生产私有配置与样例不是同一份【文档】。不据此改入口（决策 5、8）。

## A2–A4 目标流程

```
浏览器
  → Cloudflare Access（策略决定谁能到达 Worker；未登录则 302 到团队登录）
  → Worker resolveAuthDetailed：验签 Cf-Access-Jwt-Assertion，校验 iss / aud / exp
  → 租户判定：所有者邮箱 → access_allowlist 精确邮箱 → 现有域名白名单 → 拒绝
  → D1：users、access_allowlist、user_entitlements
  → AuthGate：ok / 需要登录 / 未开通 / 待批准 / 配置错误
```

约束：

- 只信任 Access 注入的 `Cf-Access-Jwt-Assertion`，沿用现有 JWKS 验签与 aud、iss 校验【代码】。不增加读取 `CF_Authorization` cookie 的第二条信任路径。
- 新增 `resolveAuthDetailed()`，返回 `{ context, reason }`。`getAuthContext()` 保持原签名，内部调用它，避免先改完所有调用点。
- 身份键仍然只是 `(iss, sub)`。【代码】`lib/tenant-identity.ts` 开头写明邮箱可变，不能用来认人。白名单用邮箱决定「能不能新建或把 pending 升为 active」，**不能**把一枚新的 `(iss, sub)` 绑到已有行上。邮箱对上了、`(iss, sub)` 对不上：不写库，reason 为 `identity_conflict`（403）。这否决了原稿里的「同邮箱则关联」加固项。
- 判定在验签通过之后进行，顺序固定：
  1. 服务身份（runner / coach 的 `common_name`）与所有者邮箱路径保持今天的行为，不读白名单。
  2. 按 `(iss, sub)` 读 `users`。已有 `revoked` 或 `suspended`：直接拒绝（`suspended`），白名单不能改状态、不能清掉墓碑。`revokeUser` 会把邮箱列空，但 `(iss, sub)` 还在【代码】`lib/admin.ts`。
  3. 已有 `pending`：邮箱在未过期的白名单里则升为 `active` 并只授予 `workplace`；否则 `pending_approval`。
  4. 已有 `active`：照常进入。从白名单删掉邮箱**不会**自动暂停；暂停仍走现有 `suspendUser`（会抬 revocation epoch 并作废 PAT）。
  5. 没有行：邮箱在未过期白名单里则插入 `active`（见下方角色规则）；否则走今天的域名策略（非管理员为 `pending`，域外为 `not_allowed`）。
- 自动开通只调用 `grantEntitlement(..., "workplace", ...)`。不授予 `detector_self_listen` 或 `contrast_tts`。这两项是 NC 许可与商业语音的门，代码注释要求对非 owner 默认拒绝【代码】`lib/entitlement.ts`。`features_json` 在 P0 只作记录，开通逻辑不读它。
- 不写同意。Owner 路径会顺带种子 `voice-processing-v1`【代码】`lib/auth-adapter.ts`。白名单用户没有这段种子，第一次录音仍走 `consent_required`。
- 邮箱比较只用现有 `normalizeEmail`（trim + 小写）。不做 Gmail 点号折叠，避免把两个邮箱合成一个租户。
- `expires_at` 到期只阻止「新建」和「pending → active」。已经 active 的用户不因到期被暂停。
- 日志写 reason。若配置了 `BANDROOM_LOG_PEPPER`，再写 HMAC-SHA256(pepper, 规范化邮箱) 的前 8 个十六进制字符；没配 pepper 就只写 reason。不用无盐哈希，避免两个已知邮箱被日志反查。开通动作沿用 `logAdminAudit`【代码】`lib/admin.ts`。
- 管理员默认看不到学习者内容；跨租户内容要走 break-glass。【代码】`lib/route-guard.ts` 第 76–78 行。本方案不改 break-glass 的签发权限（今天 admin 也能签）。因此白名单的 `role=admin` 只有 `scope=owner` 能写；admin 只能增删 `learner`。`created_by` 取当前会话的 user id，不接受请求体里的值。
- `POST /api/admin/allowlist` 与现有管理写接口一样先过 `crossOrigin`。
- 新行为的开关默认关：`BANDROOM_AUTH_REASON=0`、`BANDROOM_ALLOWLIST_PROVISION=0`。上线顺序是先部署暗开关，做完 A1，写好白名单，种子成功之后再打开。PAT 与 loopback mock 不触发白名单。

### 数据模型

编号在实现时取下一个未占用的 drizzle 迁移（见总览；不要假定一定是 0018）。

```sql
CREATE TABLE IF NOT EXISTS access_allowlist (
  email_normalized TEXT PRIMARY KEY,
  role             TEXT NOT NULL DEFAULT 'learner',      -- learner | admin
  features_json    TEXT NOT NULL DEFAULT '["workplace"]', -- P0 不解释此列，开通只授予 workplace
  note             TEXT,
  created_by       TEXT NOT NULL,                         -- admin user_id 或 'system'
  created_at       INTEGER NOT NULL,
  expires_at       INTEGER                                -- 可空：临时授权
);
```

| 接口 / 模块 | 变更 | 说明 |
|---|---|---|
| `GET /api/session`（新增） | 已认证：`{ state, reason, user: { emailMasked, role }, entitlements, consent, expiresAt }`。未持有有效用户时：`{ state, reason }`，不带目录条数、权益和邮箱 | AuthGate 的数据源。沿用 `json()` 的 `Cache-Control: private, no-store`【代码】`app/api/shared.ts`。未登录响应不泄露「这个邮箱在不在白名单」以外的信息；reason 本身是给持有该 JWT 的浏览器看的 |
| `lib/route-guard.ts` | 401 只留给 `no_assertion` 与 `jwt_invalid`；`not_allowed` / `pending_approval` / `suspended` / `identity_conflict` 为 403 并带稳定 error 码；配置与 D1 故障为 503 | 旧客户端把**任意** 403 当成别的意思，必须按 error 码分支，见下方 |
| `POST /api/admin/allowlist`（新增） | 增删白名单邮箱，写审计 | `requireAdminScope({ write: true })` + `crossOrigin`。learner 行可由 admin 写；`role=admin` 仅 owner |
| `lib/entitlement.ts` | 白名单升为 active，以及现有 `approveUser`，都只授予 `workplace` | `approveUser` 今天只改 status，不授予权益【代码】。不补上的话，人工批准的用户会落到锁定卡。不授予检测器与对比 TTS |
| `app/api/admin/users` | 保留 approve / suspend / revoke | 【代码】只有 API，`app/` 下没有管理界面。只读 `/admin` 可以后做，不阻塞 P0 |

## 会话过期与 401 的前端

| 场景 | 现在 | 目标 |
|---|---|---|
| Access 会话过期，页面在后台放了一晚 | 雅思壳的 coach 读取传了 `redirect: "manual"`（`app/studio.tsx` 约第 72 行），能看见 `opaqueredirect`。职场页的 `requestJSON`（`app/request-json.ts`）默认跟随重定向，目录请求没有 `redirect: "manual"`。【代码核实】跨域 302 更可能让 fetch 失败，而不是稳定得到 `sign_in_required` | 统一 `redirect: "manual"`，`opaqueredirect` 视为 `session_expired`。按钮做整页导航，让边缘重新登录，并带回当前路径。未提交草稿继续靠 `app/use-draft.ts`【代码：文件存在】 |
| Access 有效，应用不认人 | 雅思壳死循环卡片；职场页是原始错误码 + 空目录。`app/studio.tsx` 第 61 行把 **任意** 401、403 和 `opaqueredirect` 都当成要重新登录。`/workplace` 第 352 行把 **任意** 403 画成 entitlement 锁定卡 | 按 error 码分支：`not_allowed` / `pending_approval` / `suspended` / `identity_conflict` 各有中文，不走「登录已过期」，也不走「尚未开通 entitlement」。`workplace_not_entitled` 仍是锁定卡。登录回跳只接受站内相对路径（以 `/` 开头、第二字符不是 `/`、不含反斜杠），拒绝绝对 URL。提供「用其他邮箱登录」（指向 `/cdn-cgi/access/logout`【待核实】）和「联系管理员」，并显示脱敏邮箱。学习者可见文案不写个人姓名 |
| 401 出现在 `/workplace` | 错误框与空目录并列 | AuthGate 先于目录渲染；未认证时不发目录请求 |
| 会话即将过期 | 无提示 | 用 `/api/session` 的 `expiresAt`，过期前 5 分钟提示保存录音与草稿 |

## 验收、回滚、工作量

| 项 | 内容 |
|---|---|
| 验收 | 1. 上表每种学习者可见 reason 在 `tests/auth-adapter.test.mjs` 有用例，包括 `identity_conflict`、白名单不覆盖 suspended/revoked、过期白名单不升 pending、开通不写 consent、不开检测器权益。2. 白名单内新邮箱首次登录：`/api/session` 为 ok，且拥有 workplace。3. 白名单外邮箱看到「该邮箱未开通」。4. 回跳参数被拒绝时落在 `/`，不离开本站。5. 日志有 reason；没有邮箱明文；没有无盐哈希。6. 雅思壳不再把 `not_allowed` 的 403 画成登录卡；职场页不再把该 403 画成 entitlement 锁定卡。 |
| 回滚 | `BANDROOM_AUTH_REASON=0` 恢复「失败即匿名、统一 401」。`BANDROOM_ALLOWLIST_PROVISION=0` 停止自动开通与自动批准，已写成 active 的行不回改。两张新表可留。Worker 回滚见 [`docs/wiki/Deployment.md`](../wiki/Deployment.md)。 |
| 工作量 | A1 0.5 人日；A2 2；A3 2.5；A4 2.5。合计约 7.5 人日【推断】。多出来的时间是状态机测试和前端按 error 码分支，不是新的产品面。 |
