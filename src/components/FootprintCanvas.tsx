"use client";

import React, { useEffect, useRef, useState } from "react";
import type { FootprintBar } from "@/lib/orderflow-clips";

interface FootprintCanvasProps {
  bars: FootprintBar[];
  tickSize: number;
  keyLevel?: number | null;
  highlightImbalance?: boolean;
}

function fmtCompact(v: number): string {
  if (v === 0) return "0";
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  if (v >= 10) return Math.round(v).toString();
  return v.toFixed(1);
}

function fmtPriceTick(p: number, tick: number): string {
  if (tick >= 1) return p.toFixed(0);
  if (tick >= 0.1) return p.toFixed(1);
  return p.toFixed(2);
}

export function FootprintCanvas({
  bars,
  tickSize,
  keyLevel = null,
  highlightImbalance = true,
}: FootprintCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [isDark, setIsDark] = useState(false);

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

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const visibleBars = bars.slice(-7);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssWidth = Math.max(wrap.clientWidth || 620, 520);
    const cssHeight = 420;

    canvas.width = Math.floor(cssWidth * dpr);
    canvas.height = Math.floor(cssHeight * dpr);
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const theme = isDark
      ? {
          bg: "#202320",
          grid: "#2F352E",
          rule: "#3D443B",
          ink: "#EEEAE0",
          muted: "#9AA396",
          up: "#5EB88A",
          down: "#D9756C",
          buyCell: "rgba(94, 184, 138, 0.20)",
          sellCell: "rgba(217, 117, 108, 0.22)",
          buyImb: "rgba(94, 184, 138, 0.44)",
          sellImb: "rgba(217, 117, 108, 0.46)",
          poc: "#E0AE58",
          keyLine: "#D9A85B",
          footerBg: "#1A1D1A",
        }
      : {
          bg: "#FBF8F1",
          grid: "#ECE7DD",
          rule: "#D6CFC1",
          ink: "#232821",
          muted: "#5A6257",
          up: "#245848",
          down: "#B23A32",
          buyCell: "rgba(36, 88, 72, 0.12)",
          sellCell: "rgba(178, 58, 50, 0.13)",
          buyImb: "rgba(36, 88, 72, 0.30)",
          sellImb: "rgba(178, 58, 50, 0.30)",
          poc: "#B07618",
          keyLine: "#9A6714",
          footerBg: "#F3EEE4",
        };

    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    if (visibleBars.length === 0) {
      ctx.fillStyle = theme.muted;
      ctx.font = "13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("等待逐笔成交聚合成足迹柱…", cssWidth / 2, cssHeight / 2);
      return;
    }

    const padLeft = 10;
    const axisRightW = 68;
    const footerH = 74;
    const headerH = 26;
    const plotW = cssWidth - padLeft - axisRightW;
    const plotTop = headerH;
    const plotBottom = cssHeight - footerH;
    const plotH = plotBottom - plotTop;

    // Collect all price ticks across visible bars
    let minP = Infinity;
    let maxP = -Infinity;
    for (const b of visibleBars) {
      for (const l of b.levels) {
        if (l.price < minP) minP = l.price;
        if (l.price > maxP) maxP = l.price;
      }
      if (b.low < minP) minP = b.low;
      if (b.high > maxP) maxP = b.high;
    }
    if (!Number.isFinite(minP) || !Number.isFinite(maxP)) return;

    const safeTick = tickSize > 0 ? tickSize : 0.1;
    const minTickIdx = Math.floor(minP / safeTick) - 1;
    const maxTickIdx = Math.ceil(maxP / safeTick) + 1;
    let numRows = Math.max(6, maxTickIdx - minTickIdx + 1);
    // Cap rows to keep text crisp; dynamically widen step if huge range
    let rowStep = 1;
    while (numRows / rowStep > 16) {
      rowStep *= 2;
    }
    const effectiveTick = safeTick * rowStep;
    const baseTickIdx = Math.floor(minTickIdx / rowStep) * rowStep;
    const topTickIdx = Math.ceil(maxTickIdx / rowStep) * rowStep;
    const rowPrices: number[] = [];
    for (let idx = topTickIdx; idx >= baseTickIdx; idx -= rowStep) {
      rowPrices.push(Math.round(idx * safeTick * 10000) / 10000);
    }
    numRows = rowPrices.length;
    const rowH = plotH / numRows;

    const yForPrice = (p: number) => {
      const topP = rowPrices[0];
      const botP = rowPrices[rowPrices.length - 1];
      if (topP === botP) return plotTop + plotH / 2;
      const frac = (topP - p) / (topP - botP);
      return plotTop + frac * (plotH - rowH) + rowH / 2;
    };

    // Draw horizontal grid & right price axis
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textBaseline = "middle";
    for (let r = 0; r < numRows; r++) {
      const yTop = plotTop + r * rowH;
      ctx.strokeStyle = theme.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, yTop);
      ctx.lineTo(cssWidth - axisRightW, yTop);
      ctx.stroke();

      ctx.fillStyle = theme.muted;
      ctx.textAlign = "left";
      ctx.fillText(
        fmtPriceTick(rowPrices[r], effectiveTick),
        cssWidth - axisRightW + 8,
        yTop + rowH / 2
      );
    }

    // Optional Key Level dashed line
    if (keyLevel !== null && keyLevel >= rowPrices[numRows - 1] && keyLevel <= rowPrices[0]) {
      const ky = yForPrice(keyLevel);
      ctx.save();
      ctx.strokeStyle = theme.keyLine;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(padLeft, ky);
      ctx.lineTo(cssWidth - axisRightW, ky);
      ctx.stroke();
      ctx.restore();
    }

    // Footer background
    ctx.fillStyle = theme.footerBg;
    ctx.fillRect(0, plotBottom, cssWidth, footerH);
    ctx.strokeStyle = theme.rule;
    ctx.beginPath();
    ctx.moveTo(0, plotBottom);
    ctx.lineTo(cssWidth, plotBottom);
    ctx.stroke();

    // Footer row labels on right axis
    ctx.fillStyle = theme.muted;
    ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.fillText("时间", cssWidth - axisRightW + 8, plotBottom + 13);
    ctx.fillText("Delta", cssWidth - axisRightW + 8, plotBottom + 32);
    ctx.fillText("成交量", cssWidth - axisRightW + 8, plotBottom + 50);
    ctx.fillText("CVD", cssWidth - axisRightW + 8, plotBottom + 65);

    // Draw each footprint bar column
    const colW = plotW / visibleBars.length;
    const barStripW = 6;

    visibleBars.forEach((bar, bIdx) => {
      const colX = padLeft + bIdx * colW;
      const cellX = colX + barStripW + 4;
      const cellW = Math.max(44, colW - barStripW - 10);
      const isUp = bar.close >= bar.open;
      const barColor = isUp ? theme.up : theme.down;

      // Aggregate bar levels onto effectiveTick buckets if rowStep > 1
      const bucketMap = new Map<number, { bid: number; ask: number }>();
      for (const lv of bar.levels) {
        const snapped =
          Math.round(Math.round(lv.price / effectiveTick) * effectiveTick * 10000) /
          10000;
        const prev = bucketMap.get(snapped) ?? { bid: 0, ask: 0 };
        prev.bid += lv.bidVol;
        prev.ask += lv.askVol;
        bucketMap.set(snapped, prev);
      }

      // Find POC bucket
      let pocBucket = bar.pocPrice;
      let maxBucketVol = -1;
      for (const [p, v] of bucketMap.entries()) {
        if (v.bid + v.ask > maxBucketVol) {
          maxBucketVol = v.bid + v.ask;
          pocBucket = p;
        }
      }

      // Draw slim candle body + wick on left edge of column
      const yHigh = yForPrice(bar.high);
      const yLow = yForPrice(bar.low);
      const yOpen = yForPrice(bar.open);
      const yClose = yForPrice(bar.close);
      const wickX = colX + barStripW / 2 + 1;

      ctx.strokeStyle = barColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wickX, yHigh);
      ctx.lineTo(wickX, yLow);
      ctx.stroke();

      ctx.fillStyle = barColor;
      ctx.fillRect(
        colX + 1,
        Math.min(yOpen, yClose),
        barStripW,
        Math.max(2, Math.abs(yClose - yOpen))
      );

      // Draw Bid x Ask cells
      for (let r = 0; r < numRows; r++) {
        const p = rowPrices[r];
        const cell = bucketMap.get(p);
        if (!cell || (cell.bid === 0 && cell.ask === 0)) continue;

        const yTop = plotTop + r * rowH + 1;
        const h = Math.max(10, rowH - 2);

        // Diagonal Imbalance check:
        // Buying imbalance: Ask[p] >= 3 * Bid[p - effectiveTick]
        // Selling imbalance: Bid[p] >= 3 * Ask[p + effectiveTick]
        const lowerP = r + 1 < numRows ? rowPrices[r + 1] : null;
        const upperP = r - 1 >= 0 ? rowPrices[r - 1] : null;
        const lowerBid = lowerP !== null ? bucketMap.get(lowerP)?.bid ?? 0 : 0;
        const upperAsk = upperP !== null ? bucketMap.get(upperP)?.ask ?? 0 : 0;

        const isBuyImb =
          highlightImbalance &&
          cell.ask >= 8 &&
          (lowerBid === 0 ? cell.ask >= 25 : cell.ask >= lowerBid * 3);
        const isSellImb =
          highlightImbalance &&
          cell.bid >= 8 &&
          (upperAsk === 0 ? cell.bid >= 25 : cell.bid >= upperAsk * 3);

        const cellDelta = cell.ask - cell.bid;
        if (isBuyImb) ctx.fillStyle = theme.buyImb;
        else if (isSellImb) ctx.fillStyle = theme.sellImb;
        else ctx.fillStyle = cellDelta >= 0 ? theme.buyCell : theme.sellCell;

        ctx.fillRect(cellX, yTop, cellW, h);

        // POC highlight border
        if (Math.abs(p - pocBucket) < effectiveTick * 0.4) {
          ctx.strokeStyle = theme.poc;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(cellX + 0.5, yTop + 0.5, cellW - 1, h - 1);
        }

        // Draw "Bid × Ask" text
        const midX = cellX + cellW / 2;
        const midY = yTop + h / 2;
        ctx.font = `${rowH >= 20 ? 11 : 10}px ui-monospace, SFMono-Regular, Menlo, monospace`;

        ctx.textAlign = "right";
        ctx.fillStyle = isSellImb ? theme.down : theme.ink;
        ctx.fillText(fmtCompact(cell.bid), midX - 4, midY);

        ctx.textAlign = "center";
        ctx.fillStyle = theme.muted;
        ctx.fillText("×", midX, midY);

        ctx.textAlign = "left";
        ctx.fillStyle = isBuyImb ? theme.up : theme.ink;
        ctx.fillText(fmtCompact(cell.ask), midX + 4, midY);
      }

      // Top column coverage tag
      if (bar.coverage === "partial") {
        ctx.fillStyle = theme.poc;
        ctx.font = "10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("中途接入·部分", cellX + cellW / 2, 13);
      }

      // Column footer summary: Time / Delta / Vol / CVD
      const cx = cellX + cellW / 2;
      ctx.font = "10.5px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";

      ctx.fillStyle = theme.muted;
      ctx.fillText(bar.label, cx, plotBottom + 13);

      ctx.fillStyle = bar.delta >= 0 ? theme.up : theme.down;
      ctx.fillText(
        `${bar.delta >= 0 ? "+" : ""}${fmtCompact(bar.delta)}`,
        cx,
        plotBottom + 32
      );

      ctx.fillStyle = theme.ink;
      ctx.fillText(fmtCompact(bar.totalVol), cx, plotBottom + 50);

      ctx.fillStyle = bar.cvd >= 0 ? theme.up : theme.down;
      ctx.fillText(
        `${bar.cvd >= 0 ? "+" : ""}${fmtCompact(bar.cvd)}`,
        cx,
        plotBottom + 65
      );
    });

    // Header legend
    ctx.font = "11px sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = theme.muted;
    ctx.fillText(
      "每格：主动卖量(Bid) × 主动买量(Ask) · 金框 = POC 成交重心 · 深绿/深红 = 3× 对角失衡",
      padLeft,
      13
    );
  }, [bars, tickSize, keyLevel, highlightImbalance, isDark]);

  return (
    <div
      ref={wrapRef}
      className="w-full overflow-x-auto rounded-[10px] border border-rule bg-surface"
    >
      <canvas ref={canvasRef} className="block" />
    </div>
  );
}
