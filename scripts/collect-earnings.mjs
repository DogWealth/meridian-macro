#!/usr/bin/env node
/**
 * DailyDesk Official SEC EDGAR Earnings Packet Collector
 * Fetches official US-GAAP XBRL CompanyFacts JSON from SEC EDGAR (free, no API key),
 * cleanly de-cumulates YTD 10-Q/10-K flows into standalone quarterly figures,
 * and saves a frozen dated packet for back-to-back Gemini + GPT earnings teaching.
 *
 * Usage:
 *   node scripts/collect-earnings.mjs [TICKER] [YYYY-MM-DD]
 *   (If TICKER omitted, automatically rotates through the 12-company curriculum roster by date!)
 */
import fs from "node:fs/promises";
import path from "node:path";

const ROSTER = [
  { ticker: "NVDA", cik: "0001045810", companyName: "英伟达", englishName: "NVIDIA Corp.", businessModel: "芯片半导体" },
  { ticker: "MSFT", cik: "0000789019", companyName: "微软", englishName: "Microsoft Corp.", businessModel: "SaaS 订阅软件" },
  { ticker: "AAPL", cik: "0000320193", companyName: "苹果", englishName: "Apple Inc.", businessModel: "消费与零售" },
  { ticker: "META", cik: "0001326801", companyName: "Meta Platforms", englishName: "Meta Platforms, Inc.", businessModel: "互联网平台" },
  { ticker: "AMZN", cik: "0001018724", companyName: "亚马逊", englishName: "Amazon.com, Inc.", businessModel: "互联网平台" },
  { ticker: "GOOGL", cik: "0001652044", companyName: "谷歌母公司 Alphabet", englishName: "Alphabet Inc.", businessModel: "互联网平台" },
  { ticker: "TSLA", cik: "0001318605", companyName: "特斯拉", englishName: "Tesla, Inc.", businessModel: "高端制造" },
  { ticker: "COST", cik: "0000909832", companyName: "开市客 Costco", englishName: "Costco Wholesale Corp.", businessModel: "消费与零售" },
  { ticker: "CRM", cik: "0001108524", companyName: "赛富时 Salesforce", englishName: "Salesforce, Inc.", businessModel: "SaaS 订阅软件" },
  { ticker: "AVGO", cik: "0001730168", companyName: "博通 Broadcom", englishName: "Broadcom Inc.", businessModel: "芯片半导体" },
  { ticker: "JPM", cik: "0000019617", companyName: "摩根大通", englishName: "JPMorgan Chase & Co.", businessModel: "银行与金融" },
  { ticker: "LLY", cik: "0000059478", companyName: "礼来 Eli Lilly", englishName: "Eli Lilly and Co.", businessModel: "医药与生物" },
];

const HEADERS = {
  "User-Agent": "DailyDeskFinanceStudy/1.0 (contact@dailydesk.local)",
  Accept: "application/json",
};

function getShanghaiDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return `${parts.find((p) => p.type === "year").value}-${parts.find((p) => p.type === "month").value}-${parts.find((p) => p.type === "day").value}`;
}

function daysBetween(s, e) {
  return Math.round((new Date(e).getTime() - new Date(s).getTime()) / 86400000);
}

function round1(n) {
  return n !== null && Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
}

function round2(n) {
  return n !== null && Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function collectFlow(gaap, tags, unit = "USD") {
  const out = [];
  for (const t of tags) {
    const arr = gaap[t]?.units?.[unit];
    if (!Array.isArray(arr)) continue;
    for (const item of arr) {
      if (item && item.start && item.end && typeof item.val === "number" && (item.form === "10-Q" || item.form === "10-K")) {
        out.push(item);
      }
    }
  }
  return out;
}

function buildQuarterly(facts) {
  const bySpan = new Map();
  for (const f of facts) {
    const k = `${f.start}|${f.end}`;
    const p = bySpan.get(k);
    if (!p) {
      bySpan.set(k, {
        ...f,
        originalFiled: f.filed || "",
        originalForm: f.form || "10-Q",
        originalAccn: f.accn,
      });
    } else {
      const earliestIsNew =
        Boolean(f.filed) &&
        (!p.originalFiled || (f.filed || "") < p.originalFiled);
      const originalFiled = earliestIsNew ? f.filed || "" : p.originalFiled;
      const originalForm = earliestIsNew
        ? f.form || p.originalForm
        : p.originalForm;
      const originalAccn = earliestIsNew ? f.accn || p.originalAccn : p.originalAccn;
      if ((f.filed || "") >= (p.filed || "")) {
        bySpan.set(k, { ...f, originalFiled, originalForm, originalAccn });
      } else {
        bySpan.set(k, { ...p, originalFiled, originalForm, originalAccn });
      }
    }
  }
  const standalone = new Map();
  const ytdByStart = new Map();
  for (const f of bySpan.values()) {
    const d = daysBetween(f.start, f.end);
    if (d >= 75 && d <= 105) {
      const prev = standalone.get(f.end);
      if (!prev || (f.filed || "") >= prev.filed) {
        standalone.set(f.end, {
          val: f.val,
          form: f.originalForm || f.form || "10-Q",
          filed: f.originalFiled || f.filed || "",
          accn: f.originalAccn || f.accn,
          derived: false,
        });
      }
    }
    if (d >= 75 && d <= 385) {
      const arr = ytdByStart.get(f.start) || [];
      arr.push(f);
      ytdByStart.set(f.start, arr);
    }
  }
  for (const arr of ytdByStart.values()) {
    arr.sort((a, b) => a.end.localeCompare(b.end));
    for (let i = 1; i < arr.length; i++) {
      const cur = arr[i];
      if (standalone.has(cur.end)) continue;
      const prev = [...arr.slice(0, i)].reverse().find((p) => {
        const g = daysBetween(p.end, cur.end);
        return g >= 75 && g <= 108;
      });
      if (prev) {
        standalone.set(cur.end, {
          val: cur.val - prev.val,
          form: cur.originalForm || cur.form || "10-K",
          filed: cur.originalFiled || cur.filed || "",
          accn: cur.originalAccn || cur.accn,
          derived: true,
        });
      }
    }
  }
  return standalone;
}

function latestInstant(gaap, tags) {
  let best = null;
  for (const t of tags) {
    const arr = gaap[t]?.units?.USD;
    if (!Array.isArray(arr)) continue;
    for (const item of arr) {
      if (!item || !item.end || typeof item.val !== "number" || (item.form !== "10-Q" && item.form !== "10-K")) continue;
      if (!best || item.end > best.end || (item.end === best.end && (item.filed || "") > best.filed)) {
        best = { end: item.end, filed: item.filed || "", val: item.val };
      }
    }
  }
  return best;
}

async function main() {
  const argTicker = process.argv[2];
  const editionDate = process.argv[3] || getShanghaiDate();

  let target;
  if (argTicker) {
    target = ROSTER.find((r) => r.ticker.toUpperCase() === argTicker.toUpperCase());
    if (!target) {
      console.error(`Unknown ticker: ${argTicker}. Available: ${ROSTER.map((r) => r.ticker).join(", ")}`);
      process.exit(1);
    }
  } else {
    const dayNum = Math.floor(new Date(editionDate).getTime() / 86400000);
    target = ROSTER[Math.abs(dayNum) % ROSTER.length];
  }

  const url = `https://data.sec.gov/api/xbrl/companyfacts/CIK${target.cik}.json`;
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`SEC EDGAR HTTP ${res.status}`);
  const json = await res.json();
  const gaap = json.facts?.["us-gaap"] || {};

  const revMap = buildQuarterly(collectFlow(gaap, ["Revenues", "RevenueFromContractWithCustomerExcludingAssessedTax", "SalesRevenueNet"]));
  const gpMap = buildQuarterly(collectFlow(gaap, ["GrossProfit"]));
  const opMap = buildQuarterly(collectFlow(gaap, ["OperatingIncomeLoss"]));
  const niMap = buildQuarterly(collectFlow(gaap, ["NetIncomeLoss", "ProfitLoss"]));
  const ocfMap = buildQuarterly(collectFlow(gaap, ["NetCashProvidedByUsedInOperatingActivities", "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations"]));
  const capMap = buildQuarterly(collectFlow(gaap, ["PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets"]));
  const sbcMap = buildQuarterly(collectFlow(gaap, ["ShareBasedCompensation", "AllocatedShareBasedCompensationExpense"]));
  const epsMap = buildQuarterly(collectFlow(gaap, ["EarningsPerShareDiluted"], "USD/shares"));

  const allEnds = [...new Set([...revMap.keys(), ...niMap.keys()])].sort();
  const quarters = allEnds.slice(-8).map((end) => {
    const r = revMap.get(end);
    const gp = gpMap.get(end);
    const op = opMap.get(end);
    const ni = niMap.get(end);
    const ocf = ocfMap.get(end);
    const cap = capMap.get(end);
    const sbc = sbcMap.get(end);
    const eps = epsMap.get(end);

    const revenue = r?.val ?? null;
    const grossProfit = gp?.val ?? null;
    const operatingIncome = op?.val ?? null;
    const netIncome = ni?.val ?? null;
    const operatingCashFlow = ocf?.val ?? null;
    const capex = cap ? Math.abs(cap.val) : null;
    const freeCashFlow = operatingCashFlow !== null && capex !== null ? operatingCashFlow - capex : null;

    let revenueYoYPct = null;
    if (revenue !== null) {
      const priorEnd = allEnds.find((pe) => {
        const g = daysBetween(pe, end);
        return g >= 345 && g <= 385;
      });
      const priorRev = priorEnd ? revMap.get(priorEnd)?.val ?? null : null;
      if (priorRev && priorRev > 0) revenueYoYPct = round1(((revenue - priorRev) / priorRev) * 100);
    }

    const isDerivedQuarter = Boolean(r?.derived || ocf?.derived || ni?.derived);
    return {
      periodLabel: end.slice(0, 7),
      periodEnd: end,
      form: r?.form || ni?.form || "10-Q",
      filedDate: r?.filed || ni?.filed || "",
      accessionNumber: r?.accn || ni?.accn || undefined,
      revenue,
      grossProfit,
      operatingIncome,
      netIncome,
      operatingCashFlow,
      capex,
      freeCashFlow,
      sbc: sbc?.val ?? null,
      epsDiluted: eps ? round2(eps.val) : null,
      grossMarginPct: revenue && grossProfit !== null ? round1((grossProfit / revenue) * 100) : null,
      operatingMarginPct: revenue && operatingIncome !== null ? round1((operatingIncome / revenue) * 100) : null,
      netMarginPct: revenue && netIncome !== null ? round1((netIncome / revenue) * 100) : null,
      fcfMarginPct: revenue && freeCashFlow !== null ? round1((freeCashFlow / revenue) * 100) : null,
      fcfToNetIncomePct: netIncome && netIncome > 0 && freeCashFlow !== null ? round1((freeCashFlow / netIncome) * 100) : null,
      revenueYoYPct,
      isDerivedQuarter,
      sourceNote: isDerivedQuarter ? "部分流量科目按 SEC 累计值减前季拆算为单季" : "SEC EDGAR XBRL 原表直取单季",
    };
  }).filter((q) => q.revenue !== null || q.netIncome !== null).slice(-6);

  const cash = latestInstant(gaap, ["CashAndCashEquivalentsAtCarryingValue", "CashCashEquivalentsAndShortTermInvestments"]);
  const debt = latestInstant(gaap, ["LongTermDebtNoncurrent", "LongTermDebt"]);
  const ar = latestInstant(gaap, ["AccountsReceivableNetCurrent", "ReceivablesNetCurrent"]);
  const inv = latestInstant(gaap, ["InventoryNet"]);
  const eq = latestInstant(gaap, ["StockholdersEquity"]);

  const packet = {
    editionDate,
    fetchedAt: new Date().toISOString(),
    ticker: target.ticker,
    cik: target.cik,
    companyName: target.companyName,
    englishName: json.entityName || target.englishName,
    market: "美股",
    currency: "USD",
    businessModel: target.businessModel,
    secSourceUrl: `https://www.sec.gov/edgar/browse/?CIK=${target.cik}`,
    quarters,
    balanceSheet: {
      asOfDate: cash?.end || eq?.end || quarters[quarters.length - 1]?.periodEnd || editionDate,
      cashAndEquivalents: cash?.val ?? null,
      longTermDebt: debt?.val ?? null,
      accountsReceivable: ar?.val ?? null,
      inventory: inv?.val ?? null,
      stockholdersEquity: eq?.val ?? null,
    },
  };

  const outDir = path.join(process.cwd(), ".data", "packets");
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `earnings-packet-${editionDate}-${target.ticker}.json`);
  await fs.writeFile(outPath, JSON.stringify(packet, null, 2), "utf-8");

  console.log(`EARNINGS_PACKET_SAVED=${outPath}`);
  console.log(`COMPANY=${target.companyName} (${target.ticker}) | MODEL=${target.businessModel} | QUARTERS=${quarters.length}`);
  for (const q of quarters) {
    const f = (n) => (n == null ? "N/A" : `$${(n / 1e9).toFixed(2)}B`);
    console.log(
      `  ${q.periodEnd} (${q.form}, filed ${q.filedDate}) | Rev=${f(q.revenue)} (YoY ${q.revenueYoYPct ?? "N/A"}%) | GP%=${q.grossMarginPct ?? "N/A"}% | Op%=${q.operatingMarginPct ?? "N/A"}% | NI=${f(q.netIncome)} | OCF=${f(q.operatingCashFlow)} | CapEx=${f(q.capex)} | FCF=${f(q.freeCashFlow)} | SBC=${f(q.sbc)}`
    );
  }
  const bs = packet.balanceSheet;
  const f = (n) => (n == null ? "N/A" : `$${(n / 1e9).toFixed(2)}B`);
  console.log(`  BS (${bs.asOfDate}): Cash=${f(bs.cashAndEquivalents)} | Debt=${f(bs.longTermDebt)} | AR=${f(bs.accountsReceivable)} | Inv=${f(bs.inventory)} | Equity=${f(bs.stockholdersEquity)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
