---
name: meridian-track-record-verify
description: >-
  Run the Meridian Answer Book / Track Record verification workflow: collect due
  macro, technical OHLCV, and earnings predictions, verify them strictly against
  official frozen data, and write verdicts back to /api/track-record. Use this
  skill whenever the user asks to verify, grade, audit, or update Meridian's
  track record or Answer Book.
---

# 经纬日课 · 答案册到期回访核验技能

完整判据与裁决字段要求见规范原件：[DAILY_VERIFY_PROMPT.md](../../../scripts/DAILY_VERIFY_PROMPT.md)。默认由 **GPT-6.2 Sol（`high`）** 在仓库根目录执行，严禁披露 `BRIEFING_SECRET`。

## 执行步骤
1. **收集到期条目并自动核验 FRED**：
   ```bash
   node scripts/verify-track-records.mjs --collect
   ```
   读取输出的 `TODAY`、`AUTO_VERIFIED`、`DUE_FOR_AGENT` 与 `PACKET_PATH`（`.data/packets/due-verifications-YYYY-MM-DD.json`）。若 `DUE_FOR_AGENT=0` 且无错误，直接汇报「今日无到期未核验条目」结束。
2. **按锁定口径逐条核对（零编造）**：
   - **宏观 `macro`**：核对冻结的 `evidence.fred` / `evidence.yahoo` 与官方原件（日期、统计期、单位、前值与修订口径）。
   - **技术 `technical`**：按 `ticker` 核对 `evidence.yahoo` 锁定窗口内已收盘日线 OHLCV；若当日 `sessionComplete` 为 `false`/`null`，不得当作正式收盘价，跳过留待次日。
   - **财报 `earnings`**：按 SEC 申报或官方业绩公告核对下一季度指标与口径；尚未披露的条目跳过保留待核验。
   - 判定状态严格限定为：`confirmed`、`falsified`、`premise_untriggered`、`insufficient_evidence`。
3. **生成裁决文件**：
   写入 `.data/packets/verdicts-YYYY-MM-DD.json`（顶层 `{"verdicts": [...]}`），每条填写 `id`、`status`、`premiseObserved`、`outcomeObserved`、`verdictExplanation`、`numbers`、`sourceLabel` / `sourceUrl`、双模型胜负 `winner`（`gemini` / `gpt` / `both` / `neither`）与一句话可复用经验 `takeaway`。
4. **应用裁决并验证**：
   ```bash
   node scripts/verify-track-records.mjs --apply .data/packets/verdicts-YYYY-MM-DD.json
   ```
   以 `APPLIED_OK` 为写入依据；回读确认双向同步结果，并用简明中文汇报自动核验数、已写入裁决及仍待收盘/待披露条目。
