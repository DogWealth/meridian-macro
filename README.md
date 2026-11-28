# Meridian · 经纬日课

暖纸报刊美学（`#F6F1E7` 暖纸底 / `#245848` 墨绿 / `#181A18` 墨灰深色）的个人宏观经济学学习与双 AI（Gemini × GPT）投研工作台。

- **线上域名**：`https://meridianmacro.org`
- **技术栈**：Next.js 15 · React 19 · TypeScript · Tailwind CSS v4 · Lightweight Charts v5

## 核心四支柱

1. **今日（Today）**：低频世界经济慢变量脉搏（FRED / Yahoo 原口径）+ 每日 09:00 双 AI 宏观研报（事实口径硬闸门、传导链、分歧裁决与观察清单）。
2. **体系课（Curriculum）**：独立持久化常设经济学课程树（M1–M6 先修主干、M2.1/M3.1/M4.1/M5.1/M6.1 精编章、隔周换素材迁移复答、金融史对照与研报案例沉淀）。
3. **实验室（Lab）**：
   - **财报与反向估值**：NVDA FY2026 10-K 五步跟读、12 家美股 SEC EDGAR 完整原表 + 腾讯（`0700.HK`）/ 招商银行（`600036.SS / 3968.HK`）跨市场原表复算、股权侧反向 DCF 与银行 P/B–ROE 估值、真实家庭权重叠加与估值快照日志。
   - **盘面与订单流**：四周期（`1W / 1D / 1H / 15m`）无未来函数 PA/ICT/订单流确定性结构引擎、锁首答盲测与跳空穿仓模拟、OKX 永续实时 DOM 与 Canvas 足迹图。
   - **家庭配置与世界账本**：本位币安全垫与异币种支出压力测试、2020 Q1 / 2022 真实历史危机路径回放、月度投入再平衡台账，以及中美 6 部门量化配平复式账本。
4. **回访（Track Record）**：美/中双线观点锁定、FRED (`CPIAUCNS` / `DFII10`) 严格观测窗核验、历史修订留痕与个人错题反思账本。

## 本地开发

```bash
npm install
npm run dev
```

访问 `http://localhost:3000`。

## 环境变量（`.env.local`，不入库）

- `DESK_PASSCODE`：个人网页解锁口令（控制公网写保护与手机/电脑跨端云同步）
- `BRIEFING_SECRET` / `WEBHOOK_SECRET`：09:00 / 18:30 云端自动出刊接口密钥
