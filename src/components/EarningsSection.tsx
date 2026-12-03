"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  FileSearch,
  FileSpreadsheet,
  RefreshCw,
  Scale,
  ShieldAlert,
} from "lucide-react";
import type { DailyEarningsReport, EarningsViewMode, IndustryId } from "@/lib/types";
import {
  SAMPLE_COMPANIES,
  formatMoneyCompact,
  type LiveSecCompanySnapshot,
} from "@/lib/sec-edgar";
import { findCrossMarketBenchmark } from "@/lib/cross-market-filings";
import { lookupCompanyDirectory } from "@/lib/company-directory";
import type { SecFullFilingSnapshot } from "@/lib/sec-filings";
import { EarningsCharts } from "./EarningsCharts";
import {
  FinancialStatementReader,
  type FormulaVerifyBanner,
  type ReaderSectionKey,
} from "./FinancialStatementReader";
import { BeginnerFilingWalkthrough } from "./BeginnerFilingWalkthrough";
import { ValuationLabPanel } from "./ValuationLabPanel";

export type { EarningsViewMode };

export interface EarningsSectionProps {
  reports: DailyEarningsReport[];
  loading: boolean;
  onRefresh: () => void;
  initialViewMode?: EarningsViewMode;
  initialTicker?: string | null;
  onOpenIndustry?: (industryId: IndustryId) => void;
}

type LibrarySubView = "statements" | "trends";

interface VerifyDeepLink {
  ticker: string;
  companyName: string;
  form?: "10-K" | "10-Q";
  statement: ReaderSectionKey;
  highlightTags: string[];
  formulaBanner: FormulaVerifyBanner | null;
  returnToLesson: boolean;
}

const VERDICT_STYLE: Record<"需警惕" | "中性跟踪" | "表现健康", string> = {
  需警惕: "bg-danger-wash text-danger",
  中性跟踪: "bg-caution-wash text-caution",
  表现健康: "bg-brand-wash text-brand",
};

export function EarningsSection({
  reports,
  loading,
  onRefresh,
  initialViewMode,
  initialTicker,
  onOpenIndustry,
}: EarningsSectionProps) {
  const normalizedInitialTicker = initialTicker?.trim().toUpperCase() || null;
  const initialIsSec = Boolean(
    normalizedInitialTicker &&
      SAMPLE_COMPANIES.some((c) => c.ticker.toUpperCase() === normalizedInitialTicker)
  );
  const initialIsCrossMarket = Boolean(
    normalizedInitialTicker && findCrossMarketBenchmark(normalizedInitialTicker)
  );

  const [viewMode, setViewMode] = useState<EarningsViewMode>(() => {
    if (initialViewMode) return initialViewMode;
    if (normalizedInitialTicker) {
      if (initialIsCrossMarket) return "valuation";
      return "filing_library";
    }
    return "filing_library";
  });

  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [deepExpanded, setDeepExpanded] = useState<boolean>(true);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);

  // Walkthrough starter filing (NVDA FY2026 10-K)
  const [starterFiling, setStarterFiling] =
    useState<SecFullFilingSnapshot | null>(null);
  const [starterLoading, setStarterLoading] = useState<boolean>(false);
  const [starterError, setStarterError] = useState<string | null>(null);

  // Full Filing Library state
  const [libraryTicker, setLibraryTicker] = useState<string>(
    initialIsSec && normalizedInitialTicker ? normalizedInitialTicker : "NVDA"
  );
  const [valuationTicker, setValuationTicker] = useState<string>(
    (initialIsSec || initialIsCrossMarket) && normalizedInitialTicker
      ? normalizedInitialTicker
      : "NVDA"
  );
  const [profileOnlyTicker, setProfileOnlyTicker] = useState<string | null>(
    normalizedInitialTicker && !initialIsSec && !initialIsCrossMarket
      ? normalizedInitialTicker
      : null
  );

  useEffect(() => {
    if (!normalizedInitialTicker) {
      if (initialViewMode) setViewMode(initialViewMode);
      return;
    }
    const isSec = SAMPLE_COMPANIES.some(
      (c) => c.ticker.toUpperCase() === normalizedInitialTicker
    );
    const isCross = Boolean(findCrossMarketBenchmark(normalizedInitialTicker));
    if (initialViewMode === "daily_lesson") {
      const matched = reports.find(
        (r) => r.ticker.toUpperCase() === normalizedInitialTicker
      );
      if (matched) setSelectedReportId(matched.id);
      setProfileOnlyTicker(null);
      setViewMode("daily_lesson");
      return;
    }
    if (isCross) {
      setValuationTicker(normalizedInitialTicker);
      setProfileOnlyTicker(null);
      setViewMode("valuation");
      return;
    }
    if (isSec) {
      setLibraryTicker(normalizedInitialTicker);
      setValuationTicker(normalizedInitialTicker);
      setProfileOnlyTicker(null);
      setVerifyContext(null);
      setLibrarySection("income");
      setViewMode(initialViewMode === "valuation" ? "valuation" : "filing_library");
      return;
    }
    // Non-SEC atlas company: keep user focused on THIS company's profile card
    setProfileOnlyTicker(normalizedInitialTicker);
    setVerifyContext(null);
    setViewMode("filing_library");
  }, [normalizedInitialTicker, initialViewMode, reports]);
  const [librarySubView, setLibrarySubView] =
    useState<LibrarySubView>("statements");
  const [librarySection, setLibrarySection] =
    useState<ReaderSectionKey>("income");
  const [libraryFiling, setLibraryFiling] =
    useState<SecFullFilingSnapshot | null>(null);
  const [libraryFilingLoading, setLibraryFilingLoading] =
    useState<boolean>(false);
  const [libraryFilingError, setLibraryFilingError] = useState<string | null>(
    null
  );

  // 6-Quarter Trend charts snapshot (only loaded when Trends subview is opened)
  const [liveSnapshot, setLiveSnapshot] =
    useState<LiveSecCompanySnapshot | null>(null);
  const [liveLoading, setLiveLoading] = useState<boolean>(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  // Deep-link verification context from Daily Lesson -> Full Filing Reader
  const [verifyContext, setVerifyContext] = useState<VerifyDeepLink | null>(
    null
  );

  const activeReport = useMemo(() => {
    if (reports.length === 0) return null;
    if (selectedReportId) {
      return reports.find((r) => r.id === selectedReportId) ?? reports[0];
    }
    return reports[0];
  }, [reports, selectedReportId]);

  useEffect(() => {
    setQuizChoice(null);
  }, [activeReport?.id]);

  // Load bundled/verified NVDA 10-K for Step-by-Step Walkthrough
  const loadStarterFiling = useCallback(async () => {
    setStarterLoading(true);
    setStarterError(null);
    try {
      const res = await fetch(`/api/earnings/filing?ticker=NVDA&form=10-K`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as SecFullFilingSnapshot;
      setStarterFiling(data);
    } catch {
      setStarterError("暂未加载到英伟达（NVDA）10-K 年报原表，请稍后刷新重试。");
    } finally {
      setStarterLoading(false);
    }
  }, []);

  useEffect(() => {
    if (viewMode === "walkthrough" && !starterFiling && !starterLoading) {
      void loadStarterFiling();
    }
  }, [viewMode, starterFiling, starterLoading, loadStarterFiling]);

  // Load Full SEC Filing for 12-Company Library
  const loadLibraryFiling = useCallback(
    async (ticker: string, opts?: { form?: "10-K" | "10-Q"; accession?: string }) => {
      setLibraryFilingLoading(true);
      setLibraryFilingError(null);
      try {
        const qs = new URLSearchParams({ ticker });
        if (opts?.form) qs.set("form", opts.form);
        if (opts?.accession) qs.set("accession", opts.accession);
        const res = await fetch(`/api/earnings/filing?${qs.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as SecFullFilingSnapshot;
        setLibraryFiling(data);
      } catch {
        setLibraryFilingError(
          `暂未获取到 ${ticker} 的 SEC 官方年报，请稍后重试。`
        );
      } finally {
        setLibraryFilingLoading(false);
      }
    },
    []
  );

  // Load 6-Quarter Trend Snapshot
  const loadTrendSnapshot = useCallback(async (ticker: string) => {
    setLiveLoading(true);
    setLiveError(null);
    try {
      const res = await fetch(
        `/api/earnings/live?ticker=${encodeURIComponent(ticker)}`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as LiveSecCompanySnapshot;
      setLiveSnapshot(data);
    } catch {
      setLiveError(
        `暂未获取到 ${ticker} 的近 6 季财务趋势，请稍后重试。`
      );
    } finally {
      setLiveLoading(false);
    }
  }, []);

  useEffect(() => {
    if (viewMode !== "filing_library" || profileOnlyTicker) return;
    if (librarySubView === "statements") {
      if (
        !libraryFiling ||
        libraryFiling.ticker.toUpperCase() !== libraryTicker.toUpperCase()
      ) {
        void loadLibraryFiling(libraryTicker, {
          form: verifyContext?.ticker === libraryTicker ? verifyContext.form : undefined,
        });
      }
    } else {
      if (
        !liveSnapshot ||
        liveSnapshot.config.ticker.toUpperCase() !== libraryTicker.toUpperCase()
      ) {
        void loadTrendSnapshot(libraryTicker);
      }
    }
  }, [
    viewMode,
    librarySubView,
    libraryTicker,
    libraryFiling,
    liveSnapshot,
    verifyContext,
    loadLibraryFiling,
    loadTrendSnapshot,
  ]);

  // Jump from Daily Lesson directly into the exact statement & highlighted rows
  const openStatementVerification = (
    report: DailyEarningsReport,
    statement: ReaderSectionKey,
    highlightTags: string[],
    formulaBanner: FormulaVerifyBanner | null = null
  ) => {
    const targetForm =
      report.filingForm === "10-K" || report.filingForm === "10-Q"
        ? report.filingForm
        : undefined;
    setVerifyContext({
      ticker: report.ticker,
      companyName: report.companyName,
      form: targetForm,
      statement,
      highlightTags,
      formulaBanner,
      returnToLesson: true,
    });
    setLibraryTicker(report.ticker);
    setLibrarySubView("statements");
    setLibrarySection(statement);
    setViewMode("filing_library");
    void loadLibraryFiling(report.ticker, { form: targetForm });
  };

  const activeDirectoryEntry = useMemo(
    () => lookupCompanyDirectory(profileOnlyTicker ?? libraryTicker),
    [profileOnlyTicker, libraryTicker]
  );

  const matchingDailyReportForLibrary = useMemo(
    () =>
      reports.find(
        (r) =>
          r.ticker.toUpperCase() ===
          (profileOnlyTicker ?? libraryTicker).toUpperCase()
      ) ?? null,
    [reports, profileOnlyTicker, libraryTicker]
  );

  const latestReportQuarter = activeReport
    ? activeReport.quarters[activeReport.quarters.length - 1]
    : null;

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-rule pb-7 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="text-[13px] text-muted">
            跟读官方审计年报，每日 18:30 精解一家上市公司
          </div>
          <h1 className="font-editorial mt-2 text-[30px] font-bold leading-[1.2] text-ink sm:text-[40px]">
            财报精读
          </h1>
          <p className="reading-measure mt-3 text-[16px] leading-[1.75] text-muted">
            先跟读<strong>英伟达完整 10-K 年报</strong>，看懂三张表各回答什么、数字怎么相互核对。想练习港股和 A 股，可以在「反向估值」打开腾讯和招商银行的完整年报，跟着页码复算。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-[8px] border border-control bg-surface p-1">
            <button
              type="button"
              onClick={() => setViewMode("walkthrough")}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] px-3.5 text-[13.5px] font-medium transition ${
                viewMode === "walkthrough"
                  ? "bg-brand text-on-brand"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Compass className="h-4 w-4" />
              新手跟读
            </button>
            <button
              type="button"
              onClick={() => {
                setVerifyContext(null);
                setViewMode("filing_library");
              }}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] px-3.5 text-[13.5px] font-medium transition ${
                viewMode === "filing_library"
                  ? "bg-brand text-on-brand"
                  : "text-muted hover:text-ink"
              }`}
            >
              <FileSpreadsheet className="h-4 w-4" />
              完整财报库（{SAMPLE_COMPANIES.length} 家）
            </button>
            <button
              type="button"
              onClick={() => setViewMode("daily_lesson")}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] px-3.5 text-[13.5px] font-medium transition ${
                viewMode === "daily_lesson"
                  ? "bg-brand text-on-brand"
                  : "text-muted hover:text-ink"
              }`}
            >
              <BookOpen className="h-4 w-4" />
              每日精读课
            </button>
            <button
              type="button"
              onClick={() => {
                setValuationTicker(libraryTicker);
                setViewMode("valuation");
              }}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] px-3.5 text-[13.5px] font-medium transition ${
                viewMode === "valuation"
                  ? "bg-brand text-on-brand"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Scale className="h-4 w-4" />
              跨市场反向估值
            </button>
          </div>

          {viewMode !== "valuation" && (
            <button
              type="button"
              onClick={() => {
                if (viewMode === "daily_lesson") onRefresh();
                else if (viewMode === "walkthrough") void loadStarterFiling();
                else if (librarySubView === "statements")
                  void loadLibraryFiling(libraryTicker);
                else void loadTrendSnapshot(libraryTicker);
              }}
              disabled={
                loading || starterLoading || libraryFilingLoading || liveLoading
              }
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[6px] border border-control bg-surface px-3.5 text-[13px] font-medium text-ink transition hover:bg-inset disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  loading || starterLoading || libraryFilingLoading || liveLoading
                    ? "animate-spin"
                    : ""
                }`}
              />
              刷新
            </button>
          )}
        </div>
      </header>

      {/* ================= VIEW 1: BEGINNER 5-STEP NVDA 10-K WALKTHROUGH ================= */}
      {viewMode === "walkthrough" && (
        <div>
          {starterLoading && !starterFiling ? (
            <div className="space-y-4">
              <div className="h-36 animate-pulse rounded-[10px] bg-inset" />
              <div className="h-[460px] animate-pulse rounded-[10px] bg-inset" />
            </div>
          ) : starterError ? (
            <div className="rounded-[10px] bg-danger-wash p-6 text-center text-[14px] text-danger">
              {starterError}
            </div>
          ) : starterFiling ? (
            <BeginnerFilingWalkthrough
              snapshot={starterFiling}
              onJumpToLibrary={() => {
                setVerifyContext(null);
                setViewMode("filing_library");
              }}
            />
          ) : null}
        </div>
      )}

      {/* ================= VIEW 2: 12-COMPANY FULL SEC FILING LIBRARY ================= */}
      {viewMode === "filing_library" && (
        <div className="space-y-6">
          {/* Return bar when deep-linked from Daily Lesson */}
          {verifyContext?.returnToLesson && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-brand/40 bg-brand-wash px-4 py-3 text-[13.5px]">
              <div className="flex items-center gap-2 font-medium text-brand">
                <FileSearch className="h-4 w-4 shrink-0" />
                正在核验《{verifyContext.companyName}（{verifyContext.ticker}）》官方原表，关键科目已为你高亮。
              </div>
              <button
                type="button"
                onClick={() => {
                  setVerifyContext(null);
                  setViewMode("daily_lesson");
                }}
                className="inline-flex items-center gap-1 rounded-[6px] bg-brand px-3 py-1.5 text-[12.5px] font-medium text-on-brand hover:bg-brand-hover"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                返回每日精读课
              </button>
            </div>
          )}

          {/* Company Business-Model Focus Card (Plain-language "How does it make money?" first!) */}
          {activeDirectoryEntry && (
            <section
              aria-label="这家公司靠什么赚钱"
              className="rounded-[10px] border border-brand/35 border-l-4 border-l-brand bg-surface p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="font-numeric rounded-[4px] bg-brand px-2 py-0.5 font-bold text-on-brand">
                      {activeDirectoryEntry.ticker}
                    </span>
                    <span className="rounded-[4px] bg-inset px-2 py-0.5 font-medium text-muted">
                      {activeDirectoryEntry.market} · {activeDirectoryEntry.industryName}
                    </span>
                    {profileOnlyTicker && (
                      <span className="rounded-[4px] bg-caution-wash px-2 py-0.5 font-medium text-caution">
                        非美股 10-K 标的 · 已为你定位官方披露入口
                      </span>
                    )}
                  </div>
                  <h2 className="font-editorial mt-2 text-[22px] font-bold text-ink">
                    {activeDirectoryEntry.name}靠什么赚钱？
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {onOpenIndustry && (
                    <button
                      type="button"
                      onClick={() => onOpenIndustry(activeDirectoryEntry.industryId)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-[6px] border border-control bg-surface px-3 text-[12.5px] font-medium text-ink transition hover:border-brand hover:text-brand"
                    >
                      去「{activeDirectoryEntry.industryName}」行业画布
                    </button>
                  )}
                  {matchingDailyReportForLibrary && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedReportId(matchingDailyReportForLibrary.id);
                        setViewMode("daily_lesson");
                      }}
                      className="inline-flex min-h-9 items-center gap-1 rounded-[6px] bg-brand px-3 text-[12.5px] font-semibold text-on-brand hover:bg-brand-hover"
                    >
                      读它的双 AI 精读课
                    </button>
                  )}
                </div>
              </div>

              <p className="mt-3 text-[15px] leading-[1.8] text-ink">
                {activeDirectoryEntry.howItMakesMoney}
              </p>

              <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[12.5px]">
                <span className="font-semibold text-muted">财报最该盯的 3 个科目：</span>
                {activeDirectoryEntry.keyMetricsToWatch.map((metric) => (
                  <span
                    key={metric}
                    className="rounded-full border border-rule bg-inset px-2.5 py-0.5 font-medium text-ink"
                  >
                    {metric}
                  </span>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-rule pt-3.5 text-[13px]">
                <a
                  href={activeDirectoryEntry.disclosureUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline underline-offset-4"
                >
                  <span>{activeDirectoryEntry.disclosureLabel}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                {profileOnlyTicker && activeDirectoryEntry.peerSecTicker && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOnlyTicker(null);
                      setLibraryTicker(activeDirectoryEntry.peerSecTicker!);
                      setLibrarySection("income");
                    }}
                    className="inline-flex min-h-8 items-center gap-1 rounded-[6px] bg-brand-wash px-3 text-[12.5px] font-semibold text-brand hover:bg-brand hover:text-on-brand"
                  >
                    对照同行业站内 SEC 完整三表（{activeDirectoryEntry.peerSecTicker}）
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Company Selector */}
          <div className="rounded-[10px] border border-rule bg-inset p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[13px] font-semibold text-brand">
                  SEC 官方财报库 · {SAMPLE_COMPANIES.length} 家公司覆盖全部 8 大行业
                </div>
                <p className="mt-1 text-[13.5px] leading-[1.6] text-muted">
                  任选一家公司，直接在站内阅读经审计的完整三张表、附注目录，或切换到 6 季三联趋势图对比毛利率与自由现金流。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-[8px] border border-control bg-surface p-1">
                  <button
                    type="button"
                    onClick={() => setLibrarySubView("statements")}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-[6px] px-3 text-[12.5px] font-medium transition ${
                      librarySubView === "statements"
                        ? "bg-brand text-on-brand"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    完整官方原表
                  </button>
                  <button
                    type="button"
                    onClick={() => setLibrarySubView("trends")}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-[6px] px-3 text-[12.5px] font-medium transition ${
                      librarySubView === "trends"
                        ? "bg-brand text-on-brand"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    6 季趋势三联图
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setValuationTicker(libraryTicker);
                    setViewMode("valuation");
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] border border-brand bg-brand-wash px-3 text-[12.5px] font-semibold text-brand transition hover:bg-brand hover:text-on-brand"
                >
                  <Scale className="h-3.5 w-3.5" />
                  去测算 {libraryTicker} 反向估值
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {SAMPLE_COMPANIES.map((c) => {
                const selected = c.ticker === libraryTicker;
                return (
                  <button
                    key={c.ticker}
                    type="button"
                    onClick={() => {
                      setProfileOnlyTicker(null);
                      setVerifyContext(null);
                      setLibraryTicker(c.ticker);
                      setLibrarySection("income");
                    }}
                    className={`rounded-[8px] border px-3 py-2.5 text-left transition ${
                      selected && !profileOnlyTicker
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

          {/* Subview A: Full Official Statement Reader */}
          {!profileOnlyTicker && (librarySubView === "statements" ? (
            libraryFilingLoading ? (
              <div className="h-[460px] animate-pulse rounded-[10px] bg-inset" />
            ) : libraryFilingError ? (
              <div className="rounded-[10px] bg-danger-wash p-6 text-center text-[14px] text-danger">
                {libraryFilingError}
              </div>
            ) : libraryFiling ? (
              <FinancialStatementReader
                snapshot={libraryFiling}
                activeSection={librarySection}
                onSectionChange={setLibrarySection}
                onSelectAccession={(accn) => {
                  setVerifyContext(null);
                  void loadLibraryFiling(libraryTicker, { accession: accn });
                }}
                highlightedXbrlTags={
                  verifyContext?.ticker === libraryFiling.ticker
                    ? verifyContext.highlightTags
                    : []
                }
                formulaBanner={
                  verifyContext?.ticker === libraryFiling.ticker
                    ? verifyContext.formulaBanner
                    : null
                }
              />
            ) : null
          ) : /* Subview B: 6-Quarter Trend Charts */ liveLoading ? (
            <div className="h-[340px] animate-pulse rounded-[10px] bg-inset" />
          ) : liveError ? (
            <div className="rounded-[10px] bg-danger-wash p-6 text-center text-[14px] text-danger">
              {liveError}
            </div>
          ) : liveSnapshot ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-rule bg-surface p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-brand-wash px-2 py-0.5 text-[12px] font-semibold text-brand">
                      {liveSnapshot.config.businessModel}
                    </span>
                    <span className="font-numeric text-[12px] text-muted">
                      CIK {liveSnapshot.config.cik} · {liveSnapshot.entityName}
                    </span>
                  </div>
                  <h2 className="font-editorial mt-1.5 text-[24px] font-bold text-ink">
                    {liveSnapshot.config.companyName}（{liveSnapshot.config.ticker}）6 季财务趋势总览
                  </h2>
                  <p className="mt-1 text-[14px] text-muted">
                    看懂重点：{liveSnapshot.config.teachingAngle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLibrarySubView("statements")}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] border border-brand bg-brand-wash px-3.5 text-[13px] font-medium text-brand hover:bg-brand hover:text-on-brand"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  切回完整审计原表
                </button>
              </div>

              <EarningsCharts
                quarters={liveSnapshot.quarters}
                currency={liveSnapshot.config.currency}
              />

              <div className="rounded-[10px] border border-rule bg-surface p-5">
                <div className="text-[13px] font-semibold text-ink">
                  最新资产负债表快照（截至 {liveSnapshot.balanceSheet.asOfDate}）
                </div>
                <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-5">
                  {[
                    [
                      "现金及等价物",
                      formatMoneyCompact(
                        liveSnapshot.balanceSheet.cashAndEquivalents
                      ),
                    ],
                    [
                      "长期债务",
                      formatMoneyCompact(liveSnapshot.balanceSheet.longTermDebt),
                    ],
                    [
                      "应收账款",
                      formatMoneyCompact(
                        liveSnapshot.balanceSheet.accountsReceivable
                      ),
                    ],
                    [
                      "存货",
                      formatMoneyCompact(liveSnapshot.balanceSheet.inventory),
                    ],
                    [
                      "股东权益",
                      formatMoneyCompact(
                        liveSnapshot.balanceSheet.stockholdersEquity
                      ),
                    ],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <div className="text-[12px] text-muted">{k}</div>
                      <div className="font-numeric mt-0.5 text-[16px] font-semibold text-ink">
                        {v}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null)}
        </div>
      )}

      {/* ================= VIEW 3: DAILY DUAL-AI EARNINGS LESSON ================= */}
      {viewMode === "daily_lesson" && (
        <>
          {loading && reports.length === 0 ? (
            <div className="space-y-4">
              <div className="h-32 animate-pulse rounded-[10px] bg-inset" />
              <div className="h-72 animate-pulse rounded-[10px] bg-inset" />
            </div>
          ) : !activeReport ? (
            <div className="rounded-[10px] bg-inset p-10 text-center">
              <p className="font-editorial text-[20px] font-semibold text-ink">
                首期财报精读课尚未发布
              </p>
              <p className="mt-2 text-[14px] text-muted">
                你可以先点击「新手跟读」跟着读完英伟达 10-K 完整年报，或在「完整财报库」查看 12 家标杆原表。
              </p>
            </div>
          ) : (
            <div className="space-y-10">
              {/* Edition Switcher */}
              {reports.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[12px] font-medium text-muted">
                    往期财报课：
                  </span>
                  {reports.map((rep) => {
                    const selected = rep.id === activeReport.id;
                    return (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => setSelectedReportId(rep.id)}
                        className={`font-numeric rounded-[6px] border px-3 py-1.5 text-[12.5px] font-medium transition ${
                          selected
                            ? "border-brand bg-brand text-on-brand"
                            : "border-rule bg-surface text-muted hover:text-ink"
                        }`}
                      >
                        {rep.editionDate} · {rep.companyName} ({rep.ticker})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Company Masthead */}
              <section className="space-y-4 border-b border-rule pb-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="rounded bg-brand px-2.5 py-0.5 font-semibold text-on-brand">
                      {activeReport.businessModel}
                    </span>
                    <span className="rounded bg-inset px-2.5 py-0.5 font-medium text-ink">
                      {activeReport.market} · {activeReport.ticker}
                    </span>
                    <span className="font-numeric text-muted">
                      {activeReport.fiscalPeriod} · {activeReport.filingForm}（披露日{" "}
                      {activeReport.filedDate}）
                    </span>
                    {activeReport.secSourceUrl && (
                      <a
                        href={activeReport.secSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-brand hover:underline"
                      >
                        SEC 公司索引
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  {/* Direct jump to full statement verification */}
                  <button
                    type="button"
                    onClick={() =>
                      openStatementVerification(
                        activeReport,
                        "cash_flow",
                        [
                          "NetCashProvidedByUsedInOperatingActivities",
                          "PaymentsToAcquirePropertyPlantAndEquipment",
                          "PaymentsToAcquireProductiveAssets",
                        ],
                        latestReportQuarter &&
                          latestReportQuarter.operatingCashFlow !== null &&
                          latestReportQuarter.capex !== null &&
                          latestReportQuarter.freeCashFlow !== null
                          ? {
                              title: `核验本期自由现金流（${activeReport.companyName} ${activeReport.fiscalPeriod}）`,
                              expression: `经营现金流 ${formatMoneyCompact(latestReportQuarter.operatingCashFlow, activeReport.currency)} − 资本开支 ${formatMoneyCompact(latestReportQuarter.capex, activeReport.currency)}`,
                              result: formatMoneyCompact(
                                latestReportQuarter.freeCashFlow,
                                activeReport.currency
                              ),
                              note: "下方已自动定位并高亮本期现金流量表中的对应科目，你可以直接对照原始数字复算。",
                              isDerived: true,
                            }
                          : null
                      )
                    }
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[6px] border border-brand bg-brand-wash px-3.5 text-[12.5px] font-semibold text-brand transition hover:bg-brand hover:text-on-brand"
                  >
                    <FileSearch className="h-3.5 w-3.5" />
                    在完整原表中核验本期数字
                  </button>
                </div>

                <h2 className="font-editorial text-[26px] font-bold leading-[1.28] text-ink sm:text-[34px]">
                  {activeReport.companyName}（{activeReport.ticker}）：
                  {activeReport.headline}
                </h2>
                <p className="reading-measure text-[16.5px] leading-[1.78] text-muted">
                  {activeReport.subtitle}
                </p>
              </section>

              {/* ================= LAYER 1: BEGINNER 3-MIN PRIMER ================= */}
              <section className="space-y-6">
                <div className="flex items-center gap-2 text-[13px] font-semibold tracking-wide text-brand">
                  <Building2 className="h-4 w-4" />
                  第一层 · 3 分钟读懂本期财报（点击卡片可直达原表核对）
                </div>

                {/* Core Opening Question */}
                <div className="rounded-[10px] border-l-4 border-brand bg-brand-wash/70 p-5 sm:p-6">
                  <div className="text-[12px] font-semibold text-brand">
                    本期只先搞懂这一个问题
                  </div>
                  <p className="font-editorial mt-1.5 text-[21px] font-bold leading-[1.45] text-ink sm:text-[24px]">
                    {activeReport.beginnerLayer.openingQuestion}
                  </p>
                </div>

                {/* 3 Key Intuitive Numbers */}
                <div className="grid grid-cols-1 divide-y divide-rule rounded-[10px] border border-rule bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
                  {activeReport.beginnerLayer.threeNumbers.map((item) => (
                    <div key={item.label} className="p-5">
                      <div className="text-[12.5px] font-medium text-muted">
                        {item.label}
                      </div>
                      <div className="font-numeric mt-1.5 text-[26px] font-bold text-ink">
                        {item.value}
                      </div>
                      <p className="mt-2 text-[13.5px] leading-[1.65] text-muted">
                        {item.plainHint}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Three Financial Statements Plain Map WITH Deep-Link Verify Buttons */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {(
                    [
                      {
                        title: "① 利润表（Income Statement）",
                        sub: "这段时间账面赚了多少",
                        desc: activeReport.beginnerLayer.threeStatementsMap
                          .incomeStatement,
                        stmt: "income" as ReaderSectionKey,
                        tags: [
                          "Revenues",
                          "RevenueFromContractWithCustomerExcludingAssessedTax",
                          "GrossProfit",
                          "OperatingIncomeLoss",
                          "NetIncomeLoss",
                        ],
                      },
                      {
                        title: "② 资产负债表（Balance Sheet）",
                        sub: "截至报表日有多少家底和欠债",
                        desc: activeReport.beginnerLayer.threeStatementsMap
                          .balanceSheet,
                        stmt: "balance_sheet" as ReaderSectionKey,
                        tags: [
                          "CashAndCashEquivalentsAtCarryingValue",
                          "AccountsReceivableNetCurrent",
                          "LongTermDebtNoncurrent",
                          "StockholdersEquity",
                        ],
                      },
                      {
                        title: "③ 现金流量表（Cash Flow）",
                        sub: "真金白银到底进袋多少、花去哪了",
                        desc: activeReport.beginnerLayer.threeStatementsMap
                          .cashFlowStatement,
                        stmt: "cash_flow" as ReaderSectionKey,
                        tags: [
                          "NetIncomeLoss",
                          "NetCashProvidedByUsedInOperatingActivities",
                          "PaymentsToAcquirePropertyPlantAndEquipment",
                          "PaymentsToAcquireProductiveAssets",
                        ],
                      },
                    ] as const
                  ).map((card) => (
                    <div
                      key={card.title}
                      className="flex flex-col justify-between rounded-[10px] border border-rule bg-inset p-5"
                    >
                      <div>
                        <div className="text-[14px] font-semibold text-ink">
                          {card.title}
                        </div>
                        <div className="mt-0.5 text-[12px] font-medium text-brand">
                          {card.sub}
                        </div>
                        <p className="mt-2.5 text-[14px] leading-[1.7] text-ink">
                          {card.desc}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          openStatementVerification(
                            activeReport,
                            card.stmt,
                            [...card.tags],
                            null
                          )
                        }
                        className="mt-4 inline-flex items-center gap-1 self-start text-[12.5px] font-semibold text-brand hover:underline"
                      >
                        <FileSearch className="h-3.5 w-3.5" />
                        去原表核对这张表 →
                      </button>
                    </div>
                  ))}
                </div>

                {/* Core Accounting Concepts Plain Cards */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {activeReport.beginnerLayer.coreConcepts.map((c) => (
                    <article
                      key={c.term}
                      className="space-y-3 rounded-[10px] border border-rule bg-surface p-5"
                    >
                      <div className="flex flex-wrap items-baseline gap-2">
                        <h3 className="font-editorial text-[19px] font-bold text-ink">
                          {c.term}
                        </h3>
                        <span className="font-numeric text-[12px] text-muted">
                          {c.englishTerm}
                        </span>
                      </div>
                      <p className="text-[14.5px] leading-[1.7] text-ink">
                        {c.plainDefinition}
                      </p>
                      <div className="rounded-[6px] bg-inset px-3.5 py-2.5 text-[13.5px] leading-[1.65] text-ink">
                        <span className="font-semibold text-brand">
                          生活类比：
                        </span>
                        {c.lifeAnalogy}
                      </div>
                      <div className="rounded-[6px] bg-caution-wash px-3.5 py-2.5 text-[13px] leading-[1.65] text-caution">
                        <span className="font-semibold">常见误区：</span>
                        {c.beginnerTrap}
                      </div>
                    </article>
                  ))}
                </div>

                {/* 3-Minute Interactive Quick Quiz */}
                <div className="rounded-[10px] border border-brand/40 bg-surface p-5 sm:p-6">
                  <div className="text-[12.5px] font-semibold text-brand">
                    随堂自检（选出你的判断，检验三张表联动直觉）
                  </div>
                  <p className="mt-2 text-[16px] font-semibold text-ink">
                    {activeReport.beginnerLayer.quickQuiz.question}
                  </p>
                  <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {activeReport.beginnerLayer.quickQuiz.options.map(
                      (opt, idx) => {
                        const chosen = quizChoice === idx;
                        const isRight =
                          idx ===
                          activeReport.beginnerLayer.quickQuiz.correctIndex;
                        let style =
                          "border-rule bg-paper text-ink hover:bg-inset";
                        if (quizChoice !== null) {
                          if (isRight) {
                            style =
                              "border-brand bg-brand-wash text-brand font-semibold";
                          } else if (chosen) {
                            style = "border-danger bg-danger-wash text-danger";
                          }
                        }
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setQuizChoice(idx)}
                            className={`rounded-[8px] border px-4 py-3 text-left text-[14px] leading-[1.55] transition ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      }
                    )}
                  </div>
                  {quizChoice !== null && (
                    <div className="mt-4 flex items-start gap-2.5 rounded-[8px] bg-inset p-4 text-[14px] leading-[1.7] text-ink">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                      <div>
                        <strong>
                          {quizChoice ===
                          activeReport.beginnerLayer.quickQuiz.correctIndex
                            ? "回答正确。"
                            : "再核对一下思路："}
                        </strong>
                        {activeReport.beginnerLayer.quickQuiz.explanation}
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* ================= LAYER 2: INSTITUTIONAL DEEP DIVE ================= */}
              <section className="space-y-6 border-t border-rule pt-8">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[13px] font-semibold tracking-wide text-brand">
                      第二层 · 深度拆解与双模型审辩
                    </div>
                    <h3 className="font-editorial mt-1 text-[23px] font-bold text-ink sm:text-[27px]">
                      财务趋势、盈利质量与风险排查
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeepExpanded((v) => !v)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-[6px] border border-control bg-surface px-3.5 text-[13px] font-medium text-ink hover:bg-inset"
                  >
                    {deepExpanded ? (
                      <>
                        收起进阶区
                        <ChevronUp className="h-4 w-4" />
                      </>
                    ) : (
                      <>
                        展开进阶深挖
                        <ChevronDown className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>

                {deepExpanded && (
                  <div className="space-y-8">
                    <EarningsCharts
                      quarters={activeReport.quarters}
                      currency={activeReport.currency}
                    />

                    {activeReport.balanceSheet && (
                      <div className="grid grid-cols-2 gap-4 border-t border-b border-rule py-4 sm:grid-cols-5">
                        {[
                          [
                            "现金及等价物",
                            formatMoneyCompact(
                              activeReport.balanceSheet.cashAndEquivalents,
                              activeReport.currency
                            ),
                          ],
                          [
                            "长期债务",
                            formatMoneyCompact(
                              activeReport.balanceSheet.longTermDebt,
                              activeReport.currency
                            ),
                          ],
                          [
                            "应收账款",
                            formatMoneyCompact(
                              activeReport.balanceSheet.accountsReceivable,
                              activeReport.currency
                            ),
                          ],
                          [
                            "存货",
                            formatMoneyCompact(
                              activeReport.balanceSheet.inventory,
                              activeReport.currency
                            ),
                          ],
                          [
                            "股东权益",
                            formatMoneyCompact(
                              activeReport.balanceSheet.stockholdersEquity,
                              activeReport.currency
                            ),
                          ],
                        ].map(([k, v]) => (
                          <div key={k}>
                            <div className="text-[12px] text-muted">{k}</div>
                            <div className="font-numeric mt-0.5 text-[16px] font-semibold text-ink">
                              {v}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                      {[
                        [
                          "1. 商业模式怎么赚钱？",
                          activeReport.deepDive.businessEngine,
                        ],
                        [
                          "2. 利润与自由现金流能否对上？",
                          activeReport.deepDive.profitVsCashFlow,
                        ],
                        [
                          "3. 股权激励（SBC）与资本配置",
                          activeReport.deepDive.sbcAndCapitalAllocation,
                        ],
                        [
                          "4. 指引变化、预期差与盘面定价",
                          `${activeReport.deepDive.guidanceAndExpectation} ${activeReport.deepDive.postEarningsPriceNote}`,
                        ],
                      ].map(([title, body]) => (
                        <article
                          key={title}
                          className="rounded-[10px] bg-inset p-5 sm:p-6"
                        >
                          <h4 className="font-editorial text-[18px] font-bold text-ink">
                            {title}
                          </h4>
                          <p className="mt-2.5 text-[15px] leading-[1.8] text-ink">
                            {body}
                          </p>
                        </article>
                      ))}
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                        <ShieldAlert className="h-4 w-4 text-caution" />
                        财报质量与风险排查
                      </div>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                        {activeReport.deepDive.redFlags.map((rf) => (
                          <div
                            key={rf.title}
                            className="space-y-2 rounded-[10px] border border-rule bg-surface p-4"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[14px] font-semibold text-ink">
                                {rf.title}
                              </span>
                              <span
                                className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold ${VERDICT_STYLE[rf.verdict]}`}
                              >
                                {rf.verdict}
                              </span>
                            </div>
                            <div className="font-numeric text-[12.5px] font-medium text-brand">
                              {rf.metricCheck}
                            </div>
                            <p className="text-[13.5px] leading-[1.65] text-muted">
                              {rf.whyItMatters}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {activeReport.debate.length > 0 && (
                      <div className="space-y-4 border-t border-rule pt-6">
                        <div className="text-[13px] font-semibold tracking-wide text-brand">
                          双模型背靠背审辩（Gemini 拆解 vs GPT 质疑）
                        </div>
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                          {activeReport.debate.map((d) => {
                            const isGemini = d.modelId === "gemini";
                            return (
                              <article
                                key={d.modelId}
                                className={`space-y-3.5 rounded-[10px] border-t-2 bg-surface p-5 sm:p-6 ${
                                  isGemini ? "border-gemini" : "border-gpt"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`text-[13px] font-bold ${
                                      isGemini ? "text-gemini" : "text-gpt"
                                    }`}
                                  >
                                    {d.modelLabel}
                                  </span>
                                  <span className="rounded bg-inset px-2 py-0.5 text-[11px] text-muted">
                                    {d.role}
                                  </span>
                                </div>
                                <p className="font-editorial text-[18px] font-bold leading-[1.45] text-ink">
                                  {d.mainVerdict}
                                </p>
                                <ul className="space-y-2 text-[14.5px] leading-[1.72] text-ink">
                                  {d.keyArguments.map((arg, i) => (
                                    <li key={i} className="flex gap-2">
                                      <span className="font-numeric text-muted">
                                        {i + 1}.
                                      </span>
                                      <span>{arg}</span>
                                    </li>
                                  ))}
                                </ul>
                                <div className="rounded-[6px] bg-caution-wash px-3.5 py-2.5 text-[13.5px] leading-[1.65] text-caution">
                                  <strong>最强反证：</strong>
                                  {d.strongestCounterEvidence}
                                </div>
                                <div className="text-[13px] text-muted">
                                  <strong className="text-ink">
                                    下季必查科目：
                                  </strong>
                                  {d.nextQuarterCheck}
                                </div>
                              </article>
                            );
                          })}
                        </div>

                        <div className="rounded-[10px] border border-rule bg-inset p-5">
                          <div className="text-[13px] font-semibold text-brand">
                            核心分歧：{activeReport.coreDivergence.topic}
                          </div>
                          <div className="mt-3 grid grid-cols-1 gap-4 text-[14px] leading-[1.7] md:grid-cols-2">
                            <div>
                              <span className="font-semibold text-gemini">
                                Gemini 立场：
                              </span>
                              <span className="text-ink">
                                {activeReport.coreDivergence.geminiPosition}
                              </span>
                            </div>
                            <div>
                              <span className="font-semibold text-gpt">
                                GPT-6.2 Sol 立场：
                              </span>
                              <span className="text-ink">
                                {activeReport.coreDivergence.gptPosition}
                              </span>
                            </div>
                          </div>
                          <div className="mt-3 border-t border-rule pt-3 text-[13.5px] text-ink">
                            <strong>下季关键验证指标：</strong>
                            {activeReport.coreDivergence.decidingMetricNextQuarter}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}

      {/* ================= VIEW 4: REVERSE VALUATION & SENSITIVITY LAB ================= */}
      {viewMode === "valuation" && (
        <ValuationLabPanel
          initialTicker={valuationTicker}
          onJumpToFiling={(targetTicker) => {
            const isSecSample = SAMPLE_COMPANIES.some(
              (c) => c.ticker.toUpperCase() === targetTicker.toUpperCase()
            );
            if (!isSecSample) return;
            setVerifyContext(null);
            setLibraryTicker(targetTicker);
            setLibrarySubView("statements");
            setLibrarySection("income");
            setViewMode("filing_library");
            void loadLibraryFiling(targetTicker);
          }}
        />
      )}
    </div>
  );
}
