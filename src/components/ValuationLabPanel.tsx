"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookmarkPlus,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileSpreadsheet,
  Globe2,
  History,
  Info,
  Landmark,
  RefreshCw,
  Scale,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  Wallet,
} from "lucide-react";
import { SAMPLE_COMPANIES, formatMoneyCompact } from "@/lib/sec-edgar";
import {
  CROSS_MARKET_BENCHMARKS,
  findCrossMarketBenchmark,
} from "@/lib/cross-market-filings";
import {
  HOUSEHOLD_INPUT_STORAGE_KEY,
  SAVED_VALUATIONS_STORAGE_KEY,
  readSavedHouseholdProfile,
  type SavedHouseholdProfile,
} from "@/lib/portfolio-context";
import {
  readPersonalStorageSnapshot,
  subscribePersonalStorage,
  writePersonalStorage,
} from "@/lib/personal-learning-sync";
import {
  PORTFOLIO_RISK_FACTORS,
  evaluateHouseholdPortfolioExposure,
  evaluatePortfolioOverlap,
  evaluateValuation,
  type CashFlowBasis,
  type CurrencyCode,
  type CurrencyConversionAudit,
  type RiskFactorId,
  type SavedValuationSnapshot,
  type TerminalValueMode,
  type ValuationRawInputs,
} from "@/lib/valuation-engine";

export interface ValuationLabPanelProps {
  initialTicker?: string;
  onJumpToFiling?: (ticker: string) => void;
}

const RISK_STORAGE_KEY = "dailydesk_portfolio_risk_factors_v1";

function currencySymbol(ccy: CurrencyCode | string | null | undefined): string {
  if (ccy === "CNY") return "¥";
  if (ccy === "HKD") return "HK$";
  return "$";
}

function fmtPct(v: number | null | undefined, showSign = false, digits = 1): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const sign = showSign && v > 0 ? "+" : "";
  return `${sign}${v.toFixed(digits)}%`;
}

function fmtShares(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B 股`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M 股`;
  return `${v.toLocaleString("en-US")} 股`;
}

function cnyMillions(value: number | null): string {
  return value === null ? "—" : `${(value / 1e6).toLocaleString("zh-CN")} 百万元`;
}

function exactShares(value: number | null): string {
  return value === null ? "—" : `${value.toLocaleString("zh-CN")} 股`;
}

function FilingFactGrid({ rows }: { rows: Array<[string, string]> }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-[11px] text-muted">{label}</dt>
          <dd className="font-numeric mt-0.5 text-[13px] font-semibold text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function calendarDate(daysAhead = 0): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(
    Date.now() + daysAhead * 86_400_000
  );
}

function readSavedValuations(): SavedValuationSnapshot[] {
  const raw = localStorage.getItem(SAVED_VALUATIONS_STORAGE_KEY);
  const parsed: unknown = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(parsed)) return [];

  return parsed.filter((record): record is SavedValuationSnapshot =>
    record !== null && typeof record === "object" &&
    typeof record.id === "string" && typeof record.ticker === "string" &&
    typeof record.companyName === "string" && typeof record.savedAt === "string" &&
    typeof record.reportPeriodLabel === "string" && typeof record.userPriceThesis === "string" &&
    typeof record.nextReviewDate === "string" &&
    (record.quotePrice === null || Number.isFinite(record.quotePrice)) &&
    (record.fxRate === null || Number.isFinite(record.fxRate)) &&
    Number.isFinite(record.discountRatePct) && Number.isFinite(record.perpetualGrowthPct) &&
    Number.isFinite(record.assumedCagrPct)
  );
}

function quoteSourceLabel(source: ValuationRawInputs["quote"]["priceSource"] | undefined): string {
  switch (source) {
    case "manual-override": return "人工演练价";
    case "yahoo-cache": return "Yahoo 缓存报价";
    case "yahoo-live": return "Yahoo 最新可得报价";
    default: return "报价缺失";
  }
}

function formatQuote(quote: ValuationRawInputs["quote"]): string {
  if (quote.price === null) return "报价缺失";
  return `${quote.priceCurrency} ${quote.price.toFixed(2)}（${quote.priceDate}）`;
}

function fxSourceLabel(source: CurrencyConversionAudit["fxSource"] | undefined): string {
  switch (source) {
    case "manual-override": return "人工演练汇率";
    case "yahoo-cache": return "Yahoo 缓存汇率";
    case "yahoo-live": return "Yahoo 汇率";
    case "identity": return "同币种";
    default: return "汇率缺失";
  }
}

function SnapshotDetails({ snapshot }: { snapshot: SavedValuationSnapshot }) {
  const { inputs, evaluation } = snapshot;
  const isBank = snapshot.modelKind === "bank_pb_roe";
  const cashFlowLabel = snapshot.cashFlowBasis === "owner_fcf_ex_sbc" ? "扣除股份酬金" : "股权侧自由现金流";
  const result = isBank
    ? fmtPct(snapshot.impliedBankRoePct)
    : evaluation?.activeReverse?.boundHit === "above_max" ? "> +120%"
    : evaluation?.activeReverse?.boundHit === "below_min" ? "< −40%"
    : fmtPct(snapshot.impliedFiveYearCagrPct, true);
  const fx = inputs?.currencyConversion;
  const filing = inputs?.filingReference;
  const rows: Array<[string, string]> = [
    ["财报期间", snapshot.reportPeriodLabel],
    ["保存时的股价", snapshot.quotePrice != null
      ? `${snapshot.quoteCurrency} ${snapshot.quotePrice.toFixed(2)}` : "—"],
    ["财报币种", snapshot.reportingCurrency],
    ["股权要求回报率", fmtPct(snapshot.discountRatePct)],
  ];
  if (inputs) {
    rows.push(["股价来源与日期", `${quoteSourceLabel(inputs.quote.priceSource)} · ${inputs.quote.priceDate ?? "—"}`]);
  }
  if (snapshot.quoteCurrency !== snapshot.reportingCurrency && snapshot.fxRate != null) {
    rows.push([
      "保存时的汇率",
      `1 ${snapshot.quoteCurrency} = ${snapshot.fxRate.toFixed(6)} ${snapshot.reportingCurrency}`,
    ]);
    if (fx) rows.push(["汇率来源与日期", `${fxSourceLabel(fx.fxSource)} · ${fx.fxAsOfDate ?? "—"}`]);
  }
  if (isBank) {
    rows.push(
      ["永续增速", fmtPct(snapshot.perpetualGrowthPct)],
      ["隐含长期 ROE", result],
    );
    if (evaluation?.bankPbRoe?.actualPb != null) {
      rows.push(["当时市净率", `${evaluation.bankPbRoe.actualPb.toFixed(2)}×`]);
    }
  } else {
    rows.push(
      ["现金流口径", cashFlowLabel],
      ["期末估值假设", snapshot.terminalMode === "exit_multiple"
        ? `退出市现率 ${snapshot.exitMultiple}×`
        : `永续增速 ${fmtPct(snapshot.perpetualGrowthPct)}`],
      ["敏感性测算假设增速", fmtPct(snapshot.assumedCagrPct, true)],
      ["隐含 5 年年化增速", result],
    );
    if (evaluation?.activeBaseFcf != null) {
      rows.push([
        "当时的基期现金流",
        formatMoneyCompact(evaluation.activeBaseFcf, snapshot.reportingCurrency),
      ]);
    }
    if (evaluation?.singleVarPoint?.impliedSharePrice != null) {
      rows.push([
        "当时假设对应的每股估值",
        `${snapshot.quoteCurrency} ${evaluation.singleVarPoint.impliedSharePrice.toFixed(2)}`,
      ]);
    }
  }

  return (
    <div className="mt-3 space-y-3 border-t border-rule pt-3">
      <FilingFactGrid rows={rows} />
      {evaluation && (
        <p className="text-[12px] leading-[1.65] text-muted">
          {evaluation.bankPbRoe?.interpretation ?? evaluation.activeReverse?.note}
        </p>
      )}
      {filing?.documentUrl && (
        <a href={filing.documentUrl} target="_blank" rel="noopener noreferrer" className="text-[12px] font-medium text-brand hover:underline">
          打开保存时使用的年报
        </a>
      )}
    </div>
  );
}

export function ValuationLabPanel({
  initialTicker = "NVDA",
  onJumpToFiling,
}: ValuationLabPanelProps) {
  const [ticker, setTicker] = useState<string>(initialTicker.toUpperCase());
  const [rawData, setRawData] = useState<ValuationRawInputs | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Manual override price & FX rate (for offline fallback or classroom stress tests)
  const [manualPriceInput, setManualPriceInput] = useState<string>("");
  const [useManualPrice, setUseManualPrice] = useState<boolean>(false);
  const [manualFxInput, setManualFxInput] = useState<string>("");
  const [useManualFx, setUseManualFx] = useState<boolean>(false);

  // Equity-side Reverse DCF & Sensitivity Assumptions
  const [cashFlowBasis, setCashFlowBasis] =
    useState<CashFlowBasis>("standard_fcf");
  const [terminalMode, setTerminalMode] =
    useState<TerminalValueMode>("exit_multiple");
  const [discountRatePct, setDiscountRatePct] = useState<number>(10.0);
  const [exitMultiple, setExitMultiple] = useState<number>(20);
  const [perpetualGrowthPct, setPerpetualGrowthPct] = useState<number>(3.0);
  const [assumedCagrPct, setAssumedCagrPct] = useState<number>(15.0);

  const [householdProfile, setHouseholdProfile] = useState<SavedHouseholdProfile | null>(null);
  const [selectedRiskFactors, setSelectedRiskFactors] = useState<RiskFactorId[]>([]);
  const [savedValuations, setSavedValuations] = useState<SavedValuationSnapshot[]>([]);
  const [journalExpanded, setJournalExpanded] = useState(true);
  const [reviewedSnapshotId, setReviewedSnapshotId] = useState<string | null>(null);
  const [userThesis, setUserThesis] = useState("");
  const [nextReviewDate, setNextReviewDate] = useState(() => calendarDate(90));
  const [journalStatus, setJournalStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const quoteRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    const syncSavedData = () => {
      setHouseholdProfile(readSavedHouseholdProfile());
      try {
        setSavedValuations(readSavedValuations());
      } catch {
        setSavedValuations([]);
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === HOUSEHOLD_INPUT_STORAGE_KEY) syncSavedData();
    };
    syncSavedData();
    try {
      const savedRisk: unknown = JSON.parse(localStorage.getItem(RISK_STORAGE_KEY) ?? "[]");
      if (Array.isArray(savedRisk)) {
        setSelectedRiskFactors(PORTFOLIO_RISK_FACTORS.filter((factor) =>
          savedRisk.includes(factor.id)
        ).map((factor) => factor.id));
      }
    } catch {
      // The practice checklist is usable without local storage.
    }
    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", syncSavedData);
    const unsubscribe = subscribePersonalStorage(syncSavedData);
    return () => {
      unsubscribe();
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", syncSavedData);
    };
  }, []);

  useEffect(() => {
    setTicker(initialTicker.toUpperCase());
  }, [initialTicker]);

  const toggleRiskFactor = (id: RiskFactorId) => {
    const next = selectedRiskFactors.includes(id)
      ? selectedRiskFactors.filter((factor) => factor !== id)
      : [...selectedRiskFactors, id];
    setSelectedRiskFactors(next);
    try {
      localStorage.setItem(RISK_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // The practice checklist is usable without local storage.
    }
  };

  const loadValuation = useCallback(async (targetTicker: string, refresh = false) => {
    quoteRequest.current?.abort();
    const request = new AbortController();
    quoteRequest.current = request;
    setLoading(true);
    setError(null);
    setRawData(null);
    setUseManualPrice(false);
    setManualPriceInput("");
    setUseManualFx(false);
    setManualFxInput("");
    try {
      const query = new URLSearchParams({ ticker: targetTicker });
      if (refresh) query.set("refresh", "1");
      const res = await fetch(`/api/earnings/valuation?${query}`, {
        cache: "no-store",
        signal: request.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as ValuationRawInputs;
      if (request.signal.aborted) return;
      setRawData(data);
      setManualPriceInput(data.quote.price?.toString() ?? "");
      setManualFxInput(data.currencyConversion?.fxRate?.toString() ?? "");
    } catch {
      if (!request.signal.aborted) setError(`暂时无法获取 ${targetTicker} 的估值数据。`);
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadValuation(ticker);
    return () => quoteRequest.current?.abort();
  }, [ticker, loadValuation]);

  const effectiveInputs = useMemo<ValuationRawInputs | null>(() => {
    if (!rawData || rawData.ticker !== ticker) return null;
    const quoteCurrency = rawData.currencyConversion?.quoteCurrency ??
      rawData.quote.priceCurrency ?? rawData.currency;
    const assumedPrice = Number(manualPriceInput);
    const validPrice = Number.isFinite(assumedPrice) && assumedPrice > 0;
    const quote = useManualPrice ? {
      price: validPrice ? assumedPrice : null,
      priceDate: validPrice ? calendarDate() : null,
      priceCurrency: quoteCurrency,
      priceSource: validPrice ? "manual-override" as const : "unavailable" as const,
      quoteNote: validPrice ? "采用你输入的演练股价。" : "请输入正数股价。",
    } : rawData.quote;

    const conversion = rawData.currencyConversion;
    const assumedFx = Number(manualFxInput);
    const validFx = Number.isFinite(assumedFx) && assumedFx > 0;
    const currencyConversion = useManualFx && conversion && quoteCurrency !== rawData.currency
      ? {
          ...conversion,
          fxRate: validFx ? assumedFx : null,
          fxPairLabel: `${quoteCurrency} → ${rawData.currency}`,
          fxSource: validFx ? "manual-override" as const : "unavailable" as const,
          fxAsOfDate: validFx ? calendarDate() : null,
          note: validFx ? "日期为人工演练汇率的录入日。" : "请输入正数汇率。",
        }
      : conversion;

    return { ...rawData, quote, currencyConversion };
  }, [rawData, ticker, useManualPrice, manualPriceInput, useManualFx, manualFxInput]);

  const evaluation = useMemo(() => {
    if (!effectiveInputs) return null;
    return evaluateValuation(effectiveInputs, {
      cashFlowBasis,
      discountRatePct,
      terminalMode,
      exitMultiple,
      perpetualGrowthPct,
      assumedCagrPct,
      projectionYears: 5,
    });
  }, [
    effectiveInputs,
    cashFlowBasis,
    discountRatePct,
    terminalMode,
    exitMultiple,
    perpetualGrowthPct,
    assumedCagrPct,
  ]);

  useEffect(() => {
    if (rawData?.directFacts.ttmSbc === null || rawData?.businessModel === "银行与金融") {
      setCashFlowBasis("standard_fcf");
    }
  }, [rawData]);

  // Match the initial slider to the quoted valuation when a new ticker loads.
  useEffect(() => {
    const implied = evaluation?.reverseStandardFcf;
    if (implied?.solved && implied.impliedCagrPct !== null) {
      setAssumedCagrPct(Math.max(-10, Math.min(50, Math.round(implied.impliedCagrPct))));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawData?.ticker]);

  const benchmark = findCrossMarketBenchmark(ticker);
  const activeMarket = effectiveInputs?.market ?? benchmark?.market ?? "美股";
  const activeQuoteCurrency = (effectiveInputs?.currencyConversion?.quoteCurrency ??
    effectiveInputs?.quote.priceCurrency ?? benchmark?.quoteCurrency ?? "USD") as CurrencyCode;
  const activeQuoteSymbol = currencySymbol(activeQuoteCurrency);
  const needsFxConversion = effectiveInputs !== null &&
    activeQuoteCurrency !== effectiveInputs.currency;
  const filing = effectiveInputs?.filingReference ?? benchmark?.filingReference;
  const facts = effectiveInputs?.directFacts;
  const cashFlow = facts?.annualCashFlowDetails;
  const ordinaryShares = facts?.ordinarySharesAtPeriodEnd;
  const ordinaryBank = effectiveInputs?.bankOrdinaryBasis;
  const overlap = useMemo(
    () => evaluatePortfolioOverlap(ticker, selectedRiskFactors),
    [ticker, selectedRiskFactors]
  );
  const householdDiagnosis = householdProfile?.source === "saved_sandbox" && effectiveInputs
    ? evaluateHouseholdPortfolioExposure({
        ticker: effectiveInputs.ticker,
        companyName: effectiveInputs.companyName,
        market: activeMarket,
        businessModel: effectiveInputs.businessModel,
        profile: householdProfile,
      })
    : null;

  const updateJournal = (update: (current: SavedValuationSnapshot[]) => SavedValuationSnapshot[]) => {
    try {
      const next = update(readSavedValuations());
      writePersonalStorage("savedValuations", next);
      if (readPersonalStorageSnapshot("savedValuations") !== JSON.stringify(next)) {
        throw new Error("Could not persist valuation snapshots");
      }
      return true;
    } catch {
      setJournalStatus({ text: "浏览器未能写入估值日志。", error: true });
      return false;
    }
  };

  const handleSaveSnapshot = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!effectiveInputs || !evaluation?.verifiable) return;
    const thesis = userThesis.trim();
    if (!thesis || !nextReviewDate) {
      setJournalStatus({ text: "请填写价格判断和复查日。", error: true });
      return;
    }
    const snap: SavedValuationSnapshot = {
      id: crypto.randomUUID?.() ?? `val:${Date.now()}:${Math.random()}`,
      savedAt: new Date().toISOString(),
      ticker: effectiveInputs.ticker,
      companyName: effectiveInputs.companyName,
      market: activeMarket,
      modelKind: evaluation.modelKind,
      quotePrice: effectiveInputs.quote.price,
      quoteCurrency: activeQuoteCurrency,
      reportingCurrency: effectiveInputs.currency,
      fxRate: effectiveInputs.currencyConversion?.fxRate ?? (needsFxConversion ? null : 1),
      reportPeriodLabel: effectiveInputs.directFacts.flowPeriodLabel,
      cashFlowBasis,
      terminalMode,
      discountRatePct,
      exitMultiple,
      perpetualGrowthPct,
      assumedCagrPct,
      impliedFiveYearCagrPct: evaluation.activeReverse?.impliedCagrPct ?? null,
      impliedBankRoePct: evaluation.bankPbRoe?.impliedSustainableRoePct ?? null,
      userPriceThesis: thesis,
      nextReviewDate,
      inputs: effectiveInputs,
      evaluation,
    };
    if (updateJournal((current) => [snap, ...current])) {
      setUserThesis("");
      setJournalExpanded(true);
      setJournalStatus({ text: "已保存估值快照。解锁后自动同步。" });
    }
  };

  const handleDeleteSnapshot = (id: string) => {
    if (updateJournal((current) => current.filter((snapshot) => snapshot.id !== id))) {
      setJournalStatus({ text: "已删除估值快照。" });
    }
  };

  return (
    <div className="space-y-6">
      {/* Intro & Cross-Market + US Selector */}
      <div className="space-y-4 rounded-[10px] border border-rule bg-inset p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-brand">
              <Scale className="h-4 w-4" />
              美股 × 港股 × A股 跨市场反向估值与敏感性实验室 · 「好公司 ≠ 好价格」
            </div>
            <h2 className="font-editorial mt-1 text-[22px] font-bold text-ink sm:text-[26px]">
              从完整财报反推股价里包含的预期
            </h2>
            <p className="reading-measure mt-1 text-[13.5px] leading-[1.65] text-muted">
              跟读英伟达、腾讯和招商银行的原表，再看当前股价需要怎样的现金流增速或银行股东回报来支撑。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {benchmark && filing?.documentUrl ? (
              <a
                href={filing.documentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[6px] border border-brand bg-brand-wash px-3 text-[12.5px] font-semibold text-brand transition hover:bg-brand hover:text-on-brand"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                打开 FY2024 完整年报 PDF
              </a>
            ) : (
              !benchmark && onJumpToFiling && (
                <button
                  type="button"
                  onClick={() => onJumpToFiling(ticker)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[6px] border border-brand bg-brand-wash px-3 text-[12.5px] font-semibold text-brand transition hover:bg-brand hover:text-on-brand"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  查看 {ticker} SEC 完整原表
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => void loadValuation(ticker, true)}
              disabled={loading}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[6px] border border-control bg-surface px-3 text-[12.5px] font-medium text-ink hover:bg-paper disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              刷新报价与汇率
            </button>
          </div>
        </div>

        {/* Cross-Market Featured Bar (NVDA + Tencent + CMB A/H) */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-brand">
            <Globe2 className="h-3.5 w-3.5" />
            三地跨市场原表复算标杆（港股 / A股经审计 FY2024 年报）
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {CROSS_MARKET_BENCHMARKS.map((b) => {
              const selected = b.ticker === ticker;
              return (
                <button
                  key={b.ticker}
                  type="button"
                  onClick={() => setTicker(b.ticker)}
                  className={`rounded-[8px] border px-3.5 py-2.5 text-left transition ${
                    selected
                      ? "border-brand bg-brand-wash ring-1 ring-brand/40"
                      : "border-rule bg-surface hover:bg-paper"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-numeric font-bold text-ink">
                      {b.ticker}
                    </span>
                    <span className="rounded bg-inset px-1.5 py-0.5 text-[10px] font-semibold text-brand">
                      {b.market} · {b.quoteCurrency}报价 / {b.reportingCurrency}财报
                    </span>
                  </div>
                  <div className="mt-1 text-[13.5px] font-semibold text-ink">
                    {b.companyName}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-muted">
                    {b.accountingStandard}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 12 US SEC Companies */}
        <div className="space-y-2 border-t border-rule pt-3">
          <div className="text-[11.5px] font-semibold text-muted">
            美股 SEC EDGAR 12 家官方 XBRL 标杆（USD 报价 / US-GAAP）
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {SAMPLE_COMPANIES.map((c) => {
              const selected = c.ticker === ticker;
              return (
                <button
                  key={c.ticker}
                  type="button"
                  onClick={() => setTicker(c.ticker)}
                  className={`rounded-[8px] border px-3 py-2 text-left transition ${
                    selected
                      ? "border-brand bg-brand-wash"
                      : "border-rule bg-surface hover:bg-paper"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-numeric font-bold text-ink">
                      {c.ticker}
                    </span>
                    <span className="text-[10px] text-muted">
                      {c.businessModel.slice(0, 2)}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[13px] font-medium text-ink">
                    {c.companyName}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Loading / Error State */}
      {loading ? (
        <div className="space-y-4">
          <div className="h-28 animate-pulse rounded-[10px] bg-inset" />
          <div className="h-64 animate-pulse rounded-[10px] bg-inset" />
        </div>
      ) : error ? (
        <div className="rounded-[10px] bg-danger-wash p-6 text-center text-[14px] text-danger">
          {error}
        </div>
      ) : effectiveInputs && evaluation ? (
        <div className="space-y-6">
          {/* Provenance, FX Audit & Verification Strip */}
          <div className="space-y-4 rounded-[10px] border border-rule bg-surface p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="rounded bg-brand px-2 py-0.5 font-semibold text-on-brand">
                    {activeMarket} · {effectiveInputs.businessModel}
                  </span>
                  {effectiveInputs.accountingStandard && (
                    <span className="rounded bg-inset px-2 py-0.5 font-medium text-ink">
                      {effectiveInputs.accountingStandard}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
                      evaluation.verifiable
                        ? "bg-brand-wash text-brand"
                        : "bg-caution-wash text-caution"
                    }`}
                  >
                    {evaluation.verifiable ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {effectiveInputs.quote.priceSource === "manual-override" || effectiveInputs.currencyConversion?.fxSource === "manual-override"
                          ? "人工演练"
                          : `财报币种 ${effectiveInputs.currency}`}
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5" />
                        口径受限 / 待补报价或汇率
                      </>
                    )}
                  </span>
                  <span className="rounded bg-inset px-2 py-0.5 font-medium text-ink">
                    {effectiveInputs.directFacts.flowPeriodLabel}
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline gap-3">
                  <h3 className="font-editorial text-[24px] font-bold text-ink">
                    {effectiveInputs.companyName}（{effectiveInputs.ticker}）
                  </h3>
                  <span className="font-numeric text-[24px] font-bold text-brand">
                    {effectiveInputs.quote.price !== null
                      ? `${activeQuoteSymbol}${effectiveInputs.quote.price.toFixed(2)}`
                      : "未获取报价"}
                  </span>
                  <span className="font-numeric text-[12px] text-muted">
                    {quoteSourceLabel(effectiveInputs.quote.priceSource)}
                    {effectiveInputs.quote.priceDate && ` · ${effectiveInputs.quote.priceDate}`}
                  </span>
                </div>
                {effectiveInputs.quote.price === null && (
                  <p className="text-[12px] text-muted">{effectiveInputs.quote.quoteNote}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 rounded-[8px] border border-rule bg-paper px-3 py-2 text-[12.5px] text-muted">
                  演练股价（{activeQuoteCurrency}）
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={manualPriceInput}
                    onChange={(event) => {
                      setManualPriceInput(event.target.value);
                      setUseManualPrice(true);
                    }}
                    placeholder="输入股价"
                    className="font-numeric w-24 rounded border border-control bg-surface px-2 py-1 text-right text-ink"
                  />
                </label>
                {useManualPrice && rawData?.quote.price != null && (
                  <button
                    type="button"
                    onClick={() => {
                      setUseManualPrice(false);
                      setManualPriceInput(rawData.quote.price?.toString() ?? "");
                    }}
                    className="text-[12px] font-medium text-brand hover:underline"
                  >
                    恢复市场报价
                  </button>
                )}

                {needsFxConversion && (
                  <label className="flex items-center gap-2 rounded-[8px] border border-rule bg-paper px-3 py-2 text-[12.5px] text-muted">
                    1 {activeQuoteCurrency} 兑多少 {effectiveInputs.currency}
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={manualFxInput}
                      onChange={(event) => {
                        setManualFxInput(event.target.value);
                        setUseManualFx(true);
                      }}
                      placeholder="输入汇率"
                      className="font-numeric w-24 rounded border border-control bg-surface px-2 py-1 text-right text-ink"
                    />
                  </label>
                )}
                {useManualFx && rawData?.currencyConversion?.fxRate != null && (
                  <button
                    type="button"
                    onClick={() => {
                      setUseManualFx(false);
                      setManualFxInput(rawData.currencyConversion?.fxRate?.toString() ?? "");
                    }}
                    className="text-[12px] font-medium text-brand hover:underline"
                  >
                    恢复市场汇率
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-3 border-t border-rule pt-3 md:grid-cols-2">
              {filing && (
                <div className="rounded-[8px] border border-rule bg-paper px-3.5 py-2.5 text-[12px] leading-[1.6]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{filing.announcementTitle}</span>
                    <a
                      href={filing.searchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
                    >
                      官方检索 <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <p className="mt-0.5 text-muted">
                    {filing.disclosureExchange} · {filing.filingDate || "—"} · {filing.reportPeriod}
                  </p>
                  {filing.documentUrl && filing.sections && (
                    <details className="mt-2 border-t border-rule pt-2">
                      <summary className="cursor-pointer font-medium text-brand">按页核对原表科目</summary>
                      <ul className="mt-2 space-y-1.5">
                        {filing.sections.map((section) => (
                          <li key={section.label} className="flex flex-wrap justify-between gap-x-3">
                            <a
                              href={`${section.documentUrl ?? filing.documentUrl}#page=${section.pdfPage}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-brand hover:underline"
                            >
                              {section.label}
                            </a>
                            <span className="text-muted">{section.location}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              )}

              {effectiveInputs.currencyConversion && (
                <div className="rounded-[8px] border border-rule bg-paper px-3.5 py-2.5 text-[12px] leading-[1.6]">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-ink">
                    <span>{activeQuoteCurrency} 报价 · {effectiveInputs.currency} 财报</span>
                    <span className="font-numeric text-brand">
                      {needsFxConversion && effectiveInputs.currencyConversion.fxRate !== null
                        ? `1 ${activeQuoteCurrency} = ${effectiveInputs.currencyConversion.fxRate.toFixed(6)} ${effectiveInputs.currency}`
                        : fxSourceLabel(effectiveInputs.currencyConversion.fxSource)}
                    </span>
                  </div>
                  {needsFxConversion && (
                    <p className="mt-1 text-muted">
                      {fxSourceLabel(effectiveInputs.currencyConversion.fxSource)} · {effectiveInputs.currencyConversion.fxPairLabel}
                      {effectiveInputs.currencyConversion.fxAsOfDate && ` · ${effectiveInputs.currencyConversion.fxAsOfDate}`}
                    </p>
                  )}
                  <p className="mt-1 text-muted">{effectiveInputs.currencyConversion.note}</p>
                </div>
              )}
            </div>

            {effectiveInputs.shareStructure && (
              <div className="rounded-[8px] border border-rule bg-inset px-4 py-3 text-[12.5px] leading-[1.65]">
                <div className="font-semibold text-ink">A 股与 H 股普通股股本</div>
                <div className="font-numeric mt-1 flex flex-wrap gap-x-5 gap-y-1 text-ink">
                  A 股 {effectiveInputs.shareStructure.aShares.toLocaleString("zh-CN")} 股
                  <span>H 股 {effectiveInputs.shareStructure.hShares.toLocaleString("zh-CN")} 股</span>
                  <strong className="text-brand">合计 {effectiveInputs.shareStructure.totalOrdinaryShares.toLocaleString("zh-CN")} 股</strong>
                </div>
                <p className="mt-2 text-muted">{effectiveInputs.shareStructure.note}</p>
                {effectiveInputs.ahPriceComparison && (
                  <div className="mt-2 border-t border-rule pt-2">
                    {effectiveInputs.ahPriceComparison.premiumPct != null ? (
                      <p className="font-medium text-ink">
                        同日 A/H 溢价 {fmtPct(effectiveInputs.ahPriceComparison.premiumPct, true)}
                        {" · "}{effectiveInputs.ahPriceComparison.asOfDate}
                      </p>
                    ) : (
                      <p className="text-muted">等待同日的 A 股、H 股报价和港币兑人民币汇率。</p>
                    )}
                    <p className="mt-0.5 text-muted">
                      Yahoo 行情 · A 股 {formatQuote(effectiveInputs.ahPriceComparison.aQuote)} · H 股 {formatQuote(effectiveInputs.ahPriceComparison.hQuote)}
                      {effectiveInputs.ahPriceComparison.hkdToCny.fxRate !== null && (
                        <> · 汇率 {effectiveInputs.ahPriceComparison.hkdToCny.fxRate.toFixed(6)}（{effectiveInputs.ahPriceComparison.hkdToCny.fxAsOfDate}）</>
                      )}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Flow Period Fallback / Accounting Note */}
            {effectiveInputs.directFacts.flowFallbackNote &&
              effectiveInputs.directFacts.flowPeriodValid && (
                <div className="flex items-start gap-2 rounded-[8px] border border-caution/30 bg-caution-wash px-3.5 py-2.5 text-[12.5px] leading-[1.6] text-caution">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{effectiveInputs.directFacts.flowFallbackNote}</span>
                </div>
              )}

            <div className="grid gap-4 border-t border-rule pt-4 lg:grid-cols-2">
              <div className="space-y-3 rounded-[8px] border border-rule bg-paper p-4">
                <h4 className="text-[13px] font-semibold text-ink">
                  {benchmark ? "跟着年报复算" : "SEC 原表科目"} · {effectiveInputs.currency}
                </h4>
                {cashFlow && ordinaryShares && facts ? (
                  <>
                    <p className="text-[12px] leading-[1.65] text-muted">
                      先到现金流量表找经营现金流，再看投资活动里实际支付的资产购建款，以及融资活动里的租赁本金和利息。
                    </p>
                    <FilingFactGrid rows={[
                      ["营业收入", cnyMillions(facts.ttmRevenue)],
                      ["归母净利润", cnyMillions(facts.ttmNetIncome)],
                      ["经营现金流（OCF）", cnyMillions(facts.ttmOperatingCashFlow)],
                      ["披露资本开支（CapEx）", cnyMillions(facts.ttmCapex)],
                      ["管理层自由现金流（FCF）", cnyMillions(cashFlow.managementFcf)],
                      ["资产购建现金支付", cnyMillions(cashFlow.cashAssetPurchases)],
                      ["租赁本金支付", cnyMillions(cashFlow.leasePrincipalPaid)],
                      ["现金利息支付", cnyMillions(cashFlow.interestPaid)],
                      ["股份酬金（SBC）", cnyMillions(facts.ttmSbc)],
                      ["期末归母权益", cnyMillions(facts.stockholdersEquity)],
                      ["现金及现金等价物", cnyMillions(facts.cashAndEquivalents)],
                      ["流动定期存款", cnyMillions(facts.shortTermInvestments)],
                      ["短期借款和应付票据", cnyMillions(facts.shortTermDebt)],
                      ["长期借款和应付票据", cnyMillions(facts.longTermDebt)],
                    ]} />
                    <div className="space-y-2 border-t border-rule pt-2">
                      <FilingFactGrid rows={[
                        ["年内加权稀释股数", exactShares(facts.dilutedShares)],
                        ["年末已发行普通股", exactShares(ordinaryShares.issuedShares)],
                        ["减 年末回购待注销股数", exactShares(ordinaryShares.repurchasedPendingCancellation)],
                        ["减 股份奖励计划持股", exactShares(ordinaryShares.heldForShareAwards)],
                        ["估值采用的年末在外股数", exactShares(ordinaryShares.outstandingShares)],
                      ]} />
                      <p className="text-[12px] leading-[1.65] text-muted">
                        年内加权稀释股数用于每股收益。这里用 FY2024 年末在外股数配合所选报价估算市值。
                      </p>
                    </div>
                  </>
                ) : ordinaryBank && facts ? (
                  <>
                    <p className="text-[12px] leading-[1.65] text-muted">
                      在资产负债表从归母权益减掉优先股和永续债。在每股收益附注对净利润作对应扣减。
                    </p>
                    <table className="w-full text-left text-[12px]">
                      <caption className="sr-only">招行普通股权益，人民币百万元</caption>
                      <thead className="text-muted">
                        <tr className="border-b border-rule">
                          <th scope="col" className="py-1.5 font-medium">人民币百万元</th>
                          <th scope="col" className="py-1.5 text-right font-medium">期初</th>
                          <th scope="col" className="py-1.5 text-right font-medium">期末</th>
                        </tr>
                      </thead>
                      <tbody>
                        {([
                          ["归母权益", ordinaryBank.beginningShareholdersEquity, ordinaryBank.totalShareholdersEquity],
                          ["减 优先股", ordinaryBank.preferenceEquity, ordinaryBank.preferenceEquity],
                          ["减 永续债", ordinaryBank.beginningPerpetualEquity, ordinaryBank.endingPerpetualEquity],
                          ["普通股权益", ordinaryBank.beginningOrdinaryEquity, ordinaryBank.endingOrdinaryEquity],
                        ] as const).map(([label, open, close]) => (
                          <tr key={label} className="border-b border-rule">
                            <th scope="row" className="py-1.5 font-medium text-ink">{label}</th>
                            <td className="font-numeric py-1.5 text-right">{(open / 1e6).toLocaleString("zh-CN")}</td>
                            <td className="font-numeric py-1.5 text-right">{(close / 1e6).toLocaleString("zh-CN")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <FilingFactGrid rows={[
                      [effectiveInputs.market === "A股" ? "营业收入（CAS）" : "营业净收入（IFRS）", cnyMillions(facts.ttmRevenue)],
                      ["归母净利润", cnyMillions(ordinaryBank.netProfitToBankShareholders)],
                      ["减 优先股股息", cnyMillions(ordinaryBank.preferenceDividends)],
                      ["减 永续债利息", cnyMillions(ordinaryBank.perpetualInterest)],
                      ["归属于普通股股东的净利润", cnyMillions(ordinaryBank.netProfitToOrdinaryShareholders)],
                    ]} />
                  </>
                ) : (
                  <>
                    <FilingFactGrid rows={[
                      ["营收", formatMoneyCompact(effectiveInputs.directFacts.ttmRevenue, effectiveInputs.currency)],
                      ["经营现金流", formatMoneyCompact(effectiveInputs.directFacts.ttmOperatingCashFlow, effectiveInputs.currency)],
                      ["资本开支", formatMoneyCompact(effectiveInputs.directFacts.ttmCapex, effectiveInputs.currency)],
                      ["股份酬金（SBC）", formatMoneyCompact(effectiveInputs.directFacts.ttmSbc, effectiveInputs.currency)],
                      ["稀释股本", fmtShares(effectiveInputs.directFacts.dilutedShares)],
                      ["核验总现金", formatMoneyCompact(evaluation.derived.totalCash, effectiveInputs.currency)],
                      ["核验总债务", formatMoneyCompact(evaluation.derived.totalDebt, effectiveInputs.currency)],
                      ["期末股东权益", formatMoneyCompact(effectiveInputs.directFacts.stockholdersEquity, effectiveInputs.currency)],
                    ]} />
                    <p className="text-[12px] text-muted">{effectiveInputs.directFacts.cashBasisNote}</p>
                  </>
                )}
              </div>

              <div className="space-y-3 rounded-[8px] border border-rule bg-inset/70 p-4">
                <h4 className="text-[13px] font-semibold text-brand">估值复算 · {effectiveInputs.currency}</h4>
                {ordinaryBank ? (
                  <>
                    <FilingFactGrid rows={[
                      ["期初期末平均普通股权益", cnyMillions(ordinaryBank.averageOrdinaryEquity)],
                      ["按普通股权益复算的 ROE", fmtPct(evaluation.derived.roeTtmPct, false, 3)],
                      ["年报披露加权 ROAE", fmtPct(ordinaryBank.officialReportedRoaePct, false, 2)],
                      ["按所选股份报价折算的隐含总市值", formatMoneyCompact(evaluation.derived.marketCap, effectiveInputs.currency)],
                    ]} />
                    <p className="text-[12px] leading-[1.65] text-muted">{ordinaryBank.basisNote}</p>
                  </>
                ) : (
                  <>
                    <FilingFactGrid rows={[
                      [cashFlow ? "按年末在外股数估算的市值" : "总市值", formatMoneyCompact(evaluation.derived.marketCap, effectiveInputs.currency)],
                      ["股权侧自由现金流", formatMoneyCompact(evaluation.derived.ttmStandardFcf, effectiveInputs.currency)],
                      ["扣股份酬金后的现金流", formatMoneyCompact(evaluation.derived.ttmOwnerFcfExSbc, effectiveInputs.currency)],
                      ["市现率（P/FCF）", evaluation.derived.priceToFcf === null ? "—" : `${evaluation.derived.priceToFcf.toFixed(1)}×`],
                      ["市盈率（P/E）", evaluation.derived.peTtm === null ? "—" : `${evaluation.derived.peTtm.toFixed(1)}×`],
                      ["企业价值（EV）", formatMoneyCompact(evaluation.derived.enterpriseValue, effectiveInputs.currency)],
                    ]} />
                    {cashFlow && (
                      <p className="text-[12px] leading-[1.65] text-muted">
                        本模型用经营现金流减去资产购建现金支付、租赁本金和融资活动中的现金利息，假设净借款为零。反推以这个股权侧现金流为基期。
                      </p>
                    )}
                    {needsFxConversion && evaluation.derived.marketCapInQuoteCurrency !== null && (
                      <p className="text-[12px] leading-[1.65] text-muted">
                        港币市值 {formatMoneyCompact(evaluation.derived.marketCapInQuoteCurrency, activeQuoteCurrency)}
                        {" · 折算后 "}{formatMoneyCompact(evaluation.derived.marketCap, effectiveInputs.currency)}
                      </p>
                    )}
                    <p className="text-[12px] leading-[1.65] text-muted">
                      {cashFlow ? effectiveInputs.directFacts.cashBasisNote : evaluation.derived.evUnavailableReason}
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* ================= GATE A: UNVERIFIABLE ================= */}
          {evaluation.modelKind === "unverifiable" && (
            <div className="space-y-2 rounded-[10px] border border-caution/40 bg-caution-wash p-5 text-[14px] text-caution">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4" />
                口径核验未通过：已拦截估值计算
              </div>
              <p className="leading-[1.7] text-ink">
                {evaluation.unverifiableReason}
              </p>
            </div>
          )}

          {/* ================= GATE B: BANK P/B x ROE MODEL ================= */}
          {evaluation.modelKind === "bank_pb_roe" && (
            <div className="space-y-5">
              <div className="space-y-2 rounded-[10px] border border-caution/40 bg-caution-wash p-5">
                <div className="flex items-center gap-2 text-[14px] font-semibold text-caution">
                  <Landmark className="h-4 w-4" />
                  银行股口径闸门：禁止套用工业 FCF 反向 DCF，已自动切换为 P/B × ROE 反推模型
                </div>
                <p className="text-[13.5px] leading-[1.7] text-ink">
                  {evaluation.bankGateNote}
                </p>
              </div>

              {evaluation.bankPbRoe && (
                <div className="space-y-5 rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[13px] font-semibold text-brand">
                      稳定增长模型下，隐含长期 ROE = g + P/B × (Ke − g)
                    </div>
                    <span className="rounded bg-inset px-2 py-0.5 text-[11px] text-muted">
                      {evaluation.bankPbRoe.usesExactOrdinaryEquity
                        ? "已剔除优先股/永续债 · 平均普通股权益口径"
                        : "期末股东权益近似口径（教学参考，非目标价）"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-[8px] border border-rule bg-paper p-4">
                      <div className="text-[12px] text-muted">
                        {evaluation.bankPbRoe.usesExactOrdinaryEquity
                          ? "当前市净率（P/B，剔除优先股/永续债）"
                          : "当前市净率（P/B，基于期末总权益）"}
                      </div>
                      <div className="font-numeric mt-1 text-[28px] font-bold text-ink">
                        {evaluation.bankPbRoe.actualPb !== null
                          ? `${evaluation.bankPbRoe.actualPb.toFixed(2)}×`
                          : "—"}
                      </div>
                      <div className="mt-1 text-[12px] text-muted">
                        {effectiveInputs.bankOrdinaryBasis?.bvpsOrdinaryEnding
                          ? `普通股每股净资产 ¥${effectiveInputs.bankOrdinaryBasis.bvpsOrdinaryEnding.toFixed(2)}（${effectiveInputs.directFacts.balanceSheetAsOf}）`
                          : `总市值 ÷ 期末股东权益（${effectiveInputs.directFacts.balanceSheetAsOf}）`}
                      </div>
                    </div>

                    <div className="rounded-[8px] border border-brand/40 bg-brand-wash/70 p-4">
                      <div className="text-[12px] font-semibold text-brand">
                        当前 P/B 隐含的长期可持续 ROE
                      </div>
                      <div className="font-numeric mt-1 text-[28px] font-bold text-brand">
                        {fmtPct(evaluation.bankPbRoe.impliedSustainableRoePct)}
                      </div>
                      <div className="mt-1 text-[12px] text-ink">
                        假设股权成本 Ke {discountRatePct.toFixed(1)}% · 永续增速 g{" "}
                        {perpetualGrowthPct.toFixed(1)}%
                      </div>
                    </div>

                    <div className="rounded-[8px] border border-rule bg-paper p-4">
                      <div className="text-[12px] text-muted">
                        {evaluation.bankPbRoe.usesExactOrdinaryEquity
                          ? "期初期末平均普通股 ROE"
                          : "期末股东权益近似 ROE（教学参考）"}
                      </div>
                      <div className="font-numeric mt-1 text-[28px] font-bold text-ink">
                        {fmtPct(evaluation.bankPbRoe.actualRoePct, false, evaluation.bankPbRoe.usesExactOrdinaryEquity ? 3 : 1)}
                      </div>
                      <div className="mt-1 text-[12px] text-muted">
                        {evaluation.bankPbRoe.officialReportedRoaePct !==
                          null && (
                          <span>
                            年报披露加权 ROAE{" "}
                            <strong className="font-numeric text-ink">
                              {evaluation.bankPbRoe.officialReportedRoaePct.toFixed(
                                2
                              )}
                              %
                            </strong>{" "}
                            ·{" "}
                          </span>
                        )}
                        隐含差值：
                        <strong className="font-numeric text-ink">
                          {fmtPct(evaluation.bankPbRoe.roeGapPct, true)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[8px] border border-rule bg-inset/80 px-4 py-3 text-[12.5px] leading-[1.65] text-muted">
                    {evaluation.bankPbRoe.roeBasisNote}
                  </div>

                  <div className="grid grid-cols-1 gap-4 rounded-[8px] bg-inset p-4 md:grid-cols-2">
                    <label className="space-y-1.5 text-[13px]">
                      <div className="flex justify-between">
                        <span className="font-medium text-ink">
                          股权要求回报率 Ke
                        </span>
                        <span className="font-numeric font-bold text-brand">
                          {discountRatePct.toFixed(1)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={7}
                        max={14}
                        step={0.5}
                        value={discountRatePct}
                        onChange={(e) =>
                          setDiscountRatePct(Number(e.target.value))
                        }
                        className="w-full accent-[var(--dd-brand)]"
                      />
                    </label>
                    <label className="space-y-1.5 text-[13px]">
                      <div className="flex justify-between">
                        <span className="font-medium text-ink">
                          长期名义增长率 g
                        </span>
                        <span className="font-numeric font-bold text-brand">
                          {perpetualGrowthPct.toFixed(1)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1.5}
                        max={4.5}
                        step={0.5}
                        value={perpetualGrowthPct}
                        onChange={(e) =>
                          setPerpetualGrowthPct(Number(e.target.value))
                        }
                        className="w-full accent-[var(--dd-brand)]"
                      />
                    </label>
                  </div>

                  <p className="rounded-[8px] border-l-4 border-brand bg-paper p-4 text-[14px] leading-[1.75] text-ink">
                    {evaluation.bankPbRoe.interpretation}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ================= GATE C: EQUITY-SIDE REVERSE DCF ================= */}
          {evaluation.modelKind === "fcf_reverse_dcf" && (
            <div className="space-y-6">
              {/* 1. Reverse Expectations Breakdown Card */}
              <div className="space-y-5 rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
                  <div>
                    <div className="text-[12.5px] font-semibold text-brand">
                      第一步 · 股权侧反向预期拆解（Levered FCF 匹配同币种总市值）
                    </div>
                    <h3 className="font-editorial mt-1 text-[21px] font-bold text-ink">
                      以当前总市值买入 {effectiveInputs.companyName}，在这些假设下，股权自由现金流未来 5 年每年要增长多少？
                    </h3>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <div className="inline-flex rounded-[8px] border border-control bg-paper p-1">
                      <button
                        type="button"
                        onClick={() => setCashFlowBasis("standard_fcf")}
                        className={`rounded-[6px] px-3 py-1.5 text-[12.5px] font-medium transition ${
                          cashFlowBasis === "standard_fcf"
                            ? "bg-brand text-on-brand"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        股权侧 FCF
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (evaluation.sbcAdjustedAvailable) {
                            setCashFlowBasis("owner_fcf_ex_sbc");
                          }
                        }}
                        disabled={!evaluation.sbcAdjustedAvailable}
                        title={
                          evaluation.sbcUnavailableReason ||
                          "扣除股权激励（SBC）后的股东现金流"
                        }
                        className={`rounded-[6px] px-3 py-1.5 text-[12.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${
                          cashFlowBasis === "owner_fcf_ex_sbc" &&
                          evaluation.sbcAdjustedAvailable
                            ? "bg-brand text-on-brand"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        {evaluation.sbcAdjustedAvailable
                          ? "扣 SBC 股东现金流"
                          : "扣 SBC（未披露已禁用）"}
                      </button>
                    </div>
                    {!evaluation.sbcAdjustedAvailable &&
                      evaluation.sbcUnavailableReason && (
                        <span className="text-[11px] text-caution">
                          {evaluation.sbcUnavailableReason}
                        </span>
                      )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-[10px] border-2 border-brand/40 bg-brand-wash/70 p-5">
                    <div className="text-[12px] font-semibold text-brand">
                      市值隐含 5 年 Levered FCF 年化增速（
                      {cashFlowBasis === "owner_fcf_ex_sbc" &&
                      evaluation.sbcAdjustedAvailable
                        ? "扣 SBC 口径"
                        : "标准 FCF 口径"}
                      ）
                    </div>
                    <div className="font-numeric mt-2 text-[34px] font-bold leading-none text-brand">
                      {evaluation.activeReverse?.solved
                        ? fmtPct(evaluation.activeReverse.impliedCagrPct, true)
                        : evaluation.activeReverse?.boundHit === "above_max"
                        ? "> +120%"
                        : evaluation.activeReverse?.boundHit === "below_min"
                        ? "< -40%"
                        : "不可求解"}
                    </div>
                    <p className="mt-2.5 text-[12.5px] leading-[1.6] text-ink">
                      {evaluation.activeReverse?.note}
                    </p>
                  </div>

                  {/* SBC Jump Comparison */}
                  <div className="rounded-[10px] border border-rule bg-paper p-5">
                    <div className="text-[12px] font-semibold text-muted">
                      扣除股权激励后，增速要求如何变化
                    </div>
                    {evaluation.sbcAdjustedAvailable ? (
                      <>
                        <div className="mt-2.5 space-y-2 text-[13.5px]">
                          <div className="flex items-center justify-between">
                            <span className="text-muted">标准 FCF 隐含增速：</span>
                            <span className="font-numeric font-bold text-ink">
                              {evaluation.reverseStandardFcf?.solved
                                ? fmtPct(
                                    evaluation.reverseStandardFcf.impliedCagrPct,
                                    true
                                  )
                                : evaluation.reverseStandardFcf?.boundHit ===
                                  "above_max"
                                ? "> +120%"
                                : "—"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted">扣 SBC 后隐含增速：</span>
                            <span className="font-numeric font-bold text-caution">
                              {evaluation.reverseOwnerFcfExSbc?.solved
                                ? fmtPct(
                                    evaluation.reverseOwnerFcfExSbc
                                      .impliedCagrPct,
                                    true
                                  )
                                : evaluation.reverseOwnerFcfExSbc?.boundHit ===
                                  "above_max"
                                ? "> +120%"
                                : "—"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between border-t border-rule pt-2">
                            <span className="font-medium text-ink">
                              扣除 SBC 门槛跳升：
                            </span>
                            <span className="font-numeric font-bold text-danger">
                              {evaluation.sbcCagrJumpPct !== null
                                ? `+${evaluation.sbcCagrJumpPct.toFixed(1)} 个百分点`
                                : "—"}
                            </span>
                          </div>
                        </div>
                        <p className="mt-2 text-[12px] leading-[1.55] text-muted">
                          若把员工股份酬金视作真实经济成本，公司必须跑出更高的增速才能撑住当前市值。
                        </p>
                      </>
                    ) : (
                      <div className="mt-2.5 rounded-[6px] bg-caution-wash p-3 text-[12.5px] leading-[1.6] text-caution">
                        {evaluation.sbcUnavailableReason}
                      </div>
                    )}
                  </div>

                  {/* Historical Reality Benchmark */}
                  <div className="rounded-[10px] border border-rule bg-paper p-5">
                    <div className="text-[12px] font-semibold text-muted">
                      历史真实增速参照（官方原表）
                    </div>
                    <div className="mt-2.5 space-y-2 text-[13.5px]">
                      <div className="flex items-center justify-between">
                        <span className="text-muted">历史营收同比：</span>
                        <span className="font-numeric font-bold text-ink">
                          {fmtPct(
                            effectiveInputs.directFacts.historicalRevenueYoYPct,
                            true
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted">FCF 同比变动：</span>
                        <span className="font-numeric font-bold text-ink">
                          {fmtPct(
                            effectiveInputs.directFacts.historicalFcfYoYPct,
                            true
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-rule pt-2">
                        <span className="text-muted">股权 FCF 收益率：</span>
                        <span className="font-numeric font-bold text-brand">
                          {fmtPct(
                            cashFlowBasis === "owner_fcf_ex_sbc" &&
                              evaluation.sbcAdjustedAvailable
                              ? evaluation.derived.ownerFcfYieldPct
                              : evaluation.derived.fcfYieldPct
                          )}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-[12px] leading-[1.55] text-muted">
                      把“市值隐含增速”和“历史真实增速 + 体量基数”放一起对比，立刻明白当前价格是在赌加速、维持还是折价。
                    </p>
                  </div>
                </div>
              </div>

              {/* 2. Single-Variable Sensitivity Sliders + 3x3 Matrix */}
              <div className="space-y-5 rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-brand">
                      <SlidersHorizontal className="h-4 w-4" />
                      第二步 · 单变量敏感性演练与 3×3 参考矩阵（报价币种：{activeQuoteCurrency}）
                    </div>
                    <p className="mt-1 text-[13px] text-muted">
                      每次只拨动 1 个核心假设，感受股权要求回报率 r_e、5 年增速或退出市现率对合理价值的杠杆冲击。
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-caution-wash px-2.5 py-1 text-[11.5px] font-semibold text-caution">
                      课堂假设敏感性测算，非投资建议或目标价
                    </span>
                    <div className="inline-flex rounded-[6px] border border-control bg-paper p-0.5 text-[12px]">
                      <button
                        type="button"
                        onClick={() => setTerminalMode("exit_multiple")}
                        className={`rounded px-2.5 py-1 font-medium transition ${
                          terminalMode === "exit_multiple"
                            ? "bg-brand text-on-brand"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        退出 P/FCF 倍数
                      </button>
                      <button
                        type="button"
                        onClick={() => setTerminalMode("perpetuity")}
                        className={`rounded px-2.5 py-1 font-medium transition ${
                          terminalMode === "perpetuity"
                            ? "bg-brand text-on-brand"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        永续增长法
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="space-y-2 rounded-[8px] border border-rule bg-paper p-4">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-ink">
                        股权要求年化回报率（r_e）
                      </span>
                      <span className="font-numeric font-bold text-brand">
                        {discountRatePct.toFixed(1)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={16}
                      step={0.5}
                      value={discountRatePct}
                      onChange={(e) =>
                        setDiscountRatePct(Number(e.target.value))
                      }
                      className="w-full accent-[var(--dd-brand)]"
                    />
                    <div className="flex justify-between font-numeric text-[11px] text-muted">
                      <span>6%（低利率）</span>
                      <span>10% 基准</span>
                      <span>16%（高要求）</span>
                    </div>
                  </div>

                  <div className="space-y-2 rounded-[8px] border border-rule bg-paper p-4">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-ink">
                        你的 5 年 Levered FCF 增速假设
                      </span>
                      <span className="font-numeric font-bold text-brand">
                        {assumedCagrPct >= 0 ? "+" : ""}
                        {assumedCagrPct.toFixed(0)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-10}
                      max={50}
                      step={1}
                      value={assumedCagrPct}
                      onChange={(e) =>
                        setAssumedCagrPct(Number(e.target.value))
                      }
                      className="w-full accent-[var(--dd-brand)]"
                    />
                    <div className="flex items-center justify-between text-[11px] text-muted">
                      <span className="font-numeric">-10%</span>
                      {evaluation.activeReverse?.solved &&
                        evaluation.activeReverse.impliedCagrPct !== null && (
                          <button
                            type="button"
                            onClick={() =>
                              setAssumedCagrPct(
                                Math.max(
                                  -10,
                                  Math.min(
                                    50,
                                    Math.round(
                                      evaluation.activeReverse!.impliedCagrPct!
                                    )
                                  )
                                )
                              )
                            }
                            className="font-medium text-brand hover:underline"
                          >
                            对齐市场隐含增速
                          </button>
                        )}
                      <span className="font-numeric">+50%</span>
                    </div>
                  </div>

                  {terminalMode === "exit_multiple" ? (
                    <div className="space-y-2 rounded-[8px] border border-rule bg-paper p-4">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-medium text-ink">
                          第 5 年退出市现率（P / FCF）
                        </span>
                        <span className="font-numeric font-bold text-brand">
                          {exitMultiple}×
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={35}
                        step={1}
                        value={exitMultiple}
                        onChange={(e) =>
                          setExitMultiple(Number(e.target.value))
                        }
                        className="w-full accent-[var(--dd-brand)]"
                      />
                      <div className="flex justify-between font-numeric text-[11px] text-muted">
                        <span>10× 保守</span>
                        <span>20× 成熟龙头</span>
                        <span>35× 高溢价</span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 rounded-[8px] border border-rule bg-paper p-4">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-medium text-ink">
                          永续增长率（g∞）
                        </span>
                        <span className="font-numeric font-bold text-brand">
                          {perpetualGrowthPct.toFixed(1)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1.0}
                        max={4.5}
                        step={0.5}
                        value={perpetualGrowthPct}
                        onChange={(e) =>
                          setPerpetualGrowthPct(Number(e.target.value))
                        }
                        className="w-full accent-[var(--dd-brand)]"
                      />
                      <div className="flex justify-between font-numeric text-[11px] text-muted">
                        <span>1.0%</span>
                        <span>3.0% 长期名义 GDP</span>
                        <span>4.5%</span>
                      </div>
                    </div>
                  )}
                </div>

                {evaluation.singleVarPoint && evaluation.sensitivityMatrix ? (
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                    <div className="flex flex-col justify-between rounded-[8px] border border-rule bg-inset p-4 lg:col-span-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-brand">
                          <Calculator className="h-4 w-4" />
                          当前滑块组合的课堂测算参考值
                        </div>
                        <div className="font-numeric text-[32px] font-bold text-ink">
                          {evaluation.singleVarPoint.impliedSharePrice !== null
                            ? `${activeQuoteSymbol}${evaluation.singleVarPoint.impliedSharePrice.toFixed(2)}`
                            : "—"}
                        </div>
                        <div className="text-[13px]">
                          相对当前价（{activeQuoteSymbol}
                          {effectiveInputs.quote.price?.toFixed(2)}）：
                          <span
                            className={`font-numeric ml-1 font-bold ${
                              (evaluation.singleVarPoint.marginOfSafetyPct ??
                                0) >= 0
                                ? "text-brand"
                                : "text-danger"
                            }`}
                          >
                            {evaluation.singleVarPoint.marginOfSafetyPct !==
                            null
                              ? evaluation.singleVarPoint.marginOfSafetyPct >= 0
                                ? `安全边际 +${evaluation.singleVarPoint.marginOfSafetyPct.toFixed(1)}%`
                                : `相对溢价 ${evaluation.singleVarPoint.marginOfSafetyPct.toFixed(1)}%`
                              : "—"}
                          </span>
                        </div>
                      </div>
                      <p className="mt-4 border-t border-rule pt-3 text-[12px] leading-[1.6] text-muted">
                        对应隐含股权总市值（{effectiveInputs.currency}）：
                        <strong className="font-numeric text-ink">
                          {formatMoneyCompact(
                            evaluation.singleVarPoint.impliedEquityValue,
                            effectiveInputs.currency
                          )}
                        </strong>
                        。仅反映你手动输入的假设推演，不构成买卖建议或目标价。
                      </p>
                    </div>

                    <div className="overflow-x-auto rounded-[8px] border border-rule bg-paper lg:col-span-8">
                      <table className="w-full min-w-[420px] border-collapse text-center text-[13px]">
                        <thead>
                          <tr className="border-b border-rule bg-inset text-[12px] text-muted">
                            <th className="px-3 py-2.5 text-left font-semibold text-ink">
                              要求回报率 r_e \ 5年增速
                            </th>
                            {evaluation.sensitivityMatrix.colCagrRates.map(
                              (g, ci) => (
                                <th
                                  key={ci}
                                  className={`font-numeric px-3 py-2.5 font-semibold ${
                                    ci === 1 ? "text-brand" : "text-ink"
                                  }`}
                                >
                                  {g >= 0 ? "+" : ""}
                                  {g.toFixed(0)}%
                                </th>
                              )
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {evaluation.sensitivityMatrix.cells.map((row, ri) => (
                            <tr key={ri} className="border-b border-rule/60">
                              <td
                                className={`font-numeric px-3 py-3 text-left font-semibold ${
                                  ri === 1
                                    ? "bg-brand-wash/40 text-brand"
                                    : "bg-inset/40 text-ink"
                                }`}
                              >
                                {evaluation.sensitivityMatrix!.rowDiscountRates[
                                  ri
                                ].toFixed(1)}
                                %
                              </td>
                              {row.map((cell, ci) => {
                                const isCenter = ri === 1 && ci === 1;
                                const positive =
                                  (cell.marginOfSafetyPct ?? 0) >= 0;
                                return (
                                  <td
                                    key={ci}
                                    className={`px-3 py-3 ${
                                      isCenter
                                        ? "bg-brand-wash/75 ring-1 ring-inset ring-brand/40"
                                        : ""
                                    }`}
                                  >
                                    <div className="font-numeric font-bold text-ink">
                                      {cell.impliedSharePrice !== null
                                        ? `${activeQuoteSymbol}${cell.impliedSharePrice.toFixed(1)}`
                                        : "—"}
                                    </div>
                                    <div
                                      className={`font-numeric mt-0.5 text-[11.5px] font-medium ${
                                        positive ? "text-brand" : "text-danger"
                                      }`}
                                    >
                                      {fmtPct(cell.marginOfSafetyPct, true)}
                                    </div>
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[8px] bg-inset p-4 text-[13px] text-muted">
                    当前所选口径基准 Levered FCF ≤ 0 或股权要求回报率设置不满足永续增长约束，请调整上方口径或参数。
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= STEP 3: REAL HOUSEHOLD WEIGHTS EXPOSURE DIAGNOSIS ================= */}
          <div className="space-y-4 rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                <Wallet className="h-4 w-4 text-brand" />
                家庭配置的叠加敞口
              </div>
              <div className="flex items-center gap-2">
                {householdDiagnosis ? (
                  <span
                    className={`rounded px-2.5 py-0.5 text-[12px] font-semibold ${
                      householdDiagnosis.level === "high"
                        ? "bg-danger-wash text-danger"
                        : householdDiagnosis.level === "medium"
                        ? "bg-caution-wash text-caution"
                        : "bg-brand-wash text-brand"
                    }`}
                  >
                    {householdDiagnosis.badge}
                  </span>
                ) : (
                  <span
                    className={`rounded px-2.5 py-0.5 text-[12px] font-semibold ${
                      overlap.level === "high"
                        ? "bg-danger-wash text-danger"
                        : overlap.level === "medium"
                        ? "bg-caution-wash text-caution"
                        : "bg-brand-wash text-brand"
                    }`}
                  >
                    {overlap.label}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setHouseholdProfile(readSavedHouseholdProfile())
                  }
                  className="inline-flex items-center gap-1 rounded border border-rule bg-paper px-2 py-0.5 text-[11.5px] text-muted hover:text-ink"
                >
                  <RefreshCw className="h-3 w-3" />
                  同步沙盘
                </button>
              </div>
            </div>

            {householdProfile?.source === "saved_sandbox" && householdDiagnosis ? (
              <div className="space-y-4">
                {/* Saved real weights summary strip */}
                <div className="grid grid-cols-2 gap-3 rounded-[8px] border border-brand/30 bg-brand-wash/45 p-4 sm:grid-cols-5">
                  {[
                    ["本位币", householdProfile.baseCurrency],
                    ["美股权益", `${householdProfile.usEquityPct}%`],
                    [
                      "A股 / 港股权益",
                      `${householdProfile.cnHkEquityPct}%`,
                    ],
                    [
                      "外币敞口",
                      `${householdProfile.fxExposurePct}%`,
                    ],
                    [
                      "防御垫（债+金+现）",
                      `${(
                        householdProfile.bondPct +
                        householdProfile.goldPct +
                        householdProfile.cashPct
                      ).toFixed(0)}%`,
                    ],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <div className="text-[11px] text-muted">{k}</div>
                      <div className="font-numeric mt-0.5 text-[16px] font-bold text-ink">
                        {v}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 rounded-[8px] border border-rule bg-inset p-4 text-[13.5px] leading-[1.7] text-ink">
                  <div className="font-semibold text-ink">
                    {householdDiagnosis.headline}
                  </div>
                  <ul className="space-y-1.5 text-[13px]">
                    {householdDiagnosis.details.map((line, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="font-numeric text-brand">•</span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-start gap-2 rounded-[8px] border border-brand/30 bg-brand-wash/45 px-4 py-3 text-[13px] leading-[1.6] text-ink">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  <span>
                    在「<strong>家庭配置与世界账本</strong>」保存权重后，这里会显示你的组合敞口。你也可以勾选下方风险因子做演练。
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {PORTFOLIO_RISK_FACTORS.map((factor) => {
                    const userChecked = selectedRiskFactors.includes(factor.id);
                    const belongsToCompany = overlap.companyFactors.includes(
                      factor.id
                    );
                    const isOverlap = userChecked && belongsToCompany;
                    return (
                      <button
                        key={factor.id}
                        type="button"
                        onClick={() => toggleRiskFactor(factor.id)}
                        aria-pressed={userChecked}
                        className={`rounded-[8px] border p-3 text-left transition ${
                          isOverlap
                            ? "border-danger/60 bg-danger-wash/60"
                            : userChecked
                            ? "border-brand bg-brand-wash/60"
                            : "border-rule bg-paper hover:bg-inset"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-ink">
                            {userChecked ? "☑ " : "☐ "}
                            {factor.label}
                          </span>
                          {belongsToCompany && (
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                isOverlap
                                  ? "bg-danger text-on-brand"
                                  : "bg-inset text-muted"
                              }`}
                            >
                              {isOverlap ? "风险叠加" : `${ticker} 暴露`}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11.5px] leading-[1.5] text-muted">
                          {factor.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <p className="rounded-[8px] bg-inset px-4 py-3 text-[13px] leading-[1.65] text-ink">
                  <strong>演练叠加诊断（{effectiveInputs.companyName}）：</strong>
                  {overlap.guidance}
                </p>
              </div>
            )}
          </div>

        </div>
      ) : null}

      <section aria-label="估值日志" className="space-y-4 rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
            <BookmarkPlus className="h-4 w-4 text-brand" />
            估值日志
          </h3>
          {journalStatus && (
            <p role="status" className={`text-[12px] font-medium ${journalStatus.error ? "text-danger" : "text-brand"}`}>
              {journalStatus.text}
            </p>
          )}
        </div>

        {effectiveInputs && evaluation?.verifiable && (
          <form onSubmit={handleSaveSnapshot} className="grid items-end gap-3 md:grid-cols-[1fr_auto_auto]">
            <label className="grid gap-1 text-[12px] text-muted">
              一句话价格判断
              <input
                type="text"
                required
                value={userThesis}
                onChange={(event) => setUserThesis(event.target.value)}
                placeholder="这个价格隐含的预期，需要哪项业务表现来验证？"
                className="min-h-9 rounded-[6px] border border-control bg-paper px-3 py-2 text-[13px] text-ink"
              />
            </label>
            <label className="grid gap-1 text-[12px] text-muted">
              复查日
              <input
                type="date"
                required
                value={nextReviewDate}
                onChange={(event) => setNextReviewDate(event.target.value)}
                className="font-numeric min-h-9 rounded-[6px] border border-control bg-paper px-2 text-ink"
              />
            </label>
            <button type="submit" className="min-h-9 rounded-[6px] bg-brand px-4 py-2 text-[13px] font-semibold text-on-brand hover:bg-brand-hover">
              保存本次估值快照
            </button>
          </form>
        )}

        <div className="border-t border-rule pt-3">
          <button
            type="button"
            aria-expanded={journalExpanded}
            onClick={() => setJournalExpanded((expanded) => !expanded)}
            className="flex w-full items-center justify-between text-[13px] font-semibold text-ink"
          >
            <span className="inline-flex items-center gap-1.5">
              <History className="h-4 w-4 text-brand" />
              已保存估值日志（{savedValuations.length} 条）
            </span>
            {journalExpanded ? <ChevronUp className="h-4 w-4 text-muted" /> : <ChevronDown className="h-4 w-4 text-muted" />}
          </button>
          {journalExpanded && (
            <div className="mt-3 space-y-2.5">
              {savedValuations.length === 0 && (
                <p className="text-[13px] text-muted">完成一次估值后，可以把当时的行情、假设和结论保存到这里。</p>
              )}
              {savedValuations.map((snapshot) => {
                const expanded = reviewedSnapshotId === snapshot.id;
                return (
                  <article key={snapshot.id} className="rounded-[8px] border border-rule bg-paper p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <h4 className="text-[13px] font-semibold text-ink">{snapshot.companyName}（{snapshot.ticker}）</h4>
                        <p className="break-words text-[13px] leading-[1.6] text-ink">{snapshot.userPriceThesis}</p>
                        <p className="font-numeric text-[11px] text-muted">
                          保存于 {snapshot.savedAt.slice(0, 10)} · 复查日 {snapshot.nextReviewDate}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() => setReviewedSnapshotId(expanded ? null : snapshot.id)}
                          className="rounded-[6px] border border-rule bg-surface px-2.5 py-1.5 text-[12px] font-semibold text-brand hover:bg-brand-wash"
                        >
                          {expanded ? "收起快照" : "复看快照"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSnapshot(snapshot.id)}
                          aria-label={`删除 ${snapshot.ticker} 快照`}
                          className="rounded-[6px] border border-rule bg-surface p-1.5 text-muted hover:bg-danger-wash hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    {expanded && <SnapshotDetails snapshot={snapshot} />}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
