"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  FileSpreadsheet,
  Landmark,
  RefreshCw,
  Scale,
  ShieldAlert,
  SlidersHorizontal,
} from "lucide-react";
import { SAMPLE_COMPANIES, formatMoneyCompact } from "@/lib/sec-edgar";
import {
  PORTFOLIO_RISK_FACTORS,
  evaluatePortfolioOverlap,
  evaluateValuation,
  type CashFlowBasis,
  type RiskFactorId,
  type TerminalValueMode,
  type ValuationRawInputs,
} from "@/lib/valuation-engine";

export interface ValuationLabPanelProps {
  initialTicker?: string;
  onJumpToFiling?: (ticker: string) => void;
}

const RISK_STORAGE_KEY = "dailydesk_portfolio_risk_factors_v1";

function fmtPct(v: number | null | undefined, showSign = false): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const sign = showSign && v > 0 ? "+" : "";
  return `${sign}${v.toFixed(1)}%`;
}

function fmtShares(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B 股`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M 股`;
  return `${v.toLocaleString("en-US")} 股`;
}

export function ValuationLabPanel({
  initialTicker = "NVDA",
  onJumpToFiling,
}: ValuationLabPanelProps) {
  const [ticker, setTicker] = useState<string>(initialTicker.toUpperCase());
  const [rawData, setRawData] = useState<ValuationRawInputs | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Manual override price (for offline fallback or "what if price drops 20%" classroom drills)
  const [manualPriceInput, setManualPriceInput] = useState<string>("");
  const [useManualPrice, setUseManualPrice] = useState<boolean>(false);

  // Reverse DCF & Sensitivity Assumptions
  const [cashFlowBasis, setCashFlowBasis] =
    useState<CashFlowBasis>("standard_fcf");
  const [terminalMode, setTerminalMode] =
    useState<TerminalValueMode>("exit_multiple");
  const [discountRatePct, setDiscountRatePct] = useState<number>(10.0);
  const [exitMultiple, setExitMultiple] = useState<number>(20);
  const [perpetualGrowthPct, setPerpetualGrowthPct] = useState<number>(3.0);
  const [assumedCagrPct, setAssumedCagrPct] = useState<number>(15.0);

  // Portfolio overlap checklist
  const [selectedRiskFactors, setSelectedRiskFactors] = useState<RiskFactorId[]>(
    ["us_tech", "usd_assets"]
  );

  useEffect(() => {
    try {
      const saved = localStorage.getItem(RISK_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as RiskFactorId[];
        if (Array.isArray(parsed)) setSelectedRiskFactors(parsed);
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  useEffect(() => {
    setTicker(initialTicker.toUpperCase());
  }, [initialTicker]);

  const toggleRiskFactor = (id: RiskFactorId) => {
    setSelectedRiskFactors((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      try {
        localStorage.setItem(RISK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  };

  const loadValuation = useCallback(async (t: string, refresh = false) => {
    setLoading(true);
    setError(null);
    setUseManualPrice(false);
    setManualPriceInput("");
    try {
      const qs = new URLSearchParams({ ticker: t });
      if (refresh) qs.set("refresh", "1");
      const res = await fetch(`/api/earnings/valuation?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as ValuationRawInputs;
      setRawData(data);
      if (data.quote.price !== null) {
        setManualPriceInput(String(data.quote.price));
      }
    } catch {
      setError(`暂时未能获取 ${t} 的 SEC 财报或报价核验数据，请稍后重试。`);
      setRawData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadValuation(ticker, false);
  }, [ticker, loadValuation]);

  // Effective inputs applying manual classroom price override when active
  const effectiveInputs: ValuationRawInputs | null = useMemo(() => {
    if (!rawData) return null;
    const manualNum = Number(manualPriceInput);
    const shouldApplyManual =
      (useManualPrice || rawData.quote.price === null) &&
      Number.isFinite(manualNum) &&
      manualNum > 0;

    if (!shouldApplyManual) return rawData;

    return {
      ...rawData,
      quote: {
        price: Math.round(manualNum * 100) / 100,
        priceDate: new Date().toISOString().slice(0, 10),
        priceCurrency: rawData.currency,
        priceSource: "manual-override",
        quoteNote: "手动输入演练价（仅用于课堂假设敏感性测算）",
      },
    };
  }, [rawData, useManualPrice, manualPriceInput]);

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

  // Auto-align assumed CAGR slider near solved implied CAGR when switching ticker
  useEffect(() => {
    if (
      evaluation?.modelKind === "fcf_reverse_dcf" &&
      evaluation.reverseStandardFcf?.solved &&
      evaluation.reverseStandardFcf.impliedCagrPct !== null
    ) {
      const clamped = Math.max(
        -10,
        Math.min(50, Math.round(evaluation.reverseStandardFcf.impliedCagrPct))
      );
      setAssumedCagrPct(clamped);
    }
    // Only reset slider when rawData ticker changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawData?.ticker]);

  const overlap = useMemo(
    () => evaluatePortfolioOverlap(ticker, selectedRiskFactors),
    [ticker, selectedRiskFactors]
  );

  return (
    <div className="space-y-6">
      {/* Intro & Company Switcher */}
      <div className="rounded-[10px] border border-rule bg-inset p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-brand">
              <Scale className="h-4 w-4" />
              反向估值与假设敏感性实验室 · 「好公司 ≠ 好价格」
            </div>
            <h2 className="font-editorial mt-1 text-[22px] font-bold text-ink sm:text-[26px]">
              绝不编造目标价：先反推当前股价到底隐含了什么经营假设
            </h2>
            <p className="reading-measure mt-1 text-[13.5px] leading-[1.65] text-muted">
              用 SEC EDGAR 官方近 4 季财务原表 + 实时行情，先看清市场现在给这家公司定价了多高的 5 年现金流增速，再只拨动 1 个核心假设做课堂敏感性演练。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onJumpToFiling && (
              <button
                type="button"
                onClick={() => onJumpToFiling(ticker)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[6px] border border-brand bg-brand-wash px-3 text-[12.5px] font-semibold text-brand transition hover:bg-brand hover:text-on-brand"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                查看 {ticker} SEC 完整原表
              </button>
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
              刷新报价与原表
            </button>
          </div>
        </div>

        {/* 12-Company Selector */}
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
          {/* Provenance & Verification Strip */}
          <div className="rounded-[10px] border border-rule bg-surface p-5 space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="rounded bg-brand px-2 py-0.5 font-semibold text-on-brand">
                    {effectiveInputs.businessModel}
                  </span>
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
                        口径已核验（{effectiveInputs.currency}）
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5" />
                        口径受限 / 待补报价
                      </>
                    )}
                  </span>
                  <span className="font-numeric text-muted">
                    财报截至 {effectiveInputs.directFacts.latestPeriodEnd}（
                    {effectiveInputs.directFacts.latestFilingForm}）
                  </span>
                  {effectiveInputs.quote.priceDate && (
                    <span className="font-numeric text-muted">
                      · 报价日 {effectiveInputs.quote.priceDate}（
                      {effectiveInputs.quote.priceSource === "manual-override"
                        ? "手动输入演练价"
                        : effectiveInputs.quote.priceSource === "yahoo-cache"
                        ? "Yahoo 缓存"
                        : "Yahoo 实时"}
                      ）
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-baseline gap-3">
                  <h3 className="font-editorial text-[24px] font-bold text-ink">
                    {effectiveInputs.companyName}（{effectiveInputs.ticker}）
                  </h3>
                  <span className="font-numeric text-[24px] font-bold text-brand">
                    {effectiveInputs.quote.price !== null
                      ? `$${effectiveInputs.quote.price.toFixed(2)}`
                      : "未获取报价"}
                  </span>
                  {effectiveInputs.quote.priceSource === "manual-override" && (
                    <span className="rounded bg-caution-wash px-2 py-0.5 text-[11.5px] font-semibold text-caution">
                      手动输入演练价
                    </span>
                  )}
                </div>
              </div>

              {/* Manual Price Override / Classroom Price Drill Input */}
              <div className="flex flex-wrap items-center gap-2 rounded-[8px] border border-rule bg-paper px-3 py-2 text-[12.5px]">
                <span className="text-muted">演练股价 ($)：</span>
                <input
                  type="number"
                  step="0.5"
                  min="0.01"
                  value={manualPriceInput}
                  onChange={(e) => {
                    setManualPriceInput(e.target.value);
                    setUseManualPrice(true);
                  }}
                  placeholder="输入价格"
                  className="font-numeric w-24 rounded border border-control bg-surface px-2 py-1 text-right text-[13px] font-semibold text-ink"
                />
                {useManualPrice && rawData?.quote.price !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      setUseManualPrice(false);
                      setManualPriceInput(
                        rawData?.quote.price ? String(rawData.quote.price) : ""
                      );
                    }}
                    className="text-[12px] font-medium text-brand hover:underline"
                  >
                    恢复市场价
                  </button>
                )}
              </div>
            </div>

            {/* Direct SEC Facts vs Derived Metrics Comparison */}
            <div className="grid grid-cols-1 gap-4 border-t border-rule pt-4 lg:grid-cols-2">
              <div className="rounded-[8px] border border-rule bg-paper p-3.5">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-semibold text-ink">
                    SEC 原表直取科目（近 {effectiveInputs.directFacts.ttmQuarterCount} 季 TTM + 最新资产负债表）
                  </span>
                  <span className="font-numeric text-muted">
                    股本源：{effectiveInputs.directFacts.dilutedSharesSource?.form || "SEC"} ·{" "}
                    {effectiveInputs.directFacts.dilutedSharesSource?.end || "—"}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    [
                      "TTM 营收",
                      formatMoneyCompact(
                        effectiveInputs.directFacts.ttmRevenue,
                        effectiveInputs.currency
                      ),
                    ],
                    [
                      "TTM 经营现金流",
                      formatMoneyCompact(
                        effectiveInputs.directFacts.ttmOperatingCashFlow,
                        effectiveInputs.currency
                      ),
                    ],
                    [
                      "TTM 资本开支",
                      formatMoneyCompact(
                        effectiveInputs.directFacts.ttmCapex,
                        effectiveInputs.currency
                      ),
                    ],
                    [
                      "TTM 股权激励 SBC",
                      formatMoneyCompact(
                        effectiveInputs.directFacts.ttmSbc,
                        effectiveInputs.currency
                      ),
                    ],
                    [
                      "稀释股本",
                      fmtShares(effectiveInputs.directFacts.dilutedShares),
                    ],
                    [
                      "总现金（含同日短投）",
                      formatMoneyCompact(
                        evaluation.derived.totalCash,
                        effectiveInputs.currency
                      ),
                    ],
                    [
                      "总债务",
                      formatMoneyCompact(
                        evaluation.derived.totalDebt,
                        effectiveInputs.currency
                      ),
                    ],
                    [
                      "股东权益",
                      formatMoneyCompact(
                        effectiveInputs.directFacts.stockholdersEquity,
                        effectiveInputs.currency
                      ),
                    ],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <div className="text-[11px] text-muted">{k}</div>
                      <div className="font-numeric mt-0.5 text-[13.5px] font-semibold text-ink">
                        {v}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[8px] border border-rule bg-inset/70 p-3.5">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-semibold text-brand">
                    本站派生指标（公式确定性复算）
                  </span>
                  <span className="text-muted">EV = 市值 + 总债务 − 总现金</span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    [
                      "总市值 Market Cap",
                      formatMoneyCompact(
                        evaluation.derived.marketCap,
                        effectiveInputs.currency
                      ),
                    ],
                    [
                      "企业价值 EV",
                      formatMoneyCompact(
                        evaluation.derived.enterpriseValue,
                        effectiveInputs.currency
                      ),
                    ],
                    [
                      "标准 FCF（OCF−CapEx）",
                      formatMoneyCompact(
                        evaluation.derived.ttmStandardFcf,
                        effectiveInputs.currency
                      ),
                    ],
                    [
                      "扣 SBC 股东现金流",
                      formatMoneyCompact(
                        evaluation.derived.ttmOwnerFcfExSbc,
                        effectiveInputs.currency
                      ),
                    ],
                    [
                      "EV / 标准 FCF",
                      evaluation.derived.evToFcf !== null
                        ? `${evaluation.derived.evToFcf.toFixed(1)}×`
                        : "—",
                    ],
                    [
                      "EV / 扣 SBC FCF",
                      evaluation.derived.evToOwnerFcf !== null
                        ? `${evaluation.derived.evToOwnerFcf.toFixed(1)}×`
                        : "—",
                    ],
                    [
                      "静态市盈率 P/E",
                      evaluation.derived.peTtm !== null
                        ? `${evaluation.derived.peTtm.toFixed(1)}×`
                        : "—",
                    ],
                    [
                      "SBC 占 FCF 比例",
                      fmtPct(evaluation.derived.sbcPctOfFcf),
                    ],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <div className="text-[11px] text-muted">{k}</div>
                      <div className="font-numeric mt-0.5 text-[13.5px] font-semibold text-ink">
                        {v}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ================= GATE A: UNVERIFIABLE ================= */}
          {evaluation.modelKind === "unverifiable" && (
            <div className="rounded-[10px] border border-caution/40 bg-caution-wash p-5 space-y-2 text-[14px] text-caution">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4" />
                口径核验未通过：已拦截反向 DCF 计算
              </div>
              <p className="leading-[1.7] text-ink">
                {evaluation.unverifiableReason}
              </p>
            </div>
          )}

          {/* ================= GATE B: BANK P/B x ROE MODEL ================= */}
          {evaluation.modelKind === "bank_pb_roe" && (
            <div className="space-y-5">
              <div className="rounded-[10px] border border-caution/40 bg-caution-wash p-5 space-y-2">
                <div className="flex items-center gap-2 text-[14px] font-semibold text-caution">
                  <Landmark className="h-4 w-4" />
                  银行股口径闸门：禁止套用工业 FCF 反向 DCF，已自动切换为 P/B × ROE 隐含反推
                </div>
                <p className="text-[13.5px] leading-[1.7] text-ink">
                  {evaluation.bankGateNote}
                </p>
              </div>

              {evaluation.bankPbRoe && (
                <div className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[13px] font-semibold text-brand">
                      银行股核心定价恒等式：P/B = (ROE − g) / (Ke − g) ⟹ 隐含长期 ROE = g + P/B × (Ke − g)
                    </div>
                    <span className="rounded bg-inset px-2 py-0.5 text-[11px] text-muted">
                      课堂教学推导，非目标价
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-[8px] border border-rule bg-paper p-4">
                      <div className="text-[12px] text-muted">当前市净率（P/B）</div>
                      <div className="font-numeric mt-1 text-[28px] font-bold text-ink">
                        {evaluation.bankPbRoe.actualPb !== null
                          ? `${evaluation.bankPbRoe.actualPb.toFixed(2)}×`
                          : "—"}
                      </div>
                      <div className="mt-1 text-[12px] text-muted">
                        总市值 ÷ 股东权益（{effectiveInputs.directFacts.balanceSheetAsOf}）
                      </div>
                    </div>

                    <div className="rounded-[8px] border border-brand/40 bg-brand-wash/70 p-4">
                      <div className="text-[12px] font-semibold text-brand">
                        当前价格隐含的长期可持续 ROE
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
                        近 12 个月实际 ROE（对比基准）
                      </div>
                      <div className="font-numeric mt-1 text-[28px] font-bold text-ink">
                        {fmtPct(evaluation.bankPbRoe.actualRoePct)}
                      </div>
                      <div className="mt-1 text-[12px] text-muted">
                        隐含 vs 实际差值：
                        <strong className="font-numeric text-ink">
                          {fmtPct(evaluation.bankPbRoe.roeGapPct, true)}
                        </strong>
                      </div>
                    </div>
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

          {/* ================= GATE C: INDUSTRIAL / TECH REVERSE DCF ================= */}
          {evaluation.modelKind === "fcf_reverse_dcf" && (
            <div className="space-y-6">
              {/* 1. Reverse Expectations Breakdown Card */}
              <div className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
                  <div>
                    <div className="text-[12.5px] font-semibold text-brand">
                      第一步 · 反向预期拆解（市场现在定价了什么？）
                    </div>
                    <h3 className="font-editorial mt-1 text-[21px] font-bold text-ink">
                      以当前价格买入 {effectiveInputs.companyName}，市场隐含未来 5 年 FCF 需年化增长多少？
                    </h3>
                  </div>

                  {/* Cash Flow Basis Toggle: Standard FCF vs Ex-SBC Owner FCF */}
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
                      标准 FCF（含 SBC）
                    </button>
                    <button
                      type="button"
                      onClick={() => setCashFlowBasis("owner_fcf_ex_sbc")}
                      disabled={evaluation.derived.ttmOwnerFcfExSbc === null}
                      className={`rounded-[6px] px-3 py-1.5 text-[12.5px] font-medium transition disabled:opacity-40 ${
                        cashFlowBasis === "owner_fcf_ex_sbc"
                          ? "bg-brand text-on-brand"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      扣 SBC 股东现金流
                    </button>
                  </div>
                </div>

                {/* Big Implied vs Historical Reality Comparison */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-[10px] border-2 border-brand/40 bg-brand-wash/70 p-5">
                    <div className="text-[12px] font-semibold text-brand">
                      市场隐含 5 年 FCF 年化增速（
                      {cashFlowBasis === "owner_fcf_ex_sbc"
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
                      股权激励（SBC）稀释照妖镜
                    </div>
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
                                evaluation.reverseOwnerFcfExSbc.impliedCagrPct,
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
                      若把员工股权激励视作真实经济成本，公司必须跑出更高的增速才能撑住当前市值。
                    </p>
                  </div>

                  {/* Historical Reality Benchmark */}
                  <div className="rounded-[10px] border border-rule bg-paper p-5">
                    <div className="text-[12px] font-semibold text-muted">
                      历史真实增速参照（SEC 官方原表）
                    </div>
                    <div className="mt-2.5 space-y-2 text-[13.5px]">
                      <div className="flex items-center justify-between">
                        <span className="text-muted">近 4 季平均营收同比：</span>
                        <span className="font-numeric font-bold text-ink">
                          {fmtPct(
                            effectiveInputs.directFacts.historicalRevenueYoYPct,
                            true
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted">最新单季 FCF 同比：</span>
                        <span className="font-numeric font-bold text-ink">
                          {fmtPct(
                            effectiveInputs.directFacts.historicalFcfYoYPct,
                            true
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-rule pt-2">
                        <span className="text-muted">当前 FCF 收益率：</span>
                        <span className="font-numeric font-bold text-brand">
                          {fmtPct(
                            cashFlowBasis === "owner_fcf_ex_sbc"
                              ? evaluation.derived.ownerFcfYieldPct
                              : evaluation.derived.fcfYieldPct
                          )}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-[12px] leading-[1.55] text-muted">
                      把“市场隐含增速”和“历史真实增速 + 体量基数”放一起对比，立刻明白当前价格是在赌加速、维持还是折价。
                    </p>
                  </div>
                </div>
              </div>

              {/* 2. Single-Variable Sensitivity Sliders + 3x3 Matrix */}
              <div className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-brand">
                      <SlidersHorizontal className="h-4 w-4" />
                      第二步 · 单变量敏感性演练与 3×3 参考矩阵
                    </div>
                    <p className="mt-1 text-[13px] text-muted">
                      每次只拨动 1 个核心假设，感受折现率、5 年增速或退出倍数对合理价值的杠杆冲击。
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
                        退出倍数法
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

                {/* 3 Sliders */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-[8px] border border-rule bg-paper p-4 space-y-2">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-ink">
                        要求年化回报率（折现率）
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

                  <div className="rounded-[8px] border border-rule bg-paper p-4 space-y-2">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-ink">
                        你的 5 年 FCF 增速假设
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
                    <div className="rounded-[8px] border border-rule bg-paper p-4 space-y-2">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-medium text-ink">
                          第 5 年退出倍数（EV / FCF）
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
                    <div className="rounded-[8px] border border-rule bg-paper p-4 space-y-2">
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

                {/* Live Result Strip + 3x3 Matrix */}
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
                            ? `$${evaluation.singleVarPoint.impliedSharePrice.toFixed(2)}`
                            : "—"}
                        </div>
                        <div className="text-[13px]">
                          相对当前价（${effectiveInputs.quote.price?.toFixed(2)}）：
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
                        对应隐含企业价值：
                        <strong className="font-numeric text-ink">
                          {formatMoneyCompact(
                            evaluation.singleVarPoint.impliedEnterpriseValue,
                            effectiveInputs.currency
                          )}
                        </strong>
                        。仅反映你手动输入的假设推演，不构成买卖建议或目标价。
                      </p>
                    </div>

                    {/* 3x3 Sensitivity Table */}
                    <div className="overflow-x-auto rounded-[8px] border border-rule bg-paper lg:col-span-8">
                      <table className="w-full min-w-[420px] border-collapse text-center text-[13px]">
                        <thead>
                          <tr className="border-b border-rule bg-inset text-[12px] text-muted">
                            <th className="px-3 py-2.5 text-left font-semibold text-ink">
                              折现率 \ 5年增速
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
                                        ? `$${cell.impliedSharePrice.toFixed(1)}`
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
                    当前所选口径基准 FCF ≤ 0 或折现率设置不满足永续增长约束，请调整上方口径或参数。
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= PORTFOLIO OVERLAP RISK CHECKLIST ================= */}
          <div className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                <ShieldAlert className="h-4 w-4 text-caution" />
                第三步 · 组合叠加风险自检卡（先检查是不是在“重复押注同一条宏观风险”）
              </div>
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
              <strong>叠加诊断（{effectiveInputs.companyName}）：</strong>
              {overlap.guidance}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
