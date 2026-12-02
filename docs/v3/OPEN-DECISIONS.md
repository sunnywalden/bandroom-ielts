# 已决定的事

- 状态：全部决定 · 2026-12-02 · Henry
- 选定规则：每一项都采用当时写在「不决定时的默认」里的安全选项。没有剩余的开放项。
- 第 1–8 项来自原方案，第 9 项来自代码核实。实现以本表为准，不再回到「待拍板」。

| # | 事项 | 决定 | 选定项 |
|---|---|---|---|
| 1 | 云端评审的每日预算，以及是否为了 Queue / Workers AI 升级账号 | Decided（2026-12-02，by Henry，沿用 ¥20，不升级账号） | 每日熔断维持 runner 的 ¥20（`reserveCost` 用 micro-CNY）。不调低、不调高。当前账号若不能使用 Queue 或 Workers AI，C2 的云端路径停止，本方案不包含升级付费计划 |
| 2 | 云端口语是否接受「只有转写、没有声学分析」，以及探针失败后是否做转码 | Decided（2026-12-02，by Henry，转写档；探针失败则口语留在本机，不立项转码） | 云端文字与（探针通过时的）口语都是转写档，界面标明未做声学分析。本机 runner 在线时仍可做声学分析。Workers AI 不能解码浏览器的 webm/mp4 时，口语评审留在本机 runner，不另开转码项目 |
| 3 | 同一邮箱换一种登录方式时是否合并租户 | Decided（2026-12-02，by Henry，停在 identity_conflict，P0 不做绑定） | 新的 `(iss, sub)` 得到 403 `identity_conflict`，不写库，不进入已有租户。P0 没有人工绑定操作 |
| 4 | 管理、求职、DevOps/AI 内容谁审、未审能否发布 | Decided（2026-12-02，by Henry，没有审校记录就不发布） | D2、D3、E1 可以撰写，但没有审校记录就不得种子、不得出现在目录里。本方案不指定审校人姓名 |
| 5 | 大陆访问要不要改域名，以及谁负责实测 | Decided（2026-12-02，by Henry，维持现有入口，本方案不排实测、不改域名） | 不改 workers.dev 或自定义域名，不做应用内登录。不把「谁去大陆测」留成未决任务。以后若要改入口，需要一份新的实测记录和一次新的决定 |
| 6 | DashScope 是否改到国际接口 | Decided（2026-12-02，by Henry，继续用中国大陆接口） | 继续 `https://dashscope.aliyuncs.com/...`。同意 v2 写明这个处理方。本方案不切换国际站点，也不做法律结论 |
| 7 | 是否保留本机 runner 作为声学分析加成 | Decided（2026-12-02，by Henry，保留 hybrid，默认可退回 local） | 保留本机 runner。hybrid 下本机在线时口语仍可交给它。`BANDROOM_EXECUTOR` 默认 `local`，该值会立刻停用云端 |
| 8 | 能否把样例 wrangler 当成生产配置 | Decided（2026-12-02，by Henry，不能） | 不根据 `wrangler.own.jsonc` 推断生产已经关掉 workers.dev，或已经打开 observability。A1 可以把线上事实记下来，但这不是一项还没做的产品选择 |
| 9 | 是否在 0.85× / 1× / 1.15× 之外再加 0.8× | Decided（2026-12-02，by Henry，不加） | 只把现有三档写入 `workplace_profile`。不增加 0.8× |

实现时仍然直接遵守、不属于产品取舍的两条：

- 迁移号不写死为 0018/0019。当前最新是 `drizzle/0017_workplace_catalog.sql`。
- 全局场景表不是 `scripts/tenant-db-allowlist.mjs` 里的一行。做法见 [02-content-provisioning.md](02-content-provisioning.md)。
