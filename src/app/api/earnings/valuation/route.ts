import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { SAMPLE_COMPANIES, fetchSecCompanySnapshot } from "@/lib/sec-edgar";
import type {
  ShareCountProvenance,
  ValuationQuoteSnapshot,
  ValuationRawInputs,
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

const CACHE_DIR = path.join(process.cwd(), ".data", "valuation-cache");
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes short-term cache

interface RawSecFactItem {
  end?: string;
  filed?: string;
  form?: string;
  val?: number;
}

interface SecExtraFacts {
  dilutedShares: number | null;
  dilutedSharesSource: ShareCountProvenance | null;
  shortTermInvestments: number | null;
  shortTermDebt: number | null;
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

async function fetchSecExtraFacts(
  cik: string,
  balanceSheetAsOf: string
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
        shortTermDebt: null,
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

    // Strictly match balanceSheetAsOf so we NEVER add two different reporting dates together
    const shortTermInv = getLatestFact(
      gaap,
      [
        "MarketableSecuritiesCurrent",
        "ShortTermInvestments",
        "AvailableForSaleSecuritiesDebtSecuritiesCurrent",
      ],
      "USD",
      balanceSheetAsOf
    );

    const shortDebt = getLatestFact(
      gaap,
      ["DebtCurrent", "LongTermDebtCurrent", "ShortTermBorrowings"],
      "USD",
      balanceSheetAsOf
    );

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
      shortTermDebt: shortDebt?.val ?? null,
    };
  } catch {
    return {
      dilutedShares: null,
      dilutedSharesSource: null,
      shortTermInvestments: null,
      shortTermDebt: null,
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
      quoteNote: "Yahoo Finance 请求超时（8s），已优雅降级：可手动输入演练股价继续测算",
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
        headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" },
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

  const extra = await fetchSecExtraFacts(cfg.cik, secSnap.balanceSheet.asOfDate);

  const quarters = secSnap.quarters;
  const last4 = quarters.slice(-4);
  const latestQ = quarters[quarters.length - 1];

  const ttmRevenue =
    last4.length === 4 ? sumNullable(last4.map((q) => q.revenue)) : null;
  const ttmNetIncome =
    last4.length === 4 ? sumNullable(last4.map((q) => q.netIncome)) : null;
  const ttmOperatingCashFlow =
    last4.length === 4
      ? sumNullable(last4.map((q) => q.operatingCashFlow))
      : null;
  const ttmCapex =
    last4.length === 4 ? sumNullable(last4.map((q) => q.capex)) : null;
  const ttmSbc =
    last4.length === 4 ? sumNullable(last4.map((q) => q.sbc)) : null;

  // Compute historical revenue YoY (prefer latest quarter YoY, or average of recent valid YoY)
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
      latestPeriodEnd: latestQ?.periodEnd ?? secSnap.balanceSheet.asOfDate,
      latestFilingForm: latestQ?.form ?? "10-Q",
      latestFiledDate: latestQ?.filedDate ?? "",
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
      shortTermInvestments: extra.shortTermInvestments,
      shortTermDebt: extra.shortTermDebt,
      longTermDebt: secSnap.balanceSheet.longTermDebt,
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
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" },
  });
}
