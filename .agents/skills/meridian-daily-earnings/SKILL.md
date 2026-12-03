---
name: meridian-daily-earnings
description: >-
  Run the Meridian daily 18:30 BJT dual-AI earnings lesson workflow (SEC official
  data freeze, accounting reconciliation, beginner and deep-dive drafting, Gemini
  copy editing, GPT layout QA, and publishing to /api/earnings). Use this skill
  whenever the user asks to produce, revise, or republish a Meridian earnings lesson.
---

# 经纬日课 · 每日财报教学课技能（SOP v4）

完整口径红线与字段细则见规范原件：[DAILY_EARNINGS_PROMPT.md](../../../scripts/DAILY_EARNINGS_PROMPT.md)。

## 财务口径铁律
1. **100% 源自官方冻结包**：严禁编造任何财务数字、股数或单点“AI 目标价”。
2. **区分原表科目与派生指标**：明确分开官方原表科目（营收、净利润、`OCF`、`CapEx`、`SBC`）与派生指标（如 `FCF = OCF - CapEx`）；无 MD&A 原文时严禁武断归因。
3. **银行股专项口径**：银行股（如 `JPM`、招行）禁用工业企业毛利率与传统 FCF，改用净利息收入、信贷拨备、`P/B` 与普通股 `ROE`。
4. **好公司 ≠ 好价格**：估值讨论围绕当前股价隐含的未来增长/利润率假设展开；港/A 股注明会计准则、币种与同日汇率口径。

## 四段执行流程
1. **第一棒 · GPT-6.2 Sol（`codex`，`high`）**：
   - 运行 [collect-earnings.mjs](../../../scripts/collect-earnings.mjs)（可传 ticker，如 `node scripts/collect-earnings.mjs NVDA`）冻结近 6 季官方数据。
   - 核查 4 季连续性、现金/短投去重、利润与现金流背离、SBC 稀释与银行股口径，拆分输出 `.data/packets/earnings-facts-YYYY-MM-DD-TICKER.json` 与独立空头排雷稿 `.data/packets/earnings-gpt-YYYY-MM-DD-TICKER.json`。
2. **第二棒 · Gemini 4 Neon（盲写 → 合稿）**：
   - 严禁提前读 `earnings-gpt-*.json`，独立撰写 `headline`、`subtitle`、`beginnerLayer`（3 核心数字 + 三张表地图 + 2 概念白话扫盲 + 1 小测验）、`deepDive` 与 `debate[0]`。
   - 锁稿后合入 `earnings-gpt-*.json` 的 `debate[1]` 与反方红旗、提炼 `coreDivergence`，原样拷贝 `quarters` / `balanceSheet` / `cik` / `secSourceUrl`，写入 `.data/packets/earnings-report-YYYY-MM-DD-TICKER.json`。
3. **第三棒 · Gemini 4 Neon 独立文字主编（`self` 子代理）**：
   - 报刊质感 + 小白一眼读懂润色（去黑话、去机械括号、去翻译腔与工程腔），严禁改动官方数字、枚举状态与 JSON 键名。
4. **第四棒 · GPT-6.2 Sol 排版质检（`codex`，`medium`）**：
   - 核查 `headline`（15–26 字）、`threeNumbers[].value`（≤10 字符紧凑数字）与表格列宽均衡，确保移动端和桌面端不溢出。

## 发布与验证
1. 运行发布脚本（或在本地 `scp` 后于悉尼服务器运行）：
   ```bash
   node scripts/publish-earnings.mjs .data/packets/earnings-report-YYYY-MM-DD-TICKER.json
   ```
2. 确认输出 `PUBLISHED_EARNINGS_OK HTTP=201`（或 `200`），并回读 `/api/earnings` 核对公司、报告期与展示正常。
