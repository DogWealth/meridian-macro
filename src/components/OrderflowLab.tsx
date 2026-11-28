"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ExternalLink,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  ORDERFLOW_TEACHING_CLIPS,
  type DomEntry,
  type FootprintBar,
} from "@/lib/orderflow-clips";
import { FootprintCanvas } from "./FootprintCanvas";

type LabMode = "replay" | "live";
type LiveSymbol = "BTC-USDT-SWAP" | "ETH-USDT-SWAP";
type LiveInterval = 60 | 300; // 1m or 5m in seconds
type SyncState = "idle" | "connecting" | "synced" | "resyncing" | "error";

interface TapeTrade {
  id: string;
  price: number;
  size: number;
  side: "buy" | "sell";
  ts: number;
}

interface InternalBar {
  bucketSec: number;
  open: number;
  high: number;
  low: number;
  close: number;
  levels: Map<number, { bid: number; ask: number }>;
  totalVol: number;
  delta: number;
  coverage: "full" | "partial";
}

function defaultTickFor(sym: LiveSymbol): number {
  return sym === "BTC-USDT-SWAP" ? 10 : 1;
}

function tickChoicesFor(sym: LiveSymbol): number[] {
  return sym === "BTC-USDT-SWAP" ? [5, 10, 25] : [0.5, 1, 2];
}

function snapPrice(price: number, tick: number): number {
  return Math.round(Math.round(price / tick) * tick * 10000) / 10000;
}

function formatClock(tsMs: number): string {
  const d = new Date(tsMs);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function formatBarClock(sec: number): string {
  const d = new Date(sec * 1000);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function DomLadder({
  asks,
  bids,
  lastPrice,
  tickDecimals,
  syncBadge,
}: {
  asks: DomEntry[];
  bids: DomEntry[];
  lastPrice: number | null;
  tickDecimals: number;
  syncBadge: string;
}) {
  const allSizes = [...asks, ...bids].map((x) => x.size);
  const sorted = [...allSizes].sort((a, b) => a - b);
  const median = sorted.length > 0 ? sorted[Math.floor(sorted.length / 2)] : 1;
  const maxSize = Math.max(...allSizes, 1);

  const askSum = asks.reduce((a, b) => a + b.size, 0);
  const bidSum = bids.reduce((a, b) => a + b.size, 0);
  const totalTop = askSum + bidSum || 1;
  const bidShare = Math.round((bidSum / totalTop) * 100);

  return (
    <div className="flex flex-col rounded-[10px] border border-rule bg-surface p-4">
      <div className="flex items-center justify-between gap-2 border-b border-rule pb-2.5">
        <div>
          <div className="text-[14px] font-semibold text-ink">
            阶梯盘口 DOM
          </div>
          <div className="text-[11px] text-muted">
            上方卖盘 Ask · 下方买盘 Bid
          </div>
        </div>
        <span className="font-numeric rounded-[4px] bg-inset px-2 py-0.5 text-[11px] text-muted">
          {syncBadge}
        </span>
      </div>

      {/* Top-of-book imbalance meter */}
      <div className="mt-3 space-y-1">
        <div className="font-numeric flex justify-between text-[11px] text-muted">
          <span className="text-brand">买盘 {bidShare}%</span>
          <span className="text-danger">卖盘 {100 - bidShare}%</span>
        </div>
        <div className="flex h-1.5 overflow-hidden rounded-full bg-inset">
          <div className="bg-brand transition-all" style={{ width: `${bidShare}%` }} />
          <div
            className="bg-danger transition-all"
            style={{ width: `${100 - bidShare}%` }}
          />
        </div>
      </div>

      {/* Asks (high -> low) */}
      <div className="font-numeric mt-3 space-y-1 text-[12px]">
        {asks.map((row) => {
          const pct = Math.min(100, (row.size / maxSize) * 100);
          const isWall = Boolean(row.tag) || row.size >= median * 2.4;
          return (
            <div
              key={`a-${row.price}`}
              className="relative flex items-center justify-between overflow-hidden rounded-[4px] px-2 py-1"
            >
              <div
                className="pointer-events-none absolute top-0 right-0 bottom-0 bg-danger/18 transition-all"
                style={{ width: `${pct}%` }}
              />
              <span className="relative z-10 font-medium text-danger">
                {row.price.toFixed(tickDecimals)}
              </span>
              <div className="relative z-10 flex items-center gap-1.5">
                {row.tag ? (
                  <span className="rounded bg-danger-wash px-1 py-0.5 text-[10px] font-medium text-danger">
                    {row.tag}
                  </span>
                ) : isWall ? (
                  <span className="rounded bg-danger-wash px-1 py-0.5 text-[10px] text-danger">
                    厚墙
                  </span>
                ) : null}
                <span className="font-medium text-ink">
                  {row.size >= 10 ? row.size.toFixed(1) : row.size.toFixed(2)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Last / Spread Divider */}
      <div className="font-numeric my-2 flex items-center justify-between rounded-[6px] bg-inset px-2.5 py-1.5 text-[13px] font-semibold text-ink">
        <span>最新成交</span>
        <span>
          {lastPrice !== null ? lastPrice.toFixed(tickDecimals) : "—"}
        </span>
      </div>

      {/* Bids (high -> low) */}
      <div className="font-numeric space-y-1 text-[12px]">
        {bids.map((row) => {
          const pct = Math.min(100, (row.size / maxSize) * 100);
          const isWall = Boolean(row.tag) || row.size >= median * 2.4;
          return (
            <div
              key={`b-${row.price}`}
              className="relative flex items-center justify-between overflow-hidden rounded-[4px] px-2 py-1"
            >
              <div
                className="pointer-events-none absolute top-0 right-0 bottom-0 bg-brand/18 transition-all"
                style={{ width: `${pct}%` }}
              />
              <span className="relative z-10 font-medium text-brand">
                {row.price.toFixed(tickDecimals)}
              </span>
              <div className="relative z-10 flex items-center gap-1.5">
                {row.tag ? (
                  <span className="rounded bg-brand-wash px-1 py-0.5 text-[10px] font-medium text-brand">
                    {row.tag}
                  </span>
                ) : isWall ? (
                  <span className="rounded bg-brand-wash px-1 py-0.5 text-[10px] text-brand">
                    厚墙
                  </span>
                ) : null}
                <span className="font-medium text-ink">
                  {row.size >= 10 ? row.size.toFixed(1) : row.size.toFixed(2)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function OrderflowLab() {
  const [mode, setMode] = useState<LabMode>("replay");

  // --- Mode A: Curated Teaching Clip Replay ---
  const [clipId, setClipId] = useState<string>(ORDERFLOW_TEACHING_CLIPS[0].id);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [autoPlay, setAutoPlay] = useState<boolean>(false);

  const activeClip = useMemo(
    () =>
      ORDERFLOW_TEACHING_CLIPS.find((c) => c.id === clipId) ??
      ORDERFLOW_TEACHING_CLIPS[0],
    [clipId]
  );
  const activeStep =
    activeClip.steps[Math.min(stepIdx, activeClip.steps.length - 1)] ??
    activeClip.steps[0];

  useEffect(() => {
    if (!autoPlay || mode !== "replay") return;
    const id = setInterval(() => {
      setStepIdx((prev) => {
        if (prev + 1 >= activeClip.steps.length) {
          setAutoPlay(false);
          return prev;
        }
        return prev + 1;
      });
    }, 3400);
    return () => clearInterval(id);
  }, [autoPlay, mode, activeClip.steps.length]);

  // --- Mode B: Live OKX Browser-Direct WebSocket ---
  const [liveSymbol, setLiveSymbol] = useState<LiveSymbol>("BTC-USDT-SWAP");
  const [liveInterval, setLiveInterval] = useState<LiveInterval>(60);
  const [tickSize, setTickSize] = useState<number>(defaultTickFor("BTC-USDT-SWAP"));
  const [syncState, setSyncState] = useState<SyncState>("idle");
  const [syncMsg, setSyncMsg] = useState<string>("点击连接开始接收 OKX 实时逐笔与盘口");
  const [liveBars, setLiveBars] = useState<FootprintBar[]>([]);
  const [liveAsks, setLiveAsks] = useState<DomEntry[]>([]);
  const [liveBids, setLiveBids] = useState<DomEntry[]>([]);
  const [liveLastPrice, setLiveLastPrice] = useState<number | null>(null);
  const [liveTape, setLiveTape] = useState<TapeTrade[]>([]);
  const [liveConnected, setLiveConnected] = useState<boolean>(false);

  // Mutable high-frequency state stored in refs, flushed to React at ~6 FPS
  const bookAsksRef = useRef<Map<number, number>>(new Map());
  const bookBidsRef = useRef<Map<number, number>>(new Map());
  const lastSeqIdRef = useRef<number | null>(null);
  const barsMapRef = useRef<Map<number, InternalBar>>(new Map());
  const seenTradeIdsRef = useRef<Set<string>>(new Set());
  const tapeRef = useRef<TapeTrade[]>([]);
  const lastPriceRef = useRef<number | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const flushToUi = useCallback(() => {
    // 1. Build top 8 asks & 8 bids
    const asksArr = [...bookAsksRef.current.entries()]
      .filter(([, sz]) => sz > 0)
      .sort((a, b) => a[0] - b[0])
      .slice(0, 8)
      .reverse()
      .map(([price, size]) => ({ price, size }));

    const bidsArr = [...bookBidsRef.current.entries()]
      .filter(([, sz]) => sz > 0)
      .sort((a, b) => b[0] - a[0])
      .slice(0, 8)
      .map(([price, size]) => ({ price, size }));

    setLiveAsks(asksArr);
    setLiveBids(bidsArr);
    setLiveLastPrice(lastPriceRef.current);
    setLiveTape([...tapeRef.current]);

    // 2. Convert InternalBars to FootprintBars
    const sortedBuckets = [...barsMapRef.current.values()]
      .sort((a, b) => a.bucketSec - b.bucketSec)
      .slice(-7);

    let runningCvd = 0;
    const fpBars: FootprintBar[] = sortedBuckets.map((ib) => {
      runningCvd += ib.delta;
      const levels = [...ib.levels.entries()]
        .map(([price, v]) => ({ price, bidVol: v.bid, askVol: v.ask }))
        .sort((a, b) => b.price - a.price);
      let pocPrice = ib.close;
      let maxV = -1;
      for (const lv of levels) {
        if (lv.bidVol + lv.askVol > maxV) {
          maxV = lv.bidVol + lv.askVol;
          pocPrice = lv.price;
        }
      }
      return {
        id: String(ib.bucketSec),
        label: formatBarClock(ib.bucketSec),
        open: ib.open,
        high: ib.high,
        low: ib.low,
        close: ib.close,
        levels,
        totalVol: ib.totalVol,
        delta: ib.delta,
        cvd: runningCvd,
        pocPrice,
        coverage: ib.coverage,
      };
    });
    setLiveBars(fpBars);
  }, []);

  const ingestTrade = useCallback(
    (
      tradeId: string,
      price: number,
      size: number,
      side: "buy" | "sell",
      tsMs: number,
      intervalSec: number,
      tick: number,
      isInitialBar: boolean
    ) => {
      if (seenTradeIdsRef.current.has(tradeId)) return;
      seenTradeIdsRef.current.add(tradeId);
      if (seenTradeIdsRef.current.size > 4000) {
        const iter = seenTradeIdsRef.current.values();
        for (let i = 0; i < 1000; i++) {
          const val = iter.next().value;
          if (val) seenTradeIdsRef.current.delete(val);
        }
      }

      lastPriceRef.current = price;
      tapeRef.current.unshift({ id: tradeId, price, size, side, ts: tsMs });
      if (tapeRef.current.length > 24) tapeRef.current.length = 24;

      const bucketSec = Math.floor(tsMs / 1000 / intervalSec) * intervalSec;
      let bar = barsMapRef.current.get(bucketSec);
      if (!bar) {
        bar = {
          bucketSec,
          open: price,
          high: price,
          low: price,
          close: price,
          levels: new Map(),
          totalVol: 0,
          delta: 0,
          coverage: isInitialBar ? "partial" : "full",
        };
        barsMapRef.current.set(bucketSec, bar);
      }
      bar.high = Math.max(bar.high, price);
      bar.low = Math.min(bar.low, price);
      bar.close = price;
      bar.totalVol += size;
      bar.delta += side === "buy" ? size : -size;

      const snapped = snapPrice(price, tick);
      const cell = bar.levels.get(snapped) ?? { bid: 0, ask: 0 };
      if (side === "buy") cell.ask += size;
      else cell.bid += size;
      bar.levels.set(snapped, cell);
    },
    []
  );

  useEffect(() => {
    if (mode !== "live" || !liveConnected) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    let cancelled = false;
    bookAsksRef.current.clear();
    bookBidsRef.current.clear();
    barsMapRef.current.clear();
    seenTradeIdsRef.current.clear();
    tapeRef.current = [];
    lastSeqIdRef.current = null;
    const joinedBucketSec =
      Math.floor(Date.now() / 1000 / liveInterval) * liveInterval;

    setSyncState("connecting");
    setSyncMsg(`正在初始化 ${liveSymbol} 盘口快照与逐笔流…`);

    // 1. Seed initial trades & book via our server route (avoids CORS on REST)
    fetch(`/api/orderflow/seed?instId=${encodeURIComponent(liveSymbol)}`)
      .then((r) => r.json())
      .then(
        (seed: {
          ok?: boolean;
          book?: { asks: [number, number][]; bids: [number, number][] } | null;
          trades?: TapeTrade[];
        }) => {
          if (cancelled || !seed.ok) return;
          if (seed.book && bookAsksRef.current.size === 0) {
            for (const [p, s] of seed.book.asks) bookAsksRef.current.set(p, s);
            for (const [p, s] of seed.book.bids) bookBidsRef.current.set(p, s);
          }
          if (Array.isArray(seed.trades)) {
            const chrono = [...seed.trades].reverse();
            for (const t of chrono) {
              ingestTrade(
                t.id || String(t.ts) + t.price,
                t.price,
                t.size,
                t.side,
                t.ts,
                liveInterval,
                tickSize,
                true
              );
            }
          }
          flushToUi();
        }
      )
      .catch(() => {});

    // 2. Open browser-direct OKX Public WebSocket
    const ws = new WebSocket("wss://ws.okx.com:8443/ws/v5/public");
    wsRef.current = ws;

    const subscribeAll = () => {
      if (ws.readyState !== WebSocket.OPEN) return;
      ws.send(
        JSON.stringify({
          op: "subscribe",
          args: [
            { channel: "books", instId: liveSymbol },
            { channel: "trades", instId: liveSymbol },
          ],
        })
      );
    };

    const resubscribeBooks = () => {
      if (ws.readyState !== WebSocket.OPEN) return;
      setSyncState("resyncing");
      setSyncMsg("检测到盘口序号断层，正在自动重同步快照…");
      lastSeqIdRef.current = null;
      ws.send(
        JSON.stringify({
          op: "unsubscribe",
          args: [{ channel: "books", instId: liveSymbol }],
        })
      );
      setTimeout(() => {
        if (ws.readyState === WebSocket.OPEN && !cancelled) {
          ws.send(
            JSON.stringify({
              op: "subscribe",
              args: [{ channel: "books", instId: liveSymbol }],
            })
          );
        }
      }, 300);
    };

    ws.onopen = () => {
      if (cancelled) return;
      subscribeAll();
    };

    ws.onmessage = (ev) => {
      if (cancelled) return;
      try {
        const msg = JSON.parse(String(ev.data)) as {
          event?: string;
          action?: "snapshot" | "update";
          arg?: { channel?: string; instId?: string };
          data?: Array<{
            asks?: string[][];
            bids?: string[][];
            seqId?: number;
            prevSeqId?: number;
            tradeId?: string;
            px?: string;
            sz?: string;
            side?: "buy" | "sell";
            ts?: string;
          }>;
        };

        if (msg.arg?.channel === "books" && Array.isArray(msg.data)) {
          for (const d of msg.data) {
            if (msg.action === "snapshot") {
              bookAsksRef.current.clear();
              bookBidsRef.current.clear();
              for (const row of d.asks ?? []) {
                const sz = Number(row[1]);
                if (sz > 0) bookAsksRef.current.set(Number(row[0]), sz);
              }
              for (const row of d.bids ?? []) {
                const sz = Number(row[1]);
                if (sz > 0) bookBidsRef.current.set(Number(row[0]), sz);
              }
              lastSeqIdRef.current = d.seqId ?? null;
              setSyncState("synced");
              setSyncMsg(`已直连 OKX · 盘口序号连续校验中 (seqId=${d.seqId ?? "—"})`);
            } else if (msg.action === "update") {
              // OKX seqId continuity check: prevSeqId must match previous seqId (or heartbeat seqId === prevSeqId)
              if (
                lastSeqIdRef.current !== null &&
                d.prevSeqId !== undefined &&
                d.seqId !== undefined &&
                d.prevSeqId !== lastSeqIdRef.current &&
                d.seqId !== d.prevSeqId
              ) {
                resubscribeBooks();
                return;
              }
              for (const row of d.asks ?? []) {
                const px = Number(row[0]);
                const sz = Number(row[1]);
                if (sz <= 0) bookAsksRef.current.delete(px);
                else bookAsksRef.current.set(px, sz);
              }
              for (const row of d.bids ?? []) {
                const px = Number(row[0]);
                const sz = Number(row[1]);
                if (sz <= 0) bookBidsRef.current.delete(px);
                else bookBidsRef.current.set(px, sz);
              }
              if (d.seqId !== undefined) lastSeqIdRef.current = d.seqId;
            }
          }
        }

        if (msg.arg?.channel === "trades" && Array.isArray(msg.data)) {
          for (const t of msg.data) {
            if (!t.px || !t.sz || !t.side || !t.ts) continue;
            const tsMs = Number(t.ts);
            const bucketSec =
              Math.floor(tsMs / 1000 / liveInterval) * liveInterval;
            ingestTrade(
              t.tradeId || `${t.ts}-${t.px}-${t.sz}`,
              Number(t.px),
              Number(t.sz),
              t.side,
              tsMs,
              liveInterval,
              tickSize,
              bucketSec <= joinedBucketSec
            );
          }
        }
      } catch {
        // Ignore malformed frames
      }
    };

    ws.onerror = () => {
      if (cancelled) return;
      setSyncState("error");
      setSyncMsg(
        "当前浏览器网络无法直连 OKX WebSocket（可能是代理/网络限制），请切回左侧「教学案例回放」或在本地使用 FlowSurface。"
      );
    };

    ws.onclose = () => {
      if (cancelled) return;
      setSyncState((prev) => (prev === "error" ? "error" : "idle"));
    };

    const flushTimer = setInterval(flushToUi, 180);

    return () => {
      cancelled = true;
      clearInterval(flushTimer);
      ws.close();
      wsRef.current = null;
    };
  }, [
    mode,
    liveConnected,
    liveSymbol,
    liveInterval,
    tickSize,
    ingestTrade,
    flushToUi,
  ]);

  // Automatic live microstructure readout for latest live bar
  const liveMicroHint = useMemo(() => {
    const last = liveBars[liveBars.length - 1];
    if (!last || last.totalVol <= 0) {
      return "等待实时逐笔成交聚合成当前足迹柱，观察每档 Bid(主动卖) × Ask(主动买) 变化。";
    }
    const isUp = last.close >= last.open;
    if (last.delta > 0 && !isUp) {
      return `当前柱出现「正 Delta (+${last.delta.toFixed(1)}) 但价格收跌」——重点观察盘口上方卖墙是否正在吸收主动买单！`;
    }
    if (last.delta < 0 && isUp) {
      return `当前柱出现「负 Delta (${last.delta.toFixed(1)}) 但价格收涨」——重点观察下方买盘是否正在承接主动卖单！`;
    }
    return `当前柱 Delta ${last.delta >= 0 ? "+" : ""}${last.delta.toFixed(1)} 与价格方向一致，POC 成交重心位于 ${last.pocPrice}。`;
  }, [liveBars]);

  return (
    <div className="space-y-7">
      {/* Lab Top Switcher */}
      <div className="flex flex-col gap-4 rounded-[10px] border border-rule bg-inset p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="text-[12px] font-semibold tracking-wide text-brand">
            ORDERFLOW LAB · 订单流显微镜
          </div>
          <h2 className="font-editorial text-[22px] font-bold text-ink sm:text-[26px]">
            实时订单簿（DOM）与足迹图（Footprint）实验室
          </h2>
          <p className="text-[14px] leading-[1.65] text-muted">
            传统美股/A股免费源无真实 Level-2 深度；这里用<strong>精选微观案例逐步回放</strong> + <strong>OKX 永续免 Key 实时直连</strong>，让你零成本看清主动市价单与被动限价盘口的真实博弈。
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode("replay")}
            className={`min-h-[42px] rounded-[6px] px-4 text-[14px] font-medium transition ${
              mode === "replay"
                ? "bg-brand text-on-brand"
                : "border border-control bg-surface text-ink hover:bg-paper"
            }`}
          >
            教学案例回放（推荐先看）
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("live");
              setLiveConnected(true);
            }}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-[6px] px-4 text-[14px] font-medium transition ${
              mode === "live"
                ? "bg-brand text-on-brand"
                : "border border-control bg-surface text-ink hover:bg-paper"
            }`}
          >
            <Activity className="h-4 w-4" />
            OKX 实时实盘直连
          </button>
        </div>
      </div>

      {/* ================= MODE A: CURATED REPLAY ================= */}
      {mode === "replay" && (
        <div className="space-y-6">
          {/* Clip selector */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {ORDERFLOW_TEACHING_CLIPS.map((clip) => {
              const selected = clip.id === activeClip.id;
              return (
                <button
                  key={clip.id}
                  type="button"
                  onClick={() => {
                    setClipId(clip.id);
                    setStepIdx(0);
                    setAutoPlay(false);
                  }}
                  className={`rounded-[8px] border p-4 text-left transition ${
                    selected
                      ? "border-brand bg-brand-wash"
                      : "border-rule bg-surface hover:bg-inset"
                  }`}
                >
                  <div className="text-[15px] font-semibold text-ink">
                    {clip.title}
                  </div>
                  <p className="mt-1 text-[13px] leading-[1.6] text-muted">
                    {clip.subtitle}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Playback Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-rule bg-surface px-4 py-3">
            <div className="space-y-0.5">
              <div className="font-numeric text-[12px] font-semibold text-brand">
                {activeStep.timestampLabel}
              </div>
              <div className="text-[15px] font-semibold text-ink">
                {activeStep.headline}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAutoPlay(false);
                  setStepIdx((i) => Math.max(0, i - 1));
                }}
                disabled={stepIdx === 0}
                className="inline-flex h-9 items-center gap-1 rounded-[6px] border border-control bg-paper px-3 text-[13px] font-medium text-ink transition hover:bg-inset disabled:opacity-40"
              >
                <SkipBack className="h-3.5 w-3.5" />
                上一步
              </button>
              <button
                type="button"
                onClick={() => {
                  if (stepIdx >= activeClip.steps.length - 1) setStepIdx(0);
                  setAutoPlay((p) => !p);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-brand px-3.5 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover"
              >
                {autoPlay ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    暂停
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    自动播放
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoPlay(false);
                  setStepIdx((i) =>
                    Math.min(activeClip.steps.length - 1, i + 1)
                  );
                }}
                disabled={stepIdx >= activeClip.steps.length - 1}
                className="inline-flex h-9 items-center gap-1 rounded-[6px] border border-control bg-paper px-3 text-[13px] font-medium text-ink transition hover:bg-inset disabled:opacity-40"
              >
                下一步
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoPlay(false);
                  setStepIdx(0);
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] border border-control bg-paper text-muted hover:bg-inset hover:text-ink"
                title="重置到第一步"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {activeStep.microSignal && (
            <div className="rounded-[8px] border border-caution/40 bg-caution-wash px-4 py-3 text-[14px] font-medium text-caution">
              微观盘面异动：{activeStep.microSignal}
            </div>
          )}

          {/* Footprint + DOM side-by-side */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <FootprintCanvas
                bars={activeStep.bars}
                tickSize={activeClip.tickSize}
                keyLevel={activeClip.keyLevel}
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
                <span>关键参考位：{activeClip.keyLevelLabel}</span>
                <span>虚线 = 关键流动性/结构位</span>
              </div>
            </div>
            <div className="lg:col-span-4">
              <DomLadder
                asks={activeStep.asks}
                bids={activeStep.bids}
                lastPrice={activeStep.lastPrice}
                tickDecimals={1}
                syncBadge="教学回放 · 同步"
              />
            </div>
          </div>

          {/* 3-School Simultaneous Translator */}
          <div className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
            <div className="text-[13px] font-semibold text-brand">
              同一瞬间 · 三流派翻译官（看穿它们说的其实是同一件事）
            </div>
            <p className="mt-2 text-[16px] font-medium leading-[1.7] text-ink">
              {activeStep.essenceTakeaway}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 border-t border-rule pt-4 md:grid-cols-3">
              <div className="rounded-[8px] bg-inset p-4">
                <div className="text-[12px] font-semibold text-ink">
                  PA · 价格行为
                </div>
                <p className="mt-1.5 text-[14px] leading-[1.7] text-muted">
                  {activeStep.paNote}
                </p>
              </div>
              <div className="rounded-[8px] bg-inset p-4">
                <div className="text-[12px] font-semibold text-ink">
                  ICT · 机构流动性
                </div>
                <p className="mt-1.5 text-[14px] leading-[1.7] text-muted">
                  {activeStep.ictNote}
                </p>
              </div>
              <div className="rounded-[8px] bg-brand-wash p-4">
                <div className="text-[12px] font-semibold text-brand">
                  订单流 · Footprint + DOM
                </div>
                <p className="mt-1.5 text-[14px] leading-[1.7] text-ink">
                  {activeStep.orderflowNote}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODE B: LIVE OKX WEBSOCKET ================= */}
      {mode === "live" && (
        <div className="space-y-5">
          {/* Controls Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-rule bg-surface px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              {(["BTC-USDT-SWAP", "ETH-USDT-SWAP"] as LiveSymbol[]).map(
                (sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => {
                      setLiveSymbol(sym);
                      setTickSize(defaultTickFor(sym));
                    }}
                    className={`font-numeric h-9 rounded-[6px] px-3 text-[13px] font-medium transition ${
                      liveSymbol === sym
                        ? "bg-brand text-on-brand"
                        : "border border-control bg-paper text-ink hover:bg-inset"
                    }`}
                  >
                    {sym.replace("-USDT-SWAP", " 永续")}
                  </button>
                )
              )}

              <span className="mx-1 h-4 w-[1px] bg-rule" />

              {([60, 300] as LiveInterval[]).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setLiveInterval(sec)}
                  className={`font-numeric h-9 rounded-[6px] px-2.5 text-[13px] font-medium transition ${
                    liveInterval === sec
                      ? "bg-brand-wash text-brand border border-brand"
                      : "border border-rule bg-paper text-muted hover:text-ink"
                  }`}
                >
                  {sec === 60 ? "1m 足迹" : "5m 足迹"}
                </button>
              ))}

              <span className="mx-1 h-4 w-[1px] bg-rule" />

              <span className="text-[12px] text-muted">聚合档宽：</span>
              {tickChoicesFor(liveSymbol).map((tk) => (
                <button
                  key={tk}
                  type="button"
                  onClick={() => setTickSize(tk)}
                  className={`font-numeric h-8 rounded-[6px] px-2 text-[12px] font-medium transition ${
                    tickSize === tk
                      ? "bg-inset text-ink border border-control"
                      : "text-muted hover:bg-inset"
                  }`}
                >
                  ${tk}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setLiveConnected((v) => !v)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-[6px] px-3.5 text-[13px] font-medium transition ${
                liveConnected
                  ? "border border-danger/50 bg-danger-wash text-danger"
                  : "bg-brand text-on-brand"
              }`}
            >
              {liveConnected ? (
                <>
                  <WifiOff className="h-3.5 w-3.5" />
                  断开释放连接
                </>
              ) : (
                <>
                  <Wifi className="h-3.5 w-3.5" />
                  连接实时流
                </>
              )}
            </button>
          </div>

          {/* Sync Status & Microstructure Live Hint */}
          <div className="flex flex-col gap-2 rounded-[8px] border border-rule bg-inset px-4 py-3 text-[13px] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`inline-block h-2.5 w-2.5 rounded-full ${
                  syncState === "synced"
                    ? "bg-brand animate-pulse"
                    : syncState === "error"
                      ? "bg-danger"
                      : "bg-caution"
                }`}
              />
              <span className="font-medium text-ink">{syncMsg}</span>
            </div>
            <span className="text-[12px] text-muted">
              浏览器直连交易所公开流 · 零消耗 AWS 服务器内存
            </span>
          </div>

          <div className="rounded-[8px] border border-brand/30 bg-brand-wash px-4 py-2.5 text-[13px] text-brand">
            实时盘面提示：{liveMicroHint}
          </div>

          {/* Live Footprint + Live DOM */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              <FootprintCanvas bars={liveBars} tickSize={tickSize} />

              {/* Live Aggressor Tape */}
              <div className="rounded-[10px] border border-rule bg-surface p-4">
                <div className="flex items-center justify-between text-[13px] font-semibold text-ink">
                  <span>实时逐笔主动成交带（Tape）</span>
                  <span className="text-[11px] font-normal text-muted">
                    绿 = 主动买单吃 Ask · 红 = 主动卖单砸 Bid
                  </span>
                </div>
                <div className="font-numeric mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1 text-[12px] sm:grid-cols-4">
                  {liveTape.slice(0, 12).map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded bg-inset px-2 py-1"
                    >
                      <span
                        className={
                          t.side === "buy"
                            ? "font-medium text-brand"
                            : "font-medium text-danger"
                        }
                      >
                        {t.price.toFixed(liveSymbol === "BTC-USDT-SWAP" ? 1 : 2)}
                      </span>
                      <span className="text-ink">{t.size.toFixed(2)}</span>
                      <span className="text-[10px] text-muted">
                        {formatClock(t.ts).slice(3)}
                      </span>
                    </div>
                  ))}
                  {liveTape.length === 0 && (
                    <div className="col-span-full py-2 text-center text-muted">
                      等待新成交推送…
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-4">
              <DomLadder
                asks={liveAsks}
                bids={liveBids}
                lastPrice={liveLastPrice}
                tickDecimals={liveSymbol === "BTC-USDT-SWAP" ? 1 : 2}
                syncBadge={
                  syncState === "synced"
                    ? "OKX · 已同步"
                    : syncState === "resyncing"
                      ? "重同步中"
                      : "未同步"
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* Companion Open-Source Desktop Tool Recommendation */}
      <div className="flex flex-col gap-3 rounded-[10px] border border-rule bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="text-[14px] font-semibold text-ink">
            想在 Windows 上看更重度的「历史流动性热力图（Bookmap 同款）」？
          </div>
          <p className="text-[13px] leading-[1.6] text-muted">
            推荐直接安装开源 Rust 原生桌面端 <strong>FlowSurface</strong>（免 API Key 直连 Binance/Bybit/OKX/Hyperliquid，自带全量历史盘口热力图、阶梯盘口与足迹图），与 DailyDesk 的教学复盘形成完美双轨。
          </p>
        </div>
        <a
          href="https://github.com/flowsurface-rs/flowsurface"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-[6px] border border-control bg-paper px-4 text-[13px] font-medium text-ink transition hover:bg-inset"
        >
          查看 FlowSurface (GitHub)
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
