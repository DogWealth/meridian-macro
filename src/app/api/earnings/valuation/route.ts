import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { SAMPLE_COMPANIES, fetchSecCompanySnapshot } from "@/lib/sec-edgar";
import {
  resolveVerifiedCash,
  validateConsecutiveFourQuarters,
  type FlowPeriodKind,
  type ShareCountProvenance,
  type ValuationQuoteSnapshot,
  type ValuationRawInputs,
} from "@/lib/valuation-engine";

export const dynamic = "force-dynamic";

const SEC_HEADERS = {
  "User-Agent": "DailyDeskFinanceStudy/1.0 (contact@dailydesk.local)",
  Accept: "application/json",
};

const YAHOO_HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; DailyDeskStudy/1.0)",
  Accept: "application/json",
};

const CACHE_DIR = path.join(process.cwd(), ".data", "valuation-cache-v2");
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes short-term cache

interface RawSecFactItem {
  start?: string;
  end?: string;
  filed?: string;
  form?: string;
  val?: number;
}

interface Annual10KFallback {
  periodEnd: string;
  filedDate: string;
  revenue: number | null;
  netIncome: number | null;
  operatingCashFlow: number | null;
  capex: number | null;
  sbc: number | null;
}

interface SecExtraFacts {
  dilutedShares: number | null;
  dilutedSharesSource: ShareCountProvenance | null;
  shortTermInvestments: number | null;
  shortTermInvestmentsTag: string | null;
  shortTermDebt: number | null;
  annual10K: Annual10KFallback | null;
}

function daysBetween(start: string, end: string): number {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return 0;
  return Math.round((e - s) / 86400000);
}

function getLatestFact(
  bucket: Record<string, { units?: Record<string, RawSecFactItem[]> }>,
  tags: string[],
  unit: string,
  exactEndDate?: string
): { tag: string; end: string; filed: string; form: string; val: number } | null {
  let best: {
    tag: string;
    end: string;
    filed: string;
    form: string;
    val: number;
  } | null = null;

  for (const tag of tags) {
    const arr = bucket[tag]?.units?.[unit];
    if (!Array.isArray(arr)) continue;
    for (const item of arr) {
      if (
        !item ||
        !item.end ||
        typeof item.val !== "number" ||
        !Number.isFinite(item.val)
      ) {
        continue;
      }
      if (item.form && item.form !== "10-Q" && item.form !== "10-K") continue;
      if (exactEndDate && item.end !== exactEndDate) continue;

      if (
        !best ||
        item.end > best.end ||
        (item.end === best.end && (item.filed || "") > best.filed)
      ) {
        best = {
          tag,
          end: item.end,
          filed: item.filed || "",
          form: item.form || "10-Q",
          val: item.val,
        };
      }
    }
  }
  return best;
}

function getLatestAnnualFlow(
  gaap: Record<string, { units?: Record<string, RawSecFactItem[]> }>,
  tags: string[],
  exactEndDate?: string
): { end: string; filed: string; val: number } | null {
  let best: { end: string; filed: string; val: number } | null = null;
  for (const tag of tags) {
    const arr = gaap[tag]?.units?.USD;
    if (!Array.isArray(arr)) continue;
    for (const item of arr) {
      if (
        !item ||
        !item.start ||
        !item.end ||
        typeof item.val !== "number" ||
        item.form !== "10-K"
      ) {
        continue;
      }
      const span = daysBetween(item.start, item.end);
      if (span < 335 || span > 390) continue;
      if (exactEndDate && item.end !== exactEndDate) continue;

      if (
        !best ||
        item.end > best.end ||
        (item.end === best.end && (item.filed || "") > best.filed)
      ) {
        best = { end: item.end, filed: item.filed || "", val: item.val };
      }
    }
  }
  return best;
}

async function fetchSecExtraFacts(
  cik: string,
  balanceSheetAsOf: string,
  cashTag: string | null
): Promise<SecExtraFacts> {
  try {
    const url = `https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`;
    const res = await fetch(url, {
      headers: SEC_HEADERS,
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      return {
        dilutedShares: null,
        dilutedSharesSource: null,
        shortTermInvestments: null,
        shortTermInvestmentsTag: null,
        shortTermDebt: null,
        annual10K: null,
      };
    }
    const json = (await res.json()) as {
      facts?: {
        "us-gaap"?: Record<string, { units?: Record<string, RawSecFactItem[]> }>;
        dei?: Record<string, { units?: Record<string, RawSecFactItem[]> }>;
      };
    };
    const gaap = json.facts?.["us-gaap"] ?? {};
    const dei = json.facts?.dei ?? {};

    // Prefer diluted shares (latest 10-Q/10-K), fallback to DEI entity common shares outstanding
    const diluted =
      getLatestFact(
        gaap,
        ["WeightedAverageNumberOfDilutedSharesOutstanding"],
        "shares"
      ) ||
      getLatestFact(dei, ["EntityCommonStockSharesOutstanding"], "shares") ||
      getLatestFact(gaap, ["CommonStockSharesOutstanding"], "shares");

    // STRICT ANTI-DOUBLE-COUNTING GATE:
    // Only fetch ShortTermInvestments when cashTag is pure CashAndCashEquivalentsAtCarryingValue.
    // If cashTag is already CashCashEquivalentsAndShortTermInvestments, NEVER add STI on top!
    const shortTermInv =
      cashTag === "CashAndCashEquivalentsAtCarryingValue"
        ? getLatestFact(
            gaap,
            [
              "MarketableSecuritiesCurrent",
              "ShortTermInvestments",
              "AvailableForSaleSecuritiesDebtSecuritiesCurrent",
            ],
            "USD",
            balanceSheetAsOf
          )
        : null;

    const shortDebt = getLatestFact(
      gaap,
      ["DebtCurrent", "LongTermDebtCurrent", "ShortTermBorrowings"],
      "USD",
      balanceSheetAsOf
    );

    // Prepare verified latest complete 10-K FY fallback in case 4Q TTM is non-consecutive
    const fyRev = getLatestAnnualFlow(gaap, [
      "Revenues",
      "RevenueFromContractWithCustomerExcludingAssessedTax",
      "SalesRevenueNet",
      "RevenueFromContractWithCustomerIncludingAssessedTax",
    ]);
    const fyNi = getLatestAnnualFlow(
      gaap,
      ["NetIncomeLoss", "ProfitLoss"],
      fyRev?.end
    );
    const fyEnd = fyRev?.end || fyNi?.end || null;
    let annual10K: Annual10KFallback | null = null;
    if (fyEnd) {
      const fyOcf = getLatestAnnualFlow(
        gaap,
        [
          "NetCashProvidedByUsedInOperatingActivities",
          "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations",
        ],
        fyEnd
      );
      const fyCapex = getLatestAnnualFlow(
        gaap,
        [
          "PaymentsToAcquirePropertyPlantAndEquipment",
          "PaymentsToAcquireProductiveAssets",
          "PaymentsToAcquirePropertyPlantAndEquipmentAndIntangibleAssets",
        ],
        fyEnd
      );
      const fySbc = getLatestAnnualFlow(
        gaap,
        ["ShareBasedCompensation", "AllocatedShareBasedCompensationExpense"],
        fyEnd
      );
      annual10K = {
        periodEnd: fyEnd,
        filedDate: fyRev?.filed || fyNi?.filed || "",
        revenue: fyRev?.val ?? null,
        netIncome: fyNi?.val ?? null,
        operatingCashFlow: fyOcf?.val ?? null,
        capex: fyCapex ? Math.abs(fyCapex.val) : null,
        sbc: fySbc?.val ?? null,
      };
    }

    return {
      dilutedShares: diluted?.val ?? null,
      dilutedSharesSource: diluted
        ? {
            tag: diluted.tag,
            end: diluted.end,
            filed: diluted.filed,
            form: diluted.form,
          }
        : null,
      shortTermInvestments: shortTermInv?.val ?? null,
      shortTermInvestmentsTag: shortTermInv?.tag ?? null,
      shortTermDebt: shortDebt?.val ?? null,
      annual10K,
    };
  } catch {
    return {
      dilutedShares: null,
      dilutedSharesSource: null,
      shortTermInvestments: null,
      shortTermInvestmentsTag: null,
      shortTermDebt: null,
      annual10K: null,
    };
  }
}

async function fetchYahooQuote(ticker: string): Promise<ValuationQuoteSnapshot> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      ticker
    )}?range=5d&interval=1d`;
    const res = await fetch(url, {
      headers: YAHOO_HEADERS,
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        price: null,
        priceDate: null,
        priceCurrency: null,
        priceSource: "unavailable",
        quoteNote: `Yahoo Finance 返回 HTTP ${res.status}，已降级为手动演练价模式`,
      };
    }

    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            currency?: string;
            regularMarketTime?: number;
          };
        }>;
      };
    };
    const meta = json.chart?.result?.[0]?.meta;
    const price =
      typeof meta?.regularMarketPrice === "number" &&
      Number.isFinite(meta.regularMarketPrice) &&
      meta.regularMarketPrice > 0
        ? Math.round(meta.regularMarketPrice * 100) / 100
        : null;

    if (price === null) {
      return {
        price: null,
        priceDate: null,
        priceCurrency: null,
        priceSource: "unavailable",
        quoteNote: "Yahoo Finance 未返回有效成交价，可手动输入演练股价继续测算",
      };
    }

    const priceDate =
      typeof meta?.regularMarketTime === "number"
        ? new Date(meta.regularMarketTime * 1000).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10);

    return {
      price,
      priceDate,
      priceCurrency: meta?.currency || "USD",
      priceSource: "yahoo-live",
      quoteNote: "Yahoo Finance 公开日线行情直连",
    };
  } catch {
    return {
      price: null,
      priceDate: null,
      priceCurrency: null,
      priceSource: "unavailable",
      quoteNote:
        "Yahoo Finance 请求超时（8s），已优雅降级：可手动输入演练股价继续测算",
    };
  }
}

async function readCache(ticker: string): Promise<ValuationRawInputs | null> {
  try {
    const file = path.join(CACHE_DIR, `${ticker.toUpperCase()}.json`);
    const raw = await fs.readFile(file, "utf-8");
    const parsed = JSON.parse(raw) as ValuationRawInputs;
    const age = Date.now() - new Date(parsed.fetchedAt).getTime();
    if (Number.isFinite(age) && age >= 0 && age < CACHE_TTL_MS) {
      return {
        ...parsed,
        quote:
          parsed.quote.priceSource === "yahoo-live"
            ? { ...parsed.quote, priceSource: "yahoo-cache" }
            : parsed.quote,
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function writeCache(data: ValuationRawInputs): Promise<void> {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    const file = path.join(CACHE_DIR, `${data.ticker.toUpperCase()}.json`);
    const tmp = `${file}.tmp.${Date.now()}`;
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf-8");
    await fs.rename(tmp, file);
  } catch {
    // Non-fatal in read-only runtimes
  }
}

function sumNullable(values: Array<number | null | undefined>): number | null {
  if (values.length === 0) return null;
  let total = 0;
  for (const v of values) {
    if (v === null || v === undefined || !Number.isFinite(v)) return null;
    total += v;
  }
  return total;
}

export async function GET(req: NextRequest) {
  const ticker = (req.nextUrl.searchParams.get("ticker") || "NVDA")
    .trim()
    .toUpperCase();
  const forceRefresh = req.nextUrl.searchParams.get("refresh") === "1";

  const cfg = SAMPLE_COMPANIES.find((c) => c.ticker === ticker);
  if (!cfg) {
    return NextResponse.json(
      { error: `暂不支持标的 ${ticker}，请从 12 家标杆公司中选择` },
      { status: 404 }
    );
  }

  if (!forceRefresh) {
    const cached = await readCache(ticker);
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
        },
      });
    }
  }

  // Parallel fetch SEC snapshot + Yahoo quote
  const [secSnap, quote] = await Promise.all([
    fetchSecCompanySnapshot(cfg),
    fetchYahooQuote(cfg.ticker),
  ]);

  if (!secSnap) {
    return NextResponse.json(
      { error: `未能从 SEC EDGAR 获取 ${cfg.ticker} 的官方 XBRL 财务数据` },
      { status: 502 }
    );
  }

  const cashTag = secSnap.cashTag ?? null;
  const extra = await fetchSecExtraFacts(
    cfg.cik,
    secSnap.balanceSheet.asOfDate,
    cashTag
  );

  // Resolve cash basis transparently without double-counting short-term investments
  const cashResolved = resolveVerifiedCash({
    cashVal: secSnap.balanceSheet.cashAndEquivalents,
    cashTag,
    shortTermInvestmentsVal: extra.shortTermInvestments,
    shortTermInvestmentsTag: extra.shortTermInvestmentsTag,
  });

  const quarters = secSnap.quarters;
  const last4 = quarters.slice(-4);
  const latestQ = quarters[quarters.length - 1];

  // Strict consecutive 4-quarter TTM continuity check
  const ttmCheck = validateConsecutiveFourQuarters(last4);

  let flowPeriodKind: FlowPeriodKind = "invalid";
  let flowPeriodLabel = "口径不可核验";
  let flowPeriodValid = false;
  let flowFallbackNote: string | null = null;

  let ttmRevenue: number | null = null;
  let ttmNetIncome: number | null = null;
  let ttmOperatingCashFlow: number | null = null;
  let ttmCapex: number | null = null;
  let ttmSbc: number | null = null;
  let latestPeriodEnd = latestQ?.periodEnd ?? secSnap.balanceSheet.asOfDate;
  let latestFilingForm = latestQ?.form ?? "10-Q";
  let latestFiledDate = latestQ?.filedDate ?? "";

  if (ttmCheck.valid) {
    flowPeriodKind = "ttm_4q";
    flowPeriodLabel = `连续 4 季 TTM（${last4[0].periodEnd} 至 ${last4[3].periodEnd}）`;
    flowPeriodValid = true;
    ttmRevenue = sumNullable(last4.map((q) => q.revenue));
    ttmNetIncome = sumNullable(last4.map((q) => q.netIncome));
    ttmOperatingCashFlow = sumNullable(last4.map((q) => q.operatingCashFlow));
    ttmCapex = sumNullable(last4.map((q) => q.capex));
    ttmSbc = sumNullable(last4.map((q) => q.sbc));
  } else if (
    extra.annual10K &&
    (extra.annual10K.operatingCashFlow !== null ||
      extra.annual10K.netIncome !== null)
  ) {
    // Verified fallback to latest complete 10-K FY
    flowPeriodKind = "annual_10k_fy";
    flowPeriodLabel = `最新完整年报 FY（10-K，截至 ${extra.annual10K.periodEnd}）`;
    flowPeriodValid = true;
    flowFallbackNote = `${ttmCheck.reason} 已自动回退至最新完整 10-K 年报口径（截至 ${extra.annual10K.periodEnd}）。`;
    ttmRevenue = extra.annual10K.revenue;
    ttmNetIncome = extra.annual10K.netIncome;
    ttmOperatingCashFlow = extra.annual10K.operatingCashFlow;
    ttmCapex = extra.annual10K.capex;
    ttmSbc = extra.annual10K.sbc;
    latestPeriodEnd = extra.annual10K.periodEnd;
    latestFilingForm = "10-K";
    latestFiledDate = extra.annual10K.filedDate;
  } else {
    flowPeriodKind = "invalid";
    flowPeriodLabel = "季度不连续且无完整年报";
    flowPeriodValid = false;
    flowFallbackNote = `${ttmCheck.reason} 且未能核验到最新完整 10-K 年报，已拦截估值测算。`;
  }

  // Compute historical revenue YoY (average of recent valid YoY)
  const yoyVals = last4
    .map((q) => q.revenueYoYPct)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const historicalRevenueYoYPct =
    yoyVals.length > 0
      ? Math.round(
          (yoyVals.reduce((a, b) => a + b, 0) / yoyVals.length) * 10
        ) / 10
      : null;

  // Historical FCF YoY (compare latest quarter FCF vs 4 quarters prior if available)
  let historicalFcfYoYPct: number | null = null;
  if (quarters.length >= 5) {
    const curFcf = quarters[quarters.length - 1]?.freeCashFlow ?? null;
    const prevFcf = quarters[quarters.length - 5]?.freeCashFlow ?? null;
    if (curFcf !== null && prevFcf !== null && prevFcf > 0) {
      historicalFcfYoYPct =
        Math.round(((curFcf - prevFcf) / prevFcf) * 1000) / 10;
    }
  }

  const payload: ValuationRawInputs = {
    ticker: cfg.ticker,
    cik: cfg.cik,
    companyName: cfg.companyName,
    englishName: secSnap.entityName || cfg.englishName,
    businessModel: cfg.businessModel,
    currency: cfg.currency,
    secUrl: secSnap.secUrl,
    quote,
    directFacts: {
      latestPeriodEnd,
      latestFilingForm,
      latestFiledDate,
      flowPeriodKind,
      flowPeriodLabel,
      flowPeriodValid,
      flowFallbackNote,
      ttmQuarterCount: last4.length,
      ttmRevenue,
      ttmNetIncome,
      ttmOperatingCashFlow,
      ttmCapex,
      ttmSbc,
      dilutedShares: extra.dilutedShares,
      dilutedSharesSource: extra.dilutedSharesSource,
      balanceSheetAsOf: secSnap.balanceSheet.asOfDate,
      cashAndEquivalents: secSnap.balanceSheet.cashAndEquivalents,
      cashTag: cashResolved.cashTag,
      shortTermInvestments: cashResolved.shortTermInvestmentsUsed,
      shortTermInvestmentsTag: cashResolved.shortTermInvestmentsTag,
      cashBasisNote: cashResolved.cashBasisNote,
      shortTermDebt: extra.shortTermDebt,
      longTermDebt: secSnap.balanceSheet.longTermDebt,
      debtTag: secSnap.debtTag ?? null,
      stockholdersEquity: secSnap.balanceSheet.stockholdersEquity,
      historicalRevenueYoYPct,
      historicalFcfYoYPct,
    },
    fetchedAt: new Date().toISOString(),
  };

  if (quote.price !== null) {
    await writeCache(payload);
  }

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
    },
  });
}
