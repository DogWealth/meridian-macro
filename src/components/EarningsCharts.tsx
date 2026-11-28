"use client";

import React, { useMemo, useState } from "react";
import type { EarningsQuarterMetric } from "@/lib/types";
import { formatMoneyCompact } from "@/lib/sec-edgar";

interface EarningsChartsProps {
  quarters: EarningsQuarterMetric[];
  currency?: "USD" | "CNY" | "HKD";
}

function fmtPct(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return `${v.toFixed(1)}%`;
}

export function EarningsCharts({
  quarters,
  currency = "USD",
}: EarningsChartsProps) {
  const visible = useMemo(() => quarters.slice(-6), [quarters]);
  const [selectedIdx, setSelectedIdx] = useState<number>(
    Math.max(0, visible.length - 1)
  );

  const safeIdx = Math.min(selectedIdx, Math.max(0, visible.length - 1));
  const activeQ = visible[safeIdx] ?? null;

  if (visible.length === 0) {
    return (
      <div className="rounded-[10px] bg-inset p-8 text-center text-[14px] text-muted">
        暂无可绘制的季度财务数据
      </div>
    );
  }

  const maxRev = Math.max(
    ...visible.map((q) => Math.abs(q.revenue ?? 0)),
    1
  );
  const maxProfitFcf = Math.max(
    ...visible.map((q) =>
      Math.max(Math.abs(q.netIncome ?? 0), Math.abs(q.freeCashFlow ?? 0))
    ),
    1
  );

  // Margin line chart bounds
  const marginVals: number[] = [];
  for (const q of visible) {
    if (q.grossMarginPct !== null) marginVals.push(q.grossMarginPct);
    if (q.operatingMarginPct !== null) marginVals.push(q.operatingMarginPct);
    if (q.netMarginPct !== null) marginVals.push(q.netMarginPct);
  }
  const mMin = marginVals.length ? Math.min(0, ...marginVals) - 5 : 0;
  const mMax = marginVals.length ? Math.max(...marginVals) + 6 : 100;
  const svgW = 540;
  const svgH = 156;
  const padL = 36;
  const padR = 16;
  const padT = 14;
  const padB = 26;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const xAt = (i: number) =>
    visible.length === 1
      ? padL + plotW / 2
      : padL + (i / (visible.length - 1)) * plotW;
  const yMargin = (val: number) =>
    padT + plotH - ((val - mMin) / (mMax - mMin || 1)) * plotH;

  const buildPath = (key: "grossMarginPct" | "operatingMarginPct" | "netMarginPct") => {
    let d = "";
    visible.forEach((q, i) => {
      const v = q[key];
      if (v === null || v === undefined) return;
      const x = xAt(i).toFixed(1);
      const y = yMargin(v).toFixed(1);
      d += d === "" ? `M ${x} ${y}` : ` L ${x} ${y}`;
    });
    return d;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
        <span>
          点击任意季度柱体可核对 SEC 官方披露表单、自由现金流公式与累计拆季口径
        </span>
        <span className="font-numeric">单位：{currency}</span>
      </div>

      {/* 3 Aligned Editorial Mini-Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Panel 1: Revenue & YoY */}
        <div className="rounded-[10px] border border-rule bg-surface p-4">
          <div className="flex items-baseline justify-between">
            <div className="text-[13.5px] font-semibold text-ink">
              1. 单季营收 & 同比增速
            </div>
            <span className="font-numeric text-[11px] text-muted">
              最新 {formatMoneyCompact(visible[visible.length - 1]?.revenue, currency)}
            </span>
          </div>
          <div className="mt-4 flex h-[156px] items-end gap-2 border-b border-rule pb-1">
            {visible.map((q, idx) => {
              const hPct =
                q.revenue !== null
                  ? Math.max(8, (Math.abs(q.revenue) / maxRev) * 100)
                  : 4;
              const isSelected = idx === safeIdx;
              return (
                <button
                  key={q.periodEnd}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className="group flex flex-1 flex-col items-center justify-end gap-1 focus:outline-none"
                >
                  <span
                    className={`font-numeric text-[10px] font-medium ${
                      q.revenueYoYPct !== null && q.revenueYoYPct >= 0
                        ? "text-brand"
                        : "text-danger"
                    }`}
                  >
                    {q.revenueYoYPct !== null
                      ? `${q.revenueYoYPct >= 0 ? "+" : ""}${q.revenueYoYPct.toFixed(0)}%`
                      : "—"}
                  </span>
                  <div
                    className={`w-full rounded-t-[4px] transition-all ${
                      isSelected
                        ? "bg-brand"
                        : "bg-brand/40 group-hover:bg-brand/70"
                    }`}
                    style={{ height: `${hPct * 0.92}%` }}
                  />
                </button>
              );
            })}
          </div>
          <div className="font-numeric mt-1.5 flex gap-2 text-center text-[10.5px] text-muted">
            {visible.map((q, idx) => (
              <span
                key={q.periodEnd}
                className={`flex-1 ${idx === safeIdx ? "font-semibold text-ink" : ""}`}
              >
                {q.periodLabel.slice(2)}
              </span>
            ))}
          </div>
        </div>

        {/* Panel 2: Net Income vs Free Cash Flow */}
        <div className="rounded-[10px] border border-rule bg-surface p-4">
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-[13.5px] font-semibold text-ink">
              2. 净利润 vs 自由现金流
            </div>
            <div className="flex items-center gap-2 text-[10.5px] text-muted">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-[2px] bg-gemini" />
                净利
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-[2px] bg-gpt" />
                FCF
              </span>
            </div>
          </div>
          <div className="mt-4 flex h-[156px] items-end gap-2 border-b border-rule pb-1">
            {visible.map((q, idx) => {
              const niH =
                q.netIncome !== null
                  ? Math.max(6, (Math.abs(q.netIncome) / maxProfitFcf) * 100)
                  : 0;
              const fcfH =
                q.freeCashFlow !== null
                  ? Math.max(6, (Math.abs(q.freeCashFlow) / maxProfitFcf) * 100)
                  : 0;
              const isSelected = idx === safeIdx;
              return (
                <button
                  key={q.periodEnd}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`flex flex-1 items-end justify-center gap-1 rounded-[4px] px-0.5 pt-2 transition ${
                    isSelected ? "bg-inset/90" : "hover:bg-inset/50"
                  }`}
                  style={{ height: "100%" }}
                >
                  <div
                    className={`w-[42%] rounded-t-[3px] ${
                      (q.netIncome ?? 0) >= 0 ? "bg-gemini" : "bg-danger/70"
                    }`}
                    style={{ height: `${niH * 0.85}%` }}
                    title={`净利润 ${formatMoneyCompact(q.netIncome, currency)}`}
                  />
                  <div
                    className={`w-[42%] rounded-t-[3px] ${
                      (q.freeCashFlow ?? 0) >= 0 ? "bg-gpt" : "bg-danger"
                    }`}
                    style={{ height: `${fcfH * 0.85}%` }}
                    title={`自由现金流 ${formatMoneyCompact(q.freeCashFlow, currency)}`}
                  />
                </button>
              );
            })}
          </div>
          <div className="font-numeric mt-1.5 flex gap-2 text-center text-[10.5px] text-muted">
            {visible.map((q, idx) => (
              <span
                key={q.periodEnd}
                className={`flex-1 ${idx === safeIdx ? "font-semibold text-ink" : ""}`}
              >
                {q.periodLabel.slice(2)}
              </span>
            ))}
          </div>
        </div>

        {/* Panel 3: Margin Trends */}
        <div className="rounded-[10px] border border-rule bg-surface p-4">
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-[13.5px] font-semibold text-ink">
              3. 盈利能力（三率趋势）
            </div>
            <div className="flex items-center gap-2 text-[10.5px] text-muted">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-[2px] w-2.5 bg-brand" />
                毛利
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-[2px] w-2.5 bg-caution" />
                营业
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-[2px] w-2.5 bg-gpt" />
                净利
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="mt-4 h-[176px] w-full select-none"
            role="img"
            aria-label="季度毛利率、营业利润率与净利率折线图"
          >
            {[0, 0.5, 1].map((t) => {
              const v = mMin + (mMax - mMin) * t;
              const y = yMargin(v);
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={y}
                    y2={y}
                    stroke="var(--dd-rule)"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padL - 5}
                    y={y + 3}
                    textAnchor="end"
                    fill="var(--dd-muted)"
                    fontSize="10"
                    fontFamily="var(--font-mono)"
                  >
                    {v.toFixed(0)}%
                  </text>
                </g>
              );
            })}

            {buildPath("grossMarginPct") && (
              <path
                d={buildPath("grossMarginPct")}
                fill="none"
                stroke="var(--dd-brand)"
                strokeWidth="2.2"
              />
            )}
            {buildPath("operatingMarginPct") && (
              <path
                d={buildPath("operatingMarginPct")}
                fill="none"
                stroke="var(--dd-caution)"
                strokeWidth="2"
              />
            )}
            {buildPath("netMarginPct") && (
              <path
                d={buildPath("netMarginPct")}
                fill="none"
                stroke="var(--dd-gpt)"
                strokeWidth="2"
              />
            )}

            {visible.map((q, i) => {
              const x = xAt(i);
              const isSelected = i === safeIdx;
              return (
                <g
                  key={q.periodEnd}
                  onClick={() => setSelectedIdx(i)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <line
                      x1={x}
                      x2={x}
                      y1={padT}
                      y2={padT + plotH}
                      stroke="var(--dd-muted)"
                      strokeDasharray="2 2"
                    />
                  )}
                  {q.grossMarginPct !== null && (
                    <circle
                      cx={x}
                      cy={yMargin(q.grossMarginPct)}
                      r={isSelected ? 4.5 : 3}
                      fill="var(--dd-brand)"
                    />
                  )}
                  {q.operatingMarginPct !== null && (
                    <circle
                      cx={x}
                      cy={yMargin(q.operatingMarginPct)}
                      r={isSelected ? 4 : 2.8}
                      fill="var(--dd-caution)"
                    />
                  )}
                  {q.netMarginPct !== null && (
                    <circle
                      cx={x}
                      cy={yMargin(q.netMarginPct)}
                      r={isSelected ? 4 : 2.8}
                      fill="var(--dd-gpt)"
                    />
                  )}
                  <text
                    x={x}
                    y={svgH - 6}
                    textAnchor="middle"
                    fill={isSelected ? "var(--dd-ink)" : "var(--dd-muted)"}
                    fontWeight={isSelected ? "700" : "400"}
                    fontSize="10.5"
                    fontFamily="var(--font-mono)"
                  >
                    {q.periodLabel.slice(2)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Selected Quarter Provenance & Formula Card */}
      {activeQ && (
        <div className="rounded-[10px] border border-rule bg-inset p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-numeric rounded bg-brand px-2 py-0.5 text-[12px] font-semibold text-on-brand">
                {activeQ.periodEnd}
              </span>
              <span className="text-[13px] font-semibold text-ink">
                表单 {activeQ.form} · 披露日 {activeQ.filedDate || "—"}
              </span>
            </div>
            <span className="text-[12px] text-muted">
              {activeQ.sourceNote ||
                (activeQ.isDerivedQuarter
                  ? "按 SEC 累计值减前季拆算为单季"
                  : "SEC XBRL 单季直取")}
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-3.5 sm:grid-cols-4 lg:grid-cols-8">
            {[
              ["营收", formatMoneyCompact(activeQ.revenue, currency)],
              [
                "营收同比",
                activeQ.revenueYoYPct !== null
                  ? `${activeQ.revenueYoYPct >= 0 ? "+" : ""}${activeQ.revenueYoYPct.toFixed(1)}%`
                  : "—",
              ],
              ["毛利率", fmtPct(activeQ.grossMarginPct)],
              ["营业利润率", fmtPct(activeQ.operatingMarginPct)],
              ["净利润", formatMoneyCompact(activeQ.netIncome, currency)],
              [
                "经营现金流",
                formatMoneyCompact(activeQ.operatingCashFlow, currency),
              ],
              ["资本开支 CapEx", formatMoneyCompact(activeQ.capex, currency)],
              [
                "自由现金流 FCF",
                formatMoneyCompact(activeQ.freeCashFlow, currency),
              ],
            ].map(([label, value]) => (
              <div key={label}>
                <div className="text-[11px] text-muted">{label}</div>
                <div className="font-numeric mt-0.5 text-[14.5px] font-semibold text-ink">
                  {value}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-rule pt-2.5 text-[12px] text-muted">
            <span>
              公式：FCF = 经营现金流 − 资本开支（CapEx）
            </span>
            <span>
              FCF / 净利润转化率：
              <strong className="font-numeric text-ink">
                {fmtPct(activeQ.fcfToNetIncomePct)}
              </strong>
            </span>
            {activeQ.sbc !== null && (
              <span>
                股权激励 SBC：
                <strong className="font-numeric text-ink">
                  {formatMoneyCompact(activeQ.sbc, currency)}
                </strong>
              </span>
            )}
            {activeQ.epsDiluted !== null && (
              <span>
                摊薄 EPS：
                <strong className="font-numeric text-ink">
                  ${activeQ.epsDiluted.toFixed(2)}
                </strong>
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
