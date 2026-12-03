---
name: meridian-industry-article
description: >-
  Author, polish, publish, or delete a Meridian long-form Industry Feature Article
  strictly anchored to a recent published briefing (Mon/Thu 12:30 BJT column). Use
  this skill whenever the user asks to write, revise, publish, or remove an industry
  deep-dive feature article for the Living Industry Atlas.
---

# 经纬日课 · 研报联动行业深度特写专栏技能

完整规则与校验细则见规范原件：[INDUSTRY_ARTICLE_PROMPT.md](../../../scripts/INDUSTRY_ARTICLE_PROMPT.md)。每周一、周四 12:30 BJT 定期出刊，也可按用户要求针对指定近期研报手动加更或修正。

## 不可突破的两条铁律
1. **强制绑定最新 5 期真实研报（严禁自编脱离研报的科普）**：
   - 必须从最新 5 期已发布研报里挑 1 条**真实出现的行业异动或核心主线**；
   - `bridgeToBriefing.briefingId`、`bridgeToBriefing.editionDate` 和 `bridgeToBriefing.note` **全部必填**，且服务端 `POST /api/industries` 会硬校验该 ID 与日期命中真实已存研报。
2. **强制四步因果主轴（1,400–2,000 中文字）**：
   - **第 1 节（生活现场切入 + 行业入门介绍）**：用 `everydayHook` 讲普通人真实体感，再把行业上下游分工、商业模式与核心盈利变量讲透。
   - **第 2 节（本期研报里，行业发生了什么现实变化）**：精准引用绑定研报与冻结包里的实体数据、宏观指标或供需/政策事件，追根溯源讲清原因。
   - **第 3 节（企业账本传导 → 研报里的股市数据变化）**：解释现实变化如何影响订单、售价、成本与利润，再对接当期研报中对应板块 ETF/指数的涨跌与行业分化；必含 ≥1 个严格 KaTeX `formulaBlock` 和 1 个三列 `comparisonTable`（`现实变化` / `企业账本传导` / `研报里的股市数据`）。
   - **第 4 节（生活里的观察信号 + 回到当期研报复盘）**：配 `howToWatchInLife`（信号、含义、查询渠道）、`relatedIndustryIds` 与 4–6 个逐字命中正文的 `terms` 术语卡。

## 执行步骤
1. **读近期研报并查重**：
   - 读取 `/api/briefings?mode=summary`（本地无服务时读 `https://meridianmacro.org/api/briefings?mode=summary`）与拟绑定研报详情 `/api/briefings/<encodedId>`。
   - 读取 `/api/industries` 的 `allArticles` 与 `.data/packets/industry-article-*.json` 严格查重；定时任务若当日已有 `source: "scheduled"` 文章则核对后直接结束。
2. **GPT-6.2 Sol（`codex`，`high`）查证并起稿**：
   - 对照对应研报的 `.data/packets/packet-YYYY-MM-DD.json` 与一手原文，生成符合 `IndustryFeatureArticle` 的无 BOM UTF-8 JSON 至 `.data/packets/industry-article-YYYY-MM-DD.json`；Node 验证 JSON、KaTeX 严格渲染与术语逐字命中。
3. **Gemini 4 Neon 独立文字编辑润色（`self` 子代理）**：
   - 仅把稿件 JSON 交给独立 `self` 子代理打磨温暖克制的中文杂志笔法，原样保留全部数字、日期、ETF 代码、LaTeX 公式、ID、链接与术语逐字命中，润色后重新跑 Node 校验。
4. **发布 / 删除与回读验证**：
   - 发布（若在本地 PC-NEO 无 `.env.local`，先 `scp` 到悉尼 `/home/ubuntu/daily-desk/.data/packets/`，再 SSH 到悉尼执行）：
     ```bash
     node scripts/publish-industry-article.mjs .data/packets/industry-article-YYYY-MM-DD.json
     ```
     确认输出 `PUBLISHED_INDUSTRY_ARTICLE_OK HTTP=201`（或 `200`）。
   - 删除错发/过期长文：
     ```bash
     node scripts/publish-industry-article.mjs --delete <articleId>
     ```
   - 回读 `GET /api/industries`（线上 `https://meridianmacro.org/api/industries`）确认文章 ID、标题与 `bridgeToBriefing` 正确上线。
