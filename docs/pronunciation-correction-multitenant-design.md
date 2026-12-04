# 多租户发音纠正系统设计（2026-12-02，评审闭环定稿）

状态：**设计定稿（Review Closed，Ready for Phase 1 Implementation）**
适用范围：Bandroom 多租户生产架构（Cloudflare Workers + D1 + R2 + Next.js/Vinext + Python `runner/`），同时覆盖 `ielts` 与 `workplace` 双轨道。

## 0. 背景与核心问题

基于现有口语重构（`docs/speaking-redesign-2026-11-19.md`）与发音校准层（`lib/CALIBRATION_DATA_LAYER.md`），Bandroom 已具备 T1 停顿校准、T3 自听确认卡片、`personal_calibration` 音素对画像、词典对照参考音（Merriam-Webster / 剑桥 US IPA / 有道）与 Drills 跟读闭环。但要从产品层面**系统性支持多租户发音提升**，当前存在四个结构性断点：

1. **只查不治**：学习者在 `ConfirmationCard` 点完「确实读错」后只累计 `n_confirmed`，缺少“听辨校准 → 构音动作指导 → 专项纠音跟读 → 真实口语复验”的完整闭环。
2. **缺少“听辨先于发音”与超音段韵律**：学习者触发 `constantConfirmerFlag`（对照项区分度不足）说明尚未建立音素感知边界；同时词重音、节奏、语调（Suprasegmentals）在现阶段为空白。
3. **单租户 NC 许可阻塞**：现有 Stage B 检测器（`detector_self_listen`）基于 L2-ARCTIC（CC BY-NC）训练，在 `lib/entitlement.ts` 中被锁定给 `BANDROOM_OWNER_USER_ID` 单人自用，非 Owner 租户默认拒绝（Default Deny），导致新租户冷启动画像为空。
4. **异步延迟与微练交互冲突**：现有 Python Runner 为 5 分钟轮询（`interval_seconds = 300`），grounded 批改耗时 77–162 秒，无法承载 2 秒内出反馈的高频纠音微练。

## 1. 行业标杆与学术依据

- **商业产品形态**：
  - [ELSA Speak](https://elsaspeak.com/en/news-events/elsa-speak-review)：初始评测生成个性化路径，音素级红黄绿反馈 + 舌位/口型/气息提示 + Shadowing 韵律跟读。
  - [BoldVoice](https://apps.apple.com/us/app/boldvoice-accent-training/id1567841142)：交互式口腔剖面图（mouth diagrams）+ 职场表达清晰度、语速与节奏训练。
  - [Speak](https://www.speak.com/)（及[第三方评测](https://languatalk.com/blog/speak-app-review/)）：Learn → Practice → Apply 对话迁移循环，但在深层音素诊断与长期错音追踪上较弱。
- **前沿学术与开源底座**：
  - **HVPT（高变异语音训练）**：[Studies in Second Language Acquisition（2025）](https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/high-variability-phonetic-training-hvpt-a-metaanalysis-of-l2-perceptual-training-studies/6ABB8C1F32D88D53EA8D05A4565E76F6) 对 79 项研究的元分析证实，多说话人 + 多语境 + 即时纠错的听辨训练对二语语音感知具有中到大效应量（前后测 g = 0.92，对照 g = 0.67）并能迁移到发音产出。
  - **超音段韵律教学**：[超音段教学研究](https://www.researchgate.net/publication/377335172_The_pedagogy_for_teaching_suprasegmental_features) 指出重音、节奏与语调对二语可懂度（Intelligibility）影响显著。
  - **联合评测与构音反馈**：[HMamba（NAACL 2025）](https://aclanthology.org/2025.naacl-long.98/)（[代码](https://github.com/Fuann/hmamba)）联合建模打分（APA）与错音诊断（MDD，speechocean762 F1 63.85%）；[Interspeech 2024](https://www.isca-archive.org/interspeech_2024/zhong24b_interspeech.html) 验证了用细粒度 MDD 结果驱动 LLM 生成舌位/口型级反馈的有效性；[CTC-GOP（Interspeech 2024）](https://www.isca-archive.org/interspeech_2024/cao24b_interspeech.pdf) 支持免强对齐捕获替换/插入/删除错误；[POWSM（ESPnet）](https://huggingface.co/espnet/powsm) 为 350M 参数开源音素基础模型。
  - **干净商业许可语料**：[speechocean762](https://github.com/jimbozhang/speechocean762)（[论文](https://arxiv.org/html/2104.01378)）采用 **CC BY 4.0** 许可，明确允许商业与非商业使用，包含 5,000 句中文母语者英文朗读及 5 位专家的音素/词/句多粒度标注，可用于后续 P5 干净许可重训。
- **商用短音频评测引擎**：
  - [Azure Pronunciation Assessment REST API](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/rest-speech-to-text-short) 支持 ≤30 秒短音频、`en-US` 音素/音节/词/句打分、`EnableProsodyAssessment` 与 `NBestPhonemeCount`；[官方定价](https://azure.microsoft.com/en-us/pricing/details/speech/) 为实时 STT $1.00/hr + 韵律附加 $0.30/hr = **$1.30/hr**（按秒计费，5 秒跟读约 ¥0.013/次）。
  - [Speechace API](https://www.speechace.com/api-plans/) Basic $40/月起、完整版 $125/月起，固定月费适合中高调用量阶段再做比价替换。

## 2. 总体架构：双通道 + 多租户合规分层

系统拆分为**同步微练通道（Worker 直连，目标 P95 ≤ 2.5s）**与**异步深度批改通道（现有 Python Runner）**，彻底剥离对 NC 检测器的多租户依赖：

| 业务场景 | 通道与执行引擎 | 延迟目标 | 多租户许可状态 |
| :--- | :--- | :--- | :--- |
| **HVPT 最小对立听辨** | Worker + D1 + R2 全局只读音频（`pronunciation-assets/`） | < 200ms | 完全合规（全租户开放） |
| **44 音素构音图鉴** | 前端静态 JSON + SVG 口腔剖面图 | 0ms（本地） | 完全合规（全租户开放） |
| **F0 语调轮廓视觉对比** | 浏览器端 Web Audio 轻量 YIN + 半音归一化 | 0ms（本地） | 完全合规（音频不上传） |
| **专项短跟读纠音（≤15s Scripted）** | Worker 同步直连 Azure Pronunciation Assessment REST API（`en-US`，Standard S0） | P95 ≤ 2.5s | 完全商用合规（按 `pronunciation_drill_api` 授权） |
| **自发长口语（>30s 雅思/职场）** | 保留现有 Python Runner（Whisper + 校准停顿 + LLM 评分卡）；`detector_self_listen` 仅保留给 Owner，非 Owner 绝不启用 | 异步 | 无 NC 传染；Phase 3 评估 `speechocean762` 重训替换 |

## 3. 五大核心产品模块

1. **错音优先队列与多租户冷启动诊断**
   - **冷启动（解决非 Owner 画像为空）**：
     - Phase 1（零外部 API）：新租户进入纠音页先做 **2 分钟 HVPT 听辨摸底**（覆盖 5 大中式英语高频痛点：`TH/S`、`V/W`、长短元音 `/iː/↔/ɪ/`、词尾辅音脱落、多音节重音），正确率 < 80% 的类别自动写入 `pronunciation_targets`。
     - Phase 2（接入 Azure 后）：提供 **60 秒朗读摸底**（3 句音素全覆盖诊断句，单次总成本约 ¥0.04），自动建档初始薄弱音素。
   - **目标排序**：按“可懂度影响权重 × 近期错误频次”生成“本周 Top 2 纠音目标”；`ConfirmationCard` 点击「确实读错」后提供一键跳转「去练这个音（2 分钟）」。

2. **HVPT 多说话人最小对立听辨（Ear Training）**
   - 针对 Top 2 混淆对或触发 `constantConfirmerFlag` 的用户，先进行 8–10 题最小对立辨音（多音色/多语境词，即时正误反馈与慢速对比），连续正确率 ≥ 80% 解锁对应音素的开口跟读。
   - 首批预生成 15 组中式英语高频最小对立词库（约 180–240 词 × 3–4 音色）存入 R2 全局只读前缀 `pronunciation-assets/`。

3. **44 音素构音图鉴 + 语境错因微调卡**
   - 静态图鉴覆盖美音 44 核心音素：口腔矢状剖面 SVG（舌位、唇形、清浊声带振动、气流通道）+ “替代音 vs 目标音”物理动作差异说明。
   - 异步口语批改阶段由现有 `qwen3.8-max` 顺带产出 1 句语境构音微调提示（不增加额外 LLM 调用）。

4. **超音段韵律跟读工作台（重音 + 节奏 + F0 语调轮廓）**
   - Drills 改写句附带词重音与意群停顿 `/` 标注（由 `scorecard.py` LLM 顺带输出）。
   - 浏览器端基于 Web Audio 实现轻量化 YIN 基频提取（对齐 `runner/prosody.py` 的 YIN 逻辑），将示范音频与用户跟读的 F0 轨迹均归一化为**相对各自中位基频的半音偏移（semitones）**后叠加渲染。
   - **诚实性标注**：严格标注 `status: "visual_reference"`（“视觉语调参考轮廓，非校准评分”），不触碰 `prosody.py` 的 V2 门禁。

5. **同步精准纠音与语境复验闭环**
   - 前端用 Web Audio `AudioWorklet` 直接采集编码为 **16kHz 单声道 16-bit PCM WAV**（10 秒约 320KB，彻底规避 Safari/Chrome 录音容器差异与 Worker 端无 ffmpeg 转码问题）。
   - 浏览器端先过**录音质量门**（有效语音 ≥ 0.3s、非静音、无严重削波）再提交至 `/api/pronunciation/drill-assess`，1–2 秒返回音素/音节/词重音/韵律反馈。
   - **语境复验状态机**：`ear_training → articulation → drilling → transfer → mastered`。专项达标仅进入 `transfer`，需在后续至少 2 次真实 IELTS/Workplace 口语中目标音素复发率下降后才标记 `mastered`。

## 4. 多租户安全、数据模型与合规契约

### 4.1 增量 D1 Schema（迁移规则）

新增 3 张租户表，全部以 `user_id` 作为复合主键或索引前导列，并注册进 `lib/tenant-db.ts` 的 `TENANT_TABLES`：

1. `pronunciation_targets`
   - 主键：`(user_id, expected, actual)`
   - 字段：`priority_score` (real)、`stage` (text: `ear_training|articulation|drilling|transfer|mastered`)、`ear_accuracy` (real)、`drill_pass_count` (integer)、`source` (text: `hvpt_baseline|azure_baseline|self_listen`)、`updated_at` (integer)。
2. `hvpt_attempts`
   - 主键：`id` (text UUID)；索引：`(user_id, pair_key, created_at)`
   - 字段：`user_id`、`pair_key` (text, 如 `TH:S`)、`stimulus_id` (text)、`chosen` (text)、`correct` (integer bool)、`latency_ms` (integer)、`created_at` (integer)。
3. `drill_assessments`
   - 主键：`id` (text UUID)；索引：`(user_id, target_key, created_at)`
   - 字段：`user_id`、`target_key` (text)、`source_kind` (text: `catalog|drill`)、`item_id` (text)、`engine` (text: `azure_pa_v1|self_listen_only`)、`locale` (text: `en-US`)、`accuracy_score` (real)、`prosody_score` (real)、`phonemes_json` (json)、`audio_ms` (integer)、`cost_micro_cny` (integer)、`created_at` (integer)。

另在 `user_usage_daily` 增加 `drill_calls` 与 `drill_audio_ms` 列（或独立每日纠音计数列），用于租户级纠音配额原子扣减。

### 4.2 音素统一映射契约（`lib/phoneme-inventory.ts`）

- 版本号：`inventoryVersion = "bandroom-arpabet-ipa-v1"`。
- 建立 44 个美音音素的规范映射表 `ARPABET ↔ IPA ↔ Azure IPA`（含去重音标归并，如 `IY1/IY0 → IY`）。
- 调用 Azure REST API 时固定配置 `"PhonemeAlphabet": "IPA"` 与 `"NBestPhonemeCount": 3`，解析后统一映射为 ARPABET 写回 `pronunciation_targets`。

### 4.3 `/api/pronunciation/drill-assess` 五重服务端门禁顺序

所有新增 `/api/pronunciation/*` 路由强制走 `route-guard`（登录态 + `users.status === "active"` + Origin/CSRF + `Cache-Control: private, no-store`），`POST /api/pronunciation/drill-assess` 严格按以下顺序执行：

1. **鉴权与 CSRF**：解析服务端会话 `userId`，`asTenantId(userId)` 品牌化；拒绝非 `active` 租户。
2. **功能授权（`lib/entitlement.ts`）**：校验 `hasEntitlement(db, userId, "pronunciation_drill_api")`（Default Deny）。
3. **分级增量隐私同意（`lib/consent.ts`）**：校验 `purpose = "pronunciation-drill-azure"`（版本 `drill-azure-v1`），**不修改全局 `voice-processing-v2`**，确保老用户既有雅思/职场轨道零中断；未签返回 `403 consent_required` 并展示 Azure 子处理方披露。
4. **音频边界与服务端文本反查**：
   - 校验 RIFF/WAV 头、16kHz、单声道、16-bit PCM、时长 0.3s–15.0s、体积 ≤ 500KB、非全静音；不合法返回 400 且不扣配额。
   - **禁止前端传入自由 `referenceText`**：仅接收 `sourceKind` + `itemId`，由 Worker 查全局词库表或该租户名下 `teacher_feedback.analysis_json` 还原标准文本。
5. **三层配额与账本隔离（不误伤异步批改）**：
   - 短窗限流：`rate_limit_buckets` 按 `drill:<userId>` 限 10 次/分钟。
   - 纠音专属日配额：`user_usage_daily` 原子校验每日 ≤ 30 次且 ≤ 300 秒；超限返回 `429` 并优雅降级为本地回听 + F0 视觉对比，**不置位 `user_cost_ledger.paused`**。
   - 总成本账本：`lib/cost-ledger.ts` 的 `reserveCost()` 按 WAV 精确时长（$1.30/hr ≈ ¥0.0026/秒，5 秒 ≈ 13,000 micro-CNY）对**租户全局日上限（¥20/天）**预扣；若 Azure 429/5xx 或 5 秒超时，立即调用 `refundCost()` 原子退款，并联动 `executor_circuit_state` 断路器。

### 4.4 隐私、保留、DSR 与备份边界

- **零落盘默认（Zero-Storage Default）**：同步短跟读 WAV 由 Worker 内存流式转发至 Azure 后即丢弃，默认不写 R2，仅保存结构化结果至 `drill_assessments`。
- **可选留存与清理（`lib/retention.ts`）**：若后续开放录音留存，存至 `pronunciation-drills/<encodeURIComponent(userId)>/<id>.wav`，配置 `pronunciation_drill_audio` 14 天自动清理；全局只读前缀 `pronunciation-assets/` 严禁被清理逻辑触碰。
- **DSR 合规（`lib/dsr.ts`）**：`exportDsr` 导出全部 3 张新表及可选 R2 清单；`runDsrDelete` 按幂等游标步骤追加删除 3 张新表与对应租户 R2 前缀。
- **`.bandroom` 备份兼容（`lib/backup-format.ts`）**：`hvpt_attempts` 与 `drill_assessments` 定位为高频训练流水（同 `user_usage_daily`），**不写入 `.bandroom` 课程备份**，Phase 1–2 保持 Format 4 稳定，避免破坏现有备份测试。
- **内容盲化可观测性**：`tenant_metrics_daily` 与 `analysis_events` 仅记调用量、音频毫秒数、延迟、错误码与微元成本，绝不记录音频或朗读原文。

### 4.5 诚实性契约

- Azure Scripted 结果标注 `status: "engine_calibrated"`，明确声明仅代表本次 `en-US` 短句跟读表现，不外推为官方雅思 Pronunciation Band。
- 浏览器端 F0 曲线标注 `status: "visual_reference"`，仅用于高低趋势对照，不产出分数。

## 5. 成本测算（单高频活跃租户）

- **HVPT 听辨 + 44 音素图鉴 + 浏览器端 F0 对比**：边际成本 **≈ ¥0.00**。
- **Azure 同步纠音**：按每日 20 条 × 5 秒 = 100 秒计算，日均 ≈ **¥0.26/人/天**；按月均 20 活跃天计算，月均新增可变成本 ≈ **¥5.20/人/月**（远低于现有单日上限 ¥20/天）。

## 6. 架构评审问题与闭环记录（2026-12-02）

| 编号 | 级别 | 评审发现 | 闭环处置 |
| :--- | :--- | :--- | :--- |
| P0-1 | P0 | 升级全局 `CONSENT_VERSION` 会导致所有已签 `v2` 的老用户在原有口语轨道触发 403 | 改为按 `consent_events.purpose = "pronunciation-drill-azure"` 独立增量授权，老轨道零影响 |
| P0-2 | P0 | 纠音专属上限写入 `user_cost_ledger` 触发 `paused=1` 会连带暂停异步雅思/职场批改 | 纠音上限独立走 `user_usage_daily`（超限仅降级纠音）；总账本仅按全局日上限预扣与 `refundCost` 退款 |
| P0-3 | P0 | Azure REST 短音频仅在 `en-US` 支持 Prosody/音节、F0 免费层并发仅 1、不支持 >30s 长音频 | 同步纠音硬锁定 `en-US` + ≤15s + 生产强制 Standard S0；长自发口语绝不走该接口 |
| P1-1 | P1 | 前端自由传 `referenceText` 会沦为免费 Azure 语音代理 | 接口只收 `sourceKind + itemId`，Worker 服务端查表解析 `referenceText` |
| P1-2 | P1 | 新增 3 张表可能破坏 `.bandroom` Format 4 兼容与 422 回归测试 | 新流水表纳入 DSR v5 合规导出/删除，不进 `.bandroom` 课程备份，保持 Format 4 |
| P1-3 | P1 | ARPABET / IPA / Azure SAPI 三套音素符号不一致导致无法回流画像 | 建立 `lib/phoneme-inventory.ts` 44 音素规范映射，Azure 固定返回 IPA + NBest |
| P1-4 | P1 | 静音/噪声录音直传导致无效扣费与误判低分 | 浏览器端 RMS/时长质量门 + Worker 端 WAV 头/PCM/非静音校验双层拦截 |
| P2-1 | P2 | 非 Owner 新租户无 Stage B 候选导致错音队列冷启动为空 | Phase 1 增加 2 分钟 HVPT 摸底建档；Phase 2 增加 60 秒 3 句诊断朗读建档 |
| P2-2 | P2 | 新增同步 POST 路由需对齐现有安全矩阵 | 全量接入 `route-guard`（active 状态 + CSRF + `private, no-store`） |

## 7. 分阶段实施路线与验收门禁

1. **Phase 1（1–2 周，零外部评估 API 依赖）**
   - **交付**：D1 迁移（3 张新表 + `user_usage_daily` 纠音列）、`lib/phoneme-inventory.ts`、`TENANT_TABLES` / `dsr.ts` / `entitlement.ts` 适配、首批 15 组 HVPT 最小对立词库与听辨摸底、44 音素静态构音图鉴、浏览器端 16kHz WAV 采集与 F0 半音归一化曲线对比。
   - **验收**：`pnpm run test:multitenant`、`pnpm run test:pronunciation-coach`、`pnpm run test:review` 全绿；新增跨租户隔离与 DSR 覆盖测试；HVPT 交互 < 200ms。

2. **Phase 2（1–2 周，同步精准纠音闭环）**
   - **交付**：`POST /api/pronunciation/drill-assess`（五重门禁 + Azure Standard S0 REST 直连 + 断路器 + 失败退款）、增量同意弹窗（`pronunciation-drill-azure`）、60 秒诊断朗读、音素/韵律交互跟读工作台。
   - **验收**：**主门禁（2026-12-03 修订，Henry 确认）：10 秒跟读「松手 → 浏览器收到结果」（WebSocket 边录边传，`/api/pronunciation/drill-ws`）P50 ≤ 2.5s 且 P95 ≤ 3.6s**。整段 WAV 上传墙钟（`POST /api/pronunciation/drill-assess`）以及 `fetch` 流式请求体（`/api/pronunciation/drill-stream`）仅作回归指标，不再作为门禁。其余不变：增量同意不影响 `v2` 老用户；纠音配额超限不触发 `user_cost_ledger.paused`；WAV 畸形包/静音拦截与失败退款（流式：全程静音不调用 Azure、不扣配额；配额/成本按 15 秒上限预扣、结束按实际时长结算，Azure 失败全额退回）。
   - **QA 验收记录（America/Los_Angeles，2026-12-03）**：`bandroom-qa` Worker 版本 `5bb60aef-846a-42e8-b03f-675bfd1fe4d4`（约 06:07 Pacific）。WebSocket 10 次 10 秒跟读全部 200、pronScore 96.1：松手→结果 p50 = 2377 ms、p95 = 3565 ms、min = 2302 ms、max = 3565 ms，对照主门禁通过。Worker 分块到达证明：首包 115–154 ms、末包 10023–10077 ms（100 块 / 320000 字节）。全程静音流返回 400 `audio_near_silence`（松手后 72 ms，未扣配额）；整段畸形 WAV 走 `/api/pronunciation/drill-assess` 返回 400 `invalid_wav_header`。费用账本 `paused = 0`；失败路径（含静音）不计入纠音次数，成功路径按实际时长结算。
   - **生产门禁达标结项记录（America/Los_Angeles，2026-12-03，详见 `docs/pronunciation-phase2-latency-closure-2026-12-03.md`）**：生产 `bandroom` 已升级至版本 `c811cc53-df65-4824-ab08-4409e63f5c7d`（`main` `cc6d93d`，含方案 A `ctx.waitUntil` 单事务原子幂等落盘与 `REVIEW_QUEUE` 补偿、方案 D 零成本 Placement 探针、以及方案 C 浏览器短时 STS Token 直连 Azure Speech SDK 流式 WSS + 自动降级回退 `drill-ws`；已应用 D1 迁移 `0022` 与 `0023`）。生产实测（N=10，同百分位算法）：**松手→结果 P50 = 979 ms、P95 = 1415 ms（min = 855 ms、max = 1415 ms）**，10/10 次稳定返回 `pronScore = 49.2` / `prosodyScore = 75.8`，对照主门禁（P50 ≤ 2.5s、P95 ≤ 3.6s）**大幅达标通过**；保留 `6dd0bbac-aa80-4b2d-915d-f58b3ff47ad7` 与 D1 Time Travel 书签 `00000922-00000190-00005136-4d34bea810f019f62ec62beb1039d0ca` 作为回滚基线。

3. **Phase 3（2–4 周，语境迁移与 P5 开源底座）**
   - **交付**：将 `pronunciation_targets` 注入 `workplace_scenarios` 与雅思 Drills 提示词，实现靶向造句与 `transfer → mastered` 复发率验证；离线基于 `speechocean762`（CC BY 4.0）评估 CTC-GOP / HMamba，推进 P5 干净许可替换与 V3 门禁重跑。
