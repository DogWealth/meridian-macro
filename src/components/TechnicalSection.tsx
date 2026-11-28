"use client";

import React, { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import type {
  DailyBriefing,
  MarketTechnicalSnapshot,
  TechnicalBias,
  TechnicalCandle,
  TechnicalSchoolId,
} from "@/lib/types";
import { formatRelativeTime } from "@/lib/format";

interface TechnicalSectionProps {
  briefing: DailyBriefing | null;
  liveMarkets: MarketTechnicalSnapshot[];
  liveFetchedAt: string | null;
  loading: boolean;
  onRefreshLive: () => void;
}

const BIAS_META: Record<TechnicalBias, { label: string; className: string }> = {
  bullish: {
    label: "偏多信号",
    className: "bg-brand-wash text-brand",
  },
  neutral: {
    label: "中性震荡",
    className: "bg-inset text-muted",
  },
  bearish: {
    label: "偏空防守",
    className: "bg-danger-wash text-danger",
  },
};

function formatVolume(v: number): string {
  if (!v || v <= 0) return "—";
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(0)}K`;
  return String(v);
}

function formatPct(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
}

function EditorialCandleChart({
  candles,
  high20d,
  low20d,
}: {
  candles: TechnicalCandle[];
  high20d: number | null;
  low20d: number | null;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const visible = candles.slice(-40);
  if (visible.length < 5) {
    return (
      <div className="rounded-[10px] bg-inset p-8 text-center text-[14px] text-muted">
        暂无足够的日线 K 线数据用于绘图
      </div>
    );
  }

  const width = 800;
  const priceTop = 20;
  const priceBottom = 225;
  const volTop = 248;
  const volBottom = 304;
  const padLeft = 14;
  const padRight = 72;
  const plotW = width - padLeft - padRight;

  const priceValues: number[] = [];
  for (const c of visible) {
    priceValues.push(c.high, c.low);
    if (c.ma20 != null) priceValues.push(c.ma20);
    if (c.ma50 != null) priceValues.push(c.ma50);
  }
  const rawMin = Math.min(...priceValues);
  const rawMax = Math.max(...priceValues);
  const margin = (rawMax - rawMin) * 0.08 || rawMax * 0.02 || 1;
  const pMin = rawMin - margin;
  const pMax = rawMax + margin;

  const maxVol = Math.max(...visible.map((c) => c.volume || 0), 1);

  const xAt = (idx: number) =>
    padLeft + ((idx + 0.5) / visible.length) * plotW;
  const yPrice = (p: number) =>
    priceBottom - ((p - pMin) / (pMax - pMin)) * (priceBottom - priceTop);
  const yVol = (v: number) =>
    volBottom - (v / maxVol) * (volBottom - volTop);

  const candleW = Math.max(4, Math.min(12, (plotW / visible.length) * 0.62));

  const buildLinePath = (key: "ma20" | "ma50") => {
    let d = "";
    visible.forEach((c, idx) => {
      const val = c[key];
      if (val == null) return;
      const x = xAt(idx).toFixed(1);
      const y = yPrice(val).toFixed(1);
      d += d === "" ? `M ${x} ${y}` : ` L ${x} ${y}`;
    });
    return d;
  };

  const ma20Path = buildLinePath("ma20");
  const ma50Path = buildLinePath("ma50");

  const gridTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => pMin + (pMax - pMin) * t);
  const activeBar =
    hoverIdx !== null ? visible[hoverIdx] : visible[visible.length - 1];

  return (
    <div className="space-y-3">
      {/* Live Crosshair Readout Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
        <div className="font-numeric flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-medium text-ink">{activeBar.date}</span>
          <span>开 {activeBar.open.toFixed(2)}</span>
          <span>高 {activeBar.high.toFixed(2)}</span>
          <span>低 {activeBar.low.toFixed(2)}</span>
          <span className="font-medium text-ink">
            收 {activeBar.close.toFixed(2)}
          </span>
          <span>量 {formatVolume(activeBar.volume)}</span>
        </div>
        <div className="flex items-center gap-3 text-[12px]">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-[2px] w-3 bg-gemini" />
            MA20
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-[2px] w-3 bg-caution" />
            MA50
          </span>
          <span className="text-muted">绿涨红跌（国际）</span>
        </div>
      </div>

      {/* SVG Chart */}
      <div className="overflow-hidden rounded-[10px] border border-rule bg-surface p-2 sm:p-3">
        <svg
          viewBox={`0 0 ${width} 324`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="日线 K 线、均线与成交量图"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal Price Grid */}
          {gridTicks.map((tick, i) => {
            const y = yPrice(tick);
            return (
              <g key={i}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke="var(--dd-rule)"
                  strokeOpacity="0.6"
                  strokeWidth="1"
                />
                <text
                  x={width - padRight + 8}
                  y={y + 4}
                  fill="var(--dd-muted)"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                >
                  {tick.toFixed(tick >= 1000 ? 0 : 2)}
                </text>
              </g>
            );
          })}

          {/* 20D High / Low Dashed Support-Resistance */}
          {high20d != null && high20d >= pMin && high20d <= pMax && (
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={yPrice(high20d)}
              y2={yPrice(high20d)}
              stroke="var(--dd-brand)"
              strokeDasharray="4 4"
              strokeOpacity="0.55"
              strokeWidth="1"
            />
          )}
          {low20d != null && low20d >= pMin && low20d <= pMax && (
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={yPrice(low20d)}
              y2={yPrice(low20d)}
              stroke="var(--dd-danger)"
              strokeDasharray="4 4"
              strokeOpacity="0.55"
              strokeWidth="1"
            />
          )}

          {/* Volume Divider */}
          <line
            x1={padLeft}
            x2={width - padRight}
            y1={volTop - 8}
            y2={volTop - 8}
            stroke="var(--dd-rule)"
            strokeWidth="1"
          />

          {/* Candlesticks & Volume Bars */}
          {visible.map((c, idx) => {
            const x = xAt(idx);
            const isUp = c.close >= c.open;
            const color = isUp ? "var(--dd-brand)" : "var(--dd-danger)";
            const yOpen = yPrice(c.open);
            const yClose = yPrice(c.close);
            const bodyTop = Math.min(yOpen, yClose);
            const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
            const vTop = yVol(c.volume || 0);
            const vH = Math.max(1, volBottom - vTop);
            const isHovered = hoverIdx === idx;

            return (
              <g key={c.date}>
                {isHovered && (
                  <line
                    x1={x}
                    x2={x}
                    y1={priceTop}
                    y2={volBottom}
                    stroke="var(--dd-muted)"
                    strokeDasharray="3 3"
                    strokeOpacity="0.5"
                    strokeWidth="1"
                  />
                )}
                {/* Wick */}
                <line
                  x1={x}
                  x2={x}
                  y1={yPrice(c.high)}
                  y2={yPrice(c.low)}
                  stroke={color}
                  strokeWidth="1.2"
                />
                {/* Body */}
                <rect
                  x={x - candleW / 2}
                  y={bodyTop}
                  width={candleW}
                  height={bodyH}
                  fill={color}
                  fillOpacity={isUp ? 0.85 : 0.9}
                  rx="1"
                />
                {/* Volume Bar */}
                <rect
                  x={x - candleW / 2}
                  y={vTop}
                  width={candleW}
                  height={vH}
                  fill={color}
                  fillOpacity={isHovered ? 0.75 : 0.32}
                  rx="1"
                />
                {/* Invisible Hit Area */}
                <rect
                  x={x - plotW / visible.length / 2}
                  y={priceTop}
                  width={plotW / visible.length}
                  height={volBottom - priceTop}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(idx)}
                  onClick={() => setHoverIdx(idx)}
                />
              </g>
            );
          })}

          {/* MA20 & MA50 Lines */}
          {ma20Path && (
            <path
              d={ma20Path}
              fill="none"
              stroke="var(--dd-gemini)"
              strokeWidth="1.7"
            />
          )}
          {ma50Path && (
            <path
              d={ma50Path}
              fill="none"
              stroke="var(--dd-caution)"
              strokeWidth="1.7"
            />
          )}

          {/* Bottom Date Axis Labels (Start / Mid / End) */}
          {[0, Math.floor(visible.length / 2), visible.length - 1].map((idx) => (
            <text
              key={idx}
              x={xAt(idx)}
              y={320}
              textAnchor={
                idx === 0
                  ? "start"
                  : idx === visible.length - 1
                    ? "end"
                    : "middle"
              }
              fill="var(--dd-muted)"
              fontSize="11"
              fontFamily="var(--font-mono)"
            >
              {visible[idx].date.slice(5)}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}

export function TechnicalSection({
  briefing,
  liveMarkets,
  liveFetchedAt,
  loading,
  onRefreshLive,
}: TechnicalSectionProps) {
  const [selectedSymbol, setSelectedSymbol] = useState<string>("^GSPC");
  const [selectedSchool, setSelectedSchool] = useState<
    TechnicalSchoolId | "all"
  >("price_action");

  // Merge briefing's curated AI technicalAnalysis with live OHLCV snapshots
  const markets = useMemo(() => {
    const briefingList = briefing?.technicalAnalysis ?? [];
    if (briefingList.length === 0) return liveMarkets;
    if (liveMarkets.length === 0) return briefingList;

    const liveBySymbol = new Map(liveMarkets.map((m) => [m.symbol, m]));
    const merged = briefingList.map((bItem) => {
      const live = liveBySymbol.get(bItem.symbol);
      if (!live) return bItem;
      return {
        ...bItem,
        candles: bItem.candles.length >= 15 ? bItem.candles : live.candles,
        indicators: bItem.indicators ?? live.indicators,
      };
    });
    for (const live of liveMarkets) {
      if (!merged.some((m) => m.symbol === live.symbol)) {
        merged.push(live);
      }
    }
    return merged;
  }, [briefing, liveMarkets]);

  const activeMarket = useMemo(() => {
    if (markets.length === 0) return null;
    return (
      markets.find((m) => m.symbol === selectedSymbol) ?? markets[0]
    );
  }, [markets, selectedSymbol]);

  const visibleSchools = useMemo(() => {
    if (!activeMarket) return [];
    if (selectedSchool === "all") return activeMarket.schools;
    const found = activeMarket.schools.find(
      (s) => s.schoolId === selectedSchool
    );
    return found ? [found] : activeMarket.schools.slice(0, 1);
  }, [activeMarket, selectedSchool]);

  return (
    <div className="space-y-10">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-rule pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-[13px] text-muted">
            主流指数真实日线 · 四大技术分析流派交叉对照
            {liveFetchedAt ? ` · 行情同步于 ${formatRelativeTime(liveFetchedAt)}` : ""}
          </div>
          <h1 className="font-editorial mt-2 text-[30px] font-bold leading-[1.2] text-ink sm:text-[40px]">
            盘面技析
          </h1>
          <p className="reading-measure mt-3 text-[16px] leading-[1.75] text-muted">
            用道氏价格行为、均线趋势、威科夫量价与动量指标（RSI/MACD）四套框架同看一张 K 线，重点盯住关键位与失效条件。
          </p>
        </div>

        <button
          type="button"
          onClick={onRefreshLive}
          disabled={loading}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[6px] border border-control bg-surface px-4 text-[14px] font-medium text-ink transition hover:bg-inset disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          刷新实时行情
        </button>
      </header>

      {/* Loading / Empty */}
      {loading && markets.length === 0 ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-[6px] bg-inset" />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-[10px] bg-inset" />
        </div>
      ) : !activeMarket ? (
        <div className="rounded-[10px] bg-inset p-10 text-center">
          <p className="font-editorial text-[20px] font-semibold text-ink">
            暂时未能拉取到指数日线行情
          </p>
          <button
            type="button"
            onClick={onRefreshLive}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand"
          >
            重新拉取行情
          </button>
        </div>
      ) : (
        <>
          {/* 4-Index Top Selector Strip */}
          <div
            role="group"
            aria-label="选择分析指数"
            className="grid grid-cols-2 divide-y divide-rule border-t-2 border-brand border-b border-rule md:grid-cols-4 md:divide-x md:divide-y-0"
          >
            {markets.map((m) => {
              const selected = m.symbol === activeMarket.symbol;
              return (
                <button
                  key={m.symbol}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedSymbol(m.symbol)}
                  className={`flex flex-col items-start px-4 py-4 text-left transition ${
                    selected
                      ? "bg-brand-wash"
                      : "bg-transparent hover:bg-inset"
                  }`}
                >
                  <div className="flex w-full items-center justify-between text-[12px]">
                    <span className="font-medium text-muted">
                      {m.market} · {m.symbol}
                    </span>
                    <span className="font-numeric text-muted">
                      {m.asOfDate.slice(5)}
                    </span>
                  </div>
                  <div className="mt-1 text-[16px] font-semibold text-ink">
                    {m.name}
                  </div>
                  <div className="font-numeric mt-2 flex items-baseline gap-2.5">
                    <span className="text-[22px] font-medium text-ink">
                      {m.close.toFixed(2)}
                    </span>
                    <span
                      className={`text-[13px] font-medium ${
                        (m.change1dPct ?? 0) >= 0
                          ? "text-brand"
                          : "text-danger"
                      }`}
                    >
                      {formatPct(m.change1dPct)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive Candlestick Chart */}
          <section className="space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-editorial text-[24px] font-semibold text-ink sm:text-[28px]">
                {activeMarket.name}（{activeMarket.symbol}）日线结构
              </h2>
              <div className="font-numeric text-[13px] text-muted">
                近 5 日 {formatPct(activeMarket.indicators.change5dPct)} · 近 20 日{" "}
                {formatPct(activeMarket.indicators.change20dPct)}
              </div>
            </div>

            <EditorialCandleChart
              candles={activeMarket.candles}
              high20d={activeMarket.indicators.high20d}
              low20d={activeMarket.indicators.low20d}
            />

            {/* Quantitative Indicator Strip */}
            <div className="grid grid-cols-3 gap-4 border-t border-b border-rule py-4 sm:grid-cols-6">
              {[
                ["MA20", activeMarket.indicators.ma20?.toFixed(2) ?? "—"],
                ["MA50", activeMarket.indicators.ma50?.toFixed(2) ?? "—"],
                ["RSI(14)", activeMarket.indicators.rsi14?.toFixed(1) ?? "—"],
                [
                  "MACD 柱",
                  activeMarket.indicators.macdHist != null
                    ? `${activeMarket.indicators.macdHist >= 0 ? "+" : ""}${activeMarket.indicators.macdHist.toFixed(2)}`
                    : "—",
                ],
                [
                  "20日量比",
                  activeMarket.indicators.volumeRatio20 != null
                    ? `${activeMarket.indicators.volumeRatio20.toFixed(2)}×`
                    : "—",
                ],
                ["ATR(14)", activeMarket.indicators.atr14?.toFixed(2) ?? "—"],
              ].map(([label, val]) => (
                <div key={label}>
                  <div className="text-[12px] text-muted">{label}</div>
                  <div className="font-numeric mt-1 text-[16px] font-medium text-ink">
                    {val}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Four Mainstream Technical Schools Arena */}
          <section className="space-y-6 border-t border-rule pt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h2 className="font-editorial text-[24px] font-semibold text-ink sm:text-[28px]">
                  四大主流技术分析流派拆解
                </h2>
                <p className="mt-1 text-[15px] text-muted">
                  点击切换不同流派视角，或展开四派横向对比
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSelectedSchool(
                    selectedSchool === "all" ? "price_action" : "all"
                  )
                }
                className="min-h-[40px] text-[14px] font-medium text-brand hover:underline underline-offset-4"
              >
                {selectedSchool === "all" ? "改为单流派精读" : "四流派全部展开"}
              </button>
            </div>

            {/* 4-School Overview Switcher */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {activeMarket.schools.map((sc) => {
                const selected =
                  selectedSchool === "all" || selectedSchool === sc.schoolId;
                const badge = BIAS_META[sc.bias];
                return (
                  <button
                    key={sc.schoolId}
                    type="button"
                    aria-pressed={selectedSchool === sc.schoolId}
                    onClick={() => setSelectedSchool(sc.schoolId)}
                    className={`rounded-[8px] border p-4 text-left transition ${
                      selected
                        ? "border-brand bg-surface"
                        : "border-rule bg-transparent hover:bg-inset"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-ink">
                        {sc.schoolName}
                      </span>
                    </div>
                    <span
                      className={`mt-2 inline-block rounded-[4px] px-2 py-0.5 text-[12px] font-medium ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                    <p className="mt-2 line-clamp-2 text-[13px] leading-[1.55] text-muted">
                      {sc.signalLabel}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active School Detailed Reading */}
            <div className="space-y-6">
              {visibleSchools.map((sc) => {
                const badge = BIAS_META[sc.bias];
                return (
                  <article
                    key={sc.schoolId}
                    className="rounded-[10px] bg-inset p-6 sm:p-8"
                  >
                    <div className="reading-measure space-y-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-editorial text-[22px] font-semibold text-ink">
                          {sc.schoolName}
                        </h3>
                        <span
                          className={`rounded-[4px] px-2 py-0.5 text-[12px] font-medium ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="text-[16px] font-medium text-brand">
                        {sc.signalLabel}
                      </div>

                      <p className="text-[17px] leading-[1.8] text-ink">
                        {sc.analysis}
                      </p>

                      <div className="space-y-3 border-t border-rule pt-4 text-[15px] leading-[1.75]">
                        <div>
                          <span className="font-semibold text-muted">
                            关键观察位：
                          </span>
                          <span className="font-numeric text-ink">
                            {sc.keyLevels}
                          </span>
                        </div>
                        <div className="rounded-[6px] bg-caution-wash px-4 py-3 text-caution">
                          <span className="font-semibold">失效条件：</span>
                          {sc.invalidation}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Synthesis & Trading Discipline */}
            <div className="rounded-[10px] border-t-2 border-brand bg-surface p-6 sm:p-7">
              <div className="reading-measure space-y-3">
                <div className="text-[13px] font-semibold text-brand">
                  流派共识与综合研判
                </div>
                <p className="text-[17px] leading-[1.8] text-ink">
                  {activeMarket.synthesis}
                </p>
                <p className="border-t border-rule pt-3 text-[15px] leading-[1.75] text-muted">
                  <span className="font-medium text-ink">交易与学习纪律：</span>
                  {activeMarket.disciplineNote}
                </p>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
