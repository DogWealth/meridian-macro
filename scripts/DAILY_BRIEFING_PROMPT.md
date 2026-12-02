# 经纬日课（Meridian）· 每日 09:00 双 AI 定时出刊标准流程 · SOP v6 · 四段接力（实物产业驱动金融 + 活体行业图谱沉淀版）

你正在执行「经纬日课 · Meridian」的每日 09:00（北京时间）定时出刊任务。
本次出刊围绕**同一个可用证据检验的宏观问题**，同时交付 3 个核心板块：
1. **《今日研报》**：兼顾中美宏观与美股、A 股、港股。用已核验的硬数据给出明确的当期判断、唯一量化翻盘线和 1 个可复用的判断招式。
2. **《体系课前导章（教材章节体）》**（`primerChapter`）：一篇配套今日研报的经济学课本章节（900–1,300 字，3 小节连贯推导 + 经算术核验的课堂算例或对照表 + 可选进阶专栏 + 2 道直通同期研报的问题），从今日研报的核心矛盾出发，按第 2.1 节决定复用常设精编章或新编本期专属导读。
3. **《盘面技析与双 AI 深度复盘特写》**（`technicalAnalysis` + `technicalSpotlight`）：基于真实 OHLCV 与确定性规则引擎提取当日 1 个最具教学价值的多周期事件，所有点位锁死自冻结数据；发布后自动往「收件箱」推一条不剧透的盲测邀请。

**由实物看金融 · 跨行业连锁分析**。每天从可核实的供给、需求、成本或产能变化出发，沿行业之间的投入、融资和销售关系追踪传导，再用金融数据检验这条链。每期将值得长期保留的行业机制沉淀到行业图谱。

为兼顾 **双 AI 工作量平衡（50/50）**、**严格背靠背不泄题** 与 **小白易懂的报刊级可读性**，请严格按以下 **四段接力流程** 执行，绝不得编造任何新闻、链接、统计口径或行情点位：

### 因果严禁倒置铁律（因在前、果在后）

**第一棒冻结事实、第二棒盲写和合稿都必须遵守。股价、ETF 和指数涨跌幅只作市场定价结果（果），严禁充当实物或宏观原因（因）。** 先交代真实世界里发生了什么，再解释市场如何分化。韩国芯片出口增长、伊朗战事推高能源成本与通胀预期、美国职位空缺、中国出口管制、商品供需变化、实际利率和信用利差变化，都可成为待核实的因。严禁用「SOXX 涨 5%、XRT 跌 0.77%」循环解释股市。

- **`verifiedFacts` 固定 5–6 条，至少 4 条为已核验的因。** 优先选取有 `fullTextExcerpt` 支撑的官方、CNBC、中新网报道，以及 `role: "physical_or_macro_cause"` 的硬数据。入选范围包括官方经济数据、产业出货或订单、政策、实物商品供需及价格冲击、利率和利差环境。期货价格只证明报价变化，供需解释须有对应证据。
- **`verifiedFacts` 最多 1 条果，且标记 `kind: "market_move"`。** 用这一条汇总当日美股、板块、沪港或汇率的关键分化。`role: "market_result"` 的候选数据可支持这条对照及正文中的传导检验，严禁把各只 ETF 的涨跌拆成多张事实卡。
- **首屏 `dataStrip` 至少 2 个因，最多 1 个果。** 首屏从 `verifiedFacts` 优先取紧凑的量化指标。将至少两条已核验的实物或宏观数据排在事实列表最前，并填写可直接展示的 `metricSpec.value`，例如 `+265%`、`$86.41`、`773.9 万` 或 `2.78%`。在 `metricSpec.label` 写明对应的芯片出口、WTI、职位空缺或实际利率，数值按当日证据核对。
- **`bottomLine.verdictHeadline` 与 `bottomLine.hardDataProof` 先因后果。** 判词先点出实体或宏观变化，再交代市场给出的分化定价。证据短句先列真实变化和硬数字，再列对应的市场对照，每条附 `[eN]`。证据只支持可能的传导机制时，保留推断语气。
- **三层追根溯源（不停在中层数字）。** 不能只停在「芯片出口暴增 265%」或「职位空缺 773.9 万」这类中层统计数字，必须顺着正文证据再深挖一层，讲清**① 源头动因**（为什么出口暴增？为什么招工难或能源飙涨？例如 AI 数据中心抢货/存储涨价、移民或人口供给变化、战事与供给扰动）→ **② 对上下游实体产业的真实影响**（谁订单爆满、谁成本被挤压、谁融资变贵）→ **③ 最终如何在股市、债市和商品价格上定价**。若原文未直接披露更深源头，须诚实标注“原文证实到哪一层、背后结构机制是什么”，绝不凭空编造未披露细节。

---

## 第一棒：GPT-6.2 Sol (`high`) —— 到期回访核验、数据采集、口径硬闸门与反方独立先锁稿

先调用 `orchestrator_capabilities` 确认 `codex` 可用，再调用 `delegate_task`（`role: "research"`，`target: { providerInstanceId: "codex", driverKind: "codex", model: "gpt-6.2-sol", options: { reasoningEffort: "high" } }`），把到期核验、取数、清洗、事实审计与反方独立审阅交给 GPT 完成：

要求 GPT 在 `/home/ubuntu/daily-desk` 严格执行以下 4 件事（先核验往期到期项，再把今日产物**拆成两个独立文件**确保第二棒 Gemini 可完全背靠背先盲写）：
0. **顺手核验往期到期「观察与验证清单」**：运行 `node scripts/verify-track-records.mjs --collect`。
   - 脚本会自动完成所有已到期 FRED 条目的确定性核验，并扫描剩余到期 `pending` 项；若输出 `DUE_FOR_AGENT=0` 则直接跳过进入第 1 步。
   - 若 `DUE_FOR_AGENT>0`，按 `scripts/DAILY_VERIFY_PROMPT.md` 严格依据冻结包 `.data/packets/due-verifications-YYYY-MM-DD.json` 中的真实行情/FRED 数据与官方公告原文给出零编造裁决，写入 `.data/packets/verdicts-YYYY-MM-DD.json` 并运行 `node scripts/verify-track-records.mjs --apply .data/packets/verdicts-YYYY-MM-DD.json`（接口会自动双向同步「回访」账本、往期研报「观察与验证清单」徽标与收件箱通知）。
1. **采集与冻结原始包**。运行 `node scripts/collect-evidence.mjs`，生成 `.data/packets/packet-YYYY-MM-DD.json`。读取其中的新闻证据、四大指数近 45 日 OHLCV 与指标、`macroHardData` 和 `hardDataEvidenceCandidates`。周末与假日用最近已收盘的交易日和最新公布的宏观观察值，标出具体日期，并结合上期验证点做「周末复盘与验证特刊」。
2. **硬数据准入门槛（消灭“满屏待核”）**。逐项检查原始包中的 `macroHardData.fred`、`macroHardData.crossMarket`、`macroHardData.instantDiagnostics` 和 `evidence[].fullTextExcerpt`。
   - 同时必查 `macroHardData.commodities` 中的 WTI、布伦特原油、美国天然气和 COMEX 铜，以及 `macroHardData.sectorPulse` 涵盖的八大行业 ETF，结合 `macroHardData.industryMovers`、FRED 和新闻原文核对 1 日、5 日涨跌。比较板块时核对起止日期和覆盖范围，区分期货报价、ETF 表现与实际产量、库存或订单。
   - 优先锁定有硬证据的实物变化，例如能源价格、电网并网或铜材瓶颈、芯片与云厂资本开支、银行信贷变化、消费企业的成本转嫁。为每条入选线索找出实物或经营数据、受影响行业和可核对的金融表现。板块与指数的涨跌用于检验传导，单凭同涨同跌不能认定因果。
   - 按因果铁律精选 **4–6 条**支撑事实与市场对照的证据，重编号为 `e1`..`e6`。先锁定有原文支撑的实体新闻、官方发布和 `role: "physical_or_macro_cause"` 的硬数据，再用等权广度、行业相对回报或汇率核对定价结果。逐个核对观察日期、比较区间、单位和原始链接。利率或回报的差用百分点或基点，涨跌幅用百分比。
   - 若关键字段为空或文章抓取失败，当场重查 FRED 官方序列、Yahoo Finance 对应行情或发布机构的原文，并把查实的数字与链接写入冻结包。每条报价、FRED 观察值和官方发布值都标实际日期，官方数字另注明统计期和口径。相对回报只比较起止日期一致的交易窗口。确有数据断档时，用同期已核验的证据收窄问题，把结论落在有数字支撑的范围内。
   - 将每条待引用事实归类为 `kind`（`actual` 官方实际值 / `consensus` 一致预期 / `market_move` 盘面报道 / `policy_signal` 政策动向 / `media_observation` 媒体观察）。只有冻结行情、FRED 记录、官方原文或符合该口径的摘录明确支持的数字，才标为 `verificationStatus: "verified"` 并用于 `metricSpec`。若标题与摘录冲突，按原文确认口径。仍待核的数字一律移出实际值大数字。
   - **淘汰弱消息铁律**。既无官方原文数字、又无法用当日行情或 FRED 交叉核实的聚合转述和标题党观点，一律淘汰出 `verifiedFacts`，最多在次要 `flashes` 一笔带过。例如，聚合摘要转述公募唱多，或标题宣称芯片大涨却给不出样本与涨幅。每期 `verifiedFacts` 中 `verificationStatus: "needs_verification"` 最多 **1 条**，目标为 **0 条**。
   - 将 `editionDate`、`e1..e6`、`verifiedFacts`、入选硬数据与原文摘录、成对数据的原始链接、`technicalSummary` 和四大指数原始 `candles` 与 `indicators` 写入 **`.data/packets/facts-YYYY-MM-DD.json`**。保留数值、日期和口径，观点另行锁稿。
   - 在同一事实包中保留写作所需的商品期货、行业 ETF 和实物数据，注明标的、单位、收盘或观察日期、比较窗口、原始链接及 `e1..e6` 中对应的证据编号，供 Gemini 盲写行业连锁和行业深读。
3. **背靠背独立先锁稿**。GPT 仅基于冻结事实包，先写清独立主假设、事实口径勘误、盘面反方观察和跨市场验证条件。给出一个由当日硬数据支撑的最强反证及唯一量化翻盘条件，注明指标、阈值和观察窗口，写入 **`.data/packets/gpt-view-YYYY-MM-DD.json`**。

- **配额 / 超时兜底**。若 `codex` 临时不可用、超时或配额不足，主控（Gemini）立即自行运行 `node scripts/collect-evidence.mjs`，按同一准入门槛完成事实冻结，以 `status: "single_model"` 出刊，并交付有反证和翻盘线的 `bottomLine`。

---

## 第二棒：Gemini 4 Neon —— 独立主笔拆解、教材编撰与双 AI 合稿

### 2.1 严格盲写（严禁提前读取 `gpt-view-YYYY-MM-DD.json`）
只读取 `.data/packets/facts-YYYY-MM-DD.json`，独立完成：
- **研报主稿**。先从冻结事实写清实体或宏观变化与传导机制，再用市场分化检验，给出明确的基准判断（Base Case）。写入 Gemini 独立观点 `views[0]`，逐句标注 `[eN]` 并分列跨市场验证条件。撰写 `transmissionChain` 的 2–3 条传导路径，每条填 `primerSectionId` 与 `primerHint`，按第 2.2 节逐条对齐。
- **行业连锁与行业深读**。依据冻结事实独立撰写 `industryRipples` 和 `industryDeepNotes`，按第 2.4 节将它们写入本期 JSON 顶层。
- **前导课教材章（`primerChapter`）**：
  - **选题铁律（严禁张冠李戴）**：先对照 `.data/curriculum-chapters.json` 与下列常设精编章。只有当今日研报的核心矛盾**直接围绕**某篇常设章的机制展开（如 CPI 如何影响 TIPS 实际利率、央行降准如何传导至社融），才沿用精确 `chapterKey` 并设 `reuseMode: "updated_case"`；复用时挂载本期真实案例，保留内置章的迁移题、隔周复答题、反例与金融史对照。
    - `inflation-slowdown-real-rates`（`M2.1` · 通胀与实际利率：CPI 同比放缓、基数效应、费雪恒等式与 TIPS 实际利率 `DFII10`）
    - `reserves-credit-creation`（`M3.1` · 央行准备金与信用创造：降准/QE、商业银行扩表、社融/M1-M2 剪刀差与资产负债表衰退）
    - `fiscal-deficits-term-premium`（`M4.1` · 财政赤字与利率定价：国债净供给与期限溢价、卡莱茨基利润恒等式与挤出效应）
    - `bop-fx-carry-transmission`（`M5.1` · 国际收支与汇率传导：经常账户+资本金融账户恒等式、利差与出口商结汇意愿、跨境套息平仓）
    - `valuation-discount-vs-cashflow`（`M6.1` · 资产估值与周期错配：贴现率与现金流久期、股债相关性切换与风格轮动）
  - 若今日核心矛盾不在常设章覆盖范围内（例如“股市大涨 vs 消费偏冷”或“关税冲击 vs 供应链转嫁”），**必须量身定制本期专属导读**，启用独立 `chapterKey` 并设 `reuseMode: "original"`：从今日研报最反常的事实切入，拆出 2~3 个能讲透本期矛盾的经济学机制，并逐一扣回本期证据与待验证条件。
  - 每章须含 `title`、`subtitle`、`puzzleLead`、`learningGoals`（2~3 条）、`prerequisiteBlocks`（2~3 张让初学者在 60 秒内看懂的基础卡片，每张填 `title`、`plainExplanation`、`lifeExample`）、**3 个连贯小节 `sections`**、`caseStudy`、`advancedBox`、**2 道 `readingQuestions`**（`targetAnchor` 指向 `"debate"` 或 `"watch"`）与 **3~6 个 `terms`**。
  - 每个小节须配有 `plainAnalogy`（`{ title, story, bridgeToFormal }`，先用生活场景引出机制，再点明它如何对应正式概念）和一句话 `keyTakeaway`。全章至少包含 1 个 `formulaBlock`，并配套 1 个标明“课堂假设算例”的 `workedExample` 或 1 个 `comparisonTable`。
  - `formulaBlock.formula` 和 `formulaBlock.variableNotes[].symbol` 均使用可由 KaTeX 渲染的标准 LaTeX 数学语法，如 `r_{\mathrm{real}} \approx i_{\mathrm{nom}} - \pi_{\mathrm{be}}`、`\frac{...}{...}` 与 `r_{\mathrm{real}}`，用 `\text{...}` 包裹中文标签。写入 JSON 时须转义命令中的反斜杠。
- **盘面技析初稿**：原样拷贝 `facts` 中的真实 `candles` 与 `indicators`，撰写四大流派与 `technicalSpotlight` 初稿。

### 2.2 开箱合稿 + 教材算术快审
在 Gemini 独立稿锁定后，再读取 `.data/packets/gpt-view-YYYY-MM-DD.json`：
- 合并双方观点，同步全部事实口径勘误至 `headline`、`subtitle`、`verifiedFacts`、`transmissionChain`、`primerChapter`、`drill`、`watchList` 与 `bottomLine`。合稿时按因果铁律复核事实条数、首屏数据和结论卡的顺序。
- 将事实口径勘误同步到 `industryRipples` 和 `industryDeepNotes`，逐条复核实物信号、影响方向、价格窗口与证据编号。
- **真立场交锋**。禁止用“可能 A 也可能 B”“谨慎观望、再看看”代替判断，也禁止双方用同一套话复读。Gemini 亮出有硬数字支撑的基准判断。GPT 用当期硬数据攻击这个判断最脆弱的一环，给出最强反证和唯一量化翻盘条件。若已锁定的 GPT 独立稿尚未击中这一前提，双方锁稿后再把该基准判断交给 GPT，请它补写这两项。合稿时让 `bottomLine.flipCondition` 对准这条翻盘线。
- `divergences` 每条须含 `keyAssumption`、`verdict`（`lean_gemini | lean_gpt | insufficient_evidence | awaiting_window_data`）、`verdictLabel` 与 `verdictSummary`。双模型刊至少 **1 条**核心分歧必须定性，有两条核心分歧可由当期数据判定时两条都定性。填 `lean_gemini` 或 `lean_gpt`，在 `verdictSummary` 中写明支撑裁决的 FRED、等权广度或官方原文数字及 `[eN]` 引用。`insufficient_evidence` 和 `awaiting_window_data` 仅用于确实缺乏同窗证据的次要分歧。
- **「导读 ↔ 研报」一对一破案对齐**：`transmissionChain` 和 `divergences` 的每一条都必须填 `primerSectionId`，指向本期 `primerChapter.sections[].id` 中实际存在、能解释该条机制的小节；并各写 1~2 句 `primerHint`，用对应小节的原理，把眼前的传导步骤或双 AI 分歧翻译成初学者一眼能懂的话，点明为什么同一个信号会出现两种解读，或靠什么观察就能见分晓。合稿时逐条核对锚点与提示，确保读者顺着提示总能在对应小节找到原理解答。
- `watchList` 保留 2~3 条可核验规则（写清触发前提、官方指标与 `dataSource` 如 FRED `CPIAUCNS` + `DFII10` 或国家统计局月度公报、精确 `dueDate` 与改判规则），发布后将自动锁定进入「回访」账本；
- 如时间充裕，可调用 `GPT-6.2 Sol (high)` 对 `primerChapter` 做一次 30 秒限定快审（专查算例算术、因果边界、最强反例与口径一致性）并写入 `primerChapter.review`；临近 09:00 则设为 `"pending_review"` 先准点发布。

### 2.3 必填顶层 `bottomLine` 定性结论卡

每期 JSON 都必须包含 `bottomLine`。用 20–42 字给出当期判词，以不超过 18 字的标签写明倾向。用 2–3 条已核实的硬数字当场作证，每条带 `[eN]`。翻盘条件只用一个可核验的量化信号，写清指标、阈值和观察窗口。每期只教 **1 个**招式，标题 8–18 字，两句讲清判断规则和适用边界，说明下次具体先查哪两个数、如何在 10 秒内定性。按下列结构填写本期内容。

```json
{
  "bottomLine": {
    "verdictHeadline": "先点出实体或宏观变化，再说明市场如何分化定价",
    "baseCaseLabel": "利率回落推升科技股",
    "hardDataProof": [
      "先写当期实体或宏观变化、硬数字及其日期[e1]",
      "再写有证据支持的传导及市场定价对照[e2][e3]"
    ],
    "flipCondition": "写清唯一会推翻基准判断的指标、数值阈值和观察窗口",
    "reusablePlaybook": {
      "title": "用等权与实际利率看涨势",
      "rule": "用两句大白话讲清两个信号怎样合读，以及这条规则在什么情况下有效。",
      "howToUseNextTime": "列出下次先查的两个数字，以及哪组读数支持哪种阶段判断。"
    }
  }
}
```

### 2.4 必填顶层 `industryRipples` 与 `industryDeepNotes`

以下八个标识适用于 `triggerIndustryId`、`affectedIndustryIds[]` 和 `industryId`。

`"energy-power" | "semiconductors-ai" | "internet-software-cloud" | "banking-financials" | "property-infra-commodities" | "consumer-retail" | "manufacturing-auto-export" | "healthcare-utilities"`

- **`industryRipples`** 填 2–3 条具体跨行业链。每条有唯一 `id`，`triggerLabel` 至多 18 字。写清什么实物或经营环节发生变化、经由哪个成本或产能约束传到其他行业、哪些影响已经显现、哪些仍待验证。`financialReadout` 引用同期已核实的市场或财务数据并附 `[eN]`，`evidenceIds` 列出支撑该条的本期证据编号。
- **`industryDeepNotes`** 填 2–3 条精炼行业深读。每条从当天的实物或板块数据信号出发，`headline` 目标 12–24 字，审校允许 10–26 字。`deepMechanism` 用 2–3 句解释一项更深的物理约束或商业规律，避免重复行业入门。`crossIndustryImpact` 说明对另外 1–2 个行业的传导，`dataSnapshot` 保留日期、值与单位，`evidenceIds` 指向本期已核实证据。发布时由 `/api/briefings` 自动追加至 `/api/industries` 的行业图谱，让八个行业页随每日证据持续积累。

下方每个数组仅示意一条的结构，正文数量按上述要求填写，示例文字与占位数值须换成本期事实。

```json
{
  "industryRipples": [
    {
      "id": "ripple-1",
      "triggerIndustryId": "semiconductors-ai",
      "triggerLabel": "AI 算力芯片资本开支加速",
      "physicalMechanism": "机柜功率密度提高，数据中心需要更多发电容量、更快并网和更粗的供电铜缆。",
      "affectedIndustryIds": ["energy-power", "property-infra-commodities", "internet-software-cloud"],
      "affectedSummary": "电力和铜材需求获得支撑，云厂先承担新增设备和配电开支。",
      "financialReadout": "同窗收盘里，SOXX 与 XLU 涨幅高于 IGV[e1][e2]。",
      "evidenceIds": ["e1", "e2"]
    }
  ],
  "industryDeepNotes": [
    {
      "industryId": "energy-power",
      "headline": "数据中心抢电如何影响供电定价",
      "physicalSignal": "电网运营方公布的数据中心新增接入负荷及预计投运日期。",
      "deepMechanism": "新增负荷集中在少数节点，供电商要先投入输电线路和变压器。大型客户的长期供电协议可以约定由客户承担部分扩容成本。",
      "crossIndustryImpact": "云厂需要在机房选址时计入并网成本，铜缆和变压器制造商会看到分批下单。",
      "dataSnapshot": "并网申请新增 X 吉瓦，预计 YYYY-MM-DD 投运",
      "evidenceIds": ["e3"]
    }
  ]
}
```

将初版完整 JSON 写入 `.data/packets/briefing-YYYY-MM-DD.json`。

---

## 第三棒：专职文字主编 SubAgent（Gemini 4 Neon 干净上下文）—— 报刊级润色 + 小白友好打磨

在发布前，**专门拉起一个全新干净上下文的 `Gemini 4 Neon` SubAgent**（使用原生 `invoke_subagent` `TypeName: "self"`，`Role: "Editorial Copy Editor"`），只让它读取并润色 `.data/packets/briefing-YYYY-MM-DD.json`（不把前面冗长的抓取日志塞进它的上下文）：

### 润色硬标准（报刊质感 × 正常人一眼读懂）
1. **大标题（`headline`）严禁卖方黑话拼盘**：
   - 标题控制在 **15–26 字**，像真人主编跟朋友聊市场一样，只抓**一个最核心的反差或真问题**，正常人 1 秒读懂；
   - **黑名单禁用词**（绝不出现在大标题与分歧小标题里）：`信用活化`、`资金活化`、`活期化`、`双速分化`、`结构修复`、`共振反弹`、`风险溢价阶段性回落`、`箱体跌深回补`、`定价属性`、`股市急弹`；
   - **正反样例对照**：
     - ✗ 烂标题：`中美双速分化下的股市急弹：AI 制造先行、消费滞后与信用活化检验`（生造黑话堆砌，小白完全看不懂）
     - ✓ 好标题：`中美股市一起涨，老百姓怎么还在捂钱包？` 或 `A 股涨了 3.73%，经济真回暖了吗？`
2. **导语（`subtitle`）精炼抓重点，禁写成新闻联播串烧**：
   - 控制在 **2–3 句短话（90–140 字）**，只讲清“最反常的事实对比 + 本期要回答的核心问题”，不要把 6 条证据硬塞成一大段；
   - **严禁在导语里写“双 AI 背靠背拆解”“本期研报带你…”这类自我介绍废话**。
3. **说人话，严禁机械插括号**：
   - **绝对禁止**先丢一个晦涩行话再在句子中间硬插括号解释（如不要反复写 `风险溢价（买股票多要的风险补偿）`、`信用活化`）；
   - 正确做法是：**直接用自然中文把意思讲透**（例如把“风险溢价回落”直接写成“市场没那么恐慌了，愿意给股票更高的估值”；把“信用活化”直接写成“企业和居民愿不愿意把钱从定期拿出来花和投资”），专业术语只在正文合适处顺口带出一次，绝不全文复读括号解释！
4. **彻底去“电报体名词堆砌”与“英文直译腔”（重点整顿双 AI 辩论栏与证据小结）**：
   - 写每一方观点（`geminiPosition` / `gptPosition` / `headlineThesis` / `verdictSummary`）时，必须像**两位清醒的真人研究员面对面把道理讲透**——用正常的主谓宾短句说清“谁做了什么、为什么不等于什么”，绝不为了省字数把一句话压成密不透风的抽象名词块；
   - **严禁出现的翻译腔与黑话**：`完全可由……来解释`、`定价为……`、`观察期错位`、`供给端扩张而非终端需求扩散`、`交叉证伪`、`量价成色`、`结构性修复先手`、`微幅收复`、`再叠加上`、`的……的……`（连续嵌套“的”字）；
   - **正反改写范例（第三棒润色直接对标）**：
     - ✗ 拗口电报体：`四个指数同涨，完全可由市场恐慌情绪缓和或前轮跌幅回补来解释[e6]，远不足以定价为中美终端需求同步回升。美国总产出与假日成本的观察期错位[e1][e2]，中国 AI 场景落地也先体现为供给端扩张而非终端需求扩散[e3][e4]，须靠零售与消费板块相对收益及实际利率在同一时间窗口交叉证伪。`
     - ✓ 通顺人话版：`四个市场一起涨，很可能只是前阵子跌多了、大家没那么恐慌后的短期反弹，远不能说明中美消费真的同时转暖了[e6]。美国 4.3% 的 GDP 是三季度旧账，眼下假日物价却还在涨[e1][e2]；国内 AI 展会热闹，说明企业在忙着造产品，不等于老百姓已经愿意掏钱[e3][e4]。真正靠谱的检验，是看接下来消费股能不能跑赢大盘，同时美债实际利率有没有回落。`
5. **引用标签 `[eN]` 只放句末，不打断句子语流**：
   - 句级引用标记 `[e1]`、`[e2]` 应尽量**统一放在完整句号之前**（或分号之前），严禁在十几个字的半句话正中间硬插方框，避免眼睛读一句断三次。
6. **彻底去工程腔、AI 套话与短句呼吸感**：
   - 严禁出现“降级”“持久化”“上游接口”“热存档”“模型分歧显示”“值得注意的是”“综上所述”“不难发现”“总而言之”等工程腔与八股过渡词；
   - 不夹杂未解释的英文黑话（如 `plumbing` 译作“资金管道”，`regime` 译作“宏观环境”），中英文与数字间保持规范空格；拆开 40 字以上的长定语句，每段只推进一层因果，禁止括号套括号，克制感叹号。
7. **零失真安全红线**：
   - **绝对禁止修改**任何数字、百分比、日期、行情点位、URL、`[e1]..[e6]` 句级引用编号、`primerSectionId`、`id`、`chapterKey`、枚举状态值或 JSON 结构字段！
8. **润色 `bottomLine`**。`verdictHeadline` 保持 20–42 字，`baseCaseLabel` 至多 18 字，`hardDataProof` 保留 2–3 条各带 `[eN]` 的短句，`reusablePlaybook.title` 保持 8–18 字。把判断招式写到读者可以照做，保留原有事实数字、引用、基准立场和唯一翻盘阈值。
9. **润色行业连锁与深读**。检查 `industryRipples[].triggerLabel` 至多 18 字，`industryDeepNotes[].headline` 为 10–26 字。用短句讲清实物变化、行业传导和金融表现，保留数字、日期、引用与行业标识。逐项核对 `triggerIndustryId`、`affectedIndustryIds[]` 和 `industryId` 是否在第 2.4 节允许列表中，发现错误交回主控核对。
- **准点兜底**：若润色 SubAgent 临近 09:00 超时或失败，将第二棒初版 JSON 交给第四棒。

---

## 第四棒：专职排版与卡片视觉质检 SubAgent（GPT-6.2 Sol）

主控在润色后、运行发布脚本前调用 `delegate_task`（`role: "review"`，`target: { providerInstanceId: "codex", driverKind: "codex", model: "gpt-6.2-sol", options: { reasoningEffort: "medium" } }`，复杂期次可用 `"high"`）。交给 SubAgent 的稿件为 `.data/packets/briefing-YYYY-MM-DD.json`。逐项审查卡片比例、排版和换行，只调整展示文案，保留事实含义、数值、日期、`[eN]` 引用、URL 和 JSON 结构。

1. **首屏三个数据位**。从 `verifiedFacts[].metricSpec.value` 核对实际入选的三个数据位，至少两个须为实体或宏观指标。量化值用带必要符号或单位的紧凑数字（最多 10 字符，如 `4.3%`、`+3.73%`、`26,853.86`）。`media_observation`、`policy_signal` 中的定性值写成 4–10 字的短标签，如 `AI 交易信心承压`、`投融资综合改革`。把完整描述和归属留在事实正文，避免以「报道描述」「报道」开头的长句挤占数据位。
2. **标题和导语**。`headline` 严格为 15–26 字，`subtitle` 严格为 90–140 字。检查移动端和桌面端的换行。
3. **观察卡**。`watchList[].indicator` 以不超过 32 字为宜。把详细条件写进 `triggerCondition`，并核对窄屏上标题、复查日期和状态徽标均完整可读。
4. **教材卡**。`primerChapter.sections[].title` 不超过 28 字。检查 `comparisonTable` 每格长度与各列阅读负担，避免单列堆成长段。用 KaTeX 逐条试渲 `formulaBlock.formula` 和 `variableNotes[].symbol`，确认没有渲染错误。
5. **跳转锚点**。逐条确认 `transmissionChain[]` 和 `divergences[]` 的 `primerSectionId` 指向本期 `primerChapter.sections[].id`；将发现的无效锚点交回主控核对。
6. **结论卡 `bottomLine`**。确认字段齐全，`verdictHeadline` 为 20–42 字，`baseCaseLabel` 至多 18 字，`hardDataProof` 为 2–3 条紧凑短句且每条 `[eN]` 均指向已核验数据，`reusablePlaybook.title` 为 8–18 字。检查手机与桌面端的判词、证据和翻盘线完整可读，条件或引用有误则交回主控核对。
7. **行业连锁与深读卡**。检查 `industryRipples` 与 `industryDeepNotes` 各有 2–3 条，`triggerLabel` 至多 18 字、`headline` 为 10–26 字，所有行业标识均在第 2.4 节允许列表中，`evidenceIds` 指向本期有效证据。有本地预览时检查窄屏上的标题换行、行业标签和数据快照是否完整可读，将标识或引用错误交回主控核对。

如有本地预览，抽查手机、平板及 1280、1440、1920px 桌面宽度的首屏、观察卡与目录。把排版微调写回同一稿件并回报检查结果。若临近 09:00 时 `codex` 不可用、超时或额度不足，直接运行下节的 `node scripts/publish-briefing.mjs` 命令，由脚本记录确定性的长度告警并准时出刊。

---

## 发布与回读校验

主控先确认 `bottomLine`、`industryRipples` 和 `industryDeepNotes` 齐全、证据引用有效、判词与唯一翻盘线一致，以及 `verifiedFacts` 符合第一棒准入门槛与因果铁律。运行发布脚本校验必填字段、句级 `[eN]` 引用和 `primerSectionId` 锚点。排版告警和 `CAUSE_RESULT_WARNING` 会在发送前输出，发布继续执行。
```bash
node scripts/publish-briefing.mjs .data/packets/briefing-YYYY-MM-DD.json
```
确认输出 `PUBLISHED_OK HTTP=201`（或 `200`）后（接口会自动同步常设章到 `.data/curriculum-chapters.json`、同步 `watchList` 到 `.data/track-record.json`、并向收件箱推送无剧透盲测邀请），用简明中文汇报本期标题、配套教材章与审校状态、4 指数盘面结论、第三棒润色和第四棒排版质检的完成情况、排版告警与发布结果。
