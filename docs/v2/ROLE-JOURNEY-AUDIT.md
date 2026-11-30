# 角色旅程审计（设计评审阶段四 · P2-A）

Owner 2026-11-30 路线图阶段四：确保每个角色有贯穿其真实职责的代表场景。
本审计基于 80 包全量矩阵（7 可切换角色 × 13 surface），与
`tests/workplace-content.test.mjs` 的参与矩阵同源。

## 1. 生命周期映射

| 阶段 | surface |
|---|---|
| requirement | kickoff, requirement-clarify |
| design | design-critique |
| build | standup, code-review, debug-help, async-message |
| test | test-case-review, triage |
| release | weekly-sync, demo, postmortem |
| retro | retro |

## 2. 逐角色覆盖

| 角色 | 包数 | 难度跨度 | requirement | design | build | test | release | retro |
|---|---|---|---|---|---|---|---|---|
| frontend | 13 | 入门→进阶→高阶 | 2/2 | 1/1 | 4/4 | 2/2 | 3/3 | 1/1 |
| backend | 13 | 入门→进阶→高阶 | 2/2 | 1/1 | 4/4 | 2/2 | 3/3 | 1/1 |
| fullstack | 13 | 入门→进阶→高阶 | 2/2 | 1/1 | 4/4 | 2/2 | 3/3 | 1/1 |
| qa | 12 | 入门→进阶→高阶 | 2/2 | 1/1 | 4/4 | 2/2 | 2/3 | 1/1 |
| devops | 13 | 入门→进阶→高阶 | 2/2 | 1/1 | 4/4 | 2/2 | 3/3 | 1/1 |
| project-manager | 7 | 入门→进阶→高阶 | 2/2 | 0/1 | 2/4 | 0/2 | 2/3 | 1/1 |
| product-manager | 9 | 入门→进阶→高阶 | 2/2 | 1/1 | 2/4 | 1/2 | 2/3 | 1/1 |

## 3. 结论

**每个角色的旅程连贯且覆盖其真实职责的全部阶段；所有缺项都是参与矩阵
（owner 2026-11-30 决定）的有意边界，不是内容缺口：**

- 五个工程角色（frontend / backend / fullstack / devops）全生命周期 13 包全覆盖。
- **qa（12 包）**：缺 demo——QA 不做 feature 演示（演示是工程/产品的输出职责）；
  其 release 阶段由 weekly-sync + postmortem 代表。测试主线（test-case-review /
  triage / 各评审中的 QA 追问）完整。
- **project-manager（7 包）**：无 design / code-review / debug-help /
  test-case-review / triage / demo——PM-project 不产出代码、设计、用例内容
  （参与矩阵明确排除）。其旅程是 requirement（kickoff / requirement-clarify）→
  build 协调（standup / async-message）→ release 风险（weekly-sync /
  postmortem）→ retro，正是项目经理的真实职责链。事故协调由 postmortem 覆盖。
- **product-manager（9 包）**：无 postmortem（PM-product 不承担 incident 职责，
  参与矩阵明确排除）、无代码/用例线；有 design-critique（产品取舍）、triage
  （bug 优先级是产品判断）、demo（产品价值演示）。旅程完整。

**难度梯度（阶段三）贯穿每个角色**：7 个角色均含 foundation / working /
advanced 三包以上，入门→进阶→高阶路径可感知。

## 4. 回归保护

`tests/workplace-content.test.mjs` 新增「role journeys」测试：按参与矩阵
推导每个角色应覆盖的生命周期阶段，断言实际覆盖 ⊇ 应覆盖，且每个角色
跨越全部三个难度。任何未来内容删改若打破角色旅程，门禁即红。

## 5. 架构统一（P2-B，同阶段交付）

会议脚本全部归口 meetings.ts 组合层：三个旗舰包（standup-frontend /
kickoff-backend / design-critique-backend）的内嵌会议迁移至组合层，
包文件只保留基础任务（spoken-turn / written-artifact / clarify-mcq /
conversation）。单一版本策略：含会议的包，发布版本由 meetings.ts 拥有；
纯异步包（async-message）无会议 churn，版本留在包文件。迁移前后
80 包内容 SHA 逐一相等（已发布行不可变，无需重新发布）。