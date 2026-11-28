import covidObservations from "../data/historical-replay-2020.json";
import inflationObservations from "../data/historical-replay-2022.json";
import type { AssetWeights, BaseCurrency, HouseholdAllocationInput } from "./allocation-engine";

export type HistoricalRegimeId = "covid_2020_q1" | "inflation_2022_double_kill";

interface HistoricalProxySpec {
  label: string;
  proxyTicker: string;
  methodology: string;
  links: { label: string; url: string }[];
}

interface HistoricalRegimeDefinition {
  title: string;
  shortTitle: string;
  periodLabel: string;
  cadenceNote: string;
  macroContext: string;
  keyLesson: string;
  disclaimer: string;
  proxies: HistoricalProxySpec[];
  observations: (string | number)[][];
  events: Record<string, string>;
}

interface ReplayPathPoint {
  date: string;
  label: string;
  eventNote?: string;
  usdCny: number;
  portfolioNav: number;
  pureUsEquityNav: number;
  classic6040Nav: number;
  portfolioDrawdownPct: number;
}

interface ReplayStats {
  endingNav: number;
  totalReturnPct: number;
  maxDrawdownPct: number;
  peakDate: string;
  troughDate: string;
}

export interface HistoricalRegimeReplayResult {
  regime: HistoricalRegimeDefinition;
  baseCurrency: BaseCurrency;
  annualFeeBps: number;
  normalizedWeights: AssetWeights;
  series: ReplayPathPoint[];
  portfolio: ReplayStats;
  pureUsEquity: ReplayStats;
  classic6040: ReplayStats;
  stockBondCorrelation: number | null;
  correlationMonths: number;
  attribution: {
    localAssetReturnPct: number;
    fxContributionPct: number;
    feeDragPct: number;
    totalReturnPct: number;
    usdCnyStart: number;
    usdCnyEnd: number;
    usdCnyChangePct: number;
  };
  takeaway: string;
}

const yahooHistory = (symbol: string) => ({
  label: symbol,
  url: "https://finance.yahoo.com/quote/" + encodeURIComponent(symbol) + "/history/",
});

const proxies: HistoricalProxySpec[] = [
  { label: "美股", proxyTicker: "SPY", methodology: "标普 500 ETF，美元复权收盘价。", links: [yahooHistory("SPY")] },
  { label: "A / 港股", proxyTicker: "510300.SS / 2800.HK", methodology: "沪深 300 ETF 与盈富基金按期初 50/50 持有。分别使用人民币与港币复权收盘价，再折算到所选本位币。", links: [yahooHistory("510300.SS"), yahooHistory("2800.HK")] },
  { label: "短期美债", proxyTicker: "SHY", methodology: "1–3 年期美国国债 ETF，美元复权收盘价。", links: [yahooHistory("SHY")] },
  { label: "长期美债", proxyTicker: "TLT", methodology: "20 年以上美国国债 ETF，美元复权收盘价。", links: [yahooHistory("TLT")] },
  { label: "黄金", proxyTicker: "GLD", methodology: "黄金 ETF，美元复权收盘价。", links: [yahooHistory("GLD")] },
  { label: "现金", proxyTicker: "本位币现金", methodology: "教学假设为零利息现金。", links: [] },
  { label: "汇率", proxyTicker: "USD/CNY · HKD/CNY", methodology: "FRED DEXCHUS（每美元人民币数）与 Yahoo Finance HKDCNY=X 日线参考价。", links: [
    { label: "FRED DEXCHUS", url: "https://fred.stlouisfed.org/series/DEXCHUS" },
    yahooHistory("HKDCNY=X"),
  ] },
];

const cadenceNote = "按交易所本地交易日对齐，休市或缺值时沿用该市场上一笔观察。回撤使用日度收盘轨迹，相关性使用月末收益。";
const disclaimer = "使用冻结的历史收盘样本和期初固定配比。费用按实际经过日期年化折算，两条对照基准采用零额外费用。样本用于学习历史风险。";

export const HISTORICAL_REGIMES: Record<HistoricalRegimeId, HistoricalRegimeDefinition> = {
  covid_2020_q1: {
    title: "2020 Q1 全球美元流动性与信用冲击",
    shortTitle: "2020 Q1 流动性冲击",
    periodLabel: "2019-12-31 至 2020-06-30",
    cadenceNote,
    macroContext: "疫情初期，美元融资压力和资产抛售同时加剧。回放覆盖 3 月冲击与二季度的市场修复。",
    keyLesson: "先看股、债、金在哪几天同时下跌，再比较各自在整段危机中的回撤。短期流动性压力和较长期的资产表现是两个不同的观察窗口。",
    disclaimer,
    proxies,
    observations: covidObservations,
    events: {
      "2020-03-18": "美元融资压力加剧，观察股、债、金同时承压的交易日。",
      "2020-03-23": "美联储宣布扩大资产购买与信贷支持，观察此后的修复路径。",
    },
  },
  inflation_2022_double_kill: {
    title: "2022 股债双杀与美元走强",
    shortTitle: "2022 股债双杀",
    periodLabel: "2021-12-31 至 2022-12-30",
    cadenceNote,
    macroContext: "通胀上行与政策加息压低了多类资产价格。切换本位币可以核对美元走强如何影响同一组合的收益。",
    keyLesson: "比较股票与长债的月度收益相关性，同时看久期、汇率、现金三项各贡献了多少。一个历史区间的相关性只描述这段样本。",
    disclaimer,
    proxies,
    observations: inflationObservations,
    events: {
      "2022-03-16": "美联储启动本轮加息。",
      "2022-10-31": "对照秋季美元兑人民币变化与同一组合的本位币回报。",
    },
  },
};

function round2(value: number): number {
  return Math.round(value * 100) / 100 || 0;
}

type AssetIndex = [number, number, number, number, number, number, number];

function normalizeReplayWeights(weights: AssetWeights): AssetWeights {
  const keys = Object.keys(weights) as (keyof AssetWeights)[];
  const sum = keys.reduce((total, key) => total + Math.max(0, weights[key]), 0);
  if (sum <= 0) {
    return { usEquityPct: 0, cnHkEquityPct: 0, shortBondPct: 0, longBondPct: 0, goldPct: 0, cashPct: 100 };
  }
  return Object.fromEntries(keys.map(key => [key, Math.max(0, weights[key]) * 100 / sum])) as unknown as AssetWeights;
}

function computeSeriesStats(points: Array<{ date: string; nav: number }>): ReplayStats {
  const start = points[0];
  let peak = start;
  let bestPeak = start;
  let trough = start;
  let maxDrawdown = 0;
  for (const point of points) {
    if (point.nav > peak.nav) peak = point;
    const drawdown = point.nav / peak.nav - 1;
    if (drawdown < maxDrawdown) {
      maxDrawdown = drawdown;
      bestPeak = peak;
      trough = point;
    }
  }
  const endingNav = points[points.length - 1].nav;
  return {
    endingNav: round2(endingNav),
    totalReturnPct: round2((endingNav / start.nav - 1) * 100),
    maxDrawdownPct: round2(maxDrawdown * 100),
    peakDate: bestPeak.date,
    troughDate: trough.date,
  };
}

function calculateCorrelation(pairs: [number, number][]): number | null {
  if (pairs.length < 3) return null;
  const meanX = pairs.reduce((sum, [x]) => sum + x, 0) / pairs.length;
  const meanY = pairs.reduce((sum, [, y]) => sum + y, 0) / pairs.length;
  let covariance = 0;
  let varianceX = 0;
  let varianceY = 0;
  for (const [x, y] of pairs) {
    covariance += (x - meanX) * (y - meanY);
    varianceX += (x - meanX) ** 2;
    varianceY += (y - meanY) ** 2;
  }
  return varianceX > 0 && varianceY > 0 ? round2(covariance / Math.sqrt(varianceX * varianceY)) : null;
}

export function runHistoricalRegimeReplay(
  regimeId: HistoricalRegimeId,
  input: Pick<HouseholdAllocationInput, "baseCurrency" | "weights" | "annualFeeBps">
): HistoricalRegimeReplayResult {
  const regime = HISTORICAL_REGIMES[regimeId];
  const [first] = regime.observations;
  const startTime = Date.parse(String(first[0]));
  const fxStart = Number(first[8]);
  const baseCurrency = input.baseCurrency === "USD" ? "USD" : "CNY";
  const annualFeeBps = Math.max(0, Math.min(400, Number(input.annualFeeBps) || 0));
  const w = normalizeReplayWeights(input.weights);
  const portfolioValue = ([stock, aStock, hkStock, shortBond, longBond, gold, cash]: AssetIndex) =>
    (w.usEquityPct * stock + w.cnHkEquityPct * (aStock + hkStock) / 2 +
      w.shortBondPct * shortBond + w.longBondPct * longBond + w.goldPct * gold + w.cashPct * cash) / 100;

  let peak = 100;
  const months = new Map<string, [number, number]>();
  const observations = regime.observations.map(row => {
    // Archive column order: date, SPY, 510300.SS, 2800.HK, SHY, TLT, GLD, HKDCNY=X, DEXCHUS.
    const [dateValue, ...values] = row;
    const date = String(dateValue);
    const [stock, aStock, hkStock, shortBond, longBond, gold] = values.slice(0, 6)
      .map((value, i) => Number(value) / Number(first[i + 1]) * 100);
    const usdCny = Number(values[7]);
    const usdFactor = baseCurrency === "CNY" ? usdCny / fxStart : 1;
    const cnyFactor = baseCurrency === "USD" ? fxStart / usdCny : 1;
    const hkdFactor = Number(values[6]) / Number(first[7]) * cnyFactor;
    const localNav = portfolioValue([stock, aStock, hkStock, shortBond, longBond, gold, 100]);
    const grossNav = portfolioValue([
      stock * usdFactor, aStock * cnyFactor, hkStock * hkdFactor,
      shortBond * usdFactor, longBond * usdFactor, gold * usdFactor, 100,
    ]);
    const elapsedYears = (Date.parse(date) - startTime) / (365.25 * 86_400_000);
    const portfolioNav = grossNav * (1 - annualFeeBps / 10_000) ** elapsedYears;
    peak = Math.max(peak, portfolioNav);
    months.set(date.slice(0, 7), [stock * usdFactor, longBond * usdFactor]);

    return {
      date,
      label: date.slice(2, 7).replace("-", "/"),
      eventNote: regime.events[date],
      usdCny,
      localNav,
      grossNav,
      portfolioNav,
      pureUsEquityNav: stock * usdFactor,
      classic6040Nav: (0.6 * stock + 0.4 * longBond) * usdFactor,
      portfolioDrawdownPct: round2((portfolioNav / peak - 1) * 100),
    };
  });

  const portfolio = computeSeriesStats(observations.map(({ date, portfolioNav }) => ({ date, nav: portfolioNav })));
  const pureUsEquity = computeSeriesStats(observations.map(({ date, pureUsEquityNav }) => ({ date, nav: pureUsEquityNav })));
  const classic6040 = computeSeriesStats(observations.map(({ date, classic6040Nav }) => ({ date, nav: classic6040Nav })));
  const monthEnds = [...months.values()];
  const monthlyReturns = monthEnds.slice(1).map(([x, y], i): [number, number] =>
    [x / monthEnds[i][0] - 1, y / monthEnds[i][1] - 1]
  );
  const end = observations[observations.length - 1];
  return {
    regime,
    baseCurrency,
    annualFeeBps,
    normalizedWeights: w,
    series: observations,
    portfolio,
    pureUsEquity,
    classic6040,
    stockBondCorrelation: calculateCorrelation(monthlyReturns),
    correlationMonths: monthlyReturns.length,
    attribution: {
      localAssetReturnPct: round2(end.localNav - 100),
      fxContributionPct: round2(end.grossNav - end.localNav),
      feeDragPct: round2(end.portfolioNav - end.grossNav),
      totalReturnPct: portfolio.totalReturnPct,
      usdCnyStart: fxStart,
      usdCnyEnd: end.usdCny,
      usdCnyChangePct: round2((end.usdCny / fxStart - 1) * 100),
    },
    takeaway: "按 " + baseCurrency + " 计价，组合从 " + portfolio.peakDate + " 至 " + portfolio.troughDate +
      " 的日度收盘最大回撤为 " + portfolio.maxDrawdownPct.toFixed(2) + "%。用同一持有口径对照纯美股与股债组合。",
  };
}
