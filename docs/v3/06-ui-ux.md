# P1/P2-6 界面与体验

- 状态：设计 · 2026-12-02 · 基线 `4ec5f83`
- 任务：F1 F2 F3
- 依赖：AuthGate（A4）与空态（B2）先于路由拆分；starter 档案（D1）先于学习路径

## 信息架构（F1）

| 现状 | 问题 | 目标 |
|---|---|---|
| 一个 1859 行的 `app/workplace/page.tsx`，`View` 在 `map` / `phrasebook` / `progress` / `scenario` / `quickprep` / `practice` / `feedback` 之间切换【代码】第 83 行 | 浏览器后退不可靠，测试只能整页挂载，改一处容易牵动全局 | 拆成路由：`/workplace`（今天）、`/workplace/library`、`/workplace/s/[id]`、`/workplace/s/[id]/practice`、`/workplace/feedback/[attemptId]`、`/workplace/phrasebook`、`/workplace/progress`、`/workplace/settings`。过滤条件继续用查询参数。`syncUrl` 已存在【代码】第 135 行 |
| 首屏是场景地图加筛选 | 新用户没有「下一步」。401 时还会看到空目录，那是 A4/B2 的事，F1 不要再用空目录代替错误态 | 首屏改为「今天」：继续上次、本周进度、5 分钟排练、建议的下一包。场景地图降为「场景库」 |
| 顶部三个页签：场景地图、上会句库、历史与进度【代码】约第 1068–1070 行 | 句库和进度需要再点一层 | 桌面左侧导航。手机底部四个入口：今天 / 场景库 / 句库 / 进度。设置进个人菜单 |

`quickprep` 在拆分后变成 `/workplace/s/[id]/quick` 或带 `?quick=` 的深链接，行为见 [05-devops-rehearsal-ielts.md](05-devops-rehearsal-ielts.md)。旧的 view 状态保留一个发布周期，用开关切回。

## 首次使用

与 B2 共用 `workplace_profile`，不要另做一套 onboarding 状态。

1. 选角色、每周分钟数、目标日期。
2. 语音同意：展示同意 v2（见 [07-access-privacy-observability.md](07-access-privacy-observability.md)），只在第一次录音前出现。
3. 麦克风与播放：录 3 秒并回放。失败时给设备级说明（例如 iOS 需要一次用户手势才能出声）。
4. 推荐第一包：starter 或小测给出的起点，带预计用时，一键开始。

## 学习路径（F3）

- 按角色把「入门 → 进阶 → 高阶」画成路径图，标出已完成、进行中、建议下一步。完成的定义：至少一次口语，加上一次写作或选择题，并且至少 2 条成功标准被观察到。【推断：阈值可调，先写成常量并测试】
- 周计划从固定「3 场」改为按分钟。任务增加 `estMinutes`（可由 `timeLimitSec` 推导），按 `weekly_minutes` 填充。
- 句库间隔复习：每条句子保存 `due_at`，间隔 1、3、7、14 天，「今天」页显示到期条数。
- 主观就绪度保持主观。趋势和任务成功观察并排，不合成分数。【文档】现有进度文案已写「不映射 IELTS Band」。

## 移动端与录音（F2）

| 点 | 现状 | 设计 |
|---|---|---|
| 布局 | `app/workplace/workplace.css` 里与宽度有关的媒体查询只有 `@media(max-width:680px)` 一处（另有 `prefers-color-scheme`）【代码核实】 | 按 360px 重做：单列、底部导航、录音按钮固定在底部；点击区域不小于 44px |
| 录音 | 优先 webm/opus，其次 mp4、ogg【代码】`app/speaking-recorder.tsx`。职场页复用该组件，上传走 `app/workplace/recording-client.ts` | 在 iOS Safari 与 Android Chrome 实机验证。上传前显示时长与电平。断网时本地暂存并重传。雅思侧的 `lib/recording-recovery.ts` 没有被职场页的恢复 UI 使用【代码核实】，要显式接上或在职场路由重做，不能假设已经复用 |
| PWA | `app/layout.tsx` 无 manifest。`public/` 只有 `favicon.svg` 与 `engineering-review.html`【代码核实】 | 增加 manifest 与图标，可添加到主屏幕。缓存静态资源与已下载的句库。登录与评审仍需联网 |
| 耗电与打断 | 无 | 录音时在可用的情况下使用 Wake Lock。来电或切到后台时保存已录部分 |

## 文案

| 问题 | 改法 |
|---|---|
| 雅思登录卡眉题是 `Bandroom · IELTS Study Studio`【代码】`app/studio.tsx` 第 315 行。侧栏小字也是 `IELTS STUDY STUDIO`。职场页标题已经是「职场英语 · 日常沟通排练」，但面包屑仍链回「IELTS 备考」 | 壳层显示 Bandroom。按轨道显示副标题「雅思备考」或「职场英语」。登录卡随当前轨道变化，不把职场失败态放进雅思眉题里 |
| 「场景 / 排练 / 磨枪 / 就绪度 / Quick Prep」混用。代码与验收记录使用「5 分钟临阵磨枪」「5 分钟磨枪」 | 术语表：场景、排练、5 分钟排练（取代「磨枪」）、就绪度。界面不出现 Quick Prep |
| 内部词：`rubricRef`、版本号、T1/T3、`publish_scenario`、原始错误码。空目录文案今天就包含 `publish_scenario`【代码】第 1166 行 | 学习者可见处用中文说明。技术细节放进管理员的「诊断」折叠 |
| 中英文比例 | 由持久化的 `zhMode` 控制，见 [04-b1-manager-content.md](04-b1-manager-content.md) |

## 错误态

这些码今天大多已经存在。F1 的工作是换成学习者句子，并让 AuthGate 先于目录渲染。

| 情形 | 学习者看到什么 | 能做什么 | 代码现状 |
|---|---|---|---|
| 401 会话过期 / 无断言 | 登录已过期 | 重新登录并回到原页面 | 今天是 `sign_in_required`，职场页原样显示 |
| 403 未开通 / 待批准 / 暂停 / 身份冲突 | 该邮箱未开通 / 等待批准 / 账号已暂停 / 这个登录方式还没绑定到已有账号 | 联系管理员；换邮箱 | 今天这些身份失败被收成 401。A2 之后按 error 码分支。雅思壳不能再把任意 403 当成重新登录；职场页不能再把任意 403 当成 entitlement 锁定卡 |
| 403 `workplace_not_entitled` | 职场英语尚未开通 | 联系管理员 | 已有锁定卡【代码】第 949–955 行 |
| 403 `consent_required` | 录音前需要同意语音处理说明 | 查看并同意 | 【代码】`lib/consent.ts` |
| 428 `refresh_account` | 账号已变化，请刷新 | 刷新 | 【代码】职场 attempt / recording / state / tts |
| 429 配额 | 今天的练习次数用完了，明天重置 | 显示重置时间 | 【代码】`lib/quota.ts` |
| 422 录音不匹配或过长 | 录音没能关联到这一回合 | 重录 | 评审工具使用 `recording_mismatch`；职场上传的具体 422 文案实现时对齐现有响应 |
| 503 `tts_unavailable` | 语音暂不可用，文字照常 | 继续读文字 | 【代码】TTS 路由在缺少 `DASHSCOPE_API_KEY` 时返回该码 |
| 评审超时 / `needs_attention` | 评审没有完成，录音已保存 | 手动重新评审 | 任务状态已有；职场页缺少 C1 的说明 |

## 验收、回滚、工作量

| 项 | 内容 |
|---|---|
| 验收 | 路由化之后，后退与刷新不丢过滤条件和当前场景。`tests/workplace-ui.mjs` 覆盖每个错误态。360px 宽完成「进入 → 录音 → 提交 → 看反馈」。Lighthouse 可安装性通过。学习者界面字符串扫描不出现 `publish_scenario`、`sign_in_required`、`rubricRef`。 |
| 回滚 | 旧页面保留一个发布周期，由开关切换。 |
| 工作量 | F1 5–6 人日；F2 4–5；F3 4–5【推断】。 |
