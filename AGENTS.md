# 经纬日课 · Meridian（daily-desk）项目规则

## 项目概况
- **项目定位**：面向中文读者的宏观、实体产业与财报投研日课平台（Next.js 15 App Router）。
- **线上地址**：`https://meridianmacro.org`
- **生产部署**：AWS Lightsail 悉尼（`ubuntu@52.63.14.89`，项目目录 `/home/ubuntu/daily-desk`，服务 `dailydesk.service`）。

## 模型分工与协作纪律
- **GPT-6.2 Sol（`codex`，`reasoningEffort: "high"`）**：负责重工程改动、证据包采集与财务/数据勾稽审计、初稿起草、版面与卡片视觉质检（`medium`/`high`）。
- **Gemini 4 Neon（独立 `self` 子代理）**：负责全部面向读者的中文报刊/杂志级文字润色，严禁改动原始数字、日期、代码、公式、链接与 JSON 键名。

## 内容与数据红线
- **零幻觉铁律**：所有数字、百分比、日期、行情点位、财报科目与原始链接必须来自冻结证据包或已核验的官方一手来源，绝不编造。
- **因果先于盘面**：研报与行业长文必须先讲真实世界的供给/需求/成本/政策变化与行业机制，再用企业账本和股价/ETF 涨跌作结果检验，严禁用股市涨跌循环解释股市。
- **行业长文强制绑定研报**：每篇行业深度特写必须承接最新 5 期已发布研报中的真实行业变化，必填匹配线上真实研报的 `bridgeToBriefing.briefingId` 与 `editionDate`。
- **KaTeX 严格渲染**：所有 `formulaBlock.formula` 与 `variableNotes[].symbol` 必须为可独立通过 `katex.renderToString(..., { throwOnError: true, strict: "ignore" })` 的标准 LaTeX。

## 工程与安全红线
- **严禁泄露密钥**：不得在日志、回复或提交中输出 `.env.local` 中的 `DESK_PASSCODE`、`BRIEFING_SECRET`、`WEBHOOK_SECRET` 等密钥。
- **保护前端状态与首屏体积**：保留所有 `dailydesk:*` localStorage 键名与 `dd_desk_auth` Cookie 兼容；保持首页 `/` First Load JS 精简（`FormulaMath` 与重型行业图谱组件按需懒加载）。
- **Windows / SSH 习惯**：在 Windows PowerShell 使用 `npm.cmd` / `npx.cmd` 与 `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }`；生成 JSON 使用无 BOM UTF-8；通过 SSH 传脚本时统一转为 Unix LF。

## 项目级按需技能（`.agents/skills/`）
执行以下生产流水线时，自动激活对应技能：
- `meridian-daily-briefing`：每日 09:00 BJT 宏观与实体产业研报四段接力出刊。
- `meridian-daily-earnings`：每日 18:30 BJT 双 AI 财报教学课出刊。
- `meridian-track-record-verify`：预测答案册到期条目自动回访核验与裁决回写。
- `meridian-industry-article`：周一/周四 12:30 BJT 强绑定近期研报的行业深度特写专栏。
