# P1-4 起步级、管理角色与海外求职

- 状态：设计 · 2026-12-02 · 基线 `4ec5f83`
- 任务：D1 D2 D3
- 内容红线：原创、合成，不抓取真实公司材料或真实同事姓名。【文档】`docs/v2/PRD.md`

## 缺口（对照当前代码）

| 缺口 | 现状 | 设计 |
|---|---|---|
| 没有 B1 入口 | 难度只有 `foundation` / `working` / `advanced`。【代码】`lib/workplace/scenario.ts` `LEVELS`。会议 `say` 的内容门禁是 **平均** 至少 40 词，并且至少一半会议含学习者 `act/ask`。【代码】`tests/workplace-content.test.mjs`「Phase C1 quality gates」。这不是「每一句都必须 ≥ 40 词」 | 新增 `starter`。会议发言目标 ≤ 25 词，任务限时 20–30 秒，附句型框架。词数门禁按级别：starter ≤ 25，working 25–45，advanced ≥ 40。现有 foundation 包不要被 starter 门禁误伤，门禁只作用于声明了该级别的新包 |
| 听力压力与中文对照 | 【代码核实】会议页已有 `SubtitleMode = 'blind' \| 'en' \| 'both'`，默认 `en`（不是常显中英）。切换只写在组件 state，刷新即丢失。验收文档里的「盲听 / 中英对照」指的就是这个控件【文档】 | 新增持久化 `zhMode`：`all` / `tap` / `off`，放入 `workplace_profile`。starter 默认 `all`，working 默认 `tap`，advanced 默认 `off`。映射到现有三档，而不是再做一个平行开关 |
| 语速 | 【代码核实】会议播放器已有 `PLAY_RATES = [0.85, 1, 1.15]`，直接设置 `audio.playbackRate`。原稿「只有 ▶」不成立 | Decided（2026-12-02，by owner，决策 9）：不增加 0.8×。把现有三档写入 profile，而不是每次进入会议重置 |
| 水平判断 | 评审文本禁止 CEFR / 流利 / 母语水平。【代码】`lib/workplace/content-rules.ts` 的 `LEVEL_CLAIM` | 3 分钟入门小测：5 道澄清选择题 + 20 秒录音。只输出「建议从哪个级别的哪一包开始」。界面也不出现 B1、雅思分。该规则今天约束的是评审文本，小测文案要同样遵守 |
| 管理场景 | `project-manager` 12 包，协作面包括 standup、async-message、requirement-clarify、weekly-sync、retro、kickoff、postmortem、escalation、stakeholder-pushback、dependency-sync、facilitation、release-gate。【代码核实】没有 1:1、绩效谈话，也没有独立的技术经理透镜 | 新增 `engineering-manager` 角色透镜与 3 个协作面，见下表 |
| 求职 | `interview` 在 `SURFACES` 与 `SURFACE_LEVEL`（advanced）里，注册表 0 个包。【代码核实】v2 路线图把它和 `architect` / `designer` 一起后置。【文档】写作体裁没有简历：`WRITING_GENRES` 现为 status-update、ticket、prd-summary、review-comment、incident-note、postmortem、release-signoff | 本方案把求职轨道立项。`architect` 与 `designer` 仍不在范围内 |
| 语法纠错 | `runner/prompts/workplace_text_rubric.txt` 要求在英文措辞旁给出带原因的中文修改。【代码】音素断言保持关闭【文档】验收记录 | 保持。对 starter 增加「每次最多 2 个最影响理解的语法点」，避免被纠错淹没【推断】 |

## 内容规划

| 轨道 | 新增 | 示例 | 数量 |
|---|---|---|---|
| starter | 沿用 standup、async-message、weekly-sync、retro | 30 秒站会更新（含句型框架）；邮件里确认时间；请求延期并说明原因 | 8 |
| 管理（`engineering-manager`） | 协作面 `one-on-one`、`performance-conversation`、`stakeholder-update` | 1:1 开场与期望对齐；建设性反馈；对方反驳时如何回应；向非技术高管做 3 句进展汇报 | 8 |
| 海外求职（示例市场：新加坡） | `interview-recruiter-screen`、`interview-behavioral`、`interview-technical-explain`、`offer-negotiation`、`self-intro` | 60 秒自我介绍；STAR 讲冲突与失败；用英文解释一次技术决策；询问面试官的问题；薪资期望的表达 | 10 |
| 求职写作 | `resume-bullet`、`cover-note`、`linkedin-summary`、`follow-up-email` | 把一条经历改写成结果导向的简历要点；致招聘方的简短说明；面试后感谢邮件 | 6 个任务 |
| 海外职场语境（标签 `sg`，示例：新加坡） | 不新增协作面；场景可选 `tags` | 多时区站会；听懂常见口音与本地口语（仅听力理解）；邮件与 Slack 的礼貌度 | 穿插在上述包里 |

- `ROLE_LENSES`、`SURFACES`、`WRITING_GENRES` 都是只增不减。`scenario.ts` 对难度写了 “additive only”；角色透镜的注释同样要求不要删除已发布值。【代码】`tags` 做成可选字段，旧场景 SHA 不变。
- 当地政策与薪资数字不放进场景。场景只练表达。Decided（2026-12-02，by owner，决策 4）：不在本方案里指定审校人；没有审校记录就不发布，包括涉及本地惯例的句子。
- 每周 8–10 小时的时间预算里，建议 Bandroom 占 2–3 小时，其余给通用英语与雅思基础。时间看板见 [05-devops-rehearsal-ielts.md](05-devops-rehearsal-ielts.md) 的 E3。

## 数据模型与接口

```sql
CREATE TABLE IF NOT EXISTS workplace_profile (
  user_id TEXT PRIMARY KEY,
  role_lens TEXT,            -- 现有透镜，外加 engineering-manager、job-seeker
  start_level TEXT,          -- starter|foundation|working|advanced（小测推荐，不是能力声明）
  zh_mode TEXT,                         -- NULL 表示沿用今天的默认 en；引导流程再写成 all|tap|off
  playback_rate REAL NOT NULL DEFAULT 1.0,
  weekly_minutes INTEGER,
  target_date TEXT,
  onboarded_at INTEGER
);
```

| 变更 | 文件 |
|---|---|
| `LEVELS` 追加 starter；`SURFACES`、`ROLE_LENSES`、`WRITING_GENRES` 追加；scenario 可选 `tags` | `lib/workplace/scenario.ts`（zod 同步） |
| `GET` / `PUT /api/workplace/profile` | 新路由。沿用 `requireUserScope` 与 `X-Bandroom-Account`（现有职场写接口已校验该头，不一致返回 428 `refresh_account`）【代码】 |
| 中文脚手架与倍速 | `app/workplace/page.tsx` 的会议卡片、短语库、Register 阶梯。先接到已有字幕控件和 `PLAY_RATES` |
| 按级别的词数门禁 | `tests/workplace-content.test.mjs` |
| 写作体裁界面 | `app/workplace/writing-studio.tsx` 的结构提示 |

`workplace_profile` 含 `user_id`，加入 `TENANT_TABLES`，查询走 `getTenantDb`。

## 验收、回滚、工作量

| 项 | 内容 |
|---|---|
| 验收 | starter 包的会议发言词数通过级别门禁。`zhMode` 切换立即生效并在刷新后仍在。播放速率在 iOS Safari 与 Android Chrome 上可用，档位只有 0.85×、1×、1.15×。入门小测只给出「推荐起点」。每个新增协作面至少有 1 个口语任务和 1 个写作或选择题任务，成功标准 3–4 条可观察行为。D2 与 D3 没有审校记录就不得发布（决策 4）。 |
| 回滚 | 新场景不发布即不可见；已发布版本不可变。新字段可选。未设置 `zhMode` 时保持今天的默认 `en`。 |
| 工作量 | D1 代码约 4 人日；D2 内容 6–8；D3 内容 8–10【推断】。内容可以先写。Decided（2026-12-02，by owner，决策 4）：没有审校记录就不发布，本方案不指定审校人。 |
