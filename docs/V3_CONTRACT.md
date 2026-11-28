# DailyDesk v3 认知跃迁架构契约（三专员并行开发规范）

本轮目标：攻克经济学体系缺口（M4/M5 + 隔周迁移复答）、跨市场原表估值（NVDA / 腾讯 / 招行 + 联动真实家庭权重）、真实历史危机回放与量化部门配平账本 + 月度再平衡台账，以及首页 15–25 分钟「今日主动作」闭环。

## 一、公共基础（已由总设计师锁定在 `main`）
- `src/lib/portfolio-context.ts`：导出 `readSavedHouseholdProfile()` 与统一 `localStorage` 键名常量：
  - `HOUSEHOLD_INPUT_STORAGE_KEY = "dailydesk:allocation-sandbox-input:v1"`
  - `REBALANCE_LOGS_STORAGE_KEY = "dailydesk:rebalance-logs:v1"`
  - `SPACED_REVIEWS_STORAGE_KEY = "dailydesk:spaced-reviews:v1"`
  - `SAVED_VALUATIONS_STORAGE_KEY = "dailydesk:saved-valuations:v1"`
- `src/lib/personal-state-store.ts`：已扩展云端同步字段 `spacedReviews` / `savedValuations` / `rebalanceLogs`。

## 二、严格文件归属矩阵（零重叠，禁止越界）
| 角色 | Git 分支 | 独占文件范围 |
|---|---|---|
| **总设计师** | `main` | `docs/V3_CONTRACT.md`, `src/lib/portfolio-context.ts`, `src/lib/personal-state-store.ts`, `src/components/DailyDeskApp.tsx` |
| **专员 1：体系课 & 回访** | `feat/curriculum-track-record` | `src/lib/curriculum-store.ts`, `src/lib/track-record-store.ts`, `src/lib/macro-verifier.ts`, `src/app/api/curriculum/route.ts`, `src/app/api/track-record/route.ts`, `src/components/CurriculumSection.tsx`, `src/components/TrackRecordSection.tsx`, `scripts/DAILY_BRIEFING_PROMPT.md` |
| **专员 2：财报 & 跨市场估值** | `feat/earnings-valuation` | `src/lib/cross-market-filings.ts`（新建）, `src/lib/valuation-engine.ts`, `src/app/api/earnings/valuation/route.ts`, `src/components/ValuationLabPanel.tsx`, `src/components/EarningsSection.tsx`, `scripts/DAILY_EARNINGS_PROMPT.md` |
| **专员 3：历史危机回放 & 配置台账** | `feat/allocation-macro-pulse` | `src/lib/historical-regimes.ts`（新建）, `src/lib/allocation-engine.ts`, `src/lib/world-ledger-data.ts`, `src/components/AllocationLabPanel.tsx` |

## 三、质量与诚实红线
1. **零伪造数据**：腾讯（`0700.HK`）与招商银行（`600036.SS / 3968.HK`）原表数字必须标注官方报告期、财报币种、报价币种、披露公告名称与官方检索链接；2020 Q1 / 2022 历史回放必须明确标明各资产代理指数、月度区间口径、费率与汇率来源。
2. **保护 2 GB Lightsail 与首屏包体**：不引入任何新重型 npm 包（SVG 折线图用纯 React SVG 即可，零额外依赖）；严守暖纸报刊美学（`bg-paper` / `bg-surface` / `bg-inset` / `text-ink` / `text-muted` / `text-brand` / `border-rule` / `font-editorial` / `font-numeric`，兼容深色模式）。
3. **验证与提交**：提交前在各自 Worktree 中执行 `npx.cmd tsc --noEmit` 与确定性 Node 计算自检，并在各自特性分支 `git add` + `git commit` 后向总设计师汇报。
