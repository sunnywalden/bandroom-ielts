# P1/P2-8 双轨统一工作台与体验升级设计方案（评审闭环版）

- 状态：设计闭环定稿 · 2026-12-03 · **待按 PR 1–3 分阶段实施**
- 关联上游：[`06-ui-ux.md`](06-ui-ux.md) · [`USER-NEEDS.md`](USER-NEEDS.md) · [`01-auth.md`](01-auth.md)
- 交互原型：本地可交互高保真原型已同步生成（位于工作区根目录 `prototype-dual-track.html`，不纳入生产打包）

## 1. 背景与现状问题诊断

对照当前线上界面与仓库源码，Bandroom 仍处于「**IELTS 单体壳 + 职场英语外挂悬浮入口**」的拼接形态，导致两大核心能力在首页心智、视觉权重与交互架构上严重不对等：

1. **双轨入口失衡且发生物理遮挡**：`app/track-nav.tsx` 通过 `position: fixed; top: 10px; right: 14px` 硬悬浮 `职场英语 →` 胶囊，直接压在顶栏 `进度已同步` 按钮上方；同时左侧栏品牌副标写死为 `IELTS STUDY STUDIO`，根路径 `/` 完全无法体现 IELTS 与 IT 商务英语的并列地位。
2. **两套割裂的视觉壳层与深色冲突**：IELTS 侧（`app/studio.tsx` + `app/globals.css`）为深森绿左侧栏 + 暖米白浅色主题（断点 `720px`）；IT 商务英语侧（`app/workplace/WorkplaceWorkspace.tsx` + `app/workplace/workplace.css`）为无侧栏的顶部横向胶囊 Tab，且自带 `@media(prefers-color-scheme:dark)`（断点 `680px`）。
3. **首屏信息噪音与细节溢出**：侧边栏底部长邮箱缺少 `min-width: 0` 与省略号截断，存在横向溢出边界风险；首屏右侧「本周口语证据」平铺展示多个空/零指标卡并附带两行技术说明，分散了主练习 CTA 的注意力。

## 2. 多角色用户调研与诉求矩阵

结合 `USER-NEEDS.md` 与典型使用场景，将目标用户归纳为 4 类角色：

| 用户角色 | 核心场景 | 当前痛点 | 设计诉求 |
| :--- | :--- | :--- | :--- |
| **双轨冲刺型**（如资深 DevOps / AI 工程师） | 日常按 62 课时推进 IELTS，会前用 5 分钟排练站会、发布门禁或事故复盘 | 首页只有 IELTS，职场入口被挤在右上角且重叠；两轨进度与批改各自孤立 | 首页平等展示双轨主线；3 次点击内直达「5 分钟会前排练」；跨轨共享发音实验室与批改收件箱 |
| **单轨职场进阶型**（如工程转管理岗，英语约 B1） | 聚焦 1:1、干系人汇报、绩效谈话与海外求职表达 | 访问 `/` 先进入满屏 IELTS 8.5 工作台，需二次寻找跳转入口 | 按 `entitlements` 自适应直达职场工作台；保留 Starter 难度、中文脚手架与清晰「今日下一步」 |
| **纯雅思备考型**（目标 7.0–8.5） | 高频完成当日口语/词汇/听力/写作打卡与学习档案回看 | 右侧空证据卡占用首屏注意力；侧栏切页仅改 `useState`，浏览器后退失效 | 保持专注的 62 课时节奏；隐藏未校准空指标；支持真实 URL 路由与刷新保态 |
| **管理员 / 教练** | 巡检评审队列、处理白名单与排查音频/评审异常 | 学习者端异常提示与内部状态容易耦合 | 学习者端仅展示清晰中文引导与下一步，诊断码收纳进折叠区；跨轨评审排队可见 |

## 3. 升级后信息架构与设计规范

### 3.1 品牌与双轨平等导航
- **去单轨品牌化**：左上角主标保持 `Bandroom`，副标从 `IELTS STUDY STUDIO` 升级为 `ENGLISH STUDIO`（切入具体轨道时可动态显示 `IELTS TRACK` / `IT BUSINESS TRACK`），移除主区右上角无功能价值的 `PERSONAL EDITION` 角标。
- **左侧栏顶部 Track Switcher**：采用三段式分段切换器 `[总览]` / `[IELTS]` / `[IT 商务]`（仅双轨账号显示，单轨账号自动隐藏），1:1 视觉平等，彻底删除 `app/track-nav.tsx`。
- **上下文二级菜单 + 底部共享能力区**：
  - 总览 `/`：双轨总览、IELTS 今日课时、5 分钟会前排练；
  - IELTS 轨道：今日练习、学习档案、错题手记；
  - IT 商务轨道：今日推荐、场景库、上会句库；
  - 共享能力区（`SHARED STUDIO`）：**发音实验室**（跨轨共享）、**成长与评估**、**训练设置**。

### 3.2 双轨自适应首页（`/`）
- **双轨账号**：首屏呈现 **50/50 并列双 Hero 卡**——左侧深森绿 **IELTS 备考卡**（当前课时、今日口语聚焦与「继续口语练习」CTA），右侧深青蓝 **IT 商务英语卡**（当前角色透镜、到期句库数与「5 分钟会前排练」CTA）。下方左栏提供可切换的「今日排练队列」，右栏展示「本周双轨投入条」与「已降噪的本周有效口语证据」。
- **单轨账号**：访问 `/` 时依据 `/api/session` 返回的 `entitlements` 自动直达对应轨道工作台，不展示未开通轨道干扰。

### 3.3 视觉细节与响应式统一
- **共享 Design Tokens（`app/tokens.css`）**：统一浅色暖米纸视觉系统（IELTS 主色 `#20584a`，IT 商务主色 `#1b566e`），Phase 1 显式将 `.wp` 对齐浅色 Token（`color-scheme: light`），避免深色模式下出现半明半暗拼贴。
- **统一响应式断点为 `720px`**：`< 720px` 下隐藏左侧栏，顶栏展示品牌与紧凑批改/同步入口，上方提供移动端分段双轨条，底部固定 4 项主导航（`总览 / 练习 / 发音 / 评估`），触控区不小于 `44×44px`。
- **修复侧栏长邮箱溢出**：`.profile` 与 `.profile-info` 补充 `min-width: 0`，邮箱文本启用 `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` 并加 `title` 悬浮完整查看。

## 4. 前端与架构 Review 闭环决议

以下 6 项代码级 Review 发现已在技术方案中全部闭环：

| 编号 | 风险点 | 闭环决议 |
| :--- | :--- | :--- |
| **R1** | `studio.tsx` 与 `WorkplaceWorkspace.tsx` 鉴权分裂；若把 `AppShell` 放进根 `app/layout.tsx` 会误包 `/admin` 与认证回调页 | 使用 Route Group **`app/(studio)/layout.tsx`** 仅包裹学习者路由，统一挂载 `SessionProvider` + `AuthGate`；直接复用 `/api/session` 的 `entitlements`，不新增冗余 `/api/bootstrap` 接口 |
| **R2** | `workplace.css` 含 `prefers-color-scheme: dark` 与 `680px` 断点，与 `globals.css` 浅色主题和 `720px` 断点冲突 | 抽离 `app/tokens.css`，统一断点 `720px`，Phase 1 将 `.wp` 锁定 `color-scheme: light` 并移除冗余 `max-width: 920px` 与重复顶栏 |
| **R3** | `studio.tsx` 强耦合 `rev.current` 乐观锁、`localStorage` 待确认提交恢复及 3s→300s 轮询退避，直接拆 Page 会导致切页卸载重拉与状态丢失 | 将 `IeltsStudioProvider`（状态、`persist`、`refreshCoach`、`FeedbackProvider`）提升至 **`app/(studio)/ielts/layout.tsx`**，子路由仅作轻视图消费 |
| **R4** | 跨轨使用原生 `<a href>` 触发整页重载；职场侧用 `history.pushState` 易与 `vinext` 的 `usePathname()` 失步；录音中切轨有麦克风泄漏风险 | 一级导航与切轨统一改用 `next/link` 软导航，筛选参数用 `router.replace`；在 `AppShell` 注入 `NavigationGuardProvider`，录音中切轨弹出确认并安全停止采集 |
| **R5** | 同时轮询 IELTS `/api/coach` 与职场 `/api/workplace/review-status` 会翻倍 Worker/D1 请求开销 | `ReviewInbox` 采用惰性聚合：仅在存在 `inFlight > 0` 或用户展开收件箱时拉取明细，按轨道分组展示 |
| **R6** | 需确保发音实验室解耦与现有深链/测试不回归 | 已核实 `PronunciationWorkbench` 仅依赖 `account`，可直接独立为 `/pronunciation`（支持 `?from=ielts\|workplace`）；保留所有 `/workplace/s/[id]/quick` 深链与 `?ia=legacy` 回滚开关，并为壳层组件添加稳定 `data-testid` 契约 |

## 5. 目标目录结构

```text
app/
├── layout.tsx                        # 仅保留 HTML 骨架 + tokens.css + globals.css（删除 TrackNav）
├── tokens.css                        # 跨轨共享颜色、排版与 720px 断点 Token
├── (studio)/
│   ├── layout.tsx                    # SessionProvider → AuthGate → NavigationGuard → AppShell
│   ├── page.tsx                      # 双轨自适应总览首页（/）
│   ├── ielts/
│   │   ├── layout.tsx                # IeltsStudioProvider（保护乐观锁、恢复队列与退避轮询）
│   │   ├── page.tsx                  # 今日练习
│   │   ├── lesson/page.tsx           # 练习室
│   │   ├── archive/page.tsx          # 学习档案
│   │   ├── notes/page.tsx            # 错题手记
│   │   ├── report/page.tsx           # 阶段评估
│   │   └── settings/page.tsx         # IELTS 偏好设置
│   ├── workplace/                    # 保留既有路由树，接入统一 AppShell（保留 ?ia=legacy 回滚）
│   └── pronunciation/
│       └── page.tsx                  # 跨轨共享发音实验室（Azure Speech 直连）
├── admin/                            # 独立于 (studio)，不受学习者壳层影响
└── signin-with-chatgpt/              # 独立于 (studio)
```

## 6. 分阶段 PR 实施计划与 QA 验收门禁

### PR 1：止血与统一壳层（零接口破坏，低风险）
- **改动范围**：抽离 `app/tokens.css`；删除 `app/track-nav.tsx`；创建 `app/(studio)/layout.tsx` 与 `components/AppShell.tsx`（含左侧双轨分段切换器、动态品牌副标、长邮箱截断修复、统一顶栏与 720px 断点）；对齐 `workplace.css` 浅色主题并移除冗余顶栏。
- **验收**：`1440 / 1024 / 720 / 360px` 四个视口顶栏无元素重叠、侧栏邮箱 `scrollWidth <= clientWidth`、职场页与雅思页共享同一壳层零跳变。

### PR 2：双轨总览首页与共享发音实验室
- **改动范围**：落地 `app/(studio)/page.tsx` 双轨自适应首页（50/50 并列双 Hero 卡 + 跨轨本周投入条 + 降噪版口语证据卡）；迁移 `PronunciationWorkbench` 至 `/pronunciation`；接入 `NavigationGuardProvider` 录音切轨保护。
- **验收**：6 种账号态（双轨全开、仅 IELTS、仅 IT 商务、未开通 403、待审批 403、会话过期 401）分流与错误态全部准确；录音中切轨触发拦截并安全释放音轨。

### PR 3：IELTS 路由化与跨轨批改收件箱
- **改动范围**：拆分 `app/studio.tsx` 至 `app/(studio)/ielts/layout.tsx` + 各子路由页面；升级顶栏 `ReviewInbox` 惰性聚合两轨批改状态；补充 Playwright 几何碰撞与权限矩阵自动化回归用例。
- **验收**：既有 `pnpm run test:review`、`test:pronunciation-coach`、`tests/workplace-ui.mjs` 全绿；浏览器前进/后退与带参刷新不丢状态、不重复提交。
