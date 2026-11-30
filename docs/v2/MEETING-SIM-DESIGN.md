# 多角色真实会议模拟 · 完整方案（跨职能 panel 决策）

Owner 修正 2026-11-30：要的是**真实会议流程**——PM 简要开场 → 各角色依次发言 →
中间自然穿插提问与回答，学习者作为参与者经历整场会议；不是「对手质询→你答辩」。
发言呈现选定 **TTS 语音播放**。本方案由 PM / 架构 / UI / 后端 / QA / Ops 共同决策。

---

## 1. 产品（PM）

**产品定义**：会议模拟器（Meeting Simulator）。学习者选定一个角色进入一场
 scripted 会议（站会 / 动员会 / 评审会），听到 PM 开场、各角色发言（TTS 语音 +
文本对照），在自己的回合开口（录音），并参与自然的问答。

**核心体验循环**：进入会议 → 听开场与各方发言 → 轮到自己（更新 / 回答 / 提问）
→ 录音提交 → grounded 反馈 → 会议继续 → 结束看逐回合复盘。

**与既有 `conversation` 的关系**：新增独立任务类型 `meeting`（真实会议流），
`conversation`（攻防答辩）保留作为二级练习。二者 additive 共存，已发布行不可变。

**范围**：首批 3 场旗舰会议（站会-前端 / 动员会-后端 / 设计评审-后端），
每场 6–10 个 scripted 发言 + 2–3 个学习者回合，含至少一次「他人提问→学习者回答」
与一次「学习者提问→他人回答」。

**成功度量**：会议完成率、逐回合任务成功维度（clarity/register/precision/
actionability/structure）、复演率。**绝不**映射 band / 声称等级 / 虚构真实同事反应。

**诚实性定位（产品红线）**：所有模拟发言显式标注「模拟 · 剧本」；TTS 声音是
合成音色，不代表真人；反馈只评估学习者自己的输出。

## 2. 架构（Architect）

**任务契约（additive 新 kind `meeting`）**：
```
MeetingMove = open | update | question | answer | transition | close
MeetingTurn =
  | { kind:"say"; role; move; en; zh; to?; }      //  scripted 参与者发言
  | { kind:"act"; expect:"update"|"answer"|"ask"; brief; timeLimitSec; focus; to? }
meeting task = { kind:"meeting"; title; setting; roles:[{key,label,voice?}]; turns:[...] }
```
校验：以 `say/open` 开场、`say/close` 收尾；1–4 个 act；≥2 个不同 say 角色；
`question to=learner` 后必接 `act/answer`；`act/ask` 后必接 `say/answer`；
所有 say 角色在 cast 内。

**TTS 管线（Worker-direct + R2 内容寻址缓存）**：
- 新路由 `POST /api/workplace/tts`，入参 `{scenarioId, scenarioVersion, turnIndex}`
  —— **服务端从已发布剧本取 say 文本与角色音色**，客户端无法注入任意文本（成本护栏）。
- Worker 直调 DashScope `qwen3-tts-flash`（镜像 runner/contrast_audio.py 契约：
  multimodal-generation → output.audio.url → 拉取字节）。新增 Worker secret
  `DASHSCOPE_API_KEY`。
- 缓存键 `sha256(model + voice + en)`，R2 `workplace-tts/{sha}`；命中直接返回字节，
  未命中合成后写入。同一句跨学员共享缓存 → 边际成本趋零。
- 失败 fail-safe：合成不可用返回 503，UI 回退纯文本（会议流程不中断）。

**评审管线复用**：每个 act = 一次 attempt（turnIndex 绑定），走既有
submitReview → runner → feedback；新增 `workplace_meeting_rubric` 提示词
（taskKind=meeting 选择），IELTS 路径逐字节不变。

**零回归**：IELTS 轨道、`conversation`、已发布 v1/v2 行全部不动。

## 3. UI/UX（Designer）

**会议室视图**（`meeting` 任务）：
- 顶部：会议标题 + 场景 + 「模拟会议 · 剧本」徽标 + 你的角色。
-  transcript 流：每个 say 一张发言卡——角色头像色块 + 角色名 + 发言类型标签
  （主持/更新/提问/回答/收尾）+ ▶ 播放按钮 + 英文 + 中文对照。提问卡高亮指向对象。
- 学习者 act：内嵌 SessionRecorder 的回合卡（任务 brief + 焦点 + 限时），
  区分「你的更新 / 回答 X 的提问 / 向 X 提问」。
- 逐回合反馈累积；结束页逐回合复盘 + 「再演一遍」。
- **播放交互**：▶ 按需合成（loading  spinner → 播放/暂停），已缓存即时播放；
  失败显示「语音不可用，可读文本」，文本始终可见。自动顺序播放可选（默认手动，
  避免成本与噪音）。
- **无障碍**：发言卡 role="group" + aria-label（角色+类型）；播放按钮 aria-pressed；
  文本对照保证听障可用；录音组件沿用既有键盘路径。
- 视觉沿用 workplace.css 设计语言（深色卡 + teal 强调），新增发言卡/播放态样式。

## 4. 后端（Backend）

- `POST /api/workplace/tts`：requireUserScope + requireWorkplace + consentGate；
  读 published say turn（readScenario，SHA 校验）；配额 `checkTtsQuota`（每学员
  每日合成次数上限，复用 quota 基础设施）；R2 缓存命中→字节；未命中→DashScope
  合成（超时 30s、重试 1 次）→拉取 audio.url→写缓存→返回字节（audio/mpeg）。
- 音色映射：角色 cast 带 voice；缺省/失败回退 `Cherry`（生产已验证音色）。
- attempt API：`meeting` 与 `conversation` 共用 turnIndex 绑定与录音元数据校验
  （turn_not_learner 泛化为 turn_not_act）。
- review-context：meeting 分支输出 `{title, setting, roles, history, learnerAct}`。
- 秘密管理：`wrangler secret put DASHSCOPE_API_KEY`（值取自 credentials.env，
  绝不打印）；prod config 时间戳备份。

## 5. QA（Test Engineer）

- 契约测试：meeting 开场/收尾/act 上限/多角色/问答配对/越界角色 6 条拒绝路径。
- context 切片：history 截至 act、fail-closed（缺 turnIndex / 非 act）。
- attempt 绑定：meeting turnIndex + 录音元数据匹配 + frozen snapshot。
- TTS 路由测试（mock transport + mock R2）：缓存命中、合成写缓存、非 say turn 拒绝、
  配额拒绝、consent fail-closed、合成失败 503、客户端文本不可注入。
- runner：meeting rubric 选择 + 诚实性断言；IELTS 选择不变。
- 内容矩阵：3 场会议各 ≥2 角色、含问答双向；80+ 包矩阵更新。
- 门禁：test:workplace + runner pytest + 完整 test:review EXIT=0。

## 6. Ops / 成本

- 成本护栏：每日每学员合成次数上限（默认 60 次）+ 全局内容寻址缓存（重复句零成本）。
- 单次合成 ≈ ¥0.02 量级；缓存命中后趋零。budget ledger 记录合成调用。
- 灰度：先 owner 账号验证端到端（Access 墙后由 owner 自验），再开放。
- 回滚：TTS 路由独立，故障回退文本不影响会议流程；runner 镜像同步 + launchd 重启
  按 [[bandroom-runner-mirror-sync]] 流程。

## 7. 决策日志（panel 拍板）

| # | 决策 | 理由 |
|---|---|---|
| D1 | 新 kind `meeting`，保留 `conversation` | additive、已发布行不可变、两种练习共存 |
| D2 | Worker-direct TTS + R2 SHA 缓存 | 交互延迟可接受；runner 300s 轮询不适合即时播放 |
| D3 | 服务端取剧本文本合成，客户端只传 turnIndex | 防任意文本合成滥用 |
| D4 | 音色按角色映射，失败回退 Cherry | 多角色辨识度 + 生产已验证音色兜底 |
| D5 | 默认手动播放，文本始终可见 | 成本/噪音可控 + 听障可用 |
| D6 | 问答双向（act/ask + question→answer） | 满足「中间有疑问会提问、回答」 |
| D7 | 合成失败回退文本，会议不中断 | fail-safe，语音是增强不是阻塞 |

## 8. 交付计划

- PR C：meeting 契约 + context + attempt 泛化 + runner rubric + 会议室 UI（文本态）
  + 3 场会议脚本（v3）+ 测试。
- PR D：TTS 路由 + 缓存 + 配额 + secret + UI 播放 + 测试。
- 合并 → build → deploy → 加 secret → 发布 v3 → 同步 runner 镜像 + 重启 → 验证。
- owner 浏览器自验（Access 墙）：进会议听发言、录回合、看反馈。
