import type {
  AssetWeights,
  BaseCurrency,
  HouseholdAllocationInput,
} from "./allocation-engine";

export type HistoricalRegimeId = "covid_2020_q1" | "inflation_2022_double_kill";

export interface HistoricalProxySpec {
  key: keyof AssetWeights | "fx";
  label: string;
  proxyTicker: string;
  nativeCurrency: "USD" | "CNY" | "BASE" | "FX";
  methodology: string;
}

export interface HistoricalRegimePoint {
  date: string;
  label: string;
  /** Elapsed fraction of a year from regime start (used for exact time-prorated fee drag) */
  elapsedYears: number;
  /** Event annotation at key crisis turning points */
  eventNote?: string;
  /** Normalized cumulative total-return index in each proxy's native currency (start = 100.0) */
  usEquityUsd: number;
  cnHkEquityCny: number;
  shortBondUsd: number;
  longBondUsd: number;
  goldUsd: number;
  cashNative: number;
  /** Historical USD/CNY reference exchange rate (1 USD = ? CNY) */
  usdCny: number;
}

export interface HistoricalRegimeDefinition {
  id: HistoricalRegimeId;
  title: string;
  shortTitle: string;
  periodLabel: string;
  cadenceNote: string;
  macroContext: string;
  keyLesson: string;
  disclaimer: string;
  proxies: HistoricalProxySpec[];
  points: HistoricalRegimePoint[];
}

export interface ReplayPathPoint {
  date: string;
  label: string;
  eventNote?: string;
  usdCny: number;
  portfolioNav: number;
  pureUsEquityNav: number;
  classic6040Nav: number;
  portfolioDrawdownPct: number;
}

export interface ReplayStats {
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

export const HISTORICAL_REGIMES: Record<
  HistoricalRegimeId,
  HistoricalRegimeDefinition
> = {
  covid_2020_q1: {
    id: "covid_2020_q1",
    title: "2020 Q1 全球美元流动性与信用冲击",
    shortTitle: "2020 Q1 流动性冲击",
    periodLabel: "2020-01 至 2020-06（含 3 月流动性极值节点）",
    cadenceNote: "月末节点 + 2020-03-19 股债金同杀日 & 2020-03-23 美股极值低点",
    macroContext:
      "新冠疫情冲击引发全球停摆与美元融资挤兑（Dash for Cash）：3 月中旬各类风险与避险资产短暂同跌补保证金，随后美联储宣布无限量 QE 与紧急信贷工具，长债与黄金大涨、权益深 V 修复。",
    keyLesson:
      "流动性休克最剧烈的 1–2 周内，相关性会短暂趋近于 1（连黄金与长债都会被抛售换美元）；唯有安全垫现金与短债能让你熬到政策拐点，而不在极值低点被动割肉。",
    disclaimer:
      "基于公开代理指数月度/关键极值节点总回报轨迹复算，仅用于历史宏观机制与回撤耐受教学，不构成任何未来收益预测。",
    proxies: [
      {
        key: "usEquityPct",
        label: "美股",
        proxyTicker: "SPY (USD 总回报代理)",
        nativeCurrency: "USD",
        methodology: "SPDR S&P 500 ETF 含股息总回报归一化路径（美元计价）",
      },
      {
        key: "cnHkEquityPct",
        label: "A / 港股",
        proxyTicker: "沪深300 / 恒生 50-50 混合代理",
        nativeCurrency: "CNY",
        methodology: "沪深300与恒生指数等权区间总回报参考路径（人民币近似口径）",
      },
      {
        key: "shortBondPct",
        label: "短期美债",
        proxyTicker: "SHY (1–3Y 美债 USD 代理)",
        nativeCurrency: "USD",
        methodology: "iShares 1–3 年期美国国债 ETF 总回报轨迹",
      },
      {
        key: "longBondPct",
        label: "长期美债",
        proxyTicker: "TLT (20+Y 美债 USD 代理)",
        nativeCurrency: "USD",
        methodology: "iShares 20+ 年期美国国债 ETF 总回报轨迹（高久期衰退避险垫）",
      },
      {
        key: "goldPct",
        label: "黄金",
        proxyTicker: "GLD (现货黄金 USD 代理)",
        nativeCurrency: "USD",
        methodology: "SPDR Gold Shares 美元金价轨迹（体现 3/19 短暂流动性抛售与后续反弹）",
      },
      {
        key: "cashPct",
        label: "现金 / 货基",
        proxyTicker: "本位币短期限货币基金代理",
        nativeCurrency: "BASE",
        methodology: "按本位币低波货币基金同期近似收益（无汇率错配）",
      },
      {
        key: "fx",
        label: "汇率基准",
        proxyTicker: "USD/CNY (FRED DEXCHUS / CFETS 参考)",
        nativeCurrency: "FX",
        methodology: "2020-01 起点 6.96 → 3/23 避险冲高 7.11 → 6 月末 7.07",
      },
    ],
    points: [
      {
        date: "2020-01-01",
        label: "20/01初",
        elapsedYears: 0,
        eventNote: "回放起点（净值 100.0）",
        usEquityUsd: 100.0,
        cnHkEquityCny: 100.0,
        shortBondUsd: 100.0,
        longBondUsd: 100.0,
        goldUsd: 100.0,
        cashNative: 100.0,
        usdCny: 6.96,
      },
      {
        date: "2020-01-31",
        label: "20/01末",
        elapsedYears: 1 / 12,
        usEquityUsd: 99.9,
        cnHkEquityCny: 95.6,
        shortBondUsd: 100.5,
        longBondUsd: 107.6,
        goldUsd: 104.5,
        cashNative: 100.1,
        usdCny: 6.94,
      },
      {
        date: "2020-02-29",
        label: "20/02末",
        elapsedYears: 2 / 12,
        eventNote: "海外疫情扩散，全球股市转跌",
        usEquityUsd: 92.0,
        cnHkEquityCny: 94.5,
        shortBondUsd: 101.4,
        longBondUsd: 114.6,
        goldUsd: 104.0,
        cashNative: 100.3,
        usdCny: 6.99,
      },
      {
        date: "2020-03-19",
        label: "03/19挤兑",
        elapsedYears: 2.6 / 12,
        eventNote: "美元流动性挤兑高峰：股、金、长债短暂同步遭抛售变现",
        usEquityUsd: 74.7,
        cnHkEquityCny: 82.8,
        shortBondUsd: 102.0,
        longBondUsd: 110.2,
        goldUsd: 96.8,
        cashNative: 100.4,
        usdCny: 7.1,
      },
      {
        date: "2020-03-23",
        label: "03/23低点",
        elapsedYears: 2.75 / 12,
        eventNote: "美股阶段极值低点（SPY -30.4%），同日美联储宣布无限量 QE",
        usEquityUsd: 69.6,
        cnHkEquityCny: 81.2,
        shortBondUsd: 102.8,
        longBondUsd: 121.6,
        goldUsd: 102.5,
        cashNative: 100.4,
        usdCny: 7.11,
      },
      {
        date: "2020-03-31",
        label: "20/03末",
        elapsedYears: 3 / 12,
        usEquityUsd: 80.5,
        cnHkEquityCny: 86.4,
        shortBondUsd: 102.9,
        longBondUsd: 121.8,
        goldUsd: 103.8,
        cashNative: 100.4,
        usdCny: 7.08,
      },
      {
        date: "2020-04-30",
        label: "20/04末",
        elapsedYears: 4 / 12,
        eventNote: "信用利差回落，风险与避险资产分化修复",
        usEquityUsd: 90.7,
        cnHkEquityCny: 91.0,
        shortBondUsd: 103.0,
        longBondUsd: 123.3,
        goldUsd: 110.9,
        cashNative: 100.5,
        usdCny: 7.06,
      },
      {
        date: "2020-05-31",
        label: "20/05末",
        elapsedYears: 5 / 12,
        usEquityUsd: 95.0,
        cnHkEquityCny: 87.8,
        shortBondUsd: 103.1,
        longBondUsd: 121.2,
        goldUsd: 113.8,
        cashNative: 100.5,
        usdCny: 7.13,
      },
      {
        date: "2020-06-30",
        label: "20/06末",
        elapsedYears: 6 / 12,
        eventNote: "半年期收官：长债 +21.5%、黄金 +17.1%、SPY 大幅收复失地",
        usEquityUsd: 96.7,
        cnHkEquityCny: 94.0,
        shortBondUsd: 103.1,
        longBondUsd: 121.5,
        goldUsd: 117.1,
        cashNative: 100.5,
        usdCny: 7.07,
      },
    ],
  },

  inflation_2022_double_kill: {
    id: "inflation_2022_double_kill",
    title: "2022 高通胀加息周期与股债双杀",
    shortTitle: "2022 高通胀股债双杀",
    periodLabel: "2022-01 至 2022-12（完整 12 个月轨迹）",
    cadenceNote: "月度收盘总回报代理轨迹（含 2022-09/10 股债双杀低点与汇率飙升）",
    macroContext:
      "美国 CPI 飙升至 9.1%，美联储全年激进加息 +425 bps 并启动 QT 缩表。传统“股跌债涨”相关性彻底翻转：美股全年 -18.2%、20+Y 长债暴跌 -31.2%（经典 60/40 遭遇历史级回撤）；同期美元兑人民币从 6.37 升至 6.90（盘中一度 7.30），为人民币本位持有美元资产提供了显著汇率缓冲。",
    keyLesson:
      "长久期国债不是无条件避风港：面对通胀+加息冲击，长债与股票同向深跌；本位币切换（CNY vs USD）会彻底改变同一组合的真实体感回撤。",
    disclaimer:
      "基于公开代理指数 2022 年月度总回报轨迹与同期 USD/CNY 参考汇率复算，仅用于历史久期与汇率机制教学，不构成未来收益预测。",
    proxies: [
      {
        key: "usEquityPct",
        label: "美股",
        proxyTicker: "SPY (USD 总回报代理)",
        nativeCurrency: "USD",
        methodology: "SPDR S&P 500 ETF 2022 年月度总回报轨迹（全年约 -18.2%）",
      },
      {
        key: "cnHkEquityPct",
        label: "A / 港股",
        proxyTicker: "沪深300 / 恒生 50-50 混合代理",
        nativeCurrency: "CNY",
        methodology: "沪深300与恒生指数等权 2022 年月度轨迹（10 月深跌后年末修复）",
      },
      {
        key: "shortBondPct",
        label: "短期美债",
        proxyTicker: "SHY (1–3Y 美债 USD 代理)",
        nativeCurrency: "USD",
        methodology: "iShares 1–3 年期美国国债 ETF 总回报轨迹（低久期抗跌约 -3.9%）",
      },
      {
        key: "longBondPct",
        label: "长期美债",
        proxyTicker: "TLT (20+Y 美债 USD 代理)",
        nativeCurrency: "USD",
        methodology: "iShares 20+ 年期美国国债 ETF 总回报轨迹（全年暴跌约 -31.2%）",
      },
      {
        key: "goldPct",
        label: "黄金",
        proxyTicker: "GLD (现货黄金 USD 代理)",
        nativeCurrency: "USD",
        methodology: "SPDR Gold Shares 2022 年美元轨迹（高实际利率下全年横盘约 -0.4%）",
      },
      {
        key: "cashPct",
        label: "现金 / 货基",
        proxyTicker: "本位币短期限货币基金代理",
        nativeCurrency: "BASE",
        methodology: "按本位币低波货币基金同期近似正收益（约 +1.9%）",
      },
      {
        key: "fx",
        label: "汇率基准",
        proxyTicker: "USD/CNY (FRED DEXCHUS / CFETS 参考)",
        nativeCurrency: "FX",
        methodology: "2022-01 起点 6.37 → 10 月末 7.30 (+14.6%) → 年末 6.90 (+8.3%)",
      },
    ],
    points: [
      {
        date: "2022-01-01",
        label: "22/01初",
        elapsedYears: 0,
        eventNote: "回放起点（净值 100.0，USD/CNY 6.37）",
        usEquityUsd: 100.0,
        cnHkEquityCny: 100.0,
        shortBondUsd: 100.0,
        longBondUsd: 100.0,
        goldUsd: 100.0,
        cashNative: 100.0,
        usdCny: 6.37,
      },
      {
        date: "2022-01-31",
        label: "22/01",
        elapsedYears: 1 / 12,
        usEquityUsd: 94.7,
        cnHkEquityCny: 96.4,
        shortBondUsd: 99.3,
        longBondUsd: 96.1,
        goldUsd: 98.2,
        cashNative: 100.0,
        usdCny: 6.36,
      },
      {
        date: "2022-02-28",
        label: "22/02",
        elapsedYears: 2 / 12,
        eventNote: "俄乌冲突推升能源与大宗价格",
        usEquityUsd: 91.9,
        cnHkEquityCny: 94.3,
        shortBondUsd: 98.9,
        longBondUsd: 94.5,
        goldUsd: 104.2,
        cashNative: 100.0,
        usdCny: 6.31,
      },
      {
        date: "2022-03-31",
        label: "22/03",
        elapsedYears: 3 / 12,
        eventNote: "美联储启动首次加息，长债加速下跌",
        usEquityUsd: 95.4,
        cnHkEquityCny: 89.2,
        shortBondUsd: 97.5,
        longBondUsd: 89.4,
        goldUsd: 105.7,
        cashNative: 100.1,
        usdCny: 6.34,
      },
      {
        date: "2022-04-30",
        label: "22/04",
        elapsedYears: 4 / 12,
        eventNote: "人民币快速贬值，股债同步下挫",
        usEquityUsd: 87.0,
        cnHkEquityCny: 85.1,
        shortBondUsd: 97.0,
        longBondUsd: 81.0,
        goldUsd: 103.5,
        cashNative: 100.1,
        usdCny: 6.61,
      },
      {
        date: "2022-05-31",
        label: "22/05",
        elapsedYears: 5 / 12,
        usEquityUsd: 87.2,
        cnHkEquityCny: 86.7,
        shortBondUsd: 97.6,
        longBondUsd: 79.2,
        goldUsd: 100.2,
        cashNative: 100.2,
        usdCny: 6.67,
      },
      {
        date: "2022-06-30",
        label: "22/06",
        elapsedYears: 6 / 12,
        eventNote: "美联储单次加息 75 bps，CPI 见顶 9.1%",
        usEquityUsd: 80.0,
        cnHkEquityCny: 91.6,
        shortBondUsd: 97.0,
        longBondUsd: 78.2,
        goldUsd: 98.5,
        cashNative: 100.3,
        usdCny: 6.7,
      },
      {
        date: "2022-07-31",
        label: "22/07",
        elapsedYears: 7 / 12,
        usEquityUsd: 87.4,
        cnHkEquityCny: 85.1,
        shortBondUsd: 97.4,
        longBondUsd: 80.1,
        goldUsd: 96.2,
        cashNative: 100.5,
        usdCny: 6.74,
      },
      {
        date: "2022-08-31",
        label: "22/08",
        elapsedYears: 8 / 12,
        eventNote: "Jackson Hole 鹰派讲话打破提前降息幻想",
        usEquityUsd: 83.8,
        cnHkEquityCny: 83.8,
        shortBondUsd: 96.6,
        longBondUsd: 76.4,
        goldUsd: 93.3,
        cashNative: 100.7,
        usdCny: 6.89,
      },
      {
        date: "2022-09-30",
        label: "22/09",
        elapsedYears: 9 / 12,
        eventNote: "美股年内月末低点（-23.9%），英债危机波及全球利率",
        usEquityUsd: 76.1,
        cnHkEquityCny: 74.8,
        shortBondUsd: 95.5,
        longBondUsd: 70.1,
        goldUsd: 90.6,
        cashNative: 100.9,
        usdCny: 7.12,
      },
      {
        date: "2022-10-31",
        label: "22/10",
        elapsedYears: 10 / 12,
        eventNote: "长债（-34.1%）与港/A股同步触底，USD/CNY 飙升至 7.30",
        usEquityUsd: 82.3,
        cnHkEquityCny: 66.2,
        shortBondUsd: 95.2,
        longBondUsd: 65.9,
        goldUsd: 89.1,
        cashNative: 101.2,
        usdCny: 7.3,
      },
      {
        date: "2022-11-30",
        label: "22/11",
        elapsedYears: 11 / 12,
        eventNote: "美国 CPI 拐头回落 + 中国防疫优化，中概与黄金反弹",
        usEquityUsd: 86.8,
        cnHkEquityCny: 78.5,
        shortBondUsd: 95.8,
        longBondUsd: 70.6,
        goldUsd: 96.4,
        cashNative: 101.5,
        usdCny: 7.09,
      },
      {
        date: "2022-12-31",
        label: "22/12",
        elapsedYears: 1,
        eventNote: "全年收官：SPY -18.2% · TLT -31.2% · USD/CNY +8.3%",
        usEquityUsd: 81.8,
        cnHkEquityCny: 81.0,
        shortBondUsd: 96.1,
        longBondUsd: 68.8,
        goldUsd: 99.6,
        cashNative: 101.9,
        usdCny: 6.9,
      },
    ],
  },
};

function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const r = Math.round(n * 100) / 100;
  return r === 0 ? 0 : r;
}

function normalizeReplayWeights(w: AssetWeights): AssetWeights {
  const sum =
    w.usEquityPct +
    w.cnHkEquityPct +
    w.shortBondPct +
    w.longBondPct +
    w.goldPct +
    w.cashPct;
  if (sum <= 0) {
    return {
      usEquityPct: 0,
      cnHkEquityPct: 0,
      shortBondPct: 0,
      longBondPct: 0,
      goldPct: 0,
      cashPct: 100,
    };
  }
  const s = 100 / sum;
  return {
    usEquityPct: round2(w.usEquityPct * s),
    cnHkEquityPct: round2(w.cnHkEquityPct * s),
    shortBondPct: round2(w.shortBondPct * s),
    longBondPct: round2(w.longBondPct * s),
    goldPct: round2(w.goldPct * s),
    cashPct: round2(w.cashPct * s),
  };
}

function computeSeriesStats(
  points: Array<{ date: string; nav: number }>
): ReplayStats {
  if (points.length === 0) {
    return {
      endingNav: 100,
      totalReturnPct: 0,
      maxDrawdownPct: 0,
      peakDate: "",
      troughDate: "",
    };
  }
  let runningPeak = points[0].nav;
  let runningPeakDate = points[0].date;
  let maxDd = 0;
  let bestPeakDate = points[0].date;
  let worstTroughDate = points[0].date;

  for (const pt of points) {
    if (pt.nav > runningPeak) {
      runningPeak = pt.nav;
      runningPeakDate = pt.date;
    }
    const dd = runningPeak > 0 ? ((pt.nav - runningPeak) / runningPeak) * 100 : 0;
    if (dd < maxDd) {
      maxDd = dd;
      bestPeakDate = runningPeakDate;
      worstTroughDate = pt.date;
    }
  }

  const endNav = points[points.length - 1].nav;
  return {
    endingNav: round2(endNav),
    totalReturnPct: round2(endNav - 100),
    maxDrawdownPct: round2(maxDd),
    peakDate: bestPeakDate,
    troughDate: worstTroughDate,
  };
}

export function runHistoricalRegimeReplay(
  regimeId: HistoricalRegimeId,
  input: Pick<
    HouseholdAllocationInput,
    "baseCurrency" | "weights" | "annualFeeBps"
  >
): HistoricalRegimeReplayResult {
  const regime = HISTORICAL_REGIMES[regimeId];
  const baseCurrency: BaseCurrency = input.baseCurrency === "USD" ? "USD" : "CNY";
  const annualFeeBps = Math.max(0, Math.min(400, Number(input.annualFeeBps) || 0));
  const annualFeeRate = annualFeeBps / 10_000;
  const w = normalizeReplayWeights(input.weights);
  const startFx = regime.points[0].usdCny;

  // Convert each proxy sleeve at point p into baseCurrency (buy-and-hold path from 100.0)
  const computePortfolioAt = (
    p: HistoricalRegimePoint,
    applyFx: boolean,
    applyFee: boolean
  ): number => {
    const usdToBaseRatio =
      !applyFx
        ? 1
        : baseCurrency === "CNY"
          ? p.usdCny / startFx
          : 1;
    const cnyToBaseRatio =
      !applyFx
        ? 1
        : baseCurrency === "USD"
          ? startFx / p.usdCny
          : 1;

    const grossNav =
      (w.usEquityPct / 100) * (p.usEquityUsd * usdToBaseRatio) +
      (w.cnHkEquityPct / 100) * (p.cnHkEquityCny * cnyToBaseRatio) +
      (w.shortBondPct / 100) * (p.shortBondUsd * usdToBaseRatio) +
      (w.longBondPct / 100) * (p.longBondUsd * usdToBaseRatio) +
      (w.goldPct / 100) * (p.goldUsd * usdToBaseRatio) +
      (w.cashPct / 100) * p.cashNative;

    const feeFactor = applyFee ? Math.pow(1 - annualFeeRate, p.elapsedYears) : 1;
    return grossNav * feeFactor;
  };

  let runningPeak = 100;
  const series: ReplayPathPoint[] = regime.points.map((p) => {
    const usdToBase = baseCurrency === "CNY" ? p.usdCny / startFx : 1;
    const portfolioNav = round2(computePortfolioAt(p, true, true));
    const pureUsEquityNav = round2(p.usEquityUsd * usdToBase);
    const classic6040Nav = round2(
      (0.6 * p.usEquityUsd + 0.4 * p.longBondUsd) * usdToBase
    );

    if (portfolioNav > runningPeak) {
      runningPeak = portfolioNav;
    }
    const portfolioDrawdownPct = round2(
      runningPeak > 0 ? ((portfolioNav - runningPeak) / runningPeak) * 100 : 0
    );

    return {
      date: p.date,
      label: p.label,
      eventNote: p.eventNote,
      usdCny: p.usdCny,
      portfolioNav,
      pureUsEquityNav,
      classic6040Nav,
      portfolioDrawdownPct,
    };
  });

  const portfolio = computeSeriesStats(
    series.map((s) => ({ date: s.date, nav: s.portfolioNav }))
  );
  const pureUsEquity = computeSeriesStats(
    series.map((s) => ({ date: s.date, nav: s.pureUsEquityNav }))
  );
  const classic6040 = computeSeriesStats(
    series.map((s) => ({ date: s.date, nav: s.classic6040Nav }))
  );

  const lastPt = regime.points[regime.points.length - 1];
  const localEndNav = computePortfolioAt(lastPt, false, false);
  const grossBaseEndNav = computePortfolioAt(lastPt, true, false);
  const netBaseEndNav = computePortfolioAt(lastPt, true, true);

  const localAssetReturnPct = round2(localEndNav - 100);
  const fxContributionPct = round2(grossBaseEndNav - localEndNav);
  const feeDragPct = round2(netBaseEndNav - grossBaseEndNav);
  const totalReturnPct = round2(netBaseEndNav - 100);
  const usdCnyChangePct = round2(((lastPt.usdCny - startFx) / startFx) * 100);

  const takeaway =
    regimeId === "covid_2020_q1"
      ? `2020 Q1 路径回放中，你的当前配比峰谷最大回撤为 ${portfolio.maxDrawdownPct.toFixed(1)}%（低点 ${portfolio.troughDate}），对比纯美股 ${pureUsEquity.maxDrawdownPct.toFixed(1)}% 与经典 60/40 的 ${classic6040.maxDrawdownPct.toFixed(1)}%。期末 ${baseCurrency} 净回报 ${totalReturnPct >= 0 ? "+" : ""}${totalReturnPct.toFixed(1)}%（汇率贡献 ${fxContributionPct >= 0 ? "+" : ""}${fxContributionPct.toFixed(1)}%）。`
      : `2022 股债双杀周期中，你的当前配比峰谷最大回撤为 ${portfolio.maxDrawdownPct.toFixed(1)}%（低点 ${portfolio.troughDate}），对比经典 60/40 的 ${classic6040.maxDrawdownPct.toFixed(1)}%。按 ${baseCurrency} 本位币计价期末回报 ${totalReturnPct >= 0 ? "+" : ""}${totalReturnPct.toFixed(1)}%，其中同期 USD/CNY 变动 ${usdCnyChangePct >= 0 ? "+" : ""}${usdCnyChangePct.toFixed(1)}% 带来了 ${fxContributionPct >= 0 ? "+" : ""}${fxContributionPct.toFixed(1)}% 的真实汇率折算效应。`;

  return {
    regime,
    baseCurrency,
    annualFeeBps,
    normalizedWeights: w,
    series,
    portfolio,
    pureUsEquity,
    classic6040,
    attribution: {
      localAssetReturnPct,
      fxContributionPct,
      feeDragPct,
      totalReturnPct,
      usdCnyStart: startFx,
      usdCnyEnd: lastPt.usdCny,
      usdCnyChangePct,
    },
    takeaway,
  };
}
