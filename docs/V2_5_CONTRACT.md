# DailyDesk v2.5 止血修补 + 性能瘦身 + 个人口令同步契约

本轮目标：清零 Round 2 双 AI 代码复审抓出的全部口径漏洞、死循环隐患、首屏重包体与公网写保护缺口。严格遵守以下零重叠文件归属边界。

## 一、个人口令锁与云端同步基础（已由总设计师在 `main` 就绪）
- `src/lib/personal-auth.ts`：导出 `isPersonalWriteAuthorized(request)`、`isAuthConfigured()`、`UNAUTHORIZED_WRITE_MESSAGE`（校验 HttpOnly cookie `dd_desk_auth` 或 `x-desk-passcode` / `x-briefing-secret` / `x-webhook-secret`；本地无环境变量时自动放行开发）。
- `src/app/api/auth/unlock/route.ts`：`GET / POST / DELETE` 一键解锁 30 天。
- `src/lib/personal-state-store.ts` + `src/app/api/personal-state/route.ts`：带串行写队列的跨设备个人学习状态持久化。

## 二、严格文件归属（禁止越界）
| 角色 | 分支 | 独占文件范围 |
|---|---|---|
| **总设计师** | `main` | `src/lib/personal-auth.ts`, `src/app/api/auth/unlock/route.ts`, `src/lib/personal-state-store.ts`, `src/app/api/personal-state/route.ts`, `src/components/DailyDeskApp.tsx`, `docs/V2_5_CONTRACT.md` |
| **专员 1** | `feat/curriculum-track-record` | `src/lib/macro-verifier.ts`, `src/lib/track-record-store.ts`, `src/app/api/track-record/route.ts`, `src/components/TrackRecordSection.tsx`, `src/lib/curriculum-store.ts`, `src/app/api/curriculum/route.ts`, `src/components/CurriculumSection.tsx`, `src/app/api/briefings/route.ts`, `src/components/BriefingSection.tsx` |
| **专员 2** | `feat/earnings-valuation` | `src/lib/sec-edgar.ts`, `src/lib/valuation-engine.ts`, `src/app/api/earnings/valuation/route.ts`, `src/components/ValuationLabPanel.tsx`, `src/components/EarningsSection.tsx` |
| **专员 3** | `feat/allocation-macro-pulse` | `src/lib/allocation-engine.ts`, `src/lib/macro-pulse.ts`, `src/lib/world-ledger-data.ts`, `src/app/api/macro/pulse/route.ts`, `src/components/AllocationLabPanel.tsx`, `src/components/MacroPulseStrip.tsx`, `src/components/TechnicalSection.tsx` |

## 三、新增组件交互契约（供总设计师装配）
1. `EarningsSectionProps` 新增可选字段：`initialViewMode?: "walkthrough" | "filing_library" | "daily_lesson" | "valuation"`（当父组件显式切换时同步激活该子视图）。
2. `TrackRecordSectionProps` 新增可选回调：`onStatsChange?: (stats: { total: number; pending: number; confirmed: number; falsified: number }) => void`，使顶栏与今日直达条始终显示真实账本待验数。
3. `CurriculumSection` 支持 `highlightAnchorId` 以 `"chapter:<chapterKey>"` 形式直接选中对应常设章（停留在 `spine` 视角并高亮该章），而原有 `#sec-...` 锚点仍切到 `primer` 配套前导章。
