# P0/P1-3 评审可靠性

- 状态：设计 · 2026-12-02 · 基线 `4ec5f83`
- 任务：C1（P0，先看见）· C2（P1，再离开本机）
- 诚实性红线与 `docs/v2/PRD.md` 一致：职场轨道不产雅思分、不声称水平、不编造同事反应

## 现状

- 提交后 `submitReview` 写入 `review_tasks`（`contextKind` 来自快照，职场为 `workplace`）【代码】`lib/review-jobs.ts`。本机 Python runner 经 MCP claim，调模型，再 `complete_review_task`。【文档】README 架构图。
- `runner/*.py` 合计 12825 行（不含 tests）。口语路径使用本机 ffmpeg、`openai-whisper large-v3-turbo` 与 NumPy/SciPy 声学分析【代码】`runner/grounded_audio.py`（`DETECTOR_ASR`）、`runner/config.example.toml` 的 `detector_whisper`。样例配置 `interval_seconds = 300`，注释写 cron 每 5 分钟；`runner/orchestrator.py` 同时实现了常驻 daemon（KeepAlive 重启，空闲退避）。线上到底是哪一种启动方式【待核实】。
- 租约 5 分钟，最多 4 次尝试，任务创建超过 24 小时进入 `needs_attention`。【代码】`lib/review-tasks.ts` 第 3–5 行 `LEASE_MS`、`MAX_ATTEMPTS`、`MAX_AGE_MS`；`claimNextReviewTask` 约第 217–234 行用同一条 `UPDATE … fence=fence+1`。
- `claimNextReviewTask` **不**按 `context_kind` 过滤。索引 `review_tasks_context_due` 在 0017 里已经建好。【代码】
- 雅思反馈有执行器心跳与预计时间：`app/attempt-feedback.tsx` 的 `TaskState` 使用 `etaText`。【代码】职场页没有读取 `readServiceHeartbeat`，也没有 automation 状态（在 `app/workplace/page.tsx` 中无 heartbeat 匹配）。【代码核实】
- Worker 已经能调 DashScope：TTS 使用 `DASHSCOPE_API_KEY`，端点 `https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation`，并用 R2 缓存。【代码】`app/api/workplace/tts/route.ts`。
- `worker/index.ts` 只有 `fetch` 与 `scheduled`。样例 cron 是每天 03:00 UTC 的保留期清理与租户指标聚合（`0 3 * * *`），没有 Queue 消费者。【代码】

## 分两步

| 步骤 | 做什么 | 为什么先做 |
|---|---|---|
| C1 状态可见 | `GET /api/workplace/review-status` 复用 `readServiceHeartbeat` 与该用户任务状态，返回 `{ executor: "local" \| "cloud" \| "none", online, queued, etaSeconds }`。练习页和反馈页显示「评审排队中 / 预计 X 分钟 / 当前评审服务离线，已为你保留录音」。 | 不依赖新基础设施。先消除「提交后没有反应」的体感，并为云端化留下基线 |
| C2 云端执行器 | Worker 内实现与 runner 等价的 claim → 生成 → 校验 → complete，由 Queue 触发，Cron 兜底。本机 runner 变为可选的声学加成。 | 去掉「电脑没开就没有反馈」这一单点 |

## 云端执行器

```
学习者浏览器
  → POST /api/workplace/attempt → submitReview
  → Cloudflare Queue（消息带 taskId；userId 只是核对用的副本）
  → 同一 Worker 的 queue()：按 taskId 读行 → claim → 记账 → 读 R2 → ASR → 生成 → 校验 → complete
  → D1：review_tasks、feedback、receipt
本机 runner（可选，虚线）仍用 MCP 与同一套租约写 D1，并且继续领取雅思任务
```

| 组件 | 设计 | 依据 |
|---|---|---|
| 触发 | attempt 写完 `review_tasks` 后向 Queue 发送 `{ taskId, userId }`。`userId` 只用于和行上的 `user_id` 核对，不作为授权。Worker 增加 `queue()`。另把到期未处理或租约过期的职场任务重新入队。每日 03:00 的现有 cron 不够。 | 【代码】今天没有 queue handler。Queue 单次时长、消息大小、重试上限以 Cloudflare 文档为准【待核实：实现当日再对文档】 |
| 领取 | 消费者只按 `taskId` 读 `review_tasks`。消息里的 `userId` 必须与行上的 `user_id` 一致，否则丢弃并 ack，不调用模型。已完成、已有回执、或 `blocked` 的任务直接 ack。新增 `claimTaskById`，复用 `fence+1`。云端使用稳定的 `cloud-executor` 标识，并且 **只领取 `context_kind='workplace'`**。雅思任务留给本机 runner。 | 现有跨租户 claim 会把雅思任务一并拿走【代码】。云端第一期不能改这条雅思路径 |
| 本机与云端并存 | hybrid：口语任务先等 45 秒，若 `readServiceHeartbeat` 显示本机在线则留给本机（有声学分析），否则云端立即做。文字任务直接云端。没有租约就不调用 ASR 或 LLM。 | 租约与 fence 保证同一任务只有一方能 complete【代码】`lib/lease.ts`、`lib/review-tasks.ts` |
| 口语转写 | 开工前用一段真实的 webm/opus 与一段 mp4 做一次 Workers AI 探针（算在 C2 的 7–9 人日里，大约 0.5–1 人日）。探针通过才把口语评审放到云端，并标明未做声学分析。解码失败使用 `failReviewTask` 的 `retryable: false`，状态变为 `blocked`【代码】。瞬态的模型 503 仍走可重试退避。Decided（2026-12-02，by owner，决策 2）：探针失败则口语留在本机 runner，不立项转码。本机在线时的声学分析仍然保留（决策 7）。 | 浏览器录音优先 `audio/webm;codecs=opus`，其次 mp4、ogg【代码】`app/speaking-recorder.tsx` 第 31 行。Worker 里没有 ffmpeg |
| 口语评审 | 用转写文本 + 任务成功标准调用 Qwen 文本模型。提示词来自 `runner/prompts/workplace_*.txt`（五个文件合计 16873 字节）。云端变体写明不做声学韵律断言。 | 【代码核实】原稿「约 17 KB」与字节数相符。诚实性规则见 `lib/workplace/content-rules.ts` |
| 校验 | 移植 `runner/content_rules.py` 的 `workplace_criteria_gaps`。TS 已有 `workplaceContentViolation`，注释写明与 runner 镜像，但 **没有** criteria-gap 函数【代码核实】。同一批样例，Python 与 TS 结论必须相同。 | `lib/workplace/content-rules.ts` 约第 47 行 |
| 失败与重试 | 可重试失败走 `failReviewTask` 退避；4 次后 `needs_attention`。格式错误等永久失败立刻 `blocked`。界面把这两种都说成「录音已保存」。Queue 再次投递时，若同一 fence 已经记过「模型已调用」，不再次 `reserveCost`、也不再打模型。 | 【代码】`lib/review-tasks.ts` 的 `retryable` 参数 |
| 成本 | 调用模型前 `reserveCost`，失败 `refundCost`。cap 使用与 runner 相同的每日 ¥20，单位是 micro-CNY（`cnyToMicroCny`）【代码】`lib/cost-ledger.ts`。`DEFAULT_QUOTAS` 是次数与字节，**不**包含这 ¥20【代码】`lib/quota.ts`。两道都要过。`BANDROOM_EXECUTOR` 默认 `local`。 | 记账函数要调用方传入 cap；云端必须显式传入，不能假设配额模块已经限了金额 |

## 诚实性与反馈格式

- 云端口语评审只判断「转写文本上的任务是否做成」。回执 payload 记录 `analysisTier=transcript-only`。界面写「基于转写文本，未做声学分析」。不得出现发音分、韵律断言、雅思分、水平声称。
- 反馈文本继续用现有分节。`parseWorkplaceFeedback` 在缺少第六、七节时 **不会** 解析失败：`structured` 取决于第一、二、三、五节或成功标准是否匹配，第六节只影响自听列表，第七节只影响披露数组。【代码核实】`app/workplace/feedback-view.ts` 约第 193–217 行。原稿把「缺节会解析失败」标成待核实，现已关闭。仍要补一条测试，防止以后收紧解析器时把转写档打成失败。
- 转写错误会让评审误判。保留 `asrFlags`【代码】`app/workplace/page.tsx` 约第 205、349、573 行。提示词要求对不确定的词降级为「请自听确认」。

## 时延与成本

| 路径 | 目标 | 说明 |
|---|---|---|
| 文字任务 | P50 ≤ 30 秒，P95 ≤ 90 秒 | 一次文本模型调用【推断】 |
| 口语任务（云端转写档） | P50 ≤ 60 秒，P95 ≤ 150 秒 | 转写加评审【推断】。研究构建里记录过的处理时间是 77–162 秒【文档】`runner/orchestrator.py` 附近注释 |
| 超时 | 超过 180 秒显示「仍在评审，可先看下一回合」 | 会议模拟已是异步连贯流程【文档】`docs/v2/UX-ENHANCEMENT-ROADMAP.md` 对 A3 的描述；以当前会议页「后台评审中」为准 |

| 项目 | 估算 | 依据 |
|---|---|---|
| 单次文字评审 | 约 ¥0.05 | `text_cost_cny`【代码】尚未与账单核对 |
| 单次口语评审 | 约 ¥0.20（旧音频模型路径）；转写档应更低 | `audio_cost_cny`【代码】。Whisper 单价来自 Cloudflare 文档计价推算，不是本仓库测量 |
| 每月量级 | 两位使用者合计大约在 ¥60–100 以内 | 按单价线性推算【推断】。每日熔断已定为 ¥20（决策 1） |
| Cloudflare 侧 | Queue 与 Workers AI 按量。这个量级预计可忽略 | Decided（2026-12-02，by owner，决策 1）：不升级账号。当前账号不能用 Queue 或 Workers AI 时，云端路径停止 |

## 验收、回滚、工作量

| 项 | 内容 |
|---|---|
| 验收 | 1. 只停用本机 runner 对 **职场** 任务的领取之后，职场文字 P95 ≤ 90 秒；口语在探针通过时 P95 ≤ 150 秒。雅思任务不被云端领取，本机 runner 仍在时雅思行为不变。2. hybrid 下同一任务不会被两方完成。消息里的 userId 与行不一致时不调用模型。3. TS 与 Python 校验器在 50 条样例上结论一致。4. 含雅思分、水平声称、编造同事反应的文本被拒绝并重试。5. 连续 5 次可重试的模型失败后 60 秒内不再调用。同一 fence 的重复投递只记一次费用。格式错误一次就进入 `blocked`。 |
| 回滚 | `BANDROOM_EXECUTOR=local` 停用云端。已在队列里的消息被 ack 为「交给本机」，不调用模型。未处理的职场任务仍可由本机领取。 |
| 工作量 | C1 1.5 人日；C2 7–9 人日。提示词与校验移植约占一半【推断】。 |

## 2026-12-03 实现后修订：时延与重试

- **hybrid 等待**：口语任务等本机 runner 的时间由 45s 降为 15s（`HYBRID_SPOKEN_WAIT_MS`）。本机 runner 常驻轮询，生产实测领取约 6s；等待过长只会拖慢云端接管。
- **队列不丢消息**：消费者遇到 `next_at` 未到或租约仍被本机持有时，按到期时间重投（`retry_later`），不再 `claim_skipped → ack`。生产 cron 增加每分钟 `* * * * *` 兜底扫描（`findDueWorkplaceTasks`，上限 50）；`0 3 * * *` 继续只负责 retention/metrics。
- **本机失败快速接管**：MCP `fail_review_task` 对 `contextKind=workplace` 的可重试失败立即向 `REVIEW_QUEUE` 投递；云端 `claimTaskById` 的 `claimRunnerFailure` 允许在 `next_at` 之前接管（租约已死，fence+1 保证唯一）。本机 runner 的 5 分钟默认 backoff 不再直接暴露给学习者。
- **ETA 诚实**：`estimateEtaSeconds` 增加 `retryDelaySeconds`；`getReviewStatus` 返回 `retrying`，状态行显示「含 N 项重试等待」。原先固定 45/75s 的估算不能覆盖 5 分钟 backoff。
- **提示词**：`runner/prompts/workplace_grounded_audio.txt` 与 `lib/executor/prompts.ts` 明确禁止 IPA/音素符号，避免 `ipa_notation_outside_tier_section` 反复重试。
