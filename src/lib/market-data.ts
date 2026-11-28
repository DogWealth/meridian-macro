import type {
  MarketTechnicalSnapshot,
  TechnicalBias,
  TechnicalCandle,
  TechnicalIndicators,
  TechnicalSchoolView,
} from "./types";

export interface TrackedIndexConfig {
  symbol: string;
  name: string;
  market: "美股" | "A股" | "港股" | "宏观";
}

export const TRACKED_INDICES: TrackedIndexConfig[] = [
  { symbol: "^GSPC", name: "标普 500", market: "美股" },
  { symbol: "^NDX", name: "纳斯达克 100", market: "美股" },
  { symbol: "000001.SS", name: "上证综指", market: "A股" },
  { symbol: "^HSI", name: "恒生指数", market: "港股" },
];

function round2(n: number | null | undefined): number | null {
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  return Math.round(n * 100) / 100;
}

function calcSmaSeries(closes: number[], period: number): Array<number | null> {
  return closes.map((_, idx) => {
    if (idx + 1 < period) return null;
    let sum = 0;
    for (let j = idx - period + 1; j <= idx; j++) sum += closes[j];
    return round2(sum / period);
  });
}

function calcEmaSeries(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const out: number[] = [values[0]];
  for (let i = 1; i < values.length; i++) {
    out.push(values[i] * k + out[i - 1] * (1 - k));
  }
  return out;
}

function calcRsi14(closes: number[]): number | null {
  if (closes.length < 15) return null;
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= 14; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum += -diff;
  }
  let avgGain = gainSum / 14;
  let avgLoss = lossSum / 14;
  for (let i = 15; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * 13 + gain) / 14;
    avgLoss = (avgLoss * 13 + loss) / 14;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return round2(100 - 100 / (1 + rs));
}

function calcAtr14(bars: TechnicalCandle[]): number | null {
  if (bars.length < 15) return null;
  const trs: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const prevClose = bars[i - 1].close;
    const tr = Math.max(
      bars[i].high - bars[i].low,
      Math.abs(bars[i].high - prevClose),
      Math.abs(bars[i].low - prevClose)
    );
    trs.push(tr);
  }
  const recent = trs.slice(-14);
  return round2(recent.reduce((a, b) => a + b, 0) / recent.length);
}

function buildBaselineSchools(
  name: string,
  close: number,
  ind: TechnicalIndicators,
  candles: TechnicalCandle[]
): {
  schools: TechnicalSchoolView[];
  synthesis: string;
  disciplineNote: string;
} {
  const high20 = ind.high20d ?? close;
  const low20 = ind.low20d ?? close;
  const rangePos =
    high20 > low20 ? ((close - low20) / (high20 - low20)) * 100 : 50;
  const recent5 = candles.slice(-5);
  const recentLow =
    recent5.length > 0 ? Math.min(...recent5.map((c) => c.low)) : low20;
  const recentHigh =
    recent5.length > 0 ? Math.max(...recent5.map((c) => c.high)) : high20;

  // 1. Price Action / Dow Theory
  const paBias: TechnicalBias =
    rangePos >= 68 ? "bullish" : rangePos <= 32 ? "bearish" : "neutral";
  const paSchool: TechnicalSchoolView = {
    schoolId: "price_action",
    schoolName: "道氏与价格行为派",
    bias: paBias,
    signalLabel:
      paBias === "bullish"
        ? "靠近 20 日箱体上沿，结构偏强"
        : paBias === "bearish"
          ? "逼近 20 日区间下沿，考验支撑"
          : "处于 20 日震荡区间中轴，等待方向选择",
    analysis: `${name}收于 ${close.toFixed(2)}，位于近 20 日区间（${low20.toFixed(2)} – ${high20.toFixed(2)}）的 ${rangePos.toFixed(0)}% 分位。近 5 日波动收窄在 ${recentLow.toFixed(2)} 至 ${recentHigh.toFixed(2)}，价格行为派强调等待实体 K 线有效站稳上沿或跌破下沿后再顺势跟进，不在区间中段盲目猜方向。`,
    keyLevels: `近期支撑 ${recentLow.toFixed(2)} / 20日低点 ${low20.toFixed(2)}；上方阻力 ${recentHigh.toFixed(2)} / 20日高点 ${high20.toFixed(2)}`,
    invalidation: `收盘有效跌破 ${low20.toFixed(2)} 说明区间下破，原有偏多或震荡假设失效。`,
  };

  // 2. Moving Averages
  const ma20 = ind.ma20;
  const ma50 = ind.ma50;
  let maBias: TechnicalBias = "neutral";
  if (ma20 !== null && ma50 !== null) {
    if (close > ma20 && ma20 > ma50) maBias = "bullish";
    else if (close < ma20 && ma20 < ma50) maBias = "bearish";
  } else if (ma20 !== null) {
    maBias = close >= ma20 ? "bullish" : "bearish";
  }
  const maSchool: TechnicalSchoolView = {
    schoolId: "moving_average",
    schoolName: "均线与趋势跟踪派",
    bias: maBias,
    signalLabel:
      maBias === "bullish"
        ? "多头排列，价格运行于 MA20/MA50 上方"
        : maBias === "bearish"
          ? "空头压制，价格位于主要均线下方"
          : "均线交织缠绕，中期趋势尚未明朗",
    analysis: `当前收盘 ${close.toFixed(2)}，MA20 为 ${ma20 !== null ? ma20.toFixed(2) : "—"}，MA50 为 ${ma50 !== null ? ma50.toFixed(2) : "—"}。${
      ma20 !== null
        ? `价格相对 MA20 偏离 ${(((close - ma20) / ma20) * 100).toFixed(2)}%，`
        : ""
    }均线派重点观察价格回踩 MA20 时能否缩量获支撑，避免在偏离均线过远（乖离率过大）时追高杀跌。`,
    keyLevels: `生命线 MA20：${ma20 !== null ? ma20.toFixed(2) : "—"} · 中期线 MA50：${ma50 !== null ? ma50.toFixed(2) : "—"}`,
    invalidation:
      maBias === "bullish"
        ? `连续 2 个交易日收盘失守 MA20（${ma20?.toFixed(2) ?? "—"}）且均线拐头向下。`
        : `放量收复 MA20 与 MA50 上方并回踩不破，则转回多头观察。`,
  };

  // 3. Volume-Price / Wyckoff
  const vr = ind.volumeRatio20;
  const ch1 = ind.change1dPct ?? 0;
  let wyBias: TechnicalBias = "neutral";
  if (vr !== null && vr >= 1.15 && ch1 > 0.3) wyBias = "bullish";
  else if (vr !== null && vr >= 1.15 && ch1 < -0.3) wyBias = "bearish";
  const wySchool: TechnicalSchoolView = {
    schoolId: "wyckoff_volume",
    schoolName: "量价与威科夫派",
    bias: wyBias,
    signalLabel:
      vr !== null && vr >= 1.2
        ? ch1 >= 0
          ? "放量上攻，资金承接明显"
          : "放量派发，抛压需要消化"
        : "量能温和或缩量，观望筹码居多",
    analysis: `最新一日成交量约为 20 日均量的 ${vr !== null ? `${vr.toFixed(2)} 倍` : "常规水平"}，单日涨跌 ${ch1 >= 0 ? "+" : ""}${ch1.toFixed(2)}%。威科夫理论认为“无量不真”，上涨突破若无 1.2 倍以上放量配合容易形成假突破；下跌尾声则需观察是否出现“缩量止跌”或“放量恐慌后的次日承接”。`,
    keyLevels: `量能确认线：成交量 ≥ 20 日均量 1.2×；关键价位 ${high20.toFixed(2)} / ${low20.toFixed(2)}`,
    invalidation: `向上突破关键阻力但量比低于 0.85 且收盘留长上影，按“供给未清 / 假突破”警惕。`,
  };

  // 4. Momentum (RSI / MACD)
  const rsi = ind.rsi14;
  const hist = ind.macdHist;
  let momBias: TechnicalBias = "neutral";
  if (rsi !== null && hist !== null) {
    if (rsi > 55 && hist > 0) momBias = "bullish";
    else if (rsi < 45 && hist < 0) momBias = "bearish";
  }
  const momSchool: TechnicalSchoolView = {
    schoolId: "momentum",
    schoolName: "动量与指标派 (RSI/MACD)",
    bias: momBias,
    signalLabel:
      rsi !== null && rsi >= 70
        ? "RSI 进入超买区，警惕短线回撤"
        : rsi !== null && rsi <= 30
          ? "RSI 进入超卖区，关注底背离"
          : hist !== null && hist > 0
            ? "MACD 红柱扩张，短线动能偏强"
            : "动能偏弱或处于零轴附近整理",
    analysis: `14 日 RSI 读数 ${rsi !== null ? rsi.toFixed(1) : "—"}，MACD DIF=${ind.macdDif?.toFixed(2) ?? "—"}、DEA=${ind.macdDea?.toFixed(2) ?? "—"}、柱体=${hist?.toFixed(2) ?? "—"}。动量派不把单一金叉死叉当圣杯，而是结合价格创新高/新低时 RSI 与 MACD 柱体是否出现“顶底背离”，判断趋势加速度是在增强还是衰竭。`,
    keyLevels: `RSI 强弱分界 50（超买 70 / 超卖 30）· MACD 零轴与柱体翻红/翻绿`,
    invalidation: `价格创阶段新高但 RSI 与 MACD 柱体同步走低（顶背离），则减弱顺势追多信心。`,
  };

  const schools = [paSchool, maSchool, wySchool, momSchool];
  const bullCount = schools.filter((s) => s.bias === "bullish").length;
  const bearCount = schools.filter((s) => s.bias === "bearish").length;
  const synthesis =
    bullCount >= 3
      ? `${bullCount}/4 流派指向偏多，趋势与动量共振较清晰，重点防范追高乖离与假突破。`
      : bearCount >= 3
        ? `${bearCount}/4 流派偏谨慎/空头，优先防守并等待右侧缩量企稳与均线修复。`
        : `四大流派出现分化（偏多 ${bullCount} / 中性 ${4 - bullCount - bearCount} / 偏空 ${bearCount}），说明当前更像震荡博弈期而非单边趋势，适合轻仓观察等待放量破局。`;

  const disciplineNote = `技术分析本质是概率与风控工具而非水晶球：先定失效位（止损条件），再看盈亏比，并用宏观利率/基本面排除逆大周期交易。`;

  return { schools, synthesis, disciplineNote };
}

export async function fetchSingleIndexSnapshot(
  cfg: TrackedIndexConfig
): Promise<MarketTechnicalSnapshot | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(cfg.symbol)}?range=6mo&interval=1d`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; DailyDesk/1.0)" },
      next: { revalidate: 900 },
    });
    if (!res.ok) return null;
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
    const timestamps = result?.timestamp ?? [];
    const quote = result?.indicators?.quote?.[0];
    if (!quote || timestamps.length === 0) return null;

    const rawBars: TechnicalCandle[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i] ?? 0;
      if (o == null || h == null || l == null || c == null) continue;
      rawBars.push({
        date: new Date(timestamps[i] * 1000).toISOString().slice(0, 10),
        open: round2(o)!,
        high: round2(h)!,
        low: round2(l)!,
        close: round2(c)!,
        volume: Math.max(0, Math.round(v)),
      });
    }
    if (rawBars.length < 20) return null;

    const closes = rawBars.map((b) => b.close);
    const ma20Series = calcSmaSeries(closes, 20);
    const ma50Series = calcSmaSeries(closes, 50);
    const ema12 = calcEmaSeries(closes, 12);
    const ema26 = calcEmaSeries(closes, 26);
    const difSeries = ema12.map((v, i) => v - ema26[i]);
    const deaSeries = calcEmaSeries(difSeries, 9);

    const enriched: TechnicalCandle[] = rawBars.map((b, i) => ({
      ...b,
      ma20: ma20Series[i],
      ma50: ma50Series[i],
    }));

    const lastIdx = enriched.length - 1;
    const last = enriched[lastIdx];
    const prev1 = enriched[lastIdx - 1];
    const prev5 = enriched[Math.max(0, lastIdx - 5)];
    const prev20 = enriched[Math.max(0, lastIdx - 20)];
    const last20 = enriched.slice(-20);

    const nonZeroVols = last20.map((b) => b.volume).filter((v) => v > 0);
    const avgVol20 =
      nonZeroVols.length > 0
        ? nonZeroVols.reduce((a, b) => a + b, 0) / nonZeroVols.length
        : 0;

    const indicators: TechnicalIndicators = {
      ma20: last.ma20 ?? null,
      ma50: last.ma50 ?? null,
      rsi14: calcRsi14(closes),
      macdDif: round2(difSeries[lastIdx]),
      macdDea: round2(deaSeries[lastIdx]),
      macdHist: round2((difSeries[lastIdx] - deaSeries[lastIdx]) * 2),
      atr14: calcAtr14(enriched),
      volumeRatio20:
        avgVol20 > 0 && last.volume > 0 ? round2(last.volume / avgVol20) : null,
      high20d: round2(Math.max(...last20.map((b) => b.high))),
      low20d: round2(Math.min(...last20.map((b) => b.low))),
      change1dPct: prev1
        ? round2(((last.close - prev1.close) / prev1.close) * 100)
        : null,
      change5dPct: prev5
        ? round2(((last.close - prev5.close) / prev5.close) * 100)
        : null,
      change20dPct: prev20
        ? round2(((last.close - prev20.close) / prev20.close) * 100)
        : null,
    };

    const recentCandles = enriched.slice(-45);
    const { schools, synthesis, disciplineNote } = buildBaselineSchools(
      cfg.name,
      last.close,
      indicators,
      recentCandles
    );

    return {
      symbol: cfg.symbol,
      name: cfg.name,
      market: cfg.market,
      asOfDate: last.date,
      close: last.close,
      change1dPct: indicators.change1dPct,
      change5dPct: indicators.change5dPct,
      indicators,
      candles: recentCandles,
      schools,
      synthesis,
      disciplineNote,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchAllTrackedMarkets(): Promise<
  MarketTechnicalSnapshot[]
> {
  const results = await Promise.all(
    TRACKED_INDICES.map((cfg) => fetchSingleIndexSnapshot(cfg))
  );
  return results.filter((x): x is MarketTechnicalSnapshot => x !== null);
}
