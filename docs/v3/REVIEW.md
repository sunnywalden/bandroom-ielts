# 设计自审与闭环

- 日期：2026-12-02
- 对象：`docs/v3/` 全套（相对基线 `4ec5f83`）
- 方法：把设计里的认证、开通、目录、评审、删除和估算，对照 `lib/auth-adapter.ts`、`lib/tenant-identity.ts`、`lib/admin.ts`、`lib/entitlement.ts`、`lib/route-guard.ts`、`app/studio.tsx`、`app/workplace/page.tsx`、`lib/workplace/catalog.ts`、`lib/dsr.ts`、`lib/cost-ledger.ts`、`lib/quota.ts`、`lib/review-tasks.ts`
- 规则：每条发现只停在 **Resolved**（正文或任务单已改）或 **Won't-fix**（写明不改的理由）。没有留着待定的条目。产品选择已全部记在 [OPEN-DECISIONS.md](OPEN-DECISIONS.md)，状态为 Decided（2026-12-02，by Henry）。

## 计数

| 严重度 | 条数 | Resolved | Won't-fix |
|---|---|---|---|
| High | 9 | 9 | 0 |
| Medium | 11 | 9 | 2 |
| Low | 4 | 2 | 2 |
| 合计 | 24 | 20 | 4 |

没有 Critical。账号接管那条被标成 High：攻击者还要先让 Access 为同一邮箱签发另一枚 `(iss, sub)` 的 JWT。

## 发现

### F01 · High · Resolved

按邮箱把新的 `(iss, sub)` 绑到已有 active 行，会把别人的租户交出去。`lib/tenant-identity.ts` 写明身份键是 IdP 的 `(iss, sub)`，邮箱可变。原稿把「同邮箱则关联」写成加固项。

处置：不并租户。冲突时 403 `identity_conflict`，不写库。见 [01-auth.md](01-auth.md) 与任务 A3。

### F02 · High · Resolved

若白名单在查 `(iss, sub)` 之前就把邮箱升成 active，会解开 `suspendUser` / `revokeUser`。撤销会把邮箱列清空，但 `(iss, sub)` 墓碑还在【代码】`lib/admin.ts`。

处置：先按 `(iss, sub)` 读行。`suspended` 与 `revoked` 直接拒绝，白名单不能改状态。到期的白名单只阻止新建和 pending 升级。见 [01-auth.md](01-auth.md)。

### F03 · High · Resolved

`workplace` 与 `detector_self_listen`、`contrast_tts` 在同一组 `FEATURES` 里。后者受 NC 许可与商业语音约束，非 owner 默认拒绝【代码】`lib/entitlement.ts`。白名单若解释 `features_json` 或允许普通 admin 写入 `role=admin`，就会发出不该发出的权限。admin 今天可以签发 break-glass【代码】`app/api/admin/breakglass/route.ts`。

处置：P0 开通只授予 `workplace`，不读 `features_json`。`role=admin` 只有 owner 能写。不在本方案里改 break-glass 的签发者，见 F23。

### F04 · High · Resolved

「登录后回到当前路径」若信任查询串里的绝对 URL，就是开放重定向。

处置：只接受以单个 `/` 开头、第二字符不是 `/`、且不含反斜杠的相对路径。拒绝时落在 `/`。见 [01-auth.md](01-auth.md) 与任务 A4。

### F05 · High · Resolved

把 `not_allowed` 改成 403 之后，现有客户端会理解错。`app/studio.tsx` 第 61 行把任意 403 当成重新登录。`app/workplace/page.tsx` 第 352 行把任意 403 画成 entitlement 锁定卡。`/api/state` 与 `/api/coach` 都走 `requireUserScope`，第二位用户的雅思壳也会碰到这个 403。

处置：按 error 码分支。`workplace_not_entitled` 仍是锁定卡。见 [01-auth.md](01-auth.md)、[06-ui-ux.md](06-ui-ux.md)、任务 A4。

### F06 · High · Resolved

G2 写「删除后 D1 与 R2 都清空」，但 `exportDsr` 与删除步骤没有职场表，R2 只有 `speaking/` 与 `review-checkpoints/`，没有 `workplace/{userId}/`【代码】`lib/dsr.ts`。新的 `workplace_profile` 与 `learner_goals` 若不同步加进 DSR，洞会更大。全局场景表不是个人数据。

处置：建每用户表的同一次改动就加入 `TENANT_TABLES` 与 DSR。G2 的演练清单写明包含与不包含的对象。删除仍走 `revokeUser` 墓碑，避免白名单把同一个 `(iss, sub)` 再开出来。见 [07-access-privacy-observability.md](07-access-privacy-observability.md)、任务 D1、E3、G2。

### F07 · High · Resolved

队列消息里的 `userId` 若被当成授权，重放或写错的消息会用错误租户去完成任务。

处置：只按 `taskId` 读行。消息里的 userId 必须与行一致，否则 ack 并丢弃，不调用模型。见 [03-review-pipeline.md](03-review-pipeline.md)。

### F08 · High · Resolved

没有租约就调用 ASR/LLM 会在竞争失败后仍花钱。`reserveCost` 是日记账，没有 task 级幂等；同一消息再次投递会再记一笔。格式错误若走可重试，会把 4 次尝试烧完。`failReviewTask` 已有 `retryable`【代码】。

处置：先 claim 再调用模型。同一 fence 已记录「模型已调用」则不再记账、不再调用。永久的解码错误用 `retryable: false`（`blocked`）。见 [03-review-pipeline.md](03-review-pipeline.md)。

### F09 · High · Resolved

`claimNextReviewTask` 不按 `context_kind` 过滤【代码】。云端若复用它，会领走雅思任务。验收原文「关掉本机 runner」也会让雅思停摆。

处置：云端只领取 `workplace`。验收改成「停掉本机对职场任务的领取」，并另测雅思任务没有被云端领走。见 [03-review-pipeline.md](03-review-pipeline.md) 与 [VERIFICATION.md](VERIFICATION.md) 第 6 项。

### F10 · Medium · Resolved

「同一 id 取全局与用户中的最高版本」会用新的全局包盖住用户的私有旧版本。带 version 的读取若跟着种子漂移，冻结快照会读到别的内容。SHA 唯一冲突若 `DO NOTHING` 当成成功，会悄悄丢掉另一个 id。删掉 owner 的历史行会让仍被快照引用的旧 SHA 消失。改现有表也让旧 Worker 难以回滚。

处置：用户拥有的 id 只用用户行；全局表只补用户没有的 id；带 version 的读取精确匹配。SHA 撞到另一个 id 算失败。不删除用户行，除非每个快照 SHA 仍能读到。迁移只建新表。见 [02-content-provisioning.md](02-content-provisioning.md)、任务 B1、B2。

### F11 · Medium · Resolved

`zh_mode TEXT NOT NULL DEFAULT 'all'` 与「未设置时保持今天的默认 `en`」矛盾。今天的组件默认就是 `en`【代码】`app/workplace/page.tsx`。

处置：列可为 NULL。NULL 显示为 `en`。引导流程再写成 `all` / `tap` / `off`。见 [04-b1-manager-content.md](04-b1-manager-content.md)、任务 D1。

### F12 · Medium · Resolved

自动开通、原因码和全局目录若随部署默认打开，A1 还没做完、种子还没成功时，行为就已经变了。

处置：`BANDROOM_AUTH_REASON`、`BANDROOM_ALLOWLIST_PROVISION`、`BANDROOM_GLOBAL_CATALOG` 默认关。`BANDROOM_EXECUTOR` 默认 `local`。先部署，再分诊，再写白名单，种子成功后再开目录。见 [01-auth.md](01-auth.md)、[02-content-provisioning.md](02-content-provisioning.md)。

### F13 · Medium · Resolved

无盐哈希的前 8 个十六进制字符，在只有两个候选邮箱时可以被对上。

处置：只在配置了 `BANDROOM_LOG_PEPPER` 时写 HMAC-SHA256 的前 8 位。否则只写 reason。见 [01-auth.md](01-auth.md)、任务 A2。

### F14 · Medium · Resolved

Owner 登录会把 `voice-processing-v1` 写入 users【代码】`lib/auth-adapter.ts`。白名单用户若照抄，就跳过了第一次录音前的同意。

处置：自动开通不写同意。验收里同意记录仍为空。见 [01-auth.md](01-auth.md)、任务 A3、G2。

### F15 · Medium · Resolved

原稿把每日 ¥20 和 `DEFAULT_QUOTAS` 写成同一道闸。配额模块是次数与字节【代码】`lib/quota.ts`。金额帽是 `reserveCost` 的调用方参数【代码】`lib/cost-ledger.ts`，runner 自己的 ¥20 不会自动落到 Worker。

处置：云端两道都过，金额 cap 显式传入 micro-CNY 的 ¥20。见 [03-review-pipeline.md](03-review-pipeline.md)、任务 C2。

### F16 · Medium · Resolved

C2 的 7–9 人日把「提示词移植」算进去了，没有把「Worker 里没有 ffmpeg、录音是 webm/mp4」算成可能停工的条件。探针失败后再做转码，会超出这一档。

处置：7–9 人日含 0.5–1 人日探针，不含转码。探针失败则口语云端化停止，回到本机，不在这一档里加转码服务。见 [03-review-pipeline.md](03-review-pipeline.md)。总人日仍写 65–90，因为 A2/A3/A4/G2 增加的大约 2.5 人日落在原区间内。

### F17 · Medium · Resolved

`approveUser` 只把 pending 改成 active，不授予 `workplace`【代码】`lib/admin.ts`。人工批准的用户接下来看到的是锁定卡，不是目录。

处置：白名单升级与 `approveUser` 都只补 `workplace` 授权。见 [01-auth.md](01-auth.md)、任务 A3。

### F18 · Medium · Resolved

新的白名单写接口若没有 `crossOrigin`，就比现有管理写接口松。`created_by` 若取自请求体，审计可以被伪造。

处置：与现有管理路由一样先过 `crossOrigin`。`created_by` 取会话里的 user id。见 [01-auth.md](01-auth.md)。

### F19 · Low · Resolved

空态文案「请联系 Henry」会把操作者姓名写进学习者界面。

处置：界面写「联系管理员」。文档仍可以用名字指操作者。见 [02-content-provisioning.md](02-content-provisioning.md)、任务 B2。

### F20 · Low · Resolved

`GET /api/session` 若在匿名时返回 `catalogCount` 和权益，就会在没有用户的响应里多给信息。响应也需要不被共享缓存。

处置：没有用户时只返回 `state` 与 `reason`。沿用 `json()` 已有的 `Cache-Control: private, no-store`。见 [01-auth.md](01-auth.md)、任务 A4。

### F21 · Low · Won't-fix

JWT 的 `exp` / `nbf` 没有时钟偏移。现有实现是严格比较【代码】`lib/auth-adapter.ts`。

不改的理由：加偏移会放宽今天已经上线的验签。会话将过期的提示用 `expiresAt` 做，不靠放宽 `exp`。

### F22 · Low · Won't-fix

不把 Gmail 的点号和加号折成同一个邮箱。

不改的理由：`normalizeEmail` 只做 trim 和小写【代码】`lib/tenant-identity.ts`。点号折叠会把两个邮箱合成一个租户，也会让白名单的精确匹配变得不可解释。

### F23 · Medium · Won't-fix

不在本方案里禁止 admin 签发 break-glass。

不改的理由：这是现有管理能力，改它会碰到所有管理路由的权限模型。本方案把「白名单写成 admin」限制为 owner 专属，避免第二位使用者靠自动开通变成 admin。若要收紧 break-glass，另开安全改动，不塞进 P0 开通。

### F24 · Medium · Won't-fix

从白名单删掉邮箱不会自动暂停已经 active 的用户。

不改的理由：`suspendUser` 会抬高 revocation epoch、打断租约并作废 PAT【代码】`lib/admin.ts`。一次名单编辑不应该附带这些副作用。要停用某人，仍调用 suspend。

## 产品选择

2026-12-02 Henry 把 [OPEN-DECISIONS.md](OPEN-DECISIONS.md) 的九项全部定为当时的安全默认。其中先前标成可推翻的三项现在也已关闭：

- 决策 2：音频探针失败后，口语留在本机 runner，不立项转码。
- 决策 3：换登录方式停在 `identity_conflict`。P0 没有绑定操作。
- 决策 9：不加 0.8×。只持久化 0.85× / 1× / 1.15×。

没有仍待拍板的产品项。
