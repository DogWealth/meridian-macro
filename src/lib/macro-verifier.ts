import fs from "fs/promises";
import path from "path";

export type TrackRecordVerdict =
  | "pending"
  | "confirmed"
  | "falsified"
  | "premise_untriggered"
  | "insufficient_evidence";

export type PredictionWinner = "gemini" | "gpt" | "both" | "neither";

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
  referenceMonth?: string;
  releaseDate?: string;
  premiseObserved: string;
  outcomeObserved: string;
  numbers: VerificationEvidenceNumber[];
  verdictExplanation: string;
  revisionNote: string;
  unverifiableReason?: string;
  winner?: PredictionWinner;
  takeaway?: string;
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
const MAX_RELEASE_LAG_DAYS = 60; // BLS CPI releases in month+1 (~10-20d); allow up to 60d for shutdown delays, strictly reject cross-quarter/year mismatches
const MAX_TRADING_DAY_SHIFT = 4; // Weekend / US bond market holiday shift only

interface FredCacheEntry {
  fetchedAt: string;
  observations: FredObservation[];
}

type FredCacheFile = Partial<Record<"CPIAUCNS" | "DFII10", FredCacheEntry>>;

let cacheWriteChain: Promise<void> = Promise.resolve();
function enqueueCacheWrite<T>(fn: () => Promise<T>): Promise<T> {
  const next = cacheWriteChain.then(fn, fn);
  cacheWriteChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function isValidYearMonth(ym?: string): ym is string {
  if (!ym || !/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return false;
  const year = Number(ym.slice(0, 4));
  return year >= 1950 && year <= 2100;
}

export function isValidIsoDate(dateStr?: string): dateStr is string {
  if (!dateStr || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function daysBetweenIsoDates(startIso: string, endIso: string): number {
  const s = Date.parse(`${startIso}T00:00:00Z`);
  const e = Date.parse(`${endIso}T00:00:00Z`);
  return Math.round((e - s) / (24 * 60 * 60 * 1000));
}

function lastDayOfMonthIso(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0));
  return last.toISOString().slice(0, 10);
}

export interface WindowValidationResult {
  ok: boolean;
  reason?: string;
  lagDays?: number;
}

/**
 * Strictly validates that referenceMonth (YYYY-MM) and releaseDate (YYYY-MM-DD)
 * are both well-formed AND belong to the same BLS CPI release event window.
 * Prevents pairing an old CPI month with an unrelated later DFII10 trading day.
 */
export function validateCpiDfii10Window(
  referenceMonth?: string,
  releaseDate?: string
): WindowValidationResult {
  if (!referenceMonth || !releaseDate) {
    return {
      ok: false,
      reason:
        "缺少锁定的目标 CPI 月份（YYYY-MM）或对应发布日（YYYY-MM-DD），严禁把无关时段的最新 CPI 与最新 DFII10 跨期拼接。",
    };
  }
  if (!isValidYearMonth(referenceMonth)) {
    return {
      ok: false,
      reason: `目标 CPI 月份格式非法（"${referenceMonth}"），必须为合法 YYYY-MM。`,
    };
  }
  if (!isValidIsoDate(releaseDate)) {
    return {
      ok: false,
      reason: `指定发布日格式非法或日期不存在（"${releaseDate}"），必须为合法 YYYY-MM-DD。`,
    };
  }

  const monthEnd = lastDayOfMonthIso(referenceMonth);
  const lagDays = daysBetweenIsoDates(monthEnd, releaseDate);

  if (lagDays < 1) {
    return {
      ok: false,
      reason: `观测窗错配：发布日（${releaseDate}）早于或等于目标 CPI 月末（${monthEnd}），不可能对应 ${referenceMonth} CPI 的真实发布窗口。`,
      lagDays,
    };
  }
  if (lagDays > MAX_RELEASE_LAG_DAYS) {
    return {
      ok: false,
      reason: `观测窗错配：目标 CPI 月份（${referenceMonth}）与指定 DFII10 发布日（${releaseDate}）相隔 ${lagDays} 天（超过 ${MAX_RELEASE_LAG_DAYS} 天合理发布窗口），禁止跨期拼接判定。`,
      lagDays,
    };
  }

  return { ok: true, lagDays };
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
    if (!isValidIsoDate(date)) continue;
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
  await enqueueCacheWrite(async () => {
    await fs.mkdir(path.dirname(CACHE_FILE_PATH), { recursive: true });
    const tmpPath = `${CACHE_FILE_PATH}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(cache), "utf-8");
    await fs.rename(tmpPath, CACHE_FILE_PATH);
  });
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
        "User-Agent": "Mozilla/5.0 (compatible; DailyDeskMacroVerifier/1.1)",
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
    // Keep last 480 observations to cover historical lookups while staying lean on 2GB host
    const trimmed = parsed.slice(-480);
    const fetchedAt = new Date().toISOString();
    const latestCache = await readFredCache();
    const nextCache: FredCacheFile = {
      ...latestCache,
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
  referenceMonth: string
): UsCpiDecomposition | null {
  if (!isValidYearMonth(referenceMonth)) return null;

  const byMonth = new Map<string, number>();
  for (const obs of cpiSeries) {
    byMonth.set(obs.date.slice(0, 7), obs.value);
  }

  const prevMonth = shiftMonth(referenceMonth, -1);
  const yearAgoMonth = shiftMonth(referenceMonth, -12);
  const yearAgoPrev = shiftMonth(referenceMonth, -13);

  const indexCurrent = byMonth.get(referenceMonth);
  const indexPrevMonth = byMonth.get(prevMonth);
  const indexYearAgo = byMonth.get(yearAgoMonth);
  const indexYearAgoPrev = byMonth.get(yearAgoPrev);

  if (
    indexCurrent == null ||
    indexPrevMonth == null ||
    indexYearAgo == null ||
    indexYearAgoPrev == null
  ) {
    return null;
  }

  const yoyCurrentPct = ((indexCurrent / indexYearAgo) - 1) * 100;
  const yoyPrevPct = ((indexPrevMonth / indexYearAgoPrev) - 1) * 100;
  const yoyChangePp = yoyCurrentPct - yoyPrevPct;

  const momCurrentPct = ((indexCurrent / indexPrevMonth) - 1) * 100;
  const momYearAgoPct = ((indexYearAgo / indexYearAgoPrev) - 1) * 100;
  const baseEffectPp = -momYearAgoPct;
  const momentumEffectPp = momCurrentPct;
  const approxResidualPp = yoyChangePp - (momentumEffectPp + baseEffectPp);

  return {
    currentMonth: referenceMonth,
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
  };
}

export type Dfii10LookupResult =
  | { ok: true; move: Dfii10MoveResult }
  | { ok: false; kind: "pending" | "insufficient_evidence"; reason: string };

export function computeDfii10MoveAroundDate(
  dfii10Series: FredObservation[],
  releaseDate: string
): Dfii10LookupResult {
  if (!isValidIsoDate(releaseDate)) {
    return {
      ok: false,
      kind: "insufficient_evidence",
      reason: `无效的发布日 "${releaseDate}"，拒绝回落到最新交易日。`,
    };
  }
  if (dfii10Series.length < 2) {
    return {
      ok: false,
      kind: "insufficient_evidence",
      reason: "FRED DFII10 序列样本不足（少于 2 个交易日）。",
    };
  }

  const earliestDate = dfii10Series[0].date;
  const latestDate = dfii10Series[dfii10Series.length - 1].date;

  if (releaseDate > latestDate) {
    return {
      ok: false,
      kind: "pending",
      reason: `指定发布日（${releaseDate}）晚于 FRED 当前最新 DFII10 交易日（${latestDate}），尚未到达发布或入库时间，保持待验证。`,
    };
  }

  if (releaseDate < earliestDate) {
    return {
      ok: false,
      kind: "insufficient_evidence",
      reason: `指定发布日（${releaseDate}）早于当前缓存序列起点（${earliestDate}），缺少该窗口 DFII10 数据。`,
    };
  }

  const targetIdx = dfii10Series.findIndex((o) => o.date >= releaseDate);
  if (targetIdx < 1) {
    return {
      ok: false,
      kind: "insufficient_evidence",
      reason: `指定发布日（${releaseDate}）缺少前一有效交易日对照基准。`,
    };
  }

  const target = dfii10Series[targetIdx];
  const prev = dfii10Series[targetIdx - 1];
  const shiftDays = daysBetweenIsoDates(releaseDate, target.date);

  if (shiftDays > MAX_TRADING_DAY_SHIFT) {
    return {
      ok: false,
      kind: "insufficient_evidence",
      reason: `发布日（${releaseDate}）后最近交易日为 ${target.date}（间隔 ${shiftDays} 天），超出节假日偏移上限，拒绝错位匹配。`,
    };
  }

  const deltaBp = round2((target.value - prev.value) * 100);
  let direction: "down" | "up" | "flat" = "flat";
  if (deltaBp <= -1) direction = "down";
  else if (deltaBp >= 1) direction = "up";

  const windowNote =
    target.date === releaseDate
      ? `发布日 ${releaseDate} 相对前一有效交易日（${prev.date}）变动`
      : `指定发布日 ${releaseDate} 休市，顺延至次一交易日 ${target.date} 相对前一交易日（${prev.date}）变动`;

  return {
    ok: true,
    move: {
      targetDate: target.date,
      prevTradingDate: prev.date,
      valueOnTarget: round2(target.value),
      valueOnPrev: round2(prev.value),
      deltaBp,
      direction,
      windowNote,
    },
  };
}

export function evaluateUsCpiVsDfii10Deterministic(opts: {
  cpiSeries: FredObservation[];
  dfii10Series: FredObservation[];
  targetMonth?: string;
  eventDate?: string;
  expectedDirection?: "down" | "up";
  cacheMode: "live" | "cache" | "stale_cache";
  nowIsoDate?: string;
}): MacroVerifyOutput {
  const verifiedAt = new Date().toISOString();
  const todayIso = opts.nowIsoDate ?? verifiedAt.slice(0, 10);
  const expectedDir = opts.expectedDirection ?? "down";
  const latestDfiiDate =
    opts.dfii10Series[opts.dfii10Series.length - 1]?.date ?? "未知";

  // 1. Strict Event-Window Validation: NEVER pair unrelated CPI month with unrelated DFII10 date!
  const windowCheck = validateCpiDfii10Window(opts.targetMonth, opts.eventDate);
  if (!windowCheck.ok) {
    return {
      status: "insufficient_evidence",
      snapshot: {
        verifiedAt,
        source: "FRED（圣路易斯联储官方 CSV：CPIAUCNS & DFII10）",
        sourceUrls: [FRED_CPIAUCNS_URL, FRED_DFII10_URL],
        frequencyAndUnit: "CPIAUCNS 月度未季调指数；DFII10 日度百分比（%）",
        asOfDate: latestDfiiDate,
        cacheMode: opts.cacheMode,
        referenceMonth: opts.targetMonth,
        releaseDate: opts.eventDate,
        premiseObserved: "观测窗校验未通过，未执行跨期拼接",
        outcomeObserved: "已拦截不匹配的 CPI 月份与 DFII10 事件日",
        numbers: [],
        verdictExplanation:
          windowCheck.reason ||
          "目标 CPI 月份与 DFII10 发布日不构成合法同一发布事件窗口，严格拒绝判定为已证实。",
        revisionNote:
          "防错配硬闸门：必须同时提供合法的 referenceMonth（YYYY-MM）与对应 releaseDate（YYYY-MM-DD，位于目标月末后 1~60 天内）。",
        unverifiableReason: windowCheck.reason,
      },
    };
  }

  const referenceMonth = opts.targetMonth!;
  const releaseDate = opts.eventDate!;

  // 2. If releaseDate has not arrived yet, honestly return pending (never fall back to latest!)
  if (releaseDate > todayIso) {
    return {
      status: "pending",
      snapshot: {
        verifiedAt,
        source: "FRED（圣路易斯联储官方 CSV：CPIAUCNS & DFII10）",
        sourceUrls: [FRED_CPIAUCNS_URL, FRED_DFII10_URL],
        frequencyAndUnit: "CPIAUCNS 月度未季调指数；DFII10 日度百分比（%）",
        asOfDate: latestDfiiDate,
        cacheMode: opts.cacheMode,
        referenceMonth,
        releaseDate,
        premiseObserved: `目标 ${referenceMonth} CPI 预定发布日（${releaseDate}）尚未到达`,
        outcomeObserved: `等待 ${releaseDate} 当日 DFII10 官方数据入库`,
        numbers: [],
        verdictExplanation: `当前日期（${todayIso}）早于预定发布日（${releaseDate}），保持「待验证」，绝不提前拿最新利率替代。`,
        revisionNote: "到期后点击「刷新 FRED 官方核验」即可按同一事件窗自动出裁决。",
      },
    };
  }

  const cpi = computeUsCpiYoYDecomposition(opts.cpiSeries, referenceMonth);
  const dfiiLookup = computeDfii10MoveAroundDate(opts.dfii10Series, releaseDate);

  // 3. Check pending vs missing data
  if (dfiiLookup.ok === false && dfiiLookup.kind === "pending") {
    return {
      status: "pending",
      snapshot: {
        verifiedAt,
        source: "FRED（圣路易斯联储官方 CSV：CPIAUCNS & DFII10）",
        sourceUrls: [FRED_CPIAUCNS_URL, FRED_DFII10_URL],
        frequencyAndUnit: "CPIAUCNS 月度未季调指数；DFII10 日度百分比（%）",
        asOfDate: latestDfiiDate,
        cacheMode: opts.cacheMode,
        referenceMonth,
        releaseDate,
        premiseObserved: cpi
          ? `${cpi.currentMonth} CPI 同比 ${cpi.yoyCurrentPct.toFixed(2)}%`
          : `${referenceMonth} CPI 尚未入库或缺少基数`,
        outcomeObserved: dfiiLookup.reason,
        numbers: [],
        verdictExplanation: dfiiLookup.reason,
        revisionNote:
          "FRED DFII10 存在 1–2 个工作日入库滞后，未入库前保持「待验证」，不拿旧交易日充数。",
      },
    };
  }

  if (!cpi || dfiiLookup.ok === false) {
    const latestCpiMonth =
      opts.cpiSeries[opts.cpiSeries.length - 1]?.date.slice(0, 7) ?? "";
    const isCpiNotReleasedYet =
      !cpi && Boolean(latestCpiMonth) && referenceMonth > latestCpiMonth;
    const dfiiErrReason = dfiiLookup.ok === false ? dfiiLookup.reason : "";
    const reason = !cpi
      ? isCpiNotReleasedYet
        ? `FRED CPIAUCNS 当前最新月份为 ${latestCpiMonth}，目标月份 ${referenceMonth} 尚未入库，保持待验证。`
        : `目标月份 ${referenceMonth} 缺少完整 CPIAUCNS 同比基数（需 t / t-1 / t-12 / t-13 四个官方值，严禁插值补数）。`
      : dfiiErrReason;

    return {
      status: isCpiNotReleasedYet ? "pending" : "insufficient_evidence",
      snapshot: {
        verifiedAt,
        source: "FRED（圣路易斯联储官方 CSV：CPIAUCNS & DFII10）",
        sourceUrls: [FRED_CPIAUCNS_URL, FRED_DFII10_URL],
        frequencyAndUnit: "CPIAUCNS 月度未季调指数；DFII10 日度百分比（%）",
        asOfDate: latestDfiiDate,
        cacheMode: opts.cacheMode,
        referenceMonth,
        releaseDate,
        premiseObserved: cpi
          ? `${cpi.currentMonth} CPI 同比 ${cpi.yoyCurrentPct.toFixed(2)}%`
          : reason,
        outcomeObserved:
          dfiiLookup.ok === true
            ? `${dfiiLookup.move.targetDate} DFII10 ${dfiiLookup.move.valueOnTarget.toFixed(2)}%`
            : dfiiErrReason,
        numbers: [],
        verdictExplanation: reason,
        revisionNote:
          "严格锁定目标月份与对应发布日：官方缺值或尚未入库时绝不回退到无关月份或最新交易日。",
        unverifiableReason: isCpiNotReleasedYet ? undefined : reason,
      },
    };
  }

  const dfii = dfiiLookup.move;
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
    ? `前提触发：${cpi.currentMonth} 美国 CPI 同比由 ${cpi.yoyPrevPct.toFixed(2)}% 放缓至 ${cpi.yoyCurrentPct.toFixed(2)}%（${sign(cpi.yoyChangePp)} pp；基数贡献 ${sign(cpi.baseEffectPp)} pp，当月环比动能 ${sign(cpi.momentumEffectPp)} pp）。`
    : `前提未触发：${cpi.currentMonth} 美国 CPI 同比由 ${cpi.yoyPrevPct.toFixed(2)}% 变动至 ${cpi.yoyCurrentPct.toFixed(2)}%（${sign(cpi.yoyChangePp)} pp），并未出现同比放缓。`;

  const outcomeObserved = `锁定发布窗 DFII10（${dfii.targetDate}）收于 ${dfii.valueOnTarget.toFixed(2)}%，相对前一有效交易日（${dfii.prevTradingDate} 的 ${dfii.valueOnPrev.toFixed(2)}%）变动 ${sign(dfii.deltaBp)} bp（方向：${dfii.direction === "down" ? "下行" : dfii.direction === "up" ? "上行" : "走平"}；${dfii.windowNote}）。`;

  let status: TrackRecordVerdict;
  let verdictExplanation: string;

  if (!cpi.isSlowing) {
    status = "premise_untriggered";
    verdictExplanation = `待检验前提为“${referenceMonth} 美国 CPI 同比相对上月放缓”，但 FRED 同口径 CPIAUCNS 复算显示同比变动为 ${sign(cpi.yoyChangePp)} pp（未放缓）。按严守前提纪律，本次定性为「前提未触发」，不计入因果证伪。`;
  } else if (dfii.direction === expectedDir) {
    status = "confirmed";
    verdictExplanation = `在锁定事件窗（${referenceMonth} CPI → ${dfii.targetDate} 发布日）内，前提“CPI 同比放缓”已触发，且 DFII10 变动 ${sign(dfii.deltaBp)} bp 与原假设预期方向（${expectedDir === "down" ? "下行" : "上行"}）一致。仍需关注基数效应占比（${sign(cpi.baseEffectPp)} pp）评估持续性。`;
  } else {
    status = "falsified";
    verdictExplanation = `在锁定事件窗（${referenceMonth} CPI → ${dfii.targetDate} 发布日）内，前提“CPI 同比放缓”已触发（${cpi.yoyPrevPct.toFixed(2)}% → ${cpi.yoyCurrentPct.toFixed(2)}%），但 10Y 实际利率 DFII10 并未如朴素假设那样${expectedDir === "down" ? "下行" : "上行"}，而是变动 ${sign(dfii.deltaBp)} bp（${dfii.direction === "up" ? "反向走高" : "横向走平"}）。这正是教材 M2.1 强调的费雪恒等式反例边界。`;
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
      referenceMonth,
      releaseDate,
      premiseObserved,
      outcomeObserved,
      numbers,
      verdictExplanation,
      revisionNote: `锁窗核验：${cpi.currentMonth} CPI（对比 ${cpi.yearAgoMonth}，未季调 CPIAUCNS 原指数复算）↔ ${dfii.prevTradingDate} 至 ${dfii.targetDate} DFII10（发布窗间隔 ${windowCheck.lagDays} 天）。${opts.cacheMode === "stale_cache" ? " 注意：本次 FRED 实时请求超时，已降级使用本地缓存数据。" : ""}`,
    },
  };
}

export async function verifyUsCpiVsDfii10Live(opts?: {
  targetMonth?: string;
  eventDate?: string;
  expectedDirection?: "down" | "up";
  forceRefresh?: boolean;
}): Promise<MacroVerifyOutput> {
  // Validate event window BEFORE hitting network so mismatched/bad windows fail fast & deterministically
  const windowCheck = validateCpiDfii10Window(opts?.targetMonth, opts?.eventDate);
  if (!windowCheck.ok) {
    return evaluateUsCpiVsDfii10Deterministic({
      cpiSeries: [],
      dfii10Series: [],
      targetMonth: opts?.targetMonth,
      eventDate: opts?.eventDate,
      expectedDirection: opts?.expectedDirection ?? "down",
      cacheMode: "live",
    });
  }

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
        referenceMonth: opts?.targetMonth,
        releaseDate: opts?.eventDate,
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
  winner?: PredictionWinner;
  takeaway?: string;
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
      winner: input.winner,
      takeaway: input.takeaway?.trim() || undefined,
    },
  };
}
