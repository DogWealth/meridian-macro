# DailyDesk 架构演进总契约（4 支柱 + 右上轻抽屉 · 三专员并行开发规范）

本文档由总设计师（`main`）在分叉 Worktree 前锁定，用于确保 3 个独立 Worktree 专员并行开发时 **零文件冲突、接口严格对齐、风格与防幻觉纪律一致**。

---

## 一、信息架构总览（4 支柱 + 右上轻抽屉）

顶部主导航收敛为 4 个核心支柱（桌面端主导航 + 移动端精简导航）：

1. **今日（`briefing`）**：晨晚读报首页
   - 顶部紧凑嵌入低频「世界经济慢变量脉搏条」（`MacroPulseStrip`）
   - 展示今日 09:00 宏观研报（含前导导读入口）、今日 18:30 财报速览入口、到期回访提醒条
2. **体系课（`primer`）**：经济学系统课程树 + 本期前导教材章 + 跨期术语库（`CurriculumSection`）
   - 常设教材章从 120 期滚动研报存档中独立持久化，永不随研报滚出而丢失
   - 具备先修顺序的课程主干 + 换素材迁移题 + 反例边界 + 经典金融史对照
3. **实验室（`lab`）**：统一收纳三大硬核实操工具（子切换，兼容旧 URL `?tab=earnings` / `?tab=technical`）
   - `earnings`：**财报原表与反向估值实验室**（`EarningsSection`，内置新增 `ValuationLabPanel`）
   - `technical`：**多周期盘面与订单流实验室**（`TechnicalSection`，含盲测仓位与成本纪律条）
   - `allocation`：**家庭资产配置与世界经济账本沙盘**（`AllocationLabPanel`）
4. **回访（`track-record`）**：观点到期自动核验 + 个人错题与复盘账本（`TrackRecordSection`）

右上角轻抽屉 / 工具图标：
- **收件箱**（带未读角标）
- **更多工具轻抽屉**：财经新闻证据池（`news`）、个人复盘笔记与清单（`tools`）、设置与备份（`settings`）、浅色/深色切换

---

## 二、严格文件归属矩阵（严禁越界修改）

> **铁律**：任何专员**不得修改** `src/components/DailyDeskApp.tsx`、`src/lib/types.ts`、`src/app/globals.css`、`src/app/layout.tsx`、`package.json`（由总设计师在 `main` 统一维护与装配）。各专员的新增领域类型放在各自专属的 `src/lib/*.ts` 中导出。

| 角色 | Git 分支 | 独占可创建 / 修改的文件范围 |
|---|---|---|
| **总设计师** | `main` | `src/components/DailyDeskApp.tsx`, `src/lib/types.ts`, `src/app/globals.css`, `src/app/layout.tsx`, `docs/ARCHITECTURE_CONTRACT.md` |
| **专员 1：体系课 & 观点回访** | `feat/curriculum-track-record` | `src/lib/curriculum-store.ts`, `src/lib/track-record-store.ts`, `src/lib/macro-verifier.ts`, `src/app/api/curriculum/route.ts`, `src/app/api/track-record/route.ts`, `src/app/api/briefings/route.ts`, `src/components/CurriculumSection.tsx`, `src/components/TrackRecordSection.tsx`, `scripts/DAILY_BRIEFING_PROMPT.md` |
| **专员 2：财报精读 & 反向估值** | `feat/earnings-valuation` | `src/lib/valuation-engine.ts`, `src/app/api/earnings/valuation/route.ts`, `src/components/ValuationLabPanel.tsx`, `src/components/EarningsSection.tsx`, `scripts/DAILY_EARNINGS_PROMPT.md` |
| **专员 3：家庭配置 & 世界经济账本** | `feat/allocation-macro-pulse` | `src/lib/allocation-engine.ts`, `src/lib/macro-pulse.ts`, `src/app/api/macro/pulse/route.ts`, `src/components/MacroPulseStrip.tsx`, `src/components/AllocationLabPanel.tsx`, `src/components/TechnicalSection.tsx` |

---

## 三、组件导出契约（供总设计师装配）

### 专员 1 导出
1. `src/components/CurriculumSection.tsx`:
```ts
export interface CurriculumSectionProps {
  briefings: DailyBriefing[];
  selectedBriefingId?: string | null;
  onSelectBriefingId?: (id: string) => void;
  highlightAnchorId?: string | null;
  masteredLessonIds: string[];
  onToggleMastered: (lessonId: string) => void;
  onJumpToTarget: (target: CrossNavigationTarget) => void;
}
export function CurriculumSection(props: CurriculumSectionProps): JSX.Element;
```
2. `src/components/TrackRecordSection.tsx`:
```ts
export interface TrackRecordSectionProps {
  briefings: DailyBriefing[];
  onJumpToTarget: (target: CrossNavigationTarget) => void;
  onNotify?: (message: string) => void;
}
export function TrackRecordSection(props: TrackRecordSectionProps): JSX.Element;
```
3. `src/app/api/briefings/route.ts`:
   - 保持默认 `GET /api/briefings` 100% 向后兼容；
   - 新增 `GET /api/briefings?mode=summary` 返回轻量摘要（裁剪厚重的 `candles`、长摘录等），同时保持 `/api/briefings/[id]` 可按需拉单期全文。

### 专员 2 导出
1. `src/components/ValuationLabPanel.tsx`:
```ts
export interface ValuationLabPanelProps {
  initialTicker?: string;
  onJumpToFiling?: (ticker: string) => void;
}
export function ValuationLabPanel(props: ValuationLabPanelProps): JSX.Element;
```
2. `src/components/EarningsSection.tsx`:
   - 保持原有 `EarningsSectionProps` 签名不变；
   - 内部新增 `"valuation"` 视图 Tab（`反向估值`），接入 `ValuationLabPanel`。

### 专员 3 导出
1. `src/components/MacroPulseStrip.tsx`:
```ts
export interface MacroPulseStripProps {
  onOpenWorldLedger?: () => void;
}
export function MacroPulseStrip(props: MacroPulseStripProps): JSX.Element;
```
2. `src/components/AllocationLabPanel.tsx`:
```ts
export interface AllocationLabPanelProps {
  defaultSubView?: "household" | "world_ledger";
}
export function AllocationLabPanel(props: AllocationLabPanelProps): JSX.Element;
```
3. `src/components/TechnicalSection.tsx`:
   - 保持原有 `TechnicalSectionProps` 签名不变；
   - 在盘面盲测区增加轻量的「仓位、失效条件与交易成本」前置纪律栏。

---

## 四、统一美学与工程铁律

1. **暖纸报刊视觉系统**：严格复用 `src/app/globals.css` 语义 Token（`bg-paper` / `bg-surface` / `bg-inset` / `text-ink` / `text-muted` / `text-brand` / `bg-brand-wash` / `border-rule` / `font-editorial` / `font-numeric` / `text-caution` / `text-danger`），支持浅色与 `.dark` 深色模式，禁止硬编码违和的荧光色或花哨渐变。
2. **数据诚实与零幻觉**：
   - 所有外部免费源（FRED CSV、SEC EDGAR、Yahoo Finance、官方发布基准）必须标注来源、单位、频率与截至日期；
   - 拉取失败或口径无法核验时，必须诚实降级并明确标注原因（`unverifiableReason` / `stale` / `insufficient_evidence`），**严禁编造数字、目标价、假盘口或伪综合“经济温度”**。
3. **2 GB Lightsail 内存纪律**：不引入额外重型 npm 依赖；外部数据在服务端做原子文件缓存（`.data/*.json`）与超时控制（`AbortSignal.timeout(8000)`），避免每次打开页面重复抓取。
4. **Windows PowerShell 验证**：提交前在各自 Worktree 中运行 `npx.cmd tsc --noEmit`（不与其他分支抢全局端口）并 `git add` + `git commit` 到各自特性分支，完成后回复总设计师汇报：分支名、Commit SHA、改动文件清单、验证结果与任何需总设计师知晓的接口说明。
