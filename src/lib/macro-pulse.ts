import fs from "fs/promises";
import path from "path";
import type {
  MacroPulseGroup,
  MacroPulseMetric,
  MacroPulseSnapshot,
} from "./world-ledger-data";
export * from "./world-ledger-data";

// --- Cache, Single-Flight & Failure Cooldown Implementation ---

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const FAILURE_COOLDOWN_MS = 60 * 1000; // 60s short backoff when all upstream sources fail
const FETCH_TIMEOUT_MS = 8000;
const DEFAULT_CACHE_PATH = path.join(
  process.cwd(),
  ".data",
  "macro-pulse-cache.json"
);

interface CooldownEntry {
  untilMs: number;
  snapshot: MacroPulseSnapshot;
}

const runtimeGlobal = globalThis as unknown as {
  __ddMacroPulseInflight?: Map<string, Promise<MacroPulseSnapshot>>;
  __ddMacroPulseCooldown?: Map<string, CooldownEntry>;
};

function getInflightMap(): Map<string, Promise<MacroPulseSnapshot>> {
  if (!runtimeGlobal.__ddMacroPulseInflight) {
    runtimeGlobal.__ddMacroPulseInflight = new Map();
  }
  return runtimeGlobal.__ddMacroPulseInflight;
}

function getCooldownMap(): Map<string, CooldownEntry> {
  if (!runtimeGlobal.__ddMacroPulseCooldown) {
    runtimeGlobal.__ddMacroPulseCooldown = new Map();
  }
  return runtimeGlobal.__ddMacroPulseCooldown;
}

export interface MacroPulseFetchOptions {
  forceRefresh?: boolean;
  cachePath?: string;
  fetchImpl?: typeof fetch;
  nowMs?: number;
}

interface RawSeriesPoint {
  date: string;
  value: number;
}

function roundTo(n: number, decimals: number): number {
  const f = Math.pow(10, decimals);
  return Math.round(n * f) / f;
}

async function readCacheFile(
  cachePath: string
): Promise<MacroPulseSnapshot | null> {
  try {
    const raw = await fs.readFile(cachePath, "utf-8");
    const parsed = JSON.parse(raw) as MacroPulseSnapshot;
    if (!parsed || !Array.isArray(parsed.groups) || !parsed.fetchedAt) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function writeCacheAtomic(
  cachePath: string,
  snapshot: MacroPulseSnapshot
): Promise<void> {
  try {
    await fs.mkdir(path.dirname(cachePath), { recursive: true });
    const tmpPath = `${cachePath}.tmp.${process.pid}.${Date.now()}`;
    await fs.writeFile(tmpPath, JSON.stringify(snapshot, null, 2), "utf-8");
    await fs.rename(tmpPath, cachePath);
  } catch {
    // Non-fatal: cache write failure should never break read path
  }
}

function buildMetricLookup(
  snapshot: MacroPulseSnapshot | null
): Map<string, MacroPulseMetric> {
  const map = new Map<string, MacroPulseMetric>();
  if (!snapshot) return map;
  for (const g of snapshot.groups) {
    for (const m of g.metrics) {
      map.set(m.id, m);
    }
  }
  return map;
}

async function fetchFredSeries(
  seriesId: string,
  fetchImpl: typeof fetch
): Promise<{ points: RawSeriesPoint[] } | { error: string }> {
  const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(seriesId)}`;
  try {
    const res = await fetchImpl(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent": "DailyDesk/1.0 (+macro-pulse-slow-variables)",
        Accept: "text/csv,text/plain;q=0.9,*/*;q=0.8",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      return { error: `FRED HTTP ${res.status}` };
    }
    const text = await res.text();
    const lines = text.trim().split(/\r?\n/);
    const points: RawSeriesPoint[] = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const commaIdx = line.indexOf(",");
      if (commaIdx <= 0) continue;
      const date = line.slice(0, commaIdx).trim();
      const rawVal = line.slice(commaIdx + 1).trim();
      if (!rawVal || rawVal === ".") continue;
      const val = Number(rawVal);
      if (!Number.isFinite(val)) continue;
      points.push({ date, value: val });
    }
    if (points.length === 0) {
      return { error: "FRED CSV 无有效观测值" };
    }
    return { points };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "FRED 网络超时或连接失败";
    return { error: msg };
  }
}

async function fetchYahooQuote(
  symbol: string,
  fetchImpl: typeof fetch
): Promise<
  | {
      latest: RawSeriesPoint;
      previous: RawSeriesPoint | null;
    }
  | { error: string }
> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1mo&interval=1d`;
  try {
    const res = await fetchImpl(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; DailyDesk/1.0)",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      return { error: `Yahoo Finance HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          timestamp?: number[];
          indicators?: {
            quote?: Array<{ close?: Array<number | null> }>;
          };
        }>;
      };
    };
    const result = json?.chart?.result?.[0];
    const timestamps = result?.timestamp ?? [];
    const closes = result?.indicators?.quote?.[0]?.close ?? [];
    const valid: RawSeriesPoint[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const c = closes[i];
      if (typeof c === "number" && Number.isFinite(c)) {
        valid.push({
          date: new Date(timestamps[i] * 1000).toISOString().slice(0, 10),
          value: c,
        });
      }
    }
    if (valid.length === 0) {
      return { error: "Yahoo Finance 无有效收盘数据" };
    }
    return {
      latest: valid[valid.length - 1],
      previous: valid.length >= 2 ? valid[valid.length - 2] : null,
    };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Yahoo Finance 网络超时或连接失败";
    return { error: msg };
  }
}

function degradeMetric(
  base: Omit<
    MacroPulseMetric,
    "value" | "displayValue" | "deltaDisplay" | "asOfDate" | "freshness"
  >,
  stale: MacroPulseMetric | undefined,
  reason: string
): MacroPulseMetric {
  if (stale && stale.value !== null) {
    return {
      ...stale,
      freshness: "cached",
      unverifiableReason: `本次实时拉取失败（${reason}），暂沿用缓存快照（原截至 ${stale.asOfDate}）`,
    };
  }
  return {
    ...base,
    value: null,
    displayValue: "暂不可核验",
    deltaDisplay: null,
    asOfDate: "拉取失败",
    freshness: "fallback_reference",
    unverifiableReason: `外部官方/免费源暂时不可达或口径缺失（${reason}）。按数据诚实原则不编造替代数字，可稍后重试或点击官方链接直接核验。`,
  };
}

function formatBpsDelta(diffPctPoints: number, labelPrefix: string): string {
  const bps = Math.round(diffPctPoints * 100);
  if (bps === 0) return `${labelPrefix}持平`;
  return `${labelPrefix}${bps > 0 ? "+" : ""}${bps} bps`;
}

function formatPctChange(
  latest: number,
  prev: number | null,
  prefix: string
): string | null {
  if (prev === null || prev === 0) return null;
  const pct = ((latest - prev) / prev) * 100;
  return `${prefix}${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
}

function parseYearMonth(dateStr: string): { year: number; month: number; key: string } | null {
  const m = /^(\d{4})-(\d{2})/.exec(dateStr.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }
  return {
    year,
    month,
    key: `${m[1]}-${m[2]}`,
  };
}

function formatYearMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function buildPbocAnchorMetric(): MacroPulseMetric {
  return {
    id: "cn_tsf_m1m2",
    groupId: "central_bank_credit",
    name: "中国社融存量同比 & M1-M2 剪刀差",
    shortLabel: "中国社融 / M1-M2",
    value: null,
    displayValue: "央行月度核验锚",
    deltaDisplay: "每月 10–15 日发布",
    unit: "% YoY / 百分点",
    frequency: "月频",
    asOfDate: "官方月度公报",
    methodology:
      "中国人民银行统计口径：社会融资规模存量同比衡量广义信用总量；M1 同比减 M2 同比（剪刀差）衡量企业与居民资金活化程度。",
    macroRole:
      "观察中国“宽信用是否真正落地为实体活期资金”的核心慢变量，避免仅看单月贷款数字误判。",
    sourceName: "中国人民银行 · 调查统计司",
    sourceCode: "PBOC-TSF-M1M2",
    sourceUrl: "http://www.pbc.gov.cn/diaochatongjisi/116219/index.html",
    freshness: "fallback_reference",
    unverifiableReason:
      "中国人民银行社融与 M1/M2 数据按月在官网发布，无稳定免鉴权机器直连接口；为严守数据诚实铁律，此处绝不编造实时数字，请点击官方入口核验最新月度统计数据报告。",
  };
}

function markSnapshotAsCached(
  snapshot: MacroPulseSnapshot
): MacroPulseSnapshot {
  return {
    ...snapshot,
    fromCache: true,
    groups: snapshot.groups.map((g) => ({
      ...g,
      metrics: g.metrics.map((m) => ({
        ...m,
        freshness: m.freshness === "live" ? "cached" : m.freshness,
      })),
    })),
  };
}

async function fetchFreshMacroPulseSnapshot(
  cachePath: string,
  fetchImpl: typeof fetch,
  nowMs: number,
  existingCache: MacroPulseSnapshot | null
): Promise<MacroPulseSnapshot> {
  const staleMap = buildMetricLookup(existingCache);

  // Fetch all independent sources concurrently with isolated failure handling
  const [
    dfii10Res,
    dgs10Res,
    t10y2yRes,
    cpiRes,
    walclRes,
    wtregenRes,
    hyOasRes,
    dxyRes,
    cnyRes,
    wtiRes,
    hgRes,
    gcRes,
  ] = await Promise.all([
    fetchFredSeries("DFII10", fetchImpl),
    fetchFredSeries("DGS10", fetchImpl),
    fetchFredSeries("T10Y2Y", fetchImpl),
    fetchFredSeries("CPIAUCNS", fetchImpl),
    fetchFredSeries("WALCL", fetchImpl),
    fetchFredSeries("WTREGEN", fetchImpl),
    fetchFredSeries("BAMLH0A0HYM2", fetchImpl),
    fetchYahooQuote("DX-Y.NYB", fetchImpl),
    fetchYahooQuote("CNY=X", fetchImpl),
    fetchYahooQuote("CL=F", fetchImpl),
    fetchYahooQuote("HG=F", fetchImpl),
    fetchYahooQuote("GC=F", fetchImpl),
  ]);

  // 1. Rates & Inflation
  const usReal10yBase = {
    id: "us_real_10y",
    groupId: "rates_inflation" as const,
    name: "美国 10Y 实际利率 (TIPS)",
    shortLabel: "美债 10Y 实际利率",
    unit: "%",
    frequency: "日频" as const,
    methodology:
      "FRED DFII10：10 年期通胀保值国债 (TIPS) 市场收益率，剔除市场隐含通胀预期后的真实资金成本。",
    macroRole: "全球长久期成长股、黄金与新兴市场估值的核心折现率锚。",
    sourceName: "FRED · St. Louis Fed",
    sourceCode: "DFII10",
    sourceUrl: "https://fred.stlouisfed.org/series/DFII10",
  };
  const usReal10y: MacroPulseMetric =
    "points" in dfii10Res
      ? (() => {
          const pts = dfii10Res.points;
          const last = pts[pts.length - 1];
          const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
          return {
            ...usReal10yBase,
            value: roundTo(last.value, 2),
            displayValue: `${last.value.toFixed(2)}%`,
            deltaDisplay: prev
              ? formatBpsDelta(last.value - prev.value, "较前值 ")
              : null,
            asOfDate: last.date,
            freshness: "live",
          };
        })()
      : degradeMetric(usReal10yBase, staleMap.get("us_real_10y"), dfii10Res.error);

  const usNom10yBase = {
    id: "us_nom_10y",
    groupId: "rates_inflation" as const,
    name: "美国 10Y 名义国债收益率",
    shortLabel: "美债 10Y 名义利率",
    unit: "%",
    frequency: "日频" as const,
    methodology:
      "FRED DGS10：美国 10 年期固定期限国债名义收益率 = 实际利率 + 盈亏平衡通胀预期。",
    macroRole: "全球无风险资产基准收益率与房贷/企业债定价中枢。",
    sourceName: "FRED · St. Louis Fed",
    sourceCode: "DGS10",
    sourceUrl: "https://fred.stlouisfed.org/series/DGS10",
  };
  const usNom10y: MacroPulseMetric =
    "points" in dgs10Res
      ? (() => {
          const pts = dgs10Res.points;
          const last = pts[pts.length - 1];
          const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
          return {
            ...usNom10yBase,
            value: roundTo(last.value, 2),
            displayValue: `${last.value.toFixed(2)}%`,
            deltaDisplay: prev
              ? formatBpsDelta(last.value - prev.value, "较前值 ")
              : null,
            asOfDate: last.date,
            freshness: "live",
          };
        })()
      : degradeMetric(usNom10yBase, staleMap.get("us_nom_10y"), dgs10Res.error);

  const usCurveBase = {
    id: "us_curve_10y2y",
    groupId: "rates_inflation" as const,
    name: "美债 10Y−2Y 期限利差",
    shortLabel: "美债 10Y-2Y 利差",
    unit: "百分点 (% pts)",
    frequency: "日频" as const,
    methodology:
      "FRED T10Y2Y：10 年期与 2 年期美债收益率之差；负值代表曲线倒挂，转正陡峭化需区分牛陡（降息）还是熊陡（通胀/供给）。",
    macroRole: "观察货币政策紧缩程度与银行借短贷长息差环境。",
    sourceName: "FRED · St. Louis Fed",
    sourceCode: "T10Y2Y",
    sourceUrl: "https://fred.stlouisfed.org/series/T10Y2Y",
  };
  const usCurve: MacroPulseMetric =
    "points" in t10y2yRes
      ? (() => {
          const pts = t10y2yRes.points;
          const last = pts[pts.length - 1];
          const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
          return {
            ...usCurveBase,
            value: roundTo(last.value, 2),
            displayValue: `${last.value >= 0 ? "+" : ""}${last.value.toFixed(2)}%`,
            deltaDisplay: prev
              ? formatBpsDelta(last.value - prev.value, "较前值 ")
              : null,
            asOfDate: last.date,
            freshness: "live",
          };
        })()
      : degradeMetric(
          usCurveBase,
          staleMap.get("us_curve_10y2y"),
          t10y2yRes.error
        );

  // CPI YoY: strict YYYY-MM calendar map lookup (never array index len - 13!)
  const usCpiBase = {
    id: "us_cpi_yoy",
    groupId: "rates_inflation" as const,
    name: "美国 CPI 同比 (由 CPIAUCNS 按月精确对齐计算)",
    shortLabel: "美国 CPI 同比",
    unit: "% YoY",
    frequency: "月频" as const,
    methodology:
      "基于 FRED CPIAUCNS（城市消费者物价指数，未季调）按精确 YYYY-MM 匹配去年同月 (year-1)-MM 计算同比：(当月 / 去年同月 − 1) × 100%；若去年同月缺值则诚实降级，绝不按数组行数错位替代。",
    macroRole: "决定美联储货币政策约束边界与家庭现金购买力侵蚀速度。",
    sourceName: "FRED · BLS (CPIAUCNS)",
    sourceCode: "CPIAUCNS",
    sourceUrl: "https://fred.stlouisfed.org/series/CPIAUCNS",
  };
  const usCpi: MacroPulseMetric =
    "points" in cpiRes
      ? (() => {
          const byMonth = new Map<string, RawSeriesPoint>();
          let latestParsed: { year: number; month: number; key: string; point: RawSeriesPoint } | null = null;
          for (const pt of cpiRes.points) {
            const parsed = parseYearMonth(pt.date);
            if (!parsed) continue;
            byMonth.set(parsed.key, pt);
            if (!latestParsed || parsed.key > latestParsed.key) {
              latestParsed = { ...parsed, point: pt };
            }
          }
          if (!latestParsed) {
            return degradeMetric(
              usCpiBase,
              staleMap.get("us_cpi_yoy"),
              "CPIAUCNS 缺少合法的 YYYY-MM 月度观测记录"
            );
          }
          const yearAgoKey = formatYearMonthKey(
            latestParsed.year - 1,
            latestParsed.month
          );
          const yearAgo = byMonth.get(yearAgoKey);
          if (!yearAgo || yearAgo.value <= 0) {
            return degradeMetric(
              usCpiBase,
              staleMap.get("us_cpi_yoy"),
              `CPIAUCNS 缺失去年同月 (${yearAgoKey}) 观测值，拒绝跨行错位计算`
            );
          }

          const yoy =
            ((latestParsed.point.value - yearAgo.value) / yearAgo.value) * 100;

          // Compute previous calendar month YoY strictly via YYYY-MM map
          const prevMonthYear =
            latestParsed.month === 1 ? latestParsed.year - 1 : latestParsed.year;
          const prevMonthNum =
            latestParsed.month === 1 ? 12 : latestParsed.month - 1;
          const prevKey = formatYearMonthKey(prevMonthYear, prevMonthNum);
          const prevYearAgoKey = formatYearMonthKey(
            prevMonthYear - 1,
            prevMonthNum
          );
          const prevPt = byMonth.get(prevKey);
          const prevYearAgoPt = byMonth.get(prevYearAgoKey);
          let prevYoy: number | null = null;
          if (prevPt && prevYearAgoPt && prevYearAgoPt.value > 0) {
            prevYoy =
              ((prevPt.value - prevYearAgoPt.value) / prevYearAgoPt.value) * 100;
          }

          return {
            ...usCpiBase,
            value: roundTo(yoy, 2),
            displayValue: `${yoy.toFixed(2)}%`,
            deltaDisplay:
              prevYoy !== null
                ? `较上月 ${yoy - prevYoy >= 0 ? "+" : ""}${(yoy - prevYoy).toFixed(2)} pct`
                : null,
            asOfDate: latestParsed.key,
            freshness: "live",
          };
        })()
      : degradeMetric(usCpiBase, staleMap.get("us_cpi_yoy"), cpiRes.error);

  // 2. Central Bank & Credit
  const walclBase = {
    id: "fed_walcl",
    groupId: "central_bank_credit" as const,
    name: "美联储总资产 (WALCL)",
    shortLabel: "美联储总资产",
    unit: "万亿美元 (FRED 原单位 Millions)",
    frequency: "周频" as const,
    methodology:
      "FRED WALCL（每周三水平，FRED 官方原单位为 Millions of Dollars，确定性 ÷1,000,000 换算为万亿美元展示）。",
    macroRole: "衡量美元基础货币供给总盘子及缩表 (QT) / 扩表 (QE) 进度。",
    sourceName: "FRED · Federal Reserve H.4.1",
    sourceCode: "WALCL",
    sourceUrl: "https://fred.stlouisfed.org/series/WALCL",
  };
  const fedWalcl: MacroPulseMetric =
    "points" in walclRes
      ? (() => {
          const pts = walclRes.points;
          const last = pts[pts.length - 1];
          const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
          const trn = last.value / 1_000_000;
          const diffBn = prev ? (last.value - prev.value) / 1_000 : null;
          return {
            ...walclBase,
            value: roundTo(trn, 3),
            displayValue: `$${trn.toFixed(2)}T`,
            deltaDisplay:
              diffBn !== null
                ? `周环比 ${diffBn >= 0 ? "+" : ""}$${diffBn.toFixed(1)}B`
                : null,
            asOfDate: last.date,
            freshness: "live",
          };
        })()
      : degradeMetric(walclBase, staleMap.get("fed_walcl"), walclRes.error);

  // TGA (WTREGEN): FRED official unit is ALWAYS Millions of Dollars -> deterministically divide by 1000
  const tgaBase = {
    id: "us_tga",
    groupId: "central_bank_credit" as const,
    name: "美国财政部 TGA 账户余额",
    shortLabel: "美国财政 TGA",
    unit: "十亿美元 (FRED 原单位 Millions)",
    frequency: "周频" as const,
    methodology:
      "FRED WTREGEN（周平均余额，FRED 官方原单位恒为 Millions of Dollars / 百万美元，确定性 ÷1,000 转为十亿美元展示）。TGA 上升代表财政部吸回现金，下降代表财政向市场投放资金。",
    macroRole: "美国财政发债与支出节奏影响银行准备金的关键阀门。",
    sourceName: "FRED · Federal Reserve H.4.1",
    sourceCode: "WTREGEN",
    sourceUrl: "https://fred.stlouisfed.org/series/WTREGEN",
  };
  const usTga: MacroPulseMetric =
    "points" in wtregenRes
      ? (() => {
          const pts = wtregenRes.points;
          const last = pts[pts.length - 1];
          const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
          const bn = last.value / 1000;
          const prevBn = prev !== null ? prev.value / 1000 : null;
          const diffBn = prevBn !== null ? bn - prevBn : null;
          const formattedBn = bn >= 100 ? bn.toFixed(1) : bn.toFixed(2);
          return {
            ...tgaBase,
            value: roundTo(bn, 2),
            displayValue: `$${formattedBn}B`,
            deltaDisplay:
              diffBn !== null
                ? `周环比 ${diffBn >= 0 ? "+" : ""}$${diffBn.toFixed(2)}B`
                : null,
            asOfDate: last.date,
            freshness: "live",
          };
        })()
      : degradeMetric(tgaBase, staleMap.get("us_tga"), wtregenRes.error);

  const hyOasBase = {
    id: "us_hy_oas",
    groupId: "central_bank_credit" as const,
    name: "美国高收益信用利差 (HY OAS)",
    shortLabel: "高收益信用利差",
    unit: "% (bps)",
    frequency: "日频" as const,
    methodology:
      "FRED BAMLH0A0HYM2：ICE BofA 美国高收益企业债期权调整利差（相对同期限国债的违约与流动性风险溢价）。",
    macroRole:
      "企业信用压力的核心晴雨表：低于 350 bps 通常偏宽松，突破 500 bps 提示信用紧缩升级。",
    sourceName: "FRED · ICE BofA",
    sourceCode: "BAMLH0A0HYM2",
    sourceUrl: "https://fred.stlouisfed.org/series/BAMLH0A0HYM2",
  };
  const usHyOas: MacroPulseMetric =
    "points" in hyOasRes
      ? (() => {
          const pts = hyOasRes.points;
          const last = pts[pts.length - 1];
          const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
          const bps = Math.round(last.value * 100);
          return {
            ...hyOasBase,
            value: roundTo(last.value, 2),
            displayValue: `${last.value.toFixed(2)}% (${bps} bps)`,
            deltaDisplay: prev
              ? formatBpsDelta(last.value - prev.value, "较前值 ")
              : null,
            asOfDate: last.date,
            freshness: "live",
          };
        })()
      : degradeMetric(hyOasBase, staleMap.get("us_hy_oas"), hyOasRes.error);

  const cnAnchor = buildPbocAnchorMetric();

  // 3. FX & Cross-border
  const dxyBase = {
    id: "dxy",
    groupId: "fx_cross_border" as const,
    name: "美元指数 (DXY)",
    shortLabel: "美元指数 DXY",
    unit: "指数点",
    frequency: "日频" as const,
    methodology:
      "Yahoo Finance DX-Y.NYB：美元兑一篮子六种主要发达经济体货币（欧元权重 57.6%）的加权汇率指数。",
    macroRole: "衡量美元全球强弱与非美市场资金外流压力。",
    sourceName: "Yahoo Finance",
    sourceCode: "DX-Y.NYB",
    sourceUrl: "https://finance.yahoo.com/quote/DX-Y.NYB/",
  };
  const dxy: MacroPulseMetric =
    "latest" in dxyRes
      ? {
          ...dxyBase,
          value: roundTo(dxyRes.latest.value, 2),
          displayValue: dxyRes.latest.value.toFixed(2),
          deltaDisplay: formatPctChange(
            dxyRes.latest.value,
            dxyRes.previous?.value ?? null,
            "日环比 "
          ),
          asOfDate: dxyRes.latest.date,
          freshness: "live",
        }
      : degradeMetric(dxyBase, staleMap.get("dxy"), dxyRes.error);

  const usdcnyBase = {
    id: "usdcny",
    groupId: "fx_cross_border" as const,
    name: "美元兑人民币 (USD/CNY)",
    shortLabel: "美元/人民币",
    unit: "CNY / 1 USD",
    frequency: "日频" as const,
    methodology:
      "Yahoo Finance CNY=X：1 美元折合人民币即期参考汇率。数值上升表示美元走强、人民币相对贬值。",
    macroRole:
      "人民币本位家庭配置美元资产时，决定“外币名义收益 → 人民币真实购买力”折算的关键变量。",
    sourceName: "Yahoo Finance",
    sourceCode: "CNY=X",
    sourceUrl: "https://finance.yahoo.com/quote/CNY=X/",
  };
  const usdcny: MacroPulseMetric =
    "latest" in cnyRes
      ? {
          ...usdcnyBase,
          value: roundTo(cnyRes.latest.value, 4),
          displayValue: cnyRes.latest.value.toFixed(4),
          deltaDisplay: formatPctChange(
            cnyRes.latest.value,
            cnyRes.previous?.value ?? null,
            "日环比 "
          ),
          asOfDate: cnyRes.latest.date,
          freshness: "live",
        }
      : degradeMetric(usdcnyBase, staleMap.get("usdcny"), cnyRes.error);

  // 4. Real Economy & Commodities
  const wtiBase = {
    id: "wti",
    groupId: "real_economy_commodities" as const,
    name: "WTI 原油期货 (CL=F)",
    shortLabel: "WTI 原油",
    unit: "美元/桶",
    frequency: "日频" as const,
    methodology: "Yahoo Finance CL=F：纽约商品交易所西德克萨斯轻质原油主力连续合约收盘价。",
    macroRole: "全球能源成本与整体通胀预期的重要前瞻变量。",
    sourceName: "Yahoo Finance",
    sourceCode: "CL=F",
    sourceUrl: "https://finance.yahoo.com/quote/CL=F/",
  };
  const wti: MacroPulseMetric =
    "latest" in wtiRes
      ? {
          ...wtiBase,
          value: roundTo(wtiRes.latest.value, 2),
          displayValue: `$${wtiRes.latest.value.toFixed(2)}`,
          deltaDisplay: formatPctChange(
            wtiRes.latest.value,
            wtiRes.previous?.value ?? null,
            "日环比 "
          ),
          asOfDate: wtiRes.latest.date,
          freshness: "live",
        }
      : degradeMetric(wtiBase, staleMap.get("wti"), wtiRes.error);

  const copperBase = {
    id: "copper",
    groupId: "real_economy_commodities" as const,
    name: "COMEX 铜期货 (HG=F)",
    shortLabel: "COMEX 铜",
    unit: "美元/磅",
    frequency: "日频" as const,
    methodology: "Yahoo Finance HG=F：COMEX 高品位铜期货连续合约（报价单位为美元/磅）。",
    macroRole: "“铜博士”：同时映射全球制造业周期、电网投资与数据中心资本开支。",
    sourceName: "Yahoo Finance",
    sourceCode: "HG=F",
    sourceUrl: "https://finance.yahoo.com/quote/HG=F/",
  };
  const copper: MacroPulseMetric =
    "latest" in hgRes
      ? {
          ...copperBase,
          value: roundTo(hgRes.latest.value, 3),
          displayValue: `$${hgRes.latest.value.toFixed(3)}`,
          deltaDisplay: formatPctChange(
            hgRes.latest.value,
            hgRes.previous?.value ?? null,
            "日环比 "
          ),
          asOfDate: hgRes.latest.date,
          freshness: "live",
        }
      : degradeMetric(copperBase, staleMap.get("copper"), hgRes.error);

  const goldBase = {
    id: "gold",
    groupId: "real_economy_commodities" as const,
    name: "COMEX 黄金期货 (GC=F)",
    shortLabel: "COMEX 黄金",
    unit: "美元/盎司",
    frequency: "日频" as const,
    methodology: "Yahoo Finance GC=F：COMEX 黄金期货连续合约收盘价。",
    macroRole: "同时定价实际利率机会成本、主权信用对冲与央行购金需求。",
    sourceName: "Yahoo Finance",
    sourceCode: "GC=F",
    sourceUrl: "https://finance.yahoo.com/quote/GC=F/",
  };
  const gold: MacroPulseMetric =
    "latest" in gcRes
      ? {
          ...goldBase,
          value: roundTo(gcRes.latest.value, 1),
          displayValue: `$${gcRes.latest.value.toFixed(1)}`,
          deltaDisplay: formatPctChange(
            gcRes.latest.value,
            gcRes.previous?.value ?? null,
            "日环比 "
          ),
          asOfDate: gcRes.latest.date,
          freshness: "live",
        }
      : degradeMetric(goldBase, staleMap.get("gold"), gcRes.error);

  // Derived Copper / Gold ratio: strict same-trading-day check for live & DoD delta
  const copperGoldBase = {
    id: "copper_gold_ratio",
    groupId: "real_economy_commodities" as const,
    name: "铜金比 (派生口径)",
    shortLabel: "铜金比 (派生)",
    unit: "比值 (铜×1000÷金)",
    frequency: "日频" as const,
    methodology:
      "明确派生计算口径：COMEX 铜 (HG=F, 美元/磅) × 1000 ÷ COMEX 黄金 (GC=F, 美元/盎司)，非独立交易所合约；仅在铜/金两腿同交易日时标为实时并计算日环比，跨日自动降级并隐藏日环比。",
    macroRole:
      "铜代表顺周期工业需求、金代表避险与信用对冲；比值上行通常呼应名义增长改善，下行常提示避险升温。",
    sourceName: "派生自 Yahoo Finance (HG=F / GC=F)",
    sourceCode: "DERIVED:HG*1000/GC",
    sourceUrl: "https://finance.yahoo.com/quote/HG=F/",
  };

  let copperGoldRatio: MacroPulseMetric;
  if (copper.value !== null && gold.value !== null && gold.value > 0) {
    const ratio = (copper.value * 1000) / gold.value;
    const sameTradingDay = copper.asOfDate === gold.asOfDate;
    const bothLive = copper.freshness === "live" && gold.freshness === "live";

    let prevRatio: number | null = null;
    if (
      sameTradingDay &&
      "latest" in hgRes &&
      "latest" in gcRes &&
      hgRes.previous &&
      gcRes.previous &&
      hgRes.previous.date === gcRes.previous.date &&
      gcRes.previous.value > 0
    ) {
      prevRatio = (hgRes.previous.value * 1000) / gcRes.previous.value;
    }

    if (sameTradingDay && bothLive) {
      copperGoldRatio = {
        ...copperGoldBase,
        value: roundTo(ratio, 3),
        displayValue: ratio.toFixed(3),
        deltaDisplay: formatPctChange(ratio, prevRatio, "日环比 "),
        asOfDate: copper.asOfDate,
        freshness: "live",
      };
    } else if (!sameTradingDay) {
      copperGoldRatio = {
        ...copperGoldBase,
        value: roundTo(ratio, 3),
        displayValue: ratio.toFixed(3),
        deltaDisplay: null,
        asOfDate: `铜 ${copper.asOfDate} / 金 ${gold.asOfDate}`,
        freshness: "fallback_reference",
        unverifiableReason: `COMEX 铜截至 ${copper.asOfDate} 与 COMEX 黄金截至 ${gold.asOfDate} 不属同一交易日；为避免跨日错配失真，已降级为参考快照并隐藏日环比。`,
      };
    } else {
      copperGoldRatio = {
        ...copperGoldBase,
        value: roundTo(ratio, 3),
        displayValue: ratio.toFixed(3),
        deltaDisplay: null,
        asOfDate: copper.asOfDate,
        freshness: "cached",
        unverifiableReason:
          "至少一条基础腿（铜或黄金）来自缓存快照，派生比值同步标注为缓存并隐藏日环比。",
      };
    }
  } else {
    copperGoldRatio = degradeMetric(
      copperGoldBase,
      staleMap.get("copper_gold_ratio"),
      "铜或黄金基础数据暂不可核验"
    );
  }

  const snapshot: MacroPulseSnapshot = {
    fetchedAt: new Date(nowMs).toISOString(),
    cacheTtlHours: 6,
    fromCache: false,
    editorialNote:
      "仅展示低频、可核验的原口径世界经济慢变量（保留各指标原生单位、频率与截至日期），绝不拼凑伪综合“宏观温度计”。",
    groups: [
      {
        id: "rates_inflation",
        title: "利率与通胀",
        subtitle: "无风险折现率与购买力侵蚀锚",
        metrics: [usReal10y, usNom10y, usCurve, usCpi],
      },
      {
        id: "central_bank_credit",
        title: "央行与信用",
        subtitle: "美元准备金阀门、企业信用利差与中国社融锚",
        metrics: [fedWalcl, usTga, usHyOas, cnAnchor],
      },
      {
        id: "fx_cross_border",
        title: "跨境与汇率",
        subtitle: "全球美元强弱与人民币折算汇率",
        metrics: [dxy, usdcny],
      },
      {
        id: "real_economy_commodities",
        title: "实体与大宗",
        subtitle: "能源成本、工业周期与主权避险定价",
        metrics: [wti, copper, gold, copperGoldRatio],
      },
    ],
  };

  // Persist cache when at least one live metric succeeded; otherwise enter short cooldown
  const hasAnyLive = snapshot.groups.some((g) =>
    g.metrics.some((m) => m.freshness === "live")
  );
  const cooldownMap = getCooldownMap();
  if (hasAnyLive) {
    cooldownMap.delete(cachePath);
    await writeCacheAtomic(cachePath, snapshot);
  } else {
    cooldownMap.set(cachePath, {
      untilMs: nowMs + FAILURE_COOLDOWN_MS,
      snapshot,
    });
  }

  return snapshot;
}

export async function getMacroPulseSnapshot(
  options: MacroPulseFetchOptions = {}
): Promise<MacroPulseSnapshot> {
  const cachePath = options.cachePath ?? DEFAULT_CACHE_PATH;
  const fetchImpl = options.fetchImpl ?? fetch;
  const nowMs = options.nowMs ?? Date.now();
  const forceRefresh = options.forceRefresh ?? false;

  const existingCache = await readCacheFile(cachePath);
  if (!forceRefresh && existingCache) {
    const ageMs = nowMs - new Date(existingCache.fetchedAt).getTime();
    if (Number.isFinite(ageMs) && ageMs >= 0 && ageMs < CACHE_TTL_MS) {
      return markSnapshotAsCached(existingCache);
    }
  }

  // Short failure cooldown backoff prevents repeated upstream storms when network is down
  const cooldownMap = getCooldownMap();
  const cooldown = cooldownMap.get(cachePath);
  if (!forceRefresh && cooldown && nowMs < cooldown.untilMs) {
    return cooldown.snapshot;
  }

  // Single-Flight deduplication: concurrent callers on cold cache share one upstream batch
  const inflightMap = getInflightMap();
  const existingInflight = inflightMap.get(cachePath);
  if (existingInflight) {
    return existingInflight;
  }

  const job = fetchFreshMacroPulseSnapshot(
    cachePath,
    fetchImpl,
    nowMs,
    existingCache
  ).finally(() => {
    inflightMap.delete(cachePath);
  });

  inflightMap.set(cachePath, job);
  return job;
}
