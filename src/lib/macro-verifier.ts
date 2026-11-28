import fs from "fs/promises";
import path from "path";

export type TrackRecordVerdict =
  | "pending"
  | "confirmed"
  | "falsified"
  | "premise_untriggered"
  | "insufficient_evidence";

export interface FredObservation {
  date: string; // YYYY-MM-DD
  value: number;
}

export interface UsCpiDecomposition {
  currentMonth: string; // YYYY-MM
  prevMonth: string; // YYYY-MM
  yearAgoMonth: string; // YYYY-MM
  indexCurrent: number;
  indexPrevMonth: number;
  indexYearAgo: number;
  indexYearAgoPrev: number;
  yoyCurrentPct: number;
  yoyPrevPct: number;
  yoyChangePp: number;
  momCurrentPct: number;
  momYearAgoPct: number;
  baseEffectPp: number;
  momentumEffectPp: number;
  approxResidualPp: number;
  isSlowing: boolean;
  fallbackNote?: string;
}

export interface Dfii10MoveResult {
  targetDate: string;
  prevTradingDate: string;
  valueOnTarget: number;
  valueOnPrev: number;
  deltaBp: number;
  direction: "down" | "up" | "flat";
  windowNote: string;
}

export interface VerificationEvidenceNumber {
  label: string;
  value: string;
  note?: string;
}

export interface MacroVerificationSnapshot {
  verifiedAt: string;
  source: string;
  sourceUrls: string[];
  frequencyAndUnit: string;
  asOfDate: string;
  cacheMode: "live" | "cache" | "stale_cache" | "manual";
  premiseObserved: string;
  outcomeObserved: string;
  numbers: VerificationEvidenceNumber[];
  verdictExplanation: string;
  revisionNote: string;
  unverifiableReason?: string;
}

export interface MacroVerifyOutput {
  status: TrackRecordVerdict;
  snapshot: MacroVerificationSnapshot;
}

export const FRED_CPIAUCNS_URL =
  "https://fred.stlouisfed.org/graph/fredgraph.csv?id=CPIAUCNS";
export const FRED_DFII10_URL =
  "https://fred.stlouisfed.org/graph/fredgraph.csv?id=DFII10";

const CACHE_FILE_PATH = path.join(process.cwd(), ".data", "fred-cache.json");
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

interface FredCacheEntry {
  fetchedAt: string;
  observations: FredObservation[];
}

type FredCacheFile = Partial<Record<"CPIAUCNS" | "DFII10", FredCacheEntry>>;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function parseFredCsv(csvText: string): FredObservation[] {
  const lines = csvText.split(/\r?\n/);
  const out: FredObservation[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const commaIdx = line.indexOf(",");
    if (commaIdx === -1) continue;
    const date = line.slice(0, commaIdx).trim();
    const rawVal = line.slice(commaIdx + 1).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    if (!rawVal || rawVal === ".") continue;
    const num = Number(rawVal);
    if (!Number.isFinite(num)) continue;
    out.push({ date, value: num });
  }

  out.sort((a, b) => a.date.localeCompare(b.date));
  return out;
}

async function readFredCache(): Promise<FredCacheFile> {
  try {
    const raw = await fs.readFile(CACHE_FILE_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as FredCacheFile)
      : {};
  } catch {
    return {};
  }
}

async function writeFredCache(cache: FredCacheFile): Promise<void> {
  await fs.mkdir(path.dirname(CACHE_FILE_PATH), { recursive: true });
  const tmpPath = `${CACHE_FILE_PATH}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(cache), "utf-8");
  await fs.rename(tmpPath, CACHE_FILE_PATH);
}

async function fetchFredSeries(
  seriesId: "CPIAUCNS" | "DFII10",
  forceRefresh = false
): Promise<{
  observations: FredObservation[];
  cacheMode: "live" | "cache" | "stale_cache";
  fetchedAt: string;
}> {
  const cache = await readFredCache();
  const cached = cache[seriesId];
  const now = Date.now();

  if (
    !forceRefresh &&
    cached &&
    cached.observations.length > 0 &&
    now - new Date(cached.fetchedAt).getTime() < CACHE_TTL_MS
  ) {
    return {
      observations: cached.observations,
      cacheMode: "cache",
      fetchedAt: cached.fetchedAt,
    };
  }

  const url = seriesId === "CPIAUCNS" ? FRED_CPIAUCNS_URL : FRED_DFII10_URL;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; DailyDeskMacroVerifier/1.0)",
        Accept: "text/csv,text/plain;q=0.9,*/*;q=0.8",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`FRED ${seriesId} HTTP ${res.status}`);
    }
    const text = await res.text();
    const parsed = parseFredCsv(text);
    if (parsed.length < 15) {
      throw new Error(`FRED ${seriesId} returned insufficient rows`);
    }
    // Keep last 420 observations (~35 years monthly or ~1.6 years daily) to stay lean on 2GB host
    const trimmed = parsed.slice(-420);
    const fetchedAt = new Date().toISOString();
    const nextCache: FredCacheFile = {
      ...cache,
      [seriesId]: { fetchedAt, observations: trimmed },
    };
    await writeFredCache(nextCache).catch(() => {});
    return {
      observations: trimmed,
      cacheMode: "live",
      fetchedAt,
    };
  } catch (err) {
    if (cached && cached.observations.length > 0) {
      return {
        observations: cached.observations,
        cacheMode: "stale_cache",
        fetchedAt: cached.fetchedAt,
      };
    }
    throw err;
  }
}

function shiftMonth(ym: string, deltaMonths: number): string {
  const [yStr, mStr] = ym.split("-");
  const total = Number(yStr) * 12 + (Number(mStr) - 1) + deltaMonths;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return `${y}-${String(m).padStart(2, "0")}`;
}

export function computeUsCpiYoYDecomposition(
  cpiSeries: FredObservation[],
  targetMonth?: string
): UsCpiDecomposition | null {
  const byMonth = new Map<string, number>();
  for (const obs of cpiSeries) {
    byMonth.set(obs.date.slice(0, 7), obs.value);
  }

  const months = Array.from(byMonth.keys()).sort();
  if (months.length < 14) return null;

  const hasCompleteAnchors = (ym: string) =>
    byMonth.has(ym) &&
    byMonth.has(shiftMonth(ym, -1)) &&
    byMonth.has(shiftMonth(ym, -12)) &&
    byMonth.has(shiftMonth(ym, -13));

  let chosen: string | null = null;
  let fallbackNote: string | undefined;

  if (targetMonth) {
    if (!hasCompleteAnchors(targetMonth)) return null;
    chosen = targetMonth;
  } else {
    const latestMonth = months[months.length - 1];
    for (let i = months.length - 1; i >= 0; i--) {
      if (hasCompleteAnchors(months[i])) {
        chosen = months[i];
        break;
      }
    }
    if (!chosen) return null;
    if (chosen !== latestMonth) {
      fallbackNote = `最新月 ${latestMonth} 因去年同月（${shiftMonth(latestMonth, -12)}）FRED 官方序列缺值，自动回退至最近完整同比口径月份 ${chosen}（严禁插值补数）。`;
    }
  }

  const prevMonth = shiftMonth(chosen, -1);
  const yearAgoMonth = shiftMonth(chosen, -12);
  const yearAgoPrev = shiftMonth(chosen, -13);

  const indexCurrent = byMonth.get(chosen)!;
  const indexPrevMonth = byMonth.get(prevMonth)!;
  const indexYearAgo = byMonth.get(yearAgoMonth)!;
  const indexYearAgoPrev = byMonth.get(yearAgoPrev)!;

  const yoyCurrentPct = ((indexCurrent / indexYearAgo) - 1) * 100;
  const yoyPrevPct = ((indexPrevMonth / indexYearAgoPrev) - 1) * 100;
  const yoyChangePp = yoyCurrentPct - yoyPrevPct;

  const momCurrentPct = ((indexCurrent / indexPrevMonth) - 1) * 100;
  const momYearAgoPct = ((indexYearAgo / indexYearAgoPrev) - 1) * 100;
  const baseEffectPp = -momYearAgoPct;
  const momentumEffectPp = momCurrentPct;
  const approxResidualPp = yoyChangePp - (momentumEffectPp + baseEffectPp);

  return {
    currentMonth: chosen,
    prevMonth,
    yearAgoMonth,
    indexCurrent: round3(indexCurrent),
    indexPrevMonth: round3(indexPrevMonth),
    indexYearAgo: round3(indexYearAgo),
    indexYearAgoPrev: round3(indexYearAgoPrev),
    yoyCurrentPct: round2(yoyCurrentPct),
    yoyPrevPct: round2(yoyPrevPct),
    yoyChangePp: round2(yoyChangePp),
    momCurrentPct: round2(momCurrentPct),
    momYearAgoPct: round2(momYearAgoPct),
    baseEffectPp: round2(baseEffectPp),
    momentumEffectPp: round2(momentumEffectPp),
    approxResidualPp: round2(approxResidualPp),
    isSlowing: yoyChangePp < -0.02,
    fallbackNote,
  };
}

export function computeDfii10MoveAroundDate(
  dfii10Series: FredObservation[],
  eventDate?: string
): Dfii10MoveResult | null {
  if (dfii10Series.length < 2) return null;

  let targetIdx = dfii10Series.length - 1;
  let windowNote = "采用 FRED 最新有效交易日相对前一有效交易日变化";

  if (eventDate && /^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    // Find exact release date or first valid trading day on/after eventDate (or latest before if future)
    const exactOrAfter = dfii10Series.findIndex((o) => o.date >= eventDate);
    if (exactOrAfter >= 1) {
      targetIdx = exactOrAfter;
      windowNote =
        dfii10Series[targetIdx].date === eventDate
          ? `发布日 ${eventDate} 相对前一有效交易日变化`
          : `指定日 ${eventDate} 非交易日，取最近后续交易日 ${dfii10Series[targetIdx].date} 相对前一交易日`;
    } else if (exactOrAfter === -1) {
      return null; // Requested release date has not occurred in FRED yet
    } else {
      return null;
    }
  }

  const target = dfii10Series[targetIdx];
  const prev = dfii10Series[targetIdx - 1];
  const deltaBp = round2((target.value - prev.value) * 100);

  let direction: "down" | "up" | "flat" = "flat";
  if (deltaBp <= -1) direction = "down";
  else if (deltaBp >= 1) direction = "up";

  return {
    targetDate: target.date,
    prevTradingDate: prev.date,
    valueOnTarget: round2(target.value),
    valueOnPrev: round2(prev.value),
    deltaBp,
    direction,
    windowNote,
  };
}

export function evaluateUsCpiVsDfii10Deterministic(opts: {
  cpiSeries: FredObservation[];
  dfii10Series: FredObservation[];
  targetMonth?: string;
  eventDate?: string;
  expectedDirection?: "down" | "up";
  cacheMode: "live" | "cache" | "stale_cache";
}): MacroVerifyOutput {
  const verifiedAt = new Date().toISOString();
  const expectedDir = opts.expectedDirection ?? "down";

  const cpi = computeUsCpiYoYDecomposition(opts.cpiSeries, opts.targetMonth);
  const dfii = computeDfii10MoveAroundDate(opts.dfii10Series, opts.eventDate);

  if (!cpi || !dfii) {
    return {
      status: "insufficient_evidence",
      snapshot: {
        verifiedAt,
        source: "FRED（圣路易斯联储官方 CSV：CPIAUCNS & DFII10）",
        sourceUrls: [FRED_CPIAUCNS_URL, FRED_DFII10_URL],
        frequencyAndUnit: "CPIAUCNS 月度未季调指数；DFII10 日度百分比（%）",
        asOfDate:
          opts.dfii10Series[opts.dfii10Series.length - 1]?.date ?? "未知",
        cacheMode: opts.cacheMode,
        premiseObserved: cpi
          ? `${cpi.currentMonth} CPI 同比 ${cpi.yoyCurrentPct}%`
          : "目标月份 CPI 样本不足",
        outcomeObserved: dfii
          ? `${dfii.targetDate} DFII10 ${dfii.valueOnTarget}%`
          : "目标事件日 DFII10 尚未发布或样本不足",
        numbers: [],
        verdictExplanation:
          "目标核验窗口的官方序列尚不完整，严格标记为「证据不足」，不做推测。",
        revisionNote:
          "CPIAUCNS 为未季调 CPI-U 原始指数（一般较少修订，同比按原指数重算）；DFII10 为日度常期限 TIPS 收益率（周末及美债休市日无值，自动跳过）。",
        unverifiableReason: !cpi
          ? "指定月份 CPIAUCNS 尚未入库或缺少 13 个月历史基数"
          : "指定发布日 DFII10 交易日数据尚未发布",
      },
    };
  }

  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  const numbers: VerificationEvidenceNumber[] = [
    {
      label: `美国 CPI 同比（${cpi.currentMonth}）`,
      value: `${cpi.yoyCurrentPct.toFixed(2)}%`,
      note: `前月（${cpi.prevMonth}）为 ${cpi.yoyPrevPct.toFixed(2)}%，同比变动 ${sign(cpi.yoyChangePp)} 个百分点`,
    },
    {
      label: "基数效应 vs 当月环比动能",
      value: `基数 ${sign(cpi.baseEffectPp)} pp / 环比 ${sign(cpi.momentumEffectPp)} pp`,
      note: `去年同月（${cpi.yearAgoMonth}）环比 ${sign(cpi.momYearAgoPct)}%，退出窗口形成基数拉动；近似残差 ${sign(cpi.approxResidualPp)} pp`,
    },
    {
      label: `10Y 实际利率 DFII10（${dfii.targetDate}）`,
      value: `${dfii.valueOnTarget.toFixed(2)}%`,
      note: `前一有效交易日（${dfii.prevTradingDate}）为 ${dfii.valueOnPrev.toFixed(2)}%，变动 ${sign(dfii.deltaBp)} bp`,
    },
  ];

  const premiseObserved = cpi.isSlowing
    ? `前提触发：美国 CPI 同比由 ${cpi.yoyPrevPct.toFixed(2)}% 放缓至 ${cpi.yoyCurrentPct.toFixed(2)}%（${sign(cpi.yoyChangePp)} pp；其中基数贡献 ${sign(cpi.baseEffectPp)} pp，当月环比动能 ${sign(cpi.momentumEffectPp)} pp）。`
    : `前提未触发：美国 CPI 同比由 ${cpi.yoyPrevPct.toFixed(2)}% 变动至 ${cpi.yoyCurrentPct.toFixed(2)}%（${sign(cpi.yoyChangePp)} pp），并未出现同比放缓。`;

  const outcomeObserved = `DFII10 在 ${dfii.targetDate} 收于 ${dfii.valueOnTarget.toFixed(2)}%，相对前一有效交易日（${dfii.prevTradingDate} 的 ${dfii.valueOnPrev.toFixed(2)}%）变动 ${sign(dfii.deltaBp)} bp（方向：${dfii.direction === "down" ? "下行" : dfii.direction === "up" ? "上行" : "走平"}；${dfii.windowNote}）。`;

  let status: TrackRecordVerdict;
  let verdictExplanation: string;

  if (!cpi.isSlowing) {
    status = "premise_untriggered";
    verdictExplanation = `待检验前提为“美国 CPI 同比相对上月放缓”，但 FRED 最新同口径 CPIAUCNS 复算显示 ${cpi.currentMonth} 同比变动为 ${sign(cpi.yoyChangePp)} pp（未放缓）。按严守前提纪律，本次定性为「前提未触发」，不计入因果证伪。`;
  } else if (dfii.direction === expectedDir) {
    status = "confirmed";
    verdictExplanation = `前提“CPI 同比放缓”已触发，且观测窗口内 DFII10 变动 ${sign(dfii.deltaBp)} bp 与原假设预期方向（${expectedDir === "down" ? "下行" : "上行"}）一致。仍需结合基数效应占比（${sign(cpi.baseEffectPp)} pp）评估后续持续性。`;
  } else {
    status = "falsified";
    verdictExplanation = `前提“CPI 同比放缓”已触发（${cpi.yoyPrevPct.toFixed(2)}% → ${cpi.yoyCurrentPct.toFixed(2)}%），但观测窗口内 10Y 实际利率 DFII10 并未如朴素假设那样${expectedDir === "down" ? "下行" : "上行"}，而是变动 ${sign(dfii.deltaBp)} bp（${dfii.direction === "up" ? "反向走高" : "横向走平"}）。这正是教材 M2.1 强调的费雪恒等式反例：当名义利率降幅慢于通胀补偿或受基数/预期差/发债供给制约时，实际利率并不必然下行。`;
  }

  return {
    status,
    snapshot: {
      verifiedAt,
      source: "FRED（圣路易斯联储免费官方 CSV：CPIAUCNS & DFII10）",
      sourceUrls: [FRED_CPIAUCNS_URL, FRED_DFII10_URL],
      frequencyAndUnit:
        "CPIAUCNS：月度未季调指数（1982-84=100）；DFII10：日度百分比（%）",
      asOfDate: dfii.targetDate,
      cacheMode: opts.cacheMode,
      premiseObserved,
      outcomeObserved,
      numbers,
      verdictExplanation,
      revisionNote: `口径说明：CPI 同比由未季调 CPIAUCNS 原始指数程序复算（${cpi.currentMonth} 对比 ${cpi.yearAgoMonth}），避免季调因子年度重估引入历史漂移；DFII10 跳过美债休市日并记录精确交易日期（${dfii.prevTradingDate} → ${dfii.targetDate}）。${cpi.fallbackNote ? ` ${cpi.fallbackNote}` : ""}${opts.cacheMode === "stale_cache" ? " 注意：本次 FRED 实时请求超时，已降级使用本地缓存数据。" : ""}`,
    },
  };
}

export async function verifyUsCpiVsDfii10Live(opts?: {
  targetMonth?: string;
  eventDate?: string;
  expectedDirection?: "down" | "up";
  forceRefresh?: boolean;
}): Promise<MacroVerifyOutput> {
  try {
    const [cpiRes, dfiiRes] = await Promise.all([
      fetchFredSeries("CPIAUCNS", Boolean(opts?.forceRefresh)),
      fetchFredSeries("DFII10", Boolean(opts?.forceRefresh)),
    ]);

    const cacheMode: "live" | "cache" | "stale_cache" =
      cpiRes.cacheMode === "stale_cache" || dfiiRes.cacheMode === "stale_cache"
        ? "stale_cache"
        : cpiRes.cacheMode === "live" || dfiiRes.cacheMode === "live"
          ? "live"
          : "cache";

    return evaluateUsCpiVsDfii10Deterministic({
      cpiSeries: cpiRes.observations,
      dfii10Series: dfiiRes.observations,
      targetMonth: opts?.targetMonth,
      eventDate: opts?.eventDate,
      expectedDirection: opts?.expectedDirection ?? "down",
      cacheMode,
    });
  } catch (err) {
    const reason =
      err instanceof Error ? err.message : "FRED 官方数据源暂时无法连接";
    return {
      status: "insufficient_evidence",
      snapshot: {
        verifiedAt: new Date().toISOString(),
        source: "FRED（圣路易斯联储官方 CSV：CPIAUCNS & DFII10）",
        sourceUrls: [FRED_CPIAUCNS_URL, FRED_DFII10_URL],
        frequencyAndUnit: "CPIAUCNS 月度未季调指数；DFII10 日度百分比（%）",
        asOfDate: "拉取失败",
        cacheMode: "live",
        premiseObserved: "无法获取最新 CPIAUCNS 序列",
        outcomeObserved: "无法获取最新 DFII10 序列",
        numbers: [],
        verdictExplanation:
          "在线拉取 FRED 官方 CSV 超时或网络不可达，且本地无历史缓存。遵循零编造纪律，本次定性为「证据不足」，请稍后重试。",
        revisionNote: "未产生任何估算或插补数据。",
        unverifiableReason: reason,
      },
    };
  }
}

export interface ManualVerificationInput {
  status: TrackRecordVerdict;
  sourceName: string;
  sourceUrl?: string;
  frequencyAndUnit?: string;
  asOfDate: string;
  premiseObserved: string;
  outcomeObserved: string;
  observedMetricLabel?: string;
  observedMetricValue?: string;
  verdictExplanation: string;
  revisionNote?: string;
}

export function buildManualVerificationResult(
  input: ManualVerificationInput
): MacroVerifyOutput {
  const numbers: VerificationEvidenceNumber[] = [];
  if (input.observedMetricLabel && input.observedMetricValue) {
    numbers.push({
      label: input.observedMetricLabel,
      value: input.observedMetricValue,
      note: `官方发布/核对日期：${input.asOfDate}`,
    });
  }

  return {
    status: input.status,
    snapshot: {
      verifiedAt: new Date().toISOString(),
      source: input.sourceName.trim() || "人工核对官方发布源",
      sourceUrls: input.sourceUrl?.trim() ? [input.sourceUrl.trim()] : [],
      frequencyAndUnit:
        input.frequencyAndUnit?.trim() || "按官方公布统计口径与频率核对",
      asOfDate: input.asOfDate.trim() || new Date().toISOString().slice(0, 10),
      cacheMode: "manual",
      premiseObserved: input.premiseObserved.trim(),
      outcomeObserved: input.outcomeObserved.trim(),
      numbers,
      verdictExplanation: input.verdictExplanation.trim(),
      revisionNote:
        input.revisionNote?.trim() ||
        "人工按官方发布原件核对录入（例如国家统计局月度 CPI 公告 / 美联储议息声明）。",
      unverifiableReason:
        input.status === "insufficient_evidence"
          ? input.verdictExplanation.trim() || "官方口径或同窗数据尚未齐备"
          : undefined,
    },
  };
}
