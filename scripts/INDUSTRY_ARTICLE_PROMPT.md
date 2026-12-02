# 经纬日课 · 行业深度特写长文专栏

每周一、周四 12:30（北京时间）从项目根目录运行本流程，每期发布 1 篇「从生活感受看懂产业」深度长文。定时任务时区设为 `Asia/Shanghai`，Cron 表达式为 `30 12 * * 1,4`。全文约 1,400–2,000 个中文字，面向第一次接触这个产业的读者。

## 1. 读晨报和往期长文

- `GET http://127.0.0.1:3000/api/briefings?mode=summary`，读取 `briefings` 中最新 5 期的标题、已核事实和原始出处。
- `GET http://127.0.0.1:3000/api/industries`，查看 `allArticles` 的标题、导语和小节，并翻查 `.data/packets/industry-article-*.json` 补查早期稿件。对照生活场景、核心问题和产业机制排除重复选题，改标题或换例子也算重复。
- 如果当天已有 `source: "scheduled"` 的文章，回读核对后结束本次任务。如果已有当日待发稿，继续处理该稿并沿用原 ID。

## 2. 选一个读者遇得到的问题

从一个具体场景提出一个问题，承接近期晨报，或补上新手容易忽略的产业环节。例如从菜场肉价讲养猪周期，从电费单讲供电成本，从快递账单讲集装箱运价，从装修报价讲铜价，从车险和车价讲车企降价，从存贷利率讲银行净息差，从医院用药讲创新药，从软件涨价讲云厂商建数据中心的投入。

## 3. GPT-6.2 Sol（`high`）查证并起稿

- 优先查阅当天或最近一期的 `.data/packets/packet-YYYY-MM-DD.json`，需要补证时查统计机构、监管机构、交易所或企业披露原文。关键数字写明出处、统计期、单位和口径，保留原始链接。注明数字如何推导，只使用能核验的数据。
- 按 `src/lib/types.ts` 的 `IndustryFeatureArticle` 生成 UTF-8 JSON，写入 `.data/packets/industry-article-YYYY-MM-DD.json`。`editionDate` 和文件名使用北京时间当天日期，`publishedAt` 使用带时区的 ISO 8601 时间，`source` 填 `"scheduled"`。采用稳定的文章和小节 ID，同一期重试时沿用。
- 用 `everydayHook` 写读者熟悉的场景。用 3–4 个 `sections` 逐步讲清价格或成本如何传导、哪些环节承担变化，以及什么情况下结论会改变。
- 至少使用 1 个 KaTeX `formulaBlock` 和 1 个三列表格 `comparisonTable`。用公式说明变量和适用条件，每个 `variableNotes[].symbol` 都写成可独立渲染的 LaTeX。每个小节可以使用 `lifeAnalogy`，把抽象机制落回生活。
- 在 `howToWatchInLife` 写清能观察的信号、它的含义和可查渠道。在 `bridgeToBriefing` 解释与相关晨报的联系，有对应期次时填写真实 `briefingId` 和 `editionDate`。用合法的 `relatedIndustryIds` 串联相邻行业，首次遇到术语时用白话解释，并收录在 `terms`。

## 4. Gemini 4 Neon 文字编辑润色

委派独立的 Gemini 4 Neon 文字编辑子代理（Copy Editor），只把稿件 JSON 交给它润色。用温暖、具体的中文杂志笔法写标题、导语和段落。去掉黑话与翻译腔，保留可核事实和因果。所有数字、日期、LaTeX、ID、链接和 JSON 字段及结构都原样保留。把润色结果写回原文件，发布前核对这些内容与初稿一致。

## 5. 发布并回读

```powershell
node scripts/publish-industry-article.mjs .data/packets/industry-article-YYYY-MM-DD.json
```

看到 `PUBLISHED_INDUSTRY_ARTICLE_OK HTTP=201` 或 `HTTP=200` 后，用 `GET http://127.0.0.1:3000/api/industries` 核对 `allArticles` 中有这篇文章的 ID 和标题。若发布失败，修正后用同一个 ID 重试。
