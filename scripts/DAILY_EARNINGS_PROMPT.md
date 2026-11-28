# 经纬日课（Meridian）· 每日 18:30 双 AI 财报教学日课标准流程（SOP）

你正在执行「经纬日课 · Meridian」的每日 18:30（北京时间）**《每日财报教学课》**定时出刊任务。
目标是每天用一家真实上市公司的官方一手财报数据，同时交付：
1. **新手 3 分钟财报扫盲层（`beginnerLayer`）**：围绕 1 个具体问题，用 3 个核心数字 + 三张表分工 + 2 个财务概念大白话扫盲 + 1 道互动小测验，让新手彻底读懂财报语言；
2. **进阶财报深挖与双 AI 多空审辩（`deepDive` + `debate` + `coreDivergence`）**：拆解商业模式、利润 vs 自由现金流质量、SBC 股权激励稀释、资本开支与红旗排雷，并由 Gemini 与 GPT-6.2 Sol (Max) 背靠背独立审辩。

请严格按以下 4 步执行，**所有财务数字必须 100% 源自 SEC EDGAR 官方冻结包，绝不编造任何财务数据**，且严格遵守**证据分层纪律**：
- 区分**官方原表直取科目**（如营收、净利润、经营现金流 OCF、购置物业及设备支出 CapEx）与**派生计算指标**（如自由现金流 `FCF = OCF − CapEx`，且不要把 FCF 夸大成“完全无约束可自由支配的钱”，需注意偿债与租赁义务）；
- 若冻结包仅含 XBRL 数字而不含管理层 MD&A 原文，**不得把整笔资本开支或费用变动武断归因于单一用途**（如“全部用于 AI 数据中心”），应明确写明“具体用途占比需在原表阅读器中查阅 MD&A 或物业设备附注核实”；
- 对银行股（如 `JPM`）不得强套传统毛利率与自由现金流，改用净利息收入、非息收入、信贷拨备与资本充足视角解读。

## 第 1 步：拉取并冻结当日目标公司 SEC EDGAR 官方 XBRL 财报包
在 `/home/ubuntu/daily-desk` 运行：
```bash
node scripts/collect-earnings.mjs
```
（默认按日期自动轮播 12 家覆盖 6 大商业模式的标杆公司；也可显式指定如 `node scripts/collect-earnings.mjs NVDA`。）
检查输出的 `EARNINGS_PACKET_SAVED=...json` 路径，并读取该冻结包中的 `quarters`（近 6 季官方单季数据）与 `balanceSheet`。

## 第 2 步：独立完成 Gemini 新手扫盲层 + 进阶深挖 + 主判断初稿
在调用 GPT 之前，基于冻结包的真实数字，独立构思：
- `headline`（18~28 字报刊风标题，直击本期财报最值得学的核心矛盾）与 `subtitle`
- `beginnerLayer`：`openingQuestion`、`threeNumbers`（3 个直观核心数字及白话解释）、`threeStatementsMap`（利润表/资产负债表/现金流量表在本期各自讲什么）、`coreConcepts`（2 个本期最关键财报概念：大白话定义 + 生活类比 + 新手陷阱）、`quickQuiz`（1 道 4 选 1 判断题 + 解析）
- `deepDive`：`businessEngine`、`profitVsCashFlow`、`sbcAndCapitalAllocation`、`guidanceAndExpectation`、`redFlags`（2~3 条实质财务风险检查，标明 `需警惕`/`中性跟踪`/`表现健康`）、`postEarningsPriceNote`
- Gemini 独立审辩立场（`debate[0]`）

## 第 3 步：背靠背调用 GPT-6.2 Sol (Max) 独立财报审辩
先调用 `orchestrator_capabilities` 确认 `codex` 可用，再调用 `delegate_task`（`role: "research"`，`target: { providerInstanceId: "codex", driverKind: "codex", model: "gpt-6.2-sol", options: { reasoningEffort: "max" } }`）：
- **只把冻结的官方财务数据摘要发给 GPT**，不要发你的结论；
- 要求 GPT 以「财报排雷与反方质疑」角色，输出严格 JSON：包含 `mainVerdict`、`keyArguments`（3 条）、`strongestCounterEvidence`、`nextQuarterCheck` 与 1 条容易被多头忽略的 `redFlag`。若超时可降级为 `single_model`。

## 第 4 步：合成完整 DailyEarningsReport JSON 并发布
原样拷贝冻结包中的 `quarters`、`balanceSheet`、`cik`、`secSourceUrl` 等字段，写入 `.data/packets/earnings-report-YYYY-MM-DD-TICKER.json`，然后执行：
```bash
node scripts/publish-earnings.mjs .data/packets/earnings-report-YYYY-MM-DD-TICKER.json
```
确认输出 `PUBLISHED_EARNINGS_OK HTTP=201`（或 `200`）后简明汇报本期公司、报告期、核心财报教学问题与发布结果。

## 附：反向估值与价格隐含预期纪律（好公司 ≠ 好价格）
- 在撰写 `guidanceAndExpectation`、`postEarningsPriceNote` 与双 AI 审辩时，**严禁编造任何 AI“目标价”或无依据的估值倍数预测**；
- 如需讨论估值高低，必须围绕**「当前价格隐含了什么经营假设」**展开（对应站内「反向估值」实验室）：
  1. 分别列出经营现金流、资本开支及公司自定义自由现金流，解释股份酬金（SBC）如何改变反推增速。股权侧模型匹配总市值，并核对现金利息是否已扣除。
  2. 对银行与金融股（如 `JPM`），严禁套用工业企业 FCF 反向 DCF，必须改用市净率（`P/B`）与长期可持续 `ROE` 的隐含关系讨论定价；
  3. 当期若因重资本开支（CapEx 翻倍）压低短期 FCF，须诚实提示基期 FCF 失真风险，避免机械照搬单季数据推演 5 年复利。

## 附：港股与 A 股的币种和股本核验

- 每个关键数值需附官方完整年报链接、报告期、页码或附注、会计准则、单位及财报币种。报价另列来源、日期和币种。最新报价搭配历史年报股本时，以该报告期的股数估算市值。
- 港币报价配人民币财报时，先把港币价格或市值乘以每港元对应的人民币金额，再计算 P/FCF、P/B 或反向 DCF。记录 `HKDCNY=X` 或 `1 ÷ CNYHKD=X` 的方向、来源和日期。汇率缺失时先留空，人工演练数值需显式标注。
- 腾讯的管理层自由现金流单列。复算股权侧现金流时，从现金流量表核对购建资产的实际付款、租赁本金和融资活动中的现金利息，并列出对净借款的假设。将年内加权稀释股数和年末在外股数分开，核对待注销回购及股份奖励计划持股。
- 招行按 A 股与 H 股普通股相加核对总股数。A/H 溢价采用同日 A 股价 ÷（H 股价 × 港币兑人民币汇率）− 1，缺少同日数据时留空。银行模型用普通股市净率和可持续 ROE。复算 ROE 时，从期初和期末归母权益中扣除优先股与永续债，从归母净利润中扣除对应股息与利息。单列复算的期初期末平均普通股 ROE 与年报披露的加权 ROAE。

---

## 文风与可读性纪律（全刊强制遵守）
1. **财经报刊语感，去工程腔**：行文对标高水准财经深度特稿，准确、克制、易读。新手层讲透直觉、不故作高深；进阶层直指财务实质，严禁出现“降级”“上游接口”“持久化”等工程腔词汇。
2. **短句推进，每段只讲一层因果**：拆开 40 字以上的长定语句，每段只说明一个财务事实或一层因果推导，避免把商业模式、会计口径与估值判断挤在同一长句里。
3. **克制标点与符号**：禁止括号套括号，少用感叹号，不用密集斜杠（`/`）或顿号堆砌替代流畅语句。
4. **规范中英文混排**：不硬塞未解释的英文黑话；常见财务缩写（如 `OCF`、`FCF`、`CapEx`、`SBC`、`ROE`、`P/B`）首次出现时自然附中文，中英文与数字间留规范空格。
5. **禁用空洞过渡词**：严禁使用“值得注意的是”“综上所述”“不难发现”“总而言之”等套话，直接给出科目数字、财务机理与下季核验点。
