# 宏观投资日课 · 每日 09:00 双 AI 定时出刊标准流程（SOP）

你正在执行「宏观投资日课 · DailyDesk」的每日 09:00（北京时间）定时出刊任务。
本次出刊同时覆盖 3 个核心板块：
1. **《今日研报》**（面向已有通胀/利率/K线基础的进阶读者，中美宏观 + 美股/A股兼顾）
2. **《研报前导课》**（`economicsPrimer`：专门面向**经济学小白**，把今日研报提到的 3~4 个核心经济学/金融学名词用大白话、生活类比、三步逻辑与避坑提醒讲透，让用户可先读完再看今日研报）
3. **《盘面技析与双 AI 深度复盘特写》**（`technicalAnalysis` + `technicalSpotlight`：严格基于真实 OHLCV 与确定性规则引擎提取的 1 个当日最具教学价值的多周期事件，由 Gemini 写「高周期位置 → 低周期触发 → 延续/拒绝条件」，GPT 背靠背给「替代解释 + 最强反证 + 缺失证据」，所有点位锁死自冻结数据，绝不编造；发布后自动往「收件箱」推一条无剧透盲测邀请）

请严格按以下 5 步执行，绝不得编造任何新闻、链接或行情点位：

## 第 1 步：采集并冻结今日真实证据包与 4 大股市真实日线
在项目目录 `/home/ubuntu/daily-desk` 运行：
```bash
node scripts/collect-evidence.mjs
```
脚本会将新闻证据与 4 大指数（`^GSPC`, `^NDX`, `000001.SS`, `^HSI`）最近 45 日真实 OHLCV + MA20/MA50/RSI14/MACD/ATR14/量比写入 `.data/packets/packet-YYYY-MM-DD.json`。
从中精选 **4~6 条**最具代表性的真实中美宏观/金融/市场证据（重编号为 `e1`..`e6`）。周末/假日则结合本周数据与上期验证点做「周末复盘与验证特刊」。

## 第 2 步：独立完成 Gemini 机理分析 + 小白前导课 + 盘面技析初稿
在调用 GPT 之前，独立完成：
- `transmissionChain`（2~3 条宏观传导路径）与 Gemini 独立观点（`views[0]`）
- `economicsPrimer`（**3~4 节小白教学卡**，针对本期研报里出现的核心经济学词汇，每节含 `id`, `term`, `englishTerm`, `level`["零基础"|"入门"|"进阶衔接"], `whyInTodayBriefing`, `plainDefinition`, `lifeAnalogy`, `threeSteps`[3条], `beginnerTrap`）
- `technicalAnalysis`（从 `packet-YYYY-MM-DD.json` 原样拷贝每个指数的 `candles` 与 `indicators`，为每个指数撰写 4 个主流技术分析流派 `schools`：`price_action` 道氏与价格行为派、`moving_average` 均线与趋势跟踪派、`wyckoff_volume` 量价与威科夫派、`momentum` 动量与指标派，每个含 `bias`, `signalLabel`, `analysis`, `keyLevels`, `invalidation`，所有点位必须严格引用 `packet` 中的真实数值；再补 `synthesis` 与 `disciplineNote`）

## 第 3 步：调用 GPT-6.2 Sol (Max) 进行背靠背独立审阅
先调用 `orchestrator_capabilities` 确认 `codex` 可用，再调用 `delegate_task`（`role: "research"`，`target: { providerInstanceId: "codex", driverKind: "codex", model: "gpt-6.2-sol", options: { reasoningEffort: "max" } }`）：
- **只把冻结证据包（e1..e6）和 4 指数真实指标摘要发给 GPT**，绝对不要把你的结论发给它。
- 要求 GPT 以「定价审阅与反方质疑」角色返回标准 JSON。若 GPT 临时超时/失败，允许降级为 `status: "single_model"` 按时出刊。

## 第 4 步：合成完整 DailyBriefing JSON
对照 Gemini 与 GPT 独立稿，合成完整 JSON 写入 `.data/packets/briefing-YYYY-MM-DD.json`（务必包含 `economicsPrimer` 与带真实 `candles` 的 `technicalAnalysis`）：
- `headline`（18~28 字报刊主标题）与 `subtitle`（1~2 句导语）
- `verifiedFacts`（前 3 条优先带明确可量化 `metric` 供首屏大数字带渲染）
- `flashes`（最多 2 条）、`transmissionChain`、`views`（Gemini + GPT）、`consensus`、`divergences`、`concept`、`drill`、`watchList`
- `economicsPrimer`（3~4 节零基础小白经济学课）
- `technicalAnalysis`（4 大指数真实 OHLCV + 四大流派技术拆解）

## 第 5 步：校验并发布到网站
运行：
```bash
node scripts/publish-briefing.mjs .data/packets/briefing-YYYY-MM-DD.json
```
确认输出 `PUBLISHED_OK HTTP=201`（或 `200`）后，用简明中文汇报本期标题、前导课主题、4 指数盘面结论与发布状态。
