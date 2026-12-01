# 每日回访核验

使用 GPT-6.2 Sol，推理强度设为 `high`。在 DailyDesk 仓库根目录执行。默认连接 `http://127.0.0.1:3000/api/track-record`。用环境变量或 `.env.local` 配置 `BRIEFING_SECRET`，可选 `TRACK_RECORD_URL`。不要在输出中披露密钥。

## 1. 收集到期待核验条目

```sh
node scripts/verify-track-records.mjs --collect
```

脚本按北京时间筛选条目，并先运行到期的 FRED CPI／实际利率核验。`DUE_FOR_AGENT` 包含日历到期条目与需要确认披露日期的财报条目。读取 `TODAY`、`AUTO_VERIFIED`、`DUE_FOR_AGENT` 和 `PACKET_PATH`。命令失败时，报告失败条目及原因。若已生成证据包，仍可继续核对包内条目。

## 2. 无待审条目时结束

若 `DUE_FOR_AGENT=0`，报告「今日无到期未核验条目」并立即结束。命令有错误时同时报告错误。

## 3. 按锁定口径逐条核对

打开 `.data/packets/due-verifications-YYYY-MM-DD.json`。逐条读取 `lockedStatement` 的假设、前提、判据与改判规则，并用 `stances` 判断双模型观点各获多少实测证据支持。

- **宏观 `macro`** 使用关联的 `evidence.yahoo`、`evidence.fred` 冻结数据，以及政府、央行或统计机构的官方原件。核对日期、统计期、单位、前值及修订口径。FRED 月度 CPI 的观测日期代表统计期，发布日期以原件为准。
- **技术 `technical`** 按 `ticker` 查阅 `evidence.yahoo` 的日线 OHLCV（交易日、开盘价、最高价、最低价、收盘价、成交量）。用锁定窗口内已收盘的每根日线核对具体阈值，列出实际日期和参与裁决的最高价、最低价、收盘价及所需成交量。严格执行盘中触及、收盘越过、等于阈值及连续交易日等各自条件，保持同一市场时区与行情口径。
- **财报 `earnings`** 按 `ticker` 和原财报期确认下一季度。查阅 SEC 申报、交易所公告或公司投资者关系页的官方财报及业绩公告，核对对应季度与披露日、币种、单位、现金流及指引口径，逐项比较锁定判据。`scheduledDueDate` 为 `null` 时，先按公司确认下一季度公告是否已披露。尚未披露的条目跳过并保留待核验。

- 前提已触发且结果满足锁定判据，填 `confirmed`。前提已触发且实测符合证伪规则，填 `falsified`。
- 证据明确显示前提未触发，填 `premise_untriggered`。
- 官方数据未发布、来源不可用或缺少同口径证据，填 `insufficient_evidence` 并写清缺口。必须等收盘才能裁决时，可跳过该条目，保留待核验状态，次日重新收集。Yahoo 当日值若 `sessionComplete` 为 `false` 或 `null`，不得当作正式收盘价。
- 严禁编造数值、收盘价或官方公告链接。每个引用读数都应能在证据包或实际查阅的官方原件中找到。只填写已打开并核对过的来源链接。

## 4. 写入并应用裁决

将完成核对的条目写入 `.data/packets/verdicts-YYYY-MM-DD.json`。顶层为 `{"verdicts": [...]}`。每条填写原 `id`、`status` 和非空的 `premiseObserved`、`outcomeObserved`、`verdictExplanation`。按需填写 `sourceLabel`、`sourceUrl`、`revisionNote`，并在 `numbers` 中记录实测值，每项包含 `label`、`value`，可附 `date`（`YYYY-MM-DD`）和 `note`。`confirmed` 和 `falsified` 至少需要有效的 HTTP(S) 原件链接或不少于 8 字的裁决摘要。

- 两方都有锁定观点时，必须填写 `winner`。仅 Gemini 获证据支持填 `gemini`，仅 GPT 获支持填 `gpt`，双方观点各自符合实测填 `both`，两方均未获证据支持填 `neither`。在 `verdictExplanation` 中写明依据。只有一方或没有模型观点时，省略 `winner`。
- 每条裁决必须填写 `takeaway`。用一句中文写下本次实测带来的可复用经验，供「预测答案册」展示。

```sh
node scripts/verify-track-records.mjs --apply .data/packets/verdicts-YYYY-MM-DD.json
```

以 `APPLIED_OK` 为写入依据。若部分条目失败，核对错误并仅重试需要重新提交的条目。

## 5. 汇报结果

用简明中文报告自动核验数量、已写入条目的标题与裁决，以及仍待收盘、待披露、缺少证据或写入失败的条目。
