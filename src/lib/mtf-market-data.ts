import {
  analyzeTimeframe,
  buildReplayQuizCase,
  buildUnifiedLesson,
} from "./structure-engine";
import type {
  MultiTimeframeMarketStudy,
  OhlcBar,
  StructureEvent,
  TimeframeAnalysis,
  TimeframeKey,
} from "./types";

export interface MtfInstrumentConfig {
  symbol: string;
  name: string;
  market: "美股" | "A股" | "港股" | "加密永续";
  provider: "yahoo" | "okx";
  hasOrderflowData: boolean;
  orderflowSourceNote: string;
}

export const MTF_INSTRUMENTS: MtfInstrumentConfig[] = [
  {
    symbol: "SPY",
    name: "标普 500 ETF",
    market: "美股",
    provider: "yahoo",
    hasOrderflowData: false,
    orderflowSourceNote:
      "美股免费源仅含多周期 OHLCV（无真实 L2 盘口与逐笔主动方向），适合主练多周期 PA + ICT 结构；订单流实盘请切右侧「订单流实验室」。",
  },
  {
    symbol: "QQQ",
    name: "纳指 100 ETF",
    market: "美股",
    provider: "yahoo",
    hasOrderflowData: false,
    orderflowSourceNote:
      "美股免费源仅含多周期 OHLCV（无真实 L2/逐笔），专注练习高成长科技股的流动性扫荡与位移结构。",
  },
  {
    symbol: "000001.SS",
    name: "上证综指",
    market: "A股",
    provider: "yahoo",
    hasOrderflowData: false,
    orderflowSourceNote:
      "A 股指数为计算值且免费源无逐笔主动买卖；用于多周期箱体与日内结构分析，需注意午休与跳空缺口特征。",
  },
  {
    symbol: "^HSI",
    name: "恒生指数",
    market: "港股",
    provider: "yahoo",
    hasOrderflowData: false,
    orderflowSourceNote:
      "港股受离岸流动性与外盘跳空影响明显，适合观察高周期关键位与开盘前 1 小时的扫流动性行为。",
  },
  {
    symbol: "BTC-USDT-SWAP",
    name: "BTC 永续合约",
    market: "加密永续",
    provider: "okx",
    hasOrderflowData: true,
    orderflowSourceNote:
      "OKX 公开接口免费提供全周期 K 线 + 实时 400 档 L2 盘口 + 逐笔主动买卖成交，可在「订单流实验室」直接看真实 DOM 与足迹图。",
  },
];

const YAHOO_TF_PARAMS: Record<
  TimeframeKey,
  { range: string; interval: string; maxBars: number; note: string }
> = {
  "1W": {
    range: "2y",
    interval: "1wk",
    maxBars: 100,
    note: "Yahoo Finance 周线（近 2 年，免费延时 OHLCV）",
  },
  "1D": {
    range: "6mo",
    interval: "1d",
    maxBars: 120,
    note: "Yahoo Finance 日线（近 6 个月，免费延时 OHLCV）",
  },
  "1H": {
    range: "1mo",
    interval: "60m",
    maxBars: 120,
    note: "Yahoo Finance 1 小时线（近 1 个月交易时段 OHLCV）",
  },
  "15m": {
    range: "5d",
    interval: "15m",
    maxBars: 120,
    note: "Yahoo Finance 15 分钟线（近 5 个交易日 OHLCV）",
  },
};

const OKX_TF_PARAMS: Record<
  TimeframeKey,
  { bar: string; limit: number; note: string }
> = {
  "1W": {
    bar: "1Wutc",
    limit: 90,
    note: "OKX 永续周线（UTC 对齐，24/7 连续交易）",
  },
  "1D": {
    bar: "1Dutc",
    limit: 120,
    note: "OKX 永续日线（UTC 对齐，24/7 连续交易）",
  },
  "1H": {
    bar: "1H",
    limit: 120,
    note: "OKX 永续 1 小时线（近 5 天连续数据）",
  },
  "15m": {
    bar: "15m",
    limit: 120,
    note: "OKX 永续 15 分钟线（近 30 小时，可下钻实时足迹图）",
  },
};

function roundNum(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

function formatBarLabel(unixSec: number, tf: TimeframeKey): string {
  const d = new Date(unixSec * 1000);
  if (tf === "1W" || tf === "1D") {
    return d.toISOString().slice(0, 10);
  }
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mi = String(d.getUTCMinutes()).padStart(2, "0");
  return `${mm}-${dd} ${hh}:${mi} UTC`;
}

async function fetchYahooBars(
  symbol: string,
  tf: TimeframeKey
): Promise<OhlcBar[]> {
  const cfg = YAHOO_TF_PARAMS[tf];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}?range=${cfg.range}&interval=${cfg.interval}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; DailyDesk/2.0)" },
      next: { revalidate: 300 },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          timestamp?: number[];
          indicators?: {
            quote?: Array<{
              open?: Array<number | null>;
              high?: Array<number | null>;
              low?: Array<number | null>;
              close?: Array<number | null>;
              volume?: Array<number | null>;
            }>;
          };
        }>;
      };
    };
    const result = json?.chart?.result?.[0];
    const ts = result?.timestamp ?? [];
    const q = result?.indicators?.quote?.[0];
    if (!q || ts.length === 0) return [];

    const seen = new Set<number>();
    const bars: OhlcBar[] = [];
    for (let i = 0; i < ts.length; i++) {
      const t = ts[i];
      const o = q.open?.[i];
      const h = q.high?.[i];
      const l = q.low?.[i];
      const c = q.close?.[i];
      const v = q.volume?.[i] ?? 0;
      if (
        !t ||
        o == null ||
        h == null ||
        l == null ||
        c == null ||
        seen.has(t)
      ) {
        continue;
      }
      seen.add(t);
      bars.push({
        time: t,
        label: formatBarLabel(t, tf),
        open: roundNum(o),
        high: roundNum(h),
        low: roundNum(l),
        close: roundNum(c),
        volume: Math.max(0, Math.round(v)),
      });
    }
    bars.sort((a, b) => a.time - b.time);
    return bars.slice(-cfg.maxBars);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOkxBars(
  instId: string,
  tf: TimeframeKey
): Promise<OhlcBar[]> {
  const cfg = OKX_TF_PARAMS[tf];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const url = `https://www.okx.com/api/v5/market/candles?instId=${encodeURIComponent(
      instId
    )}&bar=${cfg.bar}&limit=${cfg.limit}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; DailyDesk/2.0)" },
      next: { revalidate: 120 },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      code?: string;
      data?: string[][];
    };
    if (json.code !== "0" || !Array.isArray(json.data)) return [];

    const seen = new Set<number>();
    const bars: OhlcBar[] = [];
    for (const row of json.data) {
      const tsSec = Math.floor(Number(row[0]) / 1000);
      const o = Number(row[1]);
      const h = Number(row[2]);
      const l = Number(row[3]);
      const c = Number(row[4]);
      const volCcy = Number(row[6] ?? row[5] ?? 0);
      if (
        !Number.isFinite(tsSec) ||
        !Number.isFinite(o) ||
        !Number.isFinite(c) ||
        seen.has(tsSec)
      ) {
        continue;
      }
      seen.add(tsSec);
      bars.push({
        time: tsSec,
        label: formatBarLabel(tsSec, tf),
        open: roundNum(o),
        high: roundNum(h),
        low: roundNum(l),
        close: roundNum(c),
        volume: Math.max(0, Math.round(volCcy * 100) / 100),
      });
    }
    bars.sort((a, b) => a.time - b.time);
    return bars;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchMultiTimeframeStudy(
  cfg: MtfInstrumentConfig
): Promise<MultiTimeframeMarketStudy | null> {
  const tfs: TimeframeKey[] = ["1W", "1D", "1H", "15m"];
  const results = await Promise.all(
    tfs.map(async (tf) => {
      const bars =
        cfg.provider === "okx"
          ? await fetchOkxBars(cfg.symbol, tf)
          : await fetchYahooBars(cfg.symbol, tf);
      if (bars.length < 10) return { tf, analysis: null };
      const note =
        cfg.provider === "okx"
          ? OKX_TF_PARAMS[tf].note
          : YAHOO_TF_PARAMS[tf].note;
      const analysis = analyzeTimeframe(
        cfg.symbol,
        cfg.name,
        tf,
        bars,
        cfg.hasOrderflowData,
        note
      );
      return { tf, analysis };
    })
  );

  const timeframes: Partial<Record<TimeframeKey, TimeframeAnalysis>> = {};
  for (const r of results) {
    if (r.analysis) timeframes[r.tf] = r.analysis;
  }

  const daily = timeframes["1D"];
  const hourly = timeframes["1H"];
  const m15 = timeframes["15m"];
  const primary = m15 ?? hourly ?? daily ?? timeframes["1W"];
  if (!primary || primary.bars.length === 0) return null;

  const lastBar = primary.bars[primary.bars.length - 1];
  let change1dPct: number | null = null;
  if (daily && daily.bars.length >= 2) {
    const dLast = daily.bars[daily.bars.length - 1];
    const dPrev = daily.bars[daily.bars.length - 2];
    if (dPrev.close > 0) {
      change1dPct = roundNum(((dLast.close - dPrev.close) / dPrev.close) * 100);
    }
  }

  // Pick featured event prioritizing 1H -> 15m -> 1D latest high-signal structure
  const pickEvent = (a?: TimeframeAnalysis): StructureEvent | null => {
    if (!a || a.events.length === 0) return null;
    const rev = [...a.events].reverse();
    return (
      rev.find((e) => e.kind.startsWith("SWEEP") || e.kind.startsWith("MSS")) ??
      rev.find((e) => e.kind.startsWith("BOS") || e.kind.startsWith("FVG")) ??
      rev[0] ??
      null
    );
  };
  const featuredEvent = pickEvent(hourly) ?? pickEvent(m15) ?? pickEvent(daily);

  const unifiedLesson = buildUnifiedLesson(
    cfg.name,
    timeframes,
    featuredEvent,
    cfg.hasOrderflowData
  );
  const replayCase = buildReplayQuizCase(cfg.symbol, cfg.name, timeframes);

  return {
    symbol: cfg.symbol,
    name: cfg.name,
    market: cfg.market,
    asOf: new Date(lastBar.time * 1000).toISOString(),
    price: lastBar.close,
    change1dPct,
    hasOrderflowData: cfg.hasOrderflowData,
    orderflowSourceNote: cfg.orderflowSourceNote,
    timeframes,
    featuredEvent,
    unifiedLesson,
    replayCase,
  };
}

export async function fetchAllMtfStudies(
  symbolFilter?: string | null
): Promise<MultiTimeframeMarketStudy[]> {
  const targets = symbolFilter
    ? MTF_INSTRUMENTS.filter(
        (c) => c.symbol.toUpperCase() === symbolFilter.toUpperCase()
      )
    : MTF_INSTRUMENTS;

  const list = await Promise.all(targets.map(fetchMultiTimeframeStudy));
  return list.filter((x): x is MultiTimeframeMarketStudy => x !== null);
}
