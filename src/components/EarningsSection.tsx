"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import type { DailyEarningsReport } from "@/lib/types";
import {
  SAMPLE_COMPANIES,
  formatMoneyCompact,
  type LiveSecCompanySnapshot,
} from "@/lib/sec-edgar";
import { EarningsCharts } from "./EarningsCharts";

interface EarningsSectionProps {
  reports: DailyEarningsReport[];
  loading: boolean;
  onRefresh: () => void;
}

type EarningsViewMode = "daily_lesson" | "sec_explorer";

const VERDICT_STYLE: Record<
  "需警惕" | "中性跟踪" | "表现健康",
  string
> = {
  需警惕: "bg-danger-wash text-danger",
  中性跟踪: "bg-caution-wash text-caution",
  表现健康: "bg-brand-wash text-brand",
};

export function EarningsSection({
  reports,
  loading,
  onRefresh,
}: EarningsSectionProps) {
  const [viewMode, setViewMode] = useState<EarningsViewMode>("daily_lesson");
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [deepExpanded, setDeepExpanded] = useState<boolean>(true);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);

  // Live SEC Explorer state
  const [explorerTicker, setExplorerTicker] = useState<string>("NVDA");
  const [liveSnapshot, setLiveSnapshot] =
    useState<LiveSecCompanySnapshot | null>(null);
  const [liveLoading, setLiveLoading] = useState<boolean>(false);
  const [liveError, setLiveError] = useState<string | null>(null);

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

  const loadSecCompany = useCallback(async (ticker: string) => {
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
      setLiveError(`暂时未能拉取 ${ticker} 的 SEC EDGAR 官方数据，请稍后重试。`);
    } finally {
      setLiveLoading(false);
    }
  }, []);

  useEffect(() => {
    if (viewMode === "sec_explorer") {
      void loadSecCompany(explorerTicker);
    }
  }, [viewMode, explorerTicker, loadSecCompany]);

  return (
    <div className="space-y-9">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-rule pb-7 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="text-[13px] text-muted">
            每日 18:30 双 AI 财报教学课 · 官方 SEC EDGAR 一手财报原表核验
          </div>
          <h1 className="font-editorial mt-2 text-[30px] font-bold leading-[1.2] text-ink sm:text-[40px]">
            财报精读
          </h1>
          <p className="reading-measure mt-3 text-[16px] leading-[1.75] text-muted">
            每天读透一家真实公司：先花 <strong>3 分钟新手扫盲</strong>看懂三张表逻辑，再展开<strong>进阶财务深挖、红旗排雷与 Gemini × GPT 独立多空审辩</strong>。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[8px] border border-control bg-surface p-1">
            <button
              type="button"
              onClick={() => setViewMode("daily_lesson")}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] px-3.5 text-[14px] font-medium transition ${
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
              onClick={() => setViewMode("sec_explorer")}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] px-3.5 text-[14px] font-medium transition ${
                viewMode === "sec_explorer"
                  ? "bg-brand text-on-brand"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Search className="h-4 w-4" />
              12 家标杆实时查表
            </button>
          </div>

          <button
            type="button"
            onClick={
              viewMode === "daily_lesson"
                ? onRefresh
                : () => void loadSecCompany(explorerTicker)
            }
            disabled={loading || liveLoading}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[6px] border border-control bg-surface px-3.5 text-[13px] font-medium text-ink transition hover:bg-inset disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                loading || liveLoading ? "animate-spin" : ""
              }`}
            />
            刷新
          </button>
        </div>
      </header>

      {/* ================= VIEW B: LIVE 12-COMPANY SEC EXPLORER ================= */}
      {viewMode === "sec_explorer" && (
        <div className="space-y-6">
          <div className="rounded-[10px] border border-rule bg-inset p-5">
            <div className="text-[13px] font-semibold text-brand">
              SEC EDGAR 官方 XBRL 免 Key 直连 · 6 大商业模式样本池
            </div>
            <p className="mt-1 text-[14px] leading-[1.65] text-muted">
              任选一家标杆公司，实时拉取其美国证监会（SEC）最新 6 个季度的官方 10-Q / 10-K 报表数据，直观对比不同商业模式的毛利率、自由现金流与资本开支差异。
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {SAMPLE_COMPANIES.map((c) => {
                const selected = c.ticker === explorerTicker;
                return (
                  <button
                    key={c.ticker}
                    type="button"
                    onClick={() => setExplorerTicker(c.ticker)}
                    className={`rounded-[8px] border px-3 py-2.5 text-left transition ${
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

          {liveLoading ? (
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
                    {liveSnapshot.config.companyName}（{liveSnapshot.config.ticker}）官方季度财务总览
                  </h2>
                  <p className="mt-1 text-[14px] text-muted">
                    看懂重点：{liveSnapshot.config.teachingAngle}
                  </p>
                </div>
                <a
                  href={liveSnapshot.secUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] border border-control bg-paper px-3.5 text-[13px] font-medium text-ink hover:bg-inset"
                >
                  查阅 SEC 原始申报
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              <EarningsCharts
                quarters={liveSnapshot.quarters}
                currency={liveSnapshot.config.currency}
              />

              {/* Balance Sheet Strip */}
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
          ) : null}
        </div>
      )}

      {/* ================= VIEW A: DAILY DUAL-AI EARNINGS LESSON ================= */}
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
                你可以先点右上角「12 家标杆实时查表」直接浏览 SEC 官方一手季度数据。
              </p>
            </div>
          ) : (
            <div className="space-y-10">
              {/* Edition Switcher (when multiple daily earnings exist) */}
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
                      SEC 原始原表
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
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
                  第一层 · 新手 3 分钟财报扫盲（先懂商业直觉，再看报表细节）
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

                {/* Three Financial Statements Plain Map */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {[
                    [
                      "① 利润表（Income Statement）",
                      "这段时间账面赚了多少",
                      activeReport.beginnerLayer.threeStatementsMap
                        .incomeStatement,
                    ],
                    [
                      "② 资产负债表（Balance Sheet）",
                      "截至报表日有多少家底和欠债",
                      activeReport.beginnerLayer.threeStatementsMap
                        .balanceSheet,
                    ],
                    [
                      "③ 现金流量表（Cash Flow）",
                      "真金白银到底进袋多少、花去哪了",
                      activeReport.beginnerLayer.threeStatementsMap
                        .cashFlowStatement,
                    ],
                  ].map(([title, sub, desc]) => (
                    <div
                      key={title}
                      className="rounded-[10px] border border-rule bg-inset p-5"
                    >
                      <div className="text-[14px] font-semibold text-ink">
                        {title}
                      </div>
                      <div className="mt-0.5 text-[12px] font-medium text-brand">
                        {sub}
                      </div>
                      <p className="mt-2.5 text-[14px] leading-[1.7] text-ink">
                        {desc}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Core Accounting Concepts Plain Cards */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {activeReport.beginnerLayer.coreConcepts.map((c) => (
                    <article
                      key={c.term}
                      className="rounded-[10px] border border-rule bg-surface p-5 space-y-3"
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
                        <span className="font-semibold">新手常见坑：</span>
                        {c.beginnerTrap}
                      </div>
                    </article>
                  ))}
                </div>

                {/* 3-Minute Interactive Quick Quiz */}
                <div className="rounded-[10px] border border-brand/40 bg-surface p-5 sm:p-6">
                  <div className="text-[12.5px] font-semibold text-brand">
                    3 分钟扫盲自检（选一个答案，检验三张表联动直觉）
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
                            ? "答对了！"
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
                      第二层 · 进阶财报深挖与 Gemini × GPT 独立审辩
                    </div>
                    <h3 className="font-editorial mt-1 text-[23px] font-bold text-ink sm:text-[27px]">
                      多季财务三联图、盈利含金量与红旗排雷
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
                    {/* 3 Aligned Warm-Paper Financial Charts */}
                    <EarningsCharts
                      quarters={activeReport.quarters}
                      currency={activeReport.currency}
                    />

                    {/* Balance Sheet Snapshot Strip */}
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

                    {/* 4-Stage Institutional Analysis */}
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

                    {/* Red Flags Checklist */}
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                        <ShieldAlert className="h-4 w-4 text-caution" />
                        财报质量与红旗排雷清单
                      </div>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                        {activeReport.deepDive.redFlags.map((rf) => (
                          <div
                            key={rf.title}
                            className="rounded-[10px] border border-rule bg-surface p-4 space-y-2"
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

                    {/* Dual-AI Independent Debate */}
                    {activeReport.debate.length > 0 && (
                      <div className="space-y-4 border-t border-rule pt-6">
                        <div className="text-[13px] font-semibold tracking-wide text-brand">
                          背靠背双 AI 财报审辩（Gemini 拆解 vs GPT-6.2 Sol Max 排雷质疑）
                        </div>
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                          {activeReport.debate.map((d) => {
                            const isGemini = d.modelId === "gemini";
                            return (
                              <article
                                key={d.modelId}
                                className={`rounded-[10px] border-t-2 bg-surface p-5 sm:p-6 space-y-3.5 ${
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
                                  <strong>最强反证 / 证伪点：</strong>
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

                        {/* Core Divergence Summary */}
                        <div className="rounded-[10px] border border-rule bg-inset p-5">
                          <div className="text-[13px] font-semibold text-brand">
                            核心分歧聚焦：{activeReport.coreDivergence.topic}
                          </div>
                          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 text-[14px] leading-[1.7]">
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
                            <strong>下季决胜核验指标：</strong>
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
    </div>
  );
}
