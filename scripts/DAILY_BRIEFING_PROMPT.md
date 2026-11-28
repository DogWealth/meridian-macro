# 宏观投资日课 · 每日 09:00 双 AI 定时出刊标准流程（SOP v2）

你正在执行「宏观投资日课 · DailyDesk」的每日 09:00（北京时间）定时出刊任务。
本次出刊同时覆盖 3 个核心板块，围绕**同一个可用证据检验的宏观问题**展开：
1. **《今日研报》**：面向已有通胀/利率/K线基础的读者，中美宏观 + 美股/A股/港股兼顾，严格区分已核验事实、待核验口径与模型分歧。
2. **《研报前导课（教材章节体）》**（`primerChapter`）：**不再写孤立名词卡**，而是写成一篇**配套今日研报的经济学课本章节**（900–1,300 字，3 小节连贯推导 + 1 个经算术核验的课堂算例或情景对照表 + 1 个可选进阶专栏 + 2 道直通同期研报的问题）。支持**复用常设理论章主干 + 更新本期真实案例**（`reuseMode: "updated_case"`）。
3. **《盘面技析与双 AI 深度复盘特写》**（`technicalAnalysis` + `technicalSpotlight`）：严格基于真实 OHLCV 与确定性规则引擎提取的 1 个当日最具教学价值的多周期事件，所有点位锁死自冻结数据，绝不编造；发布后自动往「收件箱」推一条无剧透盲测邀请。

请严格按以下 6 步执行，绝不得编造任何新闻、链接、统计口径或行情点位：

---

## 第 1 步：采集并冻结今日真实证据包与 4 大股市真实日线
在项目目录 `/home/ubuntu/daily-desk` 运行：
```bash
node scripts/collect-evidence.mjs
```
脚本会将新闻证据与 4 大指数（`^GSPC`, `^NDX`, `000001.SS`, `^HSI`）最近 45 日真实 OHLCV + 技术指标写入 `.data/packets/packet-YYYY-MM-DD.json`。
从中精选 **4~6 条**最具代表性的真实中美宏观/金融/市场证据（重编号为 `e1`..`e6`）。周末/假日则结合本周数据与上期验证点做「周末复盘与验证特刊」。

## 第 1.5 步：事实口径硬闸门（出刊前强制自检）
把每条待引用的关键事实归类为 `kind`：`actual`（官方实际值）/ `consensus`（一致预期）/ `market_move`（盘面报道）/ `policy_signal`（政策动向）/ `media_observation`（媒体观察）。
- **铁律**：只有原始摘录（`excerpt`）明确支持的数字，才能标为 `verificationStatus: "verified"` 并写入首屏大数字（`metricSpec`）。
- 若标题与摘录出现口径冲突（例如标题写“加速至 X%”，摘录只写“市场预期为 X%”），**必须**标为 `verificationStatus: "needs_verification"`，**移出首屏实际值大数字**，并在 `editorialOpenQuestion` 与正文中明确写出“待核官方实际值”，绝不允许把一致预期误写成官方实际值。

## 第 2 步：独立完成 Gemini 研报初稿 + 教材章节初稿 + 盘面技析初稿
在调用 GPT 之前，独立完成：
- **研报初稿**：`transmissionChain`（2~3 条路径，每条可挂 `primerSectionId` 锚点回链前导课）、Gemini 独立观点（`views[0]`，正文内用 `[e1]` 句级标注，美股/A股/港股/利率汇率分列可验证条件）。
- **前导课教材章初稿（`primerChapter`）**：
  - 先检查 `.data/briefings.json` 已有章节的 `chapterKey`：若本期核心经济学原理已有经审校的常设理论章，优先复用理论主干、更新本期谜题与案例并标 `reuseMode: "updated_case"`；若为新主题，新编章节标 `reuseMode: "original"`。
  - 标准结构：`title` + `subtitle` + `puzzleLead`（真实新闻反常现象谜题）+ `learningGoals`（2~3 条）+ **3 个连贯小节 `sections`**（稳定 `id` 如 `sec-expectations` / `sec-valuation` / `sec-diagnosis`，连贯正文 + 至少 1 个 `formulaBlock` + 1 个标注“课堂假设算例”的 `workedExample` 或 `comparisonTable`）+ `caseStudy`（回扣本期冻结包，附 `missingEvidenceNote` 说明缺口）+ 1 个选读 `advancedBox` + **2 道 `readingQuestions`**（`targetAnchor` 指向 `"debate"` 或 `"watch"`）+ **3~6 个 `terms`**（供页边/行内术语注与跨期术语索引使用）。
  - 严禁把汇率/利差类比写成“稳赚 X%”，必须交代假设前提与反例边界。
- **盘面技析初稿**：原样拷贝 `packet` 中的真实 `candles` 与 `indicators`，撰写四大流派与 `technicalSpotlight` 初稿。

## 第 3 步：调用 GPT-6.2 Sol (Max) 进行背靠背独立审阅（锁稿阶段）
先调用 `orchestrator_capabilities` 确认 `codex` 可用，再调用 `delegate_task`（`role: "research"`，`target: { providerInstanceId: "codex", driverKind: "codex", model: "gpt-6.2-sol", options: { reasoningEffort: "max" } }`）：
- **只把冻结证据包（e1..e6）和 4 指数真实指标摘要发给 GPT**，绝对不要把你的研报结论发给它。
- 要求 GPT 以「定价审阅与反方质疑」角色独立返回：主假设、最强反证、缺失同窗证据、事实口径勘误、跨市场验证条件与证伪信号（标准 JSON）。
- 若 GPT 临时超时/失败，允许研报降级为 `status: "single_model"` 按时出刊。

## 第 3.5 步：GPT 教材章节严谨性快审（锁稿后执行）
在双方研报观点锁定后，将 `primerChapter` 草稿 + 冻结证据包（e1..e6）发给 `GPT-6.2 Sol (Max)` 做一次限定范围的短勘误审校（控制耗时，确保不拖延 09:00 准点出刊），专查 4 项：
1. **公式与算术核验**：逐项复算 `workedExample` 每个数字与百分比；
2. **因果方向与边界条件**：是否漏掉关键前提或把相关性写成单向必然因果；
3. **最强反例**：类比是否误导（例如忽略汇率/波动/衰退情形）；
4. **证据口径一致性**：案例回扣是否越过冻结包摘录范围。
- 审校通过并吸收勘误后，写入 `primerChapter.review = { status: "verified", reviewerLabel: "GPT-6.2 Sol (Max)", reviewedAt, checkedItems, errataNote }`。
- **09:00 兜底纪律**：若临近 09:00 教材审校尚未返回或超时，**研报必须准时先发布**，此时将 `primerChapter.review.status` 设为 `"pending_review"` 并在 `errataNote` 注明“等待 GPT 严谨性审校完成后补发勘误”；审校完成后递增 `revision` 重新执行 `publish-briefing.mjs` 幂等补发即可。

## 第 4 步：合成完整 DailyBriefing JSON
对照 Gemini 与 GPT 独立稿及审校勘误，合成完整 JSON 写入 `.data/packets/briefing-YYYY-MM-DD.json`：
- 确认所有事实勘误已同步传导到 `headline`、`subtitle`、`verifiedFacts`、`transmissionChain`、`primerChapter`、`drill` 与 `watchList`；
- `divergences` 每条必须包含明确的 `keyAssumption`、`verdict`（`lean_gemini | lean_gpt | insufficient_evidence | awaiting_window_data`）、`verdictLabel`、`verdictSummary` 以及指向前导课对应小节的 `primerSectionId` + 一句 `primerHint`（新期不再写冗余的独立 `concept` 卡片）；
- `watchList` 保留 2~3 条完整可执行规则（`indicator / triggerCondition / implication / dueDate / dataSource / status`）；
- 所有正文引用的 `[e1]..[e6]` 与 `primerSectionId` 必须严格对应存在的 ID。

## 第 5 步：校验并发布到网站
运行：
```bash
node scripts/publish-briefing.mjs .data/packets/briefing-YYYY-MM-DD.json
```
脚本会自动校验必填字段、句级 `[eN]` 引用与 `primerSectionId` 锚点。确认输出 `PUBLISHED_OK HTTP=201`（或 `200`）后，回读核对期号、修订号与教材审校状态，用简明中文汇报本期标题、配套教材章题目/审校状态、4 指数盘面结论与发布状态。
