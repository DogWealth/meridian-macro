"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import type { OhlcBar, StructureEvent, TimeframeKey } from "@/lib/types";
import { formatPrice } from "@/lib/structure-engine";

interface StructureChartProps {
  bars: OhlcBar[];
  events: StructureEvent[];
  timeframe: TimeframeKey;
  rangeHigh: number;
  rangeLow: number;
  equilibrium: number;
  visibleEndIdx?: number | null; // Strict no-lookahead cursor for replay mode!
  selectedEventId: string | null;
  onSelectEvent: (ev: StructureEvent) => void;
  showStructure: boolean;
  showIctLiquidity: boolean;
  showRangeLevels: boolean;
  showEma20: boolean;
}

function formatVol(v: number): string {
  if (!v || v <= 0) return "—";
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
  return v.toFixed(2);
}

export function StructureChart({
  bars,
  events,
  timeframe,
  rangeHigh,
  rangeLow,
  equilibrium,
  visibleEndIdx = null,
  selectedEventId,
  onSelectEvent,
  showStructure,
  showIctLiquidity,
  showRangeLevels,
  showEma20,
}: StructureChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const [isDark, setIsDark] = useState(false);
  const [hoveredBar, setHoveredBar] = useState<OhlcBar | null>(null);

  // Sync with html.dark class
  useEffect(() => {
    const check = () =>
      setIsDark(document.documentElement.classList.contains("dark"));
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => obs.disconnect();
  }, []);

  // Strict no-lookahead slicing!
  const effectiveEnd =
    visibleEndIdx !== null && visibleEndIdx >= 0
      ? Math.min(bars.length - 1, visibleEndIdx)
      : bars.length - 1;

  const visibleBars = useMemo(
    () => bars.slice(0, effectiveEnd + 1),
    [bars, effectiveEnd]
  );

  const visibleEvents = useMemo(
    () => events.filter((e) => e.confirmedIdx <= effectiveEnd),
    [events, effectiveEnd]
  );

  const selectedEvent = useMemo(
    () => visibleEvents.find((e) => e.id === selectedEventId) ?? null,
    [visibleEvents, selectedEventId]
  );

  const activeReadout = hoveredBar ?? visibleBars[visibleBars.length - 1] ?? null;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || visibleBars.length === 0) return;

    const palette = isDark
      ? {
          bg: "#202320",
          text: "#AAB2A5",
          grid: "#2F352E",
          border: "#3D443B",
          up: "#5EB88A",
          down: "#D9756C",
          volUp: "rgba(94, 184, 138, 0.28)",
          volDown: "rgba(217, 117, 108, 0.28)",
          ema: "#8DB6C8",
          brand: "#A8CFB8",
          caution: "#D9A85B",
          ict: "#C792EA",
        }
      : {
          bg: "#FBF8F1",
          text: "#5A6257",
          grid: "#ECE7DD",
          border: "#D6CFC1",
          up: "#245848",
          down: "#B23A32",
          volUp: "rgba(36, 88, 72, 0.24)",
          volDown: "rgba(178, 58, 50, 0.24)",
          ema: "#3F6071",
          brand: "#245848",
          caution: "#9A6714",
          ict: "#7C4D8B",
        };

    const chart = createChart(el, {
      width: el.clientWidth || 760,
      height: 410,
      layout: {
        background: { type: ColorType.Solid, color: palette.bg },
        textColor: palette.text,
        fontFamily:
          "var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: palette.grid },
        horzLines: { color: palette.grid },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
      },
      rightPriceScale: {
        borderColor: palette.border,
        scaleMargins: { top: 0.08, bottom: 0.24 },
      },
      timeScale: {
        borderColor: palette.border,
        timeVisible: timeframe === "1H" || timeframe === "15m",
        secondsVisible: false,
        rightOffset: 6,
      },
    });
    chartRef.current = chart;

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: palette.up,
      downColor: palette.down,
      borderUpColor: palette.up,
      borderDownColor: palette.down,
      wickUpColor: palette.up,
      wickDownColor: palette.down,
    });

    candleSeries.setData(
      visibleBars.map((b) => ({
        time: b.time as UTCTimestamp,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
      }))
    );

    const volSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "volume",
    });
    chart.priceScale("volume").applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    });
    volSeries.setData(
      visibleBars.map((b) => ({
        time: b.time as UTCTimestamp,
        value: b.volume,
        color: b.close >= b.open ? palette.volUp : palette.volDown,
      }))
    );

    if (showEma20) {
      const emaData = visibleBars
        .filter((b) => b.ema20 != null)
        .map((b) => ({
          time: b.time as UTCTimestamp,
          value: b.ema20 as number,
        }));
      if (emaData.length > 0) {
        const emaSeries = chart.addSeries(LineSeries, {
          color: palette.ema,
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        emaSeries.setData(emaData);
      }
    }

    // Dealing Range (Premium / Equilibrium / Discount)
    if (showRangeLevels && visibleBars.length >= 10) {
      const windowBars = visibleBars.slice(-40);
      const localHigh =
        visibleEndIdx !== null
          ? Math.max(...windowBars.map((b) => b.high))
          : rangeHigh;
      const localLow =
        visibleEndIdx !== null
          ? Math.min(...windowBars.map((b) => b.low))
          : rangeLow;
      const localEq = (localHigh + localLow) / 2;

      candleSeries.createPriceLine({
        price: localHigh,
        color: palette.down,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: "区间上沿 (溢价边界)",
      });
      candleSeries.createPriceLine({
        price: localEq,
        color: palette.caution,
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: "EQ 中轴 50%",
      });
      candleSeries.createPriceLine({
        price: localLow,
        color: palette.up,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: "区间下沿 (折价边界)",
      });
    }

    // Filter events by enabled layer toggles
    const filteredEvents = visibleEvents.filter((ev) => {
      const isStruct =
        ev.kind.startsWith("BOS") || ev.kind.startsWith("MSS");
      const isIct =
        ev.kind === "EQH" ||
        ev.kind === "EQL" ||
        ev.kind.startsWith("SWEEP") ||
        ev.kind.startsWith("FVG") ||
        ev.kind.startsWith("OB");
      if (isStruct) return showStructure;
      if (isIct) return showIctLiquidity;
      return true;
    });

    // Build series markers (v5 createSeriesMarkers)
    const markers: SeriesMarker<Time>[] = filteredEvents
      .map((ev): SeriesMarker<Time> => {
        const isBull = ev.direction === "bullish";
        const isBear = ev.direction === "bearish";
        const isSelected = ev.id === selectedEventId;
        const color = isSelected
          ? palette.caution
          : isBull
            ? palette.up
            : isBear
              ? palette.down
              : palette.ict;
        return {
          time: ev.occurredTime as UTCTimestamp,
          position: isBull ? "belowBar" : "aboveBar",
          shape: isSelected
            ? "circle"
            : ev.kind.startsWith("SWEEP")
              ? "square"
              : isBull
                ? "arrowUp"
                : "arrowDown",
          color,
          text: ev.shortLabel,
        };
      })
      .sort((a, b) => Number(a.time) - Number(b.time));

    if (markers.length > 0) {
      createSeriesMarkers(candleSeries, markers);
    }

    // Highlight selected event price / zone bounds
    if (selectedEvent) {
      if (selectedEvent.zoneLow != null && selectedEvent.zoneHigh != null) {
        candleSeries.createPriceLine({
          price: selectedEvent.zoneHigh,
          color: palette.caution,
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: `${selectedEvent.shortLabel} 上沿`,
        });
        candleSeries.createPriceLine({
          price: selectedEvent.zoneLow,
          color: palette.caution,
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: `${selectedEvent.shortLabel} 下沿`,
        });
      } else {
        candleSeries.createPriceLine({
          price: selectedEvent.price,
          color: palette.caution,
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: selectedEvent.shortLabel,
        });
      }
    }

    // Crosshair hover readout
    const barByTime = new Map(visibleBars.map((b) => [b.time, b]));
    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHoveredBar(null);
        return;
      }
      const found = barByTime.get(Number(param.time)) ?? null;
      setHoveredBar(found);
    });

    // Click near an event bar to select it
    chart.subscribeClick((param) => {
      if (!param.time) return;
      const clickedT = Number(param.time);
      const exact = filteredEvents.find(
        (e) => e.occurredTime === clickedT || e.confirmedTime === clickedT
      );
      if (exact) onSelectEvent(exact);
    });

    // Fit visible range cleanly (show latest 70 bars for readability)
    if (visibleBars.length > 72) {
      chart.timeScale().setVisibleLogicalRange({
        from: visibleBars.length - 68,
        to: visibleBars.length + 3,
      });
    } else {
      chart.timeScale().fitContent();
    }

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        if (w > 100) chart.applyOptions({ width: w });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [
    visibleBars,
    visibleEvents,
    timeframe,
    rangeHigh,
    rangeLow,
    equilibrium,
    visibleEndIdx,
    selectedEventId,
    selectedEvent,
    showStructure,
    showIctLiquidity,
    showRangeLevels,
    showEma20,
    isDark,
    onSelectEvent,
  ]);

  return (
    <div className="space-y-3">
      {/* Crosshair Readout Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
        <div className="font-numeric flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-ink">
            {activeReadout?.label ?? "—"}
          </span>
          <span>开 {activeReadout ? formatPrice(activeReadout.open) : "—"}</span>
          <span>高 {activeReadout ? formatPrice(activeReadout.high) : "—"}</span>
          <span>低 {activeReadout ? formatPrice(activeReadout.low) : "—"}</span>
          <span className="font-semibold text-ink">
            收 {activeReadout ? formatPrice(activeReadout.close) : "—"}
          </span>
          <span>量 {activeReadout ? formatVol(activeReadout.volume) : "—"}</span>
        </div>
        <div className="text-[11px] text-muted">
          滚轮缩放 · 拖拽平移 · 点击标记查看三流派拆解 · Powered by TradingView Lightweight Charts
        </div>
      </div>

      {/* Interactive Lightweight Chart Canvas */}
      <div className="overflow-hidden rounded-[10px] border border-rule bg-surface">
        <div ref={containerRef} className="w-full" style={{ minHeight: 410 }} />
      </div>

      {/* Clickable Event Jump Strip */}
      {visibleEvents.length > 0 && (
        <div className="space-y-2">
          <div className="text-[12px] font-medium text-muted">
            已确认结构与流动性事件（按严格收盘可见时间，点选任意事件定位并查看三派统一拆解）：
          </div>
          <div className="flex flex-wrap gap-2">
            {visibleEvents.slice(-10).map((ev) => {
              const active = ev.id === selectedEventId;
              const pillTone =
                ev.direction === "bullish"
                  ? active
                    ? "border-brand bg-brand text-on-brand"
                    : "border-brand/40 bg-brand-wash text-brand hover:border-brand"
                  : ev.direction === "bearish"
                    ? active
                      ? "border-danger bg-danger text-white"
                      : "border-danger/40 bg-danger-wash text-danger hover:border-danger"
                    : active
                      ? "border-caution bg-caution text-white"
                      : "border-rule bg-inset text-ink hover:border-control";
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onSelectEvent(ev)}
                  className={`font-numeric inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 text-[12px] font-medium transition ${pillTone}`}
                >
                  <span>{ev.shortLabel}</span>
                  <span className="opacity-80">{formatPrice(ev.price)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
