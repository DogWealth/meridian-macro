import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { SAMPLE_COMPANIES, fetchSecCompanySnapshot } from "@/lib/sec-edgar";
import { findCrossMarketBenchmark } from "@/lib/cross-market-filings";
import {
  resolveVerifiedCash,
  validateConsecutiveFourQuarters,
  type CurrencyCode,
  type CurrencyConversionAudit,
  type FlowPeriodKind,
  type ShareCountProvenance,
  type AhPriceComparison,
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

const CACHE_DIR = path.join(process.cwd(), ".data", "valuation-cache-v3");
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

    const diluted =
      getLatestFact(
        gaap,
        ["WeightedAverageNumberOfDilutedSharesOutstanding"],
        "shares"
      ) ||
      getLatestFact(dei, ["EntityCommonStockSharesOutstanding"], "shares") ||
      getLatestFact(gaap, ["CommonStockSharesOutstanding"], "shares");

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

interface YahooPrices {
  latest: ValuationQuoteSnapshot;
  dailyCloses: ValuationQuoteSnapshot[];
}

async function fetchYahooPrices(
  ticker: string,
  expectedCurrency: CurrencyCode,
  timeZone: string,
  includeDailyCloses = false
): Promise<YahooPrices> {
  const unavailable = (quoteNote: string): YahooPrices => ({
    latest: {
      price: null,
      priceDate: null,
      priceCurrency: expectedCurrency,
      priceSource: "unavailable",
      quoteNote,
    },
    dailyCloses: [],
  });
  const dateFormatter = new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const latestPossibleTime = Date.now() + 5 * 60_000;
  const toQuote = (price: unknown, time: unknown, quoteNote: string): ValuationQuoteSnapshot | null => {
    if (
      typeof price !== "number" || !Number.isFinite(price) || price <= 0 ||
      typeof time !== "number" || !Number.isFinite(time) || time <= 0 || time * 1000 > latestPossibleTime
    ) {
      return null;
    }
    return {
      price,
      priceDate: dateFormatter.format(time * 1000),
      priceCurrency: expectedCurrency,
      priceSource: "yahoo-live",
      quoteNote,
    };
  };

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=5d&interval=1d`;
    const res = await fetch(url, {
      headers: YAHOO_HEADERS,
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) return unavailable(`Yahoo Finance 返回 HTTP ${res.status}。`);

    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            currency?: string;
            regularMarketTime?: number;
          };
          timestamp?: number[];
          indicators?: { quote?: Array<{ close?: Array<number | null> }> };
        }>;
      };
    };
    const result = json.chart?.result?.[0];
    const meta = result?.meta;
    if (meta?.currency !== expectedCurrency) {
      return unavailable(`Yahoo Finance 未返回预期报价币种 ${expectedCurrency}。`);
    }
    const latest = toQuote(meta.regularMarketPrice, meta.regularMarketTime, "Yahoo Finance 最新可得报价。") ??
      unavailable("Yahoo Finance 未返回有效的价格与报价时间。").latest;
    const dailyCloses: ValuationQuoteSnapshot[] = [];
    if (includeDailyCloses) {
      const closes = result?.indicators?.quote?.[0]?.close ?? [];
      for (const [index, time] of (result?.timestamp ?? []).entries()) {
        const close = toQuote(closes[index], time, "Yahoo Finance 日线收盘汇率。");
        if (close) dailyCloses.push(close);
      }
    }
    return { latest, dailyCloses };
  } catch {
    return unavailable("Yahoo Finance 暂时无法提供报价。");
  }
}

async function fetchYahooQuote(ticker: string, currency: CurrencyCode): Promise<ValuationQuoteSnapshot> {
  const timeZone = currency === "USD" ? "America/New_York" : "Asia/Hong_Kong";
  return (await fetchYahooPrices(ticker, currency, timeZone)).latest;
}

async function fetchHkdToCnyRates(): Promise<CurrencyConversionAudit[]> {
  const pairs = [
    { ticker: "HKDCNY=X", currency: "CNY", inverted: false },
    { ticker: "CNYHKD=X", currency: "HKD", inverted: true },
  ] as const;
  const feeds = await Promise.all(pairs.map(async ({ ticker, currency, inverted }) => {
    const { latest, dailyCloses } = await fetchYahooPrices(ticker, currency, "Europe/London", true);
    const rates: CurrencyConversionAudit[] = [];
    for (const quote of [latest, ...dailyCloses]) {
      if (quote.price === null || quote.priceDate === null) continue;
      const rate = inverted ? 1 / quote.price : quote.price;
      if (!Number.isFinite(rate) || rate <= 0) continue;
      rates.push({
        reportingCurrency: "CNY",
        quoteCurrency: "HKD",
        fxRate: rate,
        fxPairLabel: `HKD → CNY（${inverted ? "1 ÷ " : ""}${ticker}）`,
        fxSource: "yahoo-live",
        fxAsOfDate: quote.priceDate,
        note: `${quote.quoteNote} 港币金额 × 汇率 = 人民币金额。汇率使用 Yahoo 外汇日线日期。`,
      });
    }
    return rates;
  }));
  return feeds.flat();
}

function selectHkdToCnyRate(rates: CurrencyConversionAudit[], quoteDate: string | null): CurrencyConversionAudit {
  const sameDay = rates.find((rate) => rate.fxAsOfDate === quoteDate);
  if (sameDay) return sameDay;

  const latest = rates.reduce<CurrencyConversionAudit | null>((best, rate) =>
    (rate.fxAsOfDate ?? "") > (best?.fxAsOfDate ?? "") ? rate : best, null);
  if (latest) return latest;
  return {
    reportingCurrency: "CNY",
    quoteCurrency: "HKD",
    fxRate: null,
    fxPairLabel: "HKD → CNY",
    fxSource: "unavailable",
    fxAsOfDate: null,
    note: "可以输入人工演练汇率后继续测算。",
  };
}

function compareAhPrices(
  aQuote: ValuationQuoteSnapshot,
  hQuote: ValuationQuoteSnapshot,
  hkdToCny: CurrencyConversionAudit
): AhPriceComparison {
  const { price: aPrice, priceDate: date } = aQuote;
  const { price: hPrice } = hQuote;
  const { fxRate } = hkdToCny;
  const comparable =
    date !== null && date === hQuote.priceDate && date === hkdToCny.fxAsOfDate &&
    aQuote.priceCurrency === "CNY" && hQuote.priceCurrency === "HKD" &&
    aPrice !== null && hPrice !== null && fxRate !== null;
  return {
    aQuote,
    hQuote,
    hkdToCny,
    asOfDate: comparable ? date : null,
    premiumPct: comparable ? (aPrice / (hPrice * fxRate) - 1) * 100 : null,
  };
}

function sanitizeCacheName(ticker: string): string {
  return ticker.toUpperCase().replace(/[^A-Z0-9.-]/g, "_");
}

function markQuoteCached(quote: ValuationQuoteSnapshot): ValuationQuoteSnapshot {
  return quote.priceSource === "yahoo-live" ? { ...quote, priceSource: "yahoo-cache" } : quote;
}

function markFxCached(fx: CurrencyConversionAudit): CurrencyConversionAudit {
  return fx.fxSource === "yahoo-live" ? { ...fx, fxSource: "yahoo-cache" } : fx;
}

async function readCache(ticker: string): Promise<ValuationRawInputs | null> {
  try {
    const file = path.join(CACHE_DIR, `${sanitizeCacheName(ticker)}.json`);
    const raw = await fs.readFile(file, "utf-8");
    const parsed = JSON.parse(raw) as ValuationRawInputs;
    const age = Date.now() - new Date(parsed.fetchedAt).getTime();
    if (Number.isFinite(age) && age >= 0 && age < CACHE_TTL_MS) {
      const comparison = parsed.ahPriceComparison;
      return {
        ...parsed,
        quote: markQuoteCached(parsed.quote),
        currencyConversion: parsed.currencyConversion && markFxCached(parsed.currencyConversion),
        ahPriceComparison: comparison && {
          ...comparison,
          aQuote: markQuoteCached(comparison.aQuote),
          hQuote: markQuoteCached(comparison.hQuote),
          hkdToCny: markFxCached(comparison.hkdToCny),
        },
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function writeCache(data: ValuationRawInputs): Promise<void> {
  const file = path.join(CACHE_DIR, `${sanitizeCacheName(data.ticker)}.json`);
  const tmp = `${file}.tmp.${randomUUID()}`;
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf-8");
    await fs.rename(tmp, file);
  } catch {
    await fs.unlink(tmp).catch(() => {});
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

  const cross = findCrossMarketBenchmark(ticker);
  if (cross) {
    const companionTicker = cross.shareStructure?.companionTicker;
    const needsFx = cross.quoteCurrency === "HKD" || Boolean(companionTicker);
    const [quote, fxRates, companionQuote] = await Promise.all([
      fetchYahooQuote(cross.ticker, cross.quoteCurrency),
      needsFx ? fetchHkdToCnyRates() : Promise.resolve([]),
      companionTicker
        ? fetchYahooQuote(companionTicker, cross.market === "A股" ? "HKD" : "CNY")
        : Promise.resolve(null),
    ]);

    const hQuote = cross.quoteCurrency === "HKD" ? quote : companionQuote;
    const fxAudit = selectHkdToCnyRate(fxRates, hQuote?.priceDate ?? null);
    const currencyConversion: CurrencyConversionAudit = {
      ...(cross.quoteCurrency === "HKD"
        ? fxAudit
        : {
            reportingCurrency: cross.reportingCurrency,
            quoteCurrency: cross.quoteCurrency,
            fxRate: 1,
            fxPairLabel: "CNY = CNY",
            fxSource: "identity",
            fxAsOfDate: quote.priceDate,
            note: "A 股报价和财报的币种均为人民币。",
          }),
      filingReference: cross.filingReference,
    };
    const ahPriceComparison = companionQuote
      ? cross.market === "A股"
        ? compareAhPrices(quote, companionQuote, fxAudit)
        : compareAhPrices(companionQuote, quote, fxAudit)
      : undefined;

    const payload: ValuationRawInputs = {
      ticker: cross.ticker,
      cik: "",
      companyName: cross.companyName,
      englishName: cross.englishName,
      market: cross.market,
      businessModel: cross.businessModel,
      accountingStandard: cross.accountingStandard,
      currency: cross.reportingCurrency,
      secUrl: "",
      filingReference: cross.filingReference,
      currencyConversion,
      shareStructure: cross.shareStructure,
      ahPriceComparison,
      bankOrdinaryBasis: cross.bankOrdinaryBasis,
      quote,
      directFacts: cross.directFacts,
      fetchedAt: new Date().toISOString(),
    };

    const cacheable = quote.price !== null && currencyConversion.fxRate !== null &&
      (!companionTicker || (companionQuote?.price != null && fxAudit.fxRate !== null));
    if (cacheable) await writeCache(payload);

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": cacheable && !forceRefresh
          ? "public, s-maxage=300, stale-while-revalidate=900"
          : "no-store",
      },
    });
  }

  const cfg = SAMPLE_COMPANIES.find((c) => c.ticker === ticker);
  if (!cfg) {
    return NextResponse.json(
      {
        error: `暂不支持标的 ${ticker}，请从美股 12 家标杆或港股/A股跨市场标杆（0700.HK / 600036.SS / 3968.HK）中选择`,
      },
      { status: 404 }
    );
  }

  const [secSnap, quote] = await Promise.all([
    fetchSecCompanySnapshot(cfg),
    fetchYahooQuote(cfg.ticker, cfg.currency),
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

  const cashResolved = resolveVerifiedCash({
    cashVal: secSnap.balanceSheet.cashAndEquivalents,
    cashTag,
    shortTermInvestmentsVal: extra.shortTermInvestments,
    shortTermInvestmentsTag: extra.shortTermInvestmentsTag,
  });

  const quarters = secSnap.quarters;
  const last4 = quarters.slice(-4);
  const latestQ = quarters[quarters.length - 1];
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

  const yoyVals = last4
    .map((q) => q.revenueYoYPct)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const historicalRevenueYoYPct =
    yoyVals.length > 0
      ? Math.round(
          (yoyVals.reduce((a, b) => a + b, 0) / yoyVals.length) * 10
        ) / 10
      : null;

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
    market: "美股",
    businessModel: cfg.businessModel,
    accountingStandard: "US-GAAP",
    currency: cfg.currency,
    secUrl: secSnap.secUrl,
    filingReference: {
      announcementTitle: `SEC EDGAR ${latestFilingForm} 官方 XBRL 申报`,
      reportPeriod: flowPeriodLabel,
      filingDate: latestFiledDate,
      disclosureExchange: "美国证监会（SEC EDGAR）",
      searchUrl: secSnap.secUrl,
    },
    currencyConversion: {
      reportingCurrency: "USD",
      quoteCurrency: "USD",
      fxRate: 1,
      fxPairLabel: "USD = USD",
      fxSource: "identity",
      fxAsOfDate: quote.priceDate,
      note: "美股报价与 SEC 财报均以美元（USD）计价，无需汇率折算。",
    },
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
