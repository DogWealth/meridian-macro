---
name: meridian-daily-briefing
description: >-
  Run the Meridian daily 09:00 BJT macro and physical-industry briefing workflow
  (evidence collection, cause-first dual-AI drafting, Gemini editorial polish,
  GPT layout QA, and publishing to /api/briefings). Use this skill whenever the
  user asks to generate, revise, republish, or troubleshoot a Meridian daily briefing.
---

# 经纬日课 · 每日研报四段接力技能（SOP v6）

完整细则与样例见规范原件：[DAILY_BRIEFING_PROMPT.md](../../../scripts/DAILY_BRIEFING_PROMPT.md)。执行前务必阅读并遵循其中的每一条准入门槛与禁词清单。

## 核心铁律（不可违背）
1. **因在前、果在后**：`verifiedFacts` 固定 5–6 条，至少 4 条为已核验的实体/宏观原因（`role: "physical_or_macro_cause"`），最多 1 条 `kind: "market_move"` 汇总盘面结果；首屏 `dataStrip` 至少 2 个因、最多 1 个果。
2. **三层追根溯源**：不能停在中层统计数字，须沿原文挖清「源头动因 → 实体产业上下游影响 → 股市/债市/商品定价」；原文未披露的深层细节须诚实标明边界，严禁编造。
3. **必备结构齐全**：每期必含 `bottomLine`（定性判词 + 硬数据证据 + 唯一量化翻盘线 + 1 个可复用招式）、`primerChapter`（严格 KaTeX + 一对一 `primerSectionId` 锚点）、`industryRipples`（2–3 条）、`industryDeepNotes`（2–3 条）与 `technicalAnalysis` / `technicalSpotlight`。

## 四段执行流程
1. **第一棒 · GPT-6.2 Sol（`codex`，`high`）**：
   - 先顺手跑 `node scripts/verify-track-records.mjs --collect`，若有到期条目按 `meridian-track-record-verify` 技能核验回写。
   - 运行 [collect-evidence.mjs](../../../scripts/collect-evidence.mjs) 冻结 `.data/packets/packet-YYYY-MM-DD.json`。
   - 核对新闻原文、FRED、商品期货与 8 大行业 ETF 口径，拆成 `.data/packets/facts-YYYY-MM-DD.json` 与独立反方先锁稿 `.data/packets/gpt-view-YYYY-MM-DD.json`。
2. **第二棒 · Gemini 4 Neon（盲写 → 合稿）**：
   - 严禁提前读 `gpt-view-*.json`，仅基于 `facts-*.json` 完成研报主稿、前导课教材章、行业涟漪与深读、盘面技析初稿。
   - 锁稿后再开箱 `gpt-view-*.json` 合稿，补齐真实立场交锋、`divergences` 定性、`watchList` 可核验规则与 `bottomLine`，写入 `.data/packets/briefing-YYYY-MM-DD.json`。
3. **第三棒 · Gemini 4 Neon 独立文字主编（`self` 子代理）**：
   - 全新干净上下文润色报刊笔法（去黑话、去翻译腔、去工程腔、`[eN]` 放句末），严禁改动任何数字、日期、公式、ID、锚点与 JSON 结构。
4. **第四棒 · GPT-6.2 Sol 排版质检（`codex`，`medium`/`high`）**：
   - 逐项复核首屏 3 数据位、标题/导语字数、观察卡、KaTeX 公式严格渲染、`primerSectionId` 锚点、`bottomLine` 与 `industryRipples`/`industryDeepNotes` 行业白名单。

## 发布与验证
1. 在目标环境运行：
   ```bash
   node scripts/publish-briefing.mjs .data/packets/briefing-YYYY-MM-DD.json
   ```
   （若在本地 PC-NEO 发布到线上，先 `scp` 稿件至悉尼 `/home/ubuntu/daily-desk/.data/packets/`，再 SSH 在悉尼执行发布脚本。）
2. 确认输出 `PUBLISHED_OK HTTP=201`（或 `200`）并关注任何长度或 `CAUSE_RESULT_WARNING` 告警。
3. 回读 `/api/briefings?mode=summary` 与 `/api/industries`，确认新期研报已上线且 `industryDeepNotes` / `industryRipples` 已自动同步入库。
