#!/usr/bin/env node
/**
 * DailyDesk Evidence Packet + Live Market OHLCV Collector
 * Freezes news, official releases, rates, commodity and ETF closes, and four
 * equity indices with OHLCV and indicators for back-to-back Gemini + GPT analysis.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { XMLParser } from "fast-xml-parser";

const FEEDS = [
  {
    id: "bea-news",
    source: "美国经济分析局 (BEA)",
    region: "US",
    kind: "official_release",
    maxAgeHours: 168,
    limit: 5,
    url: "https://apps.bea.gov/rss/rss.xml",
  },
  {
    id: "fed-monetary",
    source: "美联储货币政策公告 (Fed)",
    region: "US",
    kind: "official_release",
    maxAgeHours: 168,
    limit: 4,
    url: "https://www.federalreserve.gov/feeds/press_monetary.xml",
  },
  {
    id: "bls-latest",
    source: "美国劳工统计局 (BLS)",
    region: "US",
    kind: "official_release",
    maxAgeHours: 168,
    limit: 3,
    url: "https://www.bls.gov/feed/bls_latest.rss",
  },
  {
    id: "ecb-press",
    source: "欧洲央行 (ECB)",
    region: "GLOBAL",
    kind: "official_release",
    maxAgeHours: 168,
    limit: 10,
    url: "https://www.ecb.europa.eu/rss/press.html",
  },
  {
    id: "cnbc-markets",
    source: "CNBC Markets",
    region: "US",
    kind: "media_report",
    maxAgeHours: 72,
    limit: 10,
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258",
  },
  {
    id: "cnbc-finance",
    source: "CNBC Finance",
    region: "US",
    kind: "media_report",
    maxAgeHours: 72,
    limit: 8,
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664",
  },
  {
    id: "ft-markets",
    source: "Financial Times Markets",
    region: "GLOBAL",
    kind: "media_report",
    maxAgeHours: 72,
    limit: 5,
    url: "https://www.ft.com/markets?format=rss",
  },
  {
    id: "chinanews-finance",
    source: "中新网财经",
    region: "CN",
    kind: "media_report",
    maxAgeHours: 72,
    limit: 6,
    url: "https://www.chinanews.com.cn/rss/finance.xml",
  },
  {
    id: "zh-macro",
    source: "中美宏观与股债精选（中文）",
    region: "CN",
    kind: "media_report",
    maxAgeHours: 48,
    limit: 6,
    url: "https://news.google.com/rss/search?q=%E7%BE%8E%E8%81%94%E5%82%A8+OR+%E5%A4%AE%E8%A1%8C+OR+A%E8%82%A1+OR+%E7%BE%8E%E8%82%A1+when:2d&hl=zh-CN&gl=CN&ceid=CN:zh-Hans",
  },
];

const LOW_SIGNAL_OFFICIAL_TITLE = /financial literacy|interview with|speech|remarks at|welcome address/i;
const OFFICIAL_SPEECH_OR_INTERVIEW_PATH = /\/(?:press\/(?:key|inter)|newsevents\/speech)\//i;
const CNBC_CAUSE_TITLE = /\b(?:exports?|imports?|shipments?|orders?|output|inflation|jobs?|employment|payrolls?|GDP|growth|tariffs?|export controls?|oil|natural gas|supply|inventories)\b/i;

const INDICES = [
  { symbol: "^GSPC", name: "标普 500", market: "美股" },
  { symbol: "^NDX", name: "纳斯达克 100", market: "美股" },
  { symbol: "000001.SS", name: "上证综指", market: "A股" },
  { symbol: "^HSI", name: "恒生指数", market: "港股" },
];

const FRED_SERIES = [
  { id: "DFII10", label: "10年期美债实际收益率" },
  { id: "DGS10", label: "10年期美债名义收益率" },
  { id: "DGS2", label: "2年期美债收益率" },
  { id: "T10YIE", label: "10年期盈亏平衡通胀预期" },
  { id: "BAMLH0A0HYM2", label: "ICE BofA 美国高收益债信用利差" },
];

const CROSS_MARKET = [
  { symbol: "SPY", name: "标普 500 市值加权 ETF", region: "US" },
  { symbol: "RSP", name: "标普 500 等权 ETF", region: "US" },
  { symbol: "XRT", name: "美国零售消费 ETF", region: "US" },
  { symbol: "SOXX", name: "美国半导体 ETF", region: "US" },
  { symbol: "KWEB", name: "海外中概互联 ETF", region: "CN" },
  { symbol: "USDJPY=X", name: "美元兑日元", region: "GLOBAL" },
  { symbol: "CNY=X", name: "美元兑在岸人民币", region: "CN" },
  { symbol: "GC=F", name: "COMEX 黄金期货", region: "GLOBAL" },
];

const COMMODITIES = [
  { symbol: "CL=F", name: "WTI 原油", industryId: "energy-power", unit: "美元/桶" },
  { symbol: "BZ=F", name: "布伦特原油", industryId: "energy-power", unit: "美元/桶" },
  { symbol: "NG=F", name: "美国天然气", industryId: "energy-power", unit: "美元/百万英热单位", decimals: 3 },
  { symbol: "HG=F", name: "COMEX 铜", industryId: "property-infra-commodities", unit: "美元/磅", decimals: 4 },
  { symbol: "GC=F", name: "COMEX 黄金", industryId: "property-infra-commodities", unit: "美元/金衡盎司" },
];

const SECTOR_PULSE = [
  { symbol: "XLE", name: "能源板块 ETF", industryId: "energy-power" },
  { symbol: "XLU", name: "电力公用板块 ETF", industryId: "energy-power" },
  { symbol: "SOXX", name: "半导体板块 ETF", industryId: "semiconductors-ai" },
  { symbol: "IGV", name: "软件云板块 ETF", industryId: "internet-software-cloud" },
  { symbol: "XLF", name: "金融银行板块 ETF", industryId: "banking-financials" },
  { symbol: "XLB", name: "基础原材料板块 ETF", industryId: "property-infra-commodities" },
  { symbol: "ITB", name: "美国住宅建筑商 ETF", industryId: "property-infra-commodities" },
  { symbol: "XLP", name: "必选消费板块 ETF", industryId: "consumer-retail" },
  { symbol: "XLY", name: "可选消费板块 ETF", industryId: "consumer-retail" },
  { symbol: "XLI", name: "工业制造板块 ETF", industryId: "manufacturing-auto-export" },
  { symbol: "XLV", name: "医疗保健板块 ETF", industryId: "healthcare-utilities" },
  { symbol: "XRT", name: "美国零售消费 ETF", industryId: "consumer-retail" },
  { symbol: "KWEB", name: "海外中概互联 ETF", industryId: "internet-software-cloud", region: "CN" },
];

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
  parseTagValue: false,
});

function round2(n) {
  return typeof n === "number" && Number.isFinite(n)
    ? Math.round(n * 100) / 100
    : null;
}

function calendarDateFormat(timeZone) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function formatCalendarDate(formatter, date) {
  const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function getShanghaiDate() {
  return formatCalendarDate(calendarDateFormat("Asia/Shanghai"), new Date());
}

function cleanText(raw) {
  if (!raw) return "";
  const str =
    typeof raw === "string"
      ? raw
      : typeof raw === "object" && raw["#text"]
        ? String(raw["#text"])
        : String(raw);
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractLink(val) {
  if (typeof val === "string") return val.trim();
  if (Array.isArray(val)) {
    const alt = val.find(
      (v) => v && typeof v === "object" && (!v["@_rel"] || v["@_rel"] === "alternate")
    );
    return extractLink(alt ?? val[0]);
  }
  if (val && typeof val === "object") {
    return String(val["@_href"] || val["#text"] || "").trim();
  }
  return "";
}

async function fetchFeed(feed) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(feed.url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; DailyDeskCollector/1.0)",
        Accept:
          "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    const doc = parser.parse(xml);
    const rawItems = doc?.rss?.channel?.item ?? doc?.feed?.entry ?? [];
    const arr = Array.isArray(rawItems) ? rawItems : [rawItems];
    const nowMs = Date.now();
    const maxAgeMs = feed.maxAgeHours * 3600 * 1000;

    const items = [];
    for (const raw of arr) {
      if (!raw || items.length >= feed.limit) break;
      const title = cleanText(raw.title);
      const url = extractLink(raw.link) || cleanText(raw.guid || raw.id);
      if (!title || !url || !/^https?:\/\//i.test(url)) continue;
      const rawDate = cleanText(
        raw.pubDate || raw.published || raw.updated || raw["dc:date"]
      );
      const parsedDate = rawDate ? new Date(rawDate) : new Date();
      const publishedAt = Number.isNaN(parsedDate.getTime())
        ? new Date().toISOString()
        : parsedDate.toISOString();
      if (nowMs - new Date(publishedAt).getTime() > maxAgeMs) continue;
      const excerpt = cleanText(
        raw.description || raw.summary || raw["content:encoded"] || ""
      ).slice(0, 280);
      items.push({
        sourceId: feed.id,
        source: feed.source,
        region: feed.region,
        kind: feed.kind,
        title,
        url,
        publishedAt,
        excerpt,
      });
    }
    return { feedId: feed.id, source: feed.source, ok: true, count: items.length, items };
  } catch (err) {
    return {
      feedId: feed.id,
      source: feed.source,
      ok: false,
      count: 0,
      error: err instanceof Error ? err.message : String(err),
      items: [],
    };
  } finally {
    clearTimeout(timer);
  }
}

function canEnrichArticle(url) {
  if (!URL.canParse(url)) return false;
  const parsed = new URL(url);
  if (!["http:", "https:"].includes(parsed.protocol)) return false;
  const { hostname } = parsed;
  return hostname !== "ft.com" && !hostname.endsWith(".ft.com") && hostname !== "news.google.com";
}

function extractArticleBody(html) {
  // Match the article containers used by Fed, BLS, BEA, CNBC and Chinanews.
  const opening = html.match(/<div\b[^>]*\b(?:id=["'](?:article|bodytext)["']|class=["'][^"']*\b(?:release-body|ArticleBody-articleBody|left_zw)\b[^"']*["'])[^>]*>/i);
  if (!opening) return;
  const rest = html.slice(opening.index + opening[0].length);
  let depth = 1;
  for (const tag of rest.matchAll(/<\/?div\b[^>]*>/gi)) {
    depth += tag[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return rest.slice(0, tag.index);
  }
}

async function enrichArticle(item) {
  try {
    const res = await fetch(item.url, {
      signal: AbortSignal.timeout(7000),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; DailyDeskCollector/1.1)",
        Accept: "text/html, application/xhtml+xml;q=0.9",
      },
    });
    if (!res.ok || !canEnrichArticle(res.url || item.url)) return;
    const html = (await res.text())
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|nav|header|footer|noscript|aside)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ");
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i)?.[1];
    const article = (main ?? html).match(/<article\b[^>]*>([\s\S]*?)<\/article\s*>/i)?.[1];
    const body = html.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1];
    for (const content of [extractArticleBody(html), article, main, body ?? html]) {
      const cleaned = cleanText(content)
        .replace(/&#(x[\da-f]+|\d+);/gi, (entity, code) => {
          const value = code[0].toLowerCase() === "x" ? parseInt(code.slice(1), 16) : Number(code);
          return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : entity;
        })
        .replace(/\s+/g, " ")
        .trim();
      if (cleaned.length >= 180) {
        item.fullTextExcerpt = cleaned.slice(0, 1800).trimEnd();
        return;
      }
    }
  } catch {
    // Keep the RSS evidence even when the publisher blocks or times out on HTML.
  }
}

async function collectNews() {
  const feedResults = await Promise.all(FEEDS.map(fetchFeed));
  const seenUrls = new Set();
  const evidence = [];
  const sourceHealth = [];

  for (const res of feedResults) {
    sourceHealth.push({
      feedId: res.feedId,
      source: res.source,
      ok: res.ok,
      count: res.count,
      ...(res.error ? { error: res.error } : {}),
    });
    for (const item of res.items) {
      if (seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      evidence.push({ id: `e${evidence.length + 1}`, ...item });
    }
  }

  const articles = evidence.filter((item) => canEnrichArticle(item.url))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const official = articles.filter((item) => item.kind === "official_release"
    && !LOW_SIGNAL_OFFICIAL_TITLE.test(item.title)
    && !OFFICIAL_SPEECH_OR_INTERVIEW_PATH.test(new URL(item.url).pathname));
  const cnbc = articles.filter((item) => item.sourceId === "cnbc-markets" || item.sourceId === "cnbc-finance")
    .sort((a, b) => Number(CNBC_CAUSE_TITLE.test(b.title)) - Number(CNBC_CAUSE_TITLE.test(a.title)));
  const chinanews = articles.filter((item) => item.sourceId === "chinanews-finance");
  const targets = [...official.slice(0, 4), ...cnbc.slice(0, 6), ...chinanews.slice(0, 4)];
  await Promise.all(targets.map(enrichArticle));
  return { evidence, sourceHealth };
}

function calcSma(closes, period) {
  return closes.map((_, idx) => {
    if (idx + 1 < period) return null;
    let s = 0;
    for (let j = idx - period + 1; j <= idx; j++) s += closes[j];
    return round2(s / period);
  });
}

function calcEma(vals, period) {
  if (!vals.length) return [];
  const k = 2 / (period + 1);
  const out = [vals[0]];
  for (let i = 1; i < vals.length; i++) out.push(vals[i] * k + out[i - 1] * (1 - k));
  return out;
}

function calcRsi14(closes) {
  if (closes.length < 15) return null;
  let g = 0, l = 0;
  for (let i = 1; i <= 14; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) g += d;
    else l += -d;
  }
  let ag = g / 14, al = l / 14;
  for (let i = 15; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    ag = (ag * 13 + (d > 0 ? d : 0)) / 14;
    al = (al * 13 + (d < 0 ? -d : 0)) / 14;
  }
  return al === 0 ? 100 : round2(100 - 100 / (1 + ag / al));
}

function calcAtr14(bars) {
  if (bars.length < 15) return null;
  const trs = [];
  for (let i = 1; i < bars.length; i++) {
    const pc = bars[i - 1].close;
    trs.push(
      Math.max(
        bars[i].high - bars[i].low,
        Math.abs(bars[i].high - pc),
        Math.abs(bars[i].low - pc)
      )
    );
  }
  const r = trs.slice(-14);
  return round2(r.reduce((a, b) => a + b, 0) / r.length);
}

async function fetchYahooChart(symbol, range, signal, host = "query1") {
  const url = `https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d`;
  const res = await fetch(url, { signal, headers: { "User-Agent": "Mozilla/5.0" } });
  if (!res.ok) return null;
  const payload = await res.json();
  return payload?.chart?.result?.[0] ?? null;
}

async function fetchMarketSnapshot(cfg) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const r = await fetchYahooChart(cfg.symbol, "6mo", controller.signal);
    const ts = r?.timestamp ?? [];
    const q = r?.indicators?.quote?.[0];
    if (!q || ts.length < 20) return null;

    const bars = [];
    for (let i = 0; i < ts.length; i++) {
      if (
        q.open?.[i] == null ||
        q.high?.[i] == null ||
        q.low?.[i] == null ||
        q.close?.[i] == null
      )
        continue;
      bars.push({
        date: new Date(ts[i] * 1000).toISOString().slice(0, 10),
        open: round2(q.open[i]),
        high: round2(q.high[i]),
        low: round2(q.low[i]),
        close: round2(q.close[i]),
        volume: Math.max(0, Math.round(q.volume?.[i] ?? 0)),
      });
    }
    if (bars.length < 20) return null;

    const closes = bars.map((b) => b.close);
    const ma20s = calcSma(closes, 20);
    const ma50s = calcSma(closes, 50);
    const ema12 = calcEma(closes, 12);
    const ema26 = calcEma(closes, 26);
    const dif = ema12.map((v, i) => v - ema26[i]);
    const dea = calcEma(dif, 9);

    const enriched = bars.map((b, i) => ({ ...b, ma20: ma20s[i], ma50: ma50s[i] }));
    const lastIdx = enriched.length - 1;
    const last = enriched[lastIdx];
    const prev1 = enriched[lastIdx - 1];
    const prev5 = enriched[Math.max(0, lastIdx - 5)];
    const prev20 = enriched[Math.max(0, lastIdx - 20)];
    const last20 = enriched.slice(-20);
    const vols = last20.map((b) => b.volume).filter((v) => v > 0);
    const avgVol = vols.length ? vols.reduce((a, b) => a + b, 0) / vols.length : 0;

    return {
      symbol: cfg.symbol,
      name: cfg.name,
      market: cfg.market,
      asOfDate: last.date,
      close: last.close,
      change1dPct: prev1 ? round2(((last.close - prev1.close) / prev1.close) * 100) : null,
      change5dPct: prev5 ? round2(((last.close - prev5.close) / prev5.close) * 100) : null,
      indicators: {
        ma20: last.ma20,
        ma50: last.ma50,
        rsi14: calcRsi14(closes),
        macdDif: round2(dif[lastIdx]),
        macdDea: round2(dea[lastIdx]),
        macdHist: round2((dif[lastIdx] - dea[lastIdx]) * 2),
        atr14: calcAtr14(enriched),
        volumeRatio20: avgVol > 0 && last.volume > 0 ? round2(last.volume / avgVol) : null,
        high20d: round2(Math.max(...last20.map((b) => b.high))),
        low20d: round2(Math.min(...last20.map((b) => b.low))),
        change1dPct: prev1 ? round2(((last.close - prev1.close) / prev1.close) * 100) : null,
        change5dPct: prev5 ? round2(((last.close - prev5.close) / prev5.close) * 100) : null,
        change20dPct: prev20 ? round2(((last.close - prev20.close) / prev20.close) * 100) : null,
      },
      candles: enriched.slice(-45),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFredSeries(cfg) {
  try {
    const res = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${cfg.id}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const csv = await res.text();
    const observations = [];
    for (const line of csv.split(/\r?\n/).slice(1)) {
      const [date, raw] = line.trim().split(",");
      const value = Number(raw);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !raw?.trim() || !Number.isFinite(value)) continue;
      observations.push({ date, value });
    }
    observations.sort((a, b) => a.date.localeCompare(b.date));
    const latest = observations.at(-1);
    if (!latest) return null;
    const prev = observations.at(-2);
    const prev5 = observations.at(-6);
    return {
      observations,
      snapshot: {
        ...cfg,
        unit: "%",
        latestDate: latest.date,
        latestValue: latest.value,
        prevDate: prev?.date ?? null,
        prevValue: prev?.value ?? null,
        change1d: prev ? round2(latest.value - prev.value) : null,
        change5d: prev5 ? round2(latest.value - prev5.value) : null,
        change1dBps: prev ? round2((latest.value - prev.value) * 100) : null,
        url: `https://fred.stlouisfed.org/series/${cfg.id}`,
      },
    };
  } catch {
    return null;
  }
}

function calcYieldCurve(tenYear, twoYear) {
  if (!tenYear || !twoYear) return null;
  const twoYearByDate = new Map(twoYear.observations.map(({ date, value }) => [date, value]));
  const latest = tenYear.observations.findLast(({ date }) => twoYearByDate.has(date));
  if (!latest) return null;
  const spread = latest.value - twoYearByDate.get(latest.date);
  return { latestDate: latest.date, spreadPp: round2(spread), spreadBps: round2(spread * 100) };
}

async function fetchDailyCloses(symbol, range, timeoutMs, cutoffMs, host) {
  try {
    const chart = await fetchYahooChart(symbol, range, AbortSignal.timeout(timeoutMs), host);
    const timestamps = chart?.timestamp ?? [];
    const closes = chart?.indicators?.quote?.[0]?.close ?? [];
    const session = chart?.meta?.currentTradingPeriod?.regular;
    const dateFormat = calendarDateFormat(chart?.meta?.exchangeTimezoneName || "UTC");
    const byDate = new Map();
    for (let i = 0; i < timestamps.length; i++) {
      const timestamp = timestamps[i];
      const close = closes[i];
      if (!Number.isFinite(timestamp) || !Number.isFinite(close) || timestamp * 1000 > cutoffMs) continue;
      // The daily chart can include an in-progress regular session, especially for FX.
      if (session && timestamp >= session.start && cutoffMs < session.end * 1000) continue;
      byDate.set(formatCalendarDate(dateFormat, timestamp * 1000), close);
    }
    return Array.from(byDate, ([date, close]) => ({ date, close })).sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
}

function percentChange(latest, prev) {
  return prev && prev.close !== 0 ? ((latest.close - prev.close) / prev.close) * 100 : null;
}

async function fetchCrossMarket(cfg, cutoffMs, minimumCloses = 21) {
  const deadline = Date.now() + 8000;
  let observations = await fetchDailyCloses(cfg.symbol, "1mo", 4000, cutoffMs);
  const remaining = deadline - Date.now();
  if (observations.length < minimumCloses && remaining > 0) {
    // A calendar month can have too few closes. The alternate host also covers a failed first request.
    const alternate = await fetchDailyCloses(cfg.symbol, "3mo", remaining, cutoffMs, "query2");
    const firstDate = observations.at(-1)?.date ?? "";
    const alternateDate = alternate.at(-1)?.date ?? "";
    if (alternateDate > firstDate || (alternateDate === firstDate && alternate.length > observations.length)) {
      observations = alternate;
    }
  }
  const latest = observations.at(-1);
  if (!latest) return null;
  return {
    observations,
    snapshot: {
      symbol: cfg.symbol,
      name: cfg.name,
      latestDate: latest.date,
      close: Number(latest.close.toFixed(cfg.decimals ?? (cfg.symbol.endsWith("=X") ? 4 : 2))),
      pct1d: round2(percentChange(latest, observations.at(-2))),
      pct5d: round2(percentChange(latest, observations.at(-6))),
      pct20d: round2(percentChange(latest, observations.at(-21))),
      url: `https://finance.yahoo.com/quote/${encodeURIComponent(cfg.symbol)}`,
    },
  };
}

function calcRelativeReturns(ticker, benchmark) {
  if (!ticker || !benchmark || ticker.snapshot.latestDate !== benchmark.snapshot.latestDate) return null;
  const latest = ticker.observations.at(-1);
  const benchmarkLatest = benchmark.observations.at(-1);
  const diffFor = (sessions) => {
    const prior = ticker.observations.at(-sessions - 1);
    const benchmarkPrior = benchmark.observations.at(-sessions - 1);
    if (!prior || prior.date !== benchmarkPrior?.date) return null;
    const tickerReturn = percentChange(latest, prior);
    const benchmarkReturn = percentChange(benchmarkLatest, benchmarkPrior);
    return tickerReturn === null || benchmarkReturn === null ? null : round2(tickerReturn - benchmarkReturn);
  };
  const pct1dDiff = diffFor(1);
  const pct5dDiff = diffFor(5);
  if (pct1dDiff === null && pct5dDiff === null) return null;
  return { pct1dDiff, pct5dDiff, latestDate: latest.date };
}

function formatSigned(value) {
  return value > 0 ? `+${value}` : String(value);
}

function hardDataCandidate({ sourceId, source, region, role, title, url, urls, date, excerpt }) {
  return {
    sourceId,
    source,
    region,
    kind: "market_data",
    role,
    title,
    url,
    ...(urls ? { urls } : {}),
    period: date,
    // This timestamp carries the observation date for the briefing evidence schema.
    publishedAt: `${date}T00:00:00.000Z`,
    excerpt,
  };
}

function pulseSnapshots(configs, marketBySymbol) {
  const snapshots = {};
  for (const cfg of configs) {
    const quote = marketBySymbol.get(cfg.symbol);
    if (!quote) continue;
    const { decimals, ...metadata } = cfg;
    snapshots[cfg.symbol] = {
      ...quote.snapshot,
      ...metadata,
      previousDate1d: quote.observations.at(-2)?.date ?? null,
      previousDate5d: quote.observations.at(-6)?.date ?? null,
    };
  }
  return snapshots;
}

function rankMovers(quotes, pctKey, startKey) {
  const windows = new Map();
  for (const quote of quotes) {
    const fromDate = quote[startKey];
    if (!fromDate || !Number.isFinite(quote[pctKey])) continue;
    const key = `${quote.latestDate}/${fromDate}`;
    if (!windows.has(key)) windows.set(key, { latestDate: quote.latestDate, fromDate, quotes: [] });
    windows.get(key).quotes.push(quote);
  }
  // Compare only matching sessions. On the latest date, use the window shared by the most tickers.
  const [window] = [...windows.values()].sort((a, b) =>
    b.latestDate.localeCompare(a.latestDate) || b.quotes.length - a.quotes.length || b.fromDate.localeCompare(a.fromDate)
  );
  if (!window) return { fromDate: null, latestDate: null, eligibleCount: 0, gainers: [], laggards: [] };

  const gainers = window.quotes.filter((quote) => quote[pctKey] > 0).sort((a, b) => b[pctKey] - a[pctKey]);
  const laggards = window.quotes.filter((quote) => quote[pctKey] < 0).sort((a, b) => a[pctKey] - b[pctKey]);
  return {
    fromDate: window.fromDate,
    latestDate: window.latestDate,
    eligibleCount: window.quotes.length,
    gainers: gainers.slice(0, 2),
    laggards: laggards.slice(0, 2),
  };
}

async function collectHardData(cutoffMs) {
  const crossSymbols = new Set(CROSS_MARKET.map(({ symbol }) => symbol));
  const newQuotes = [...COMMODITIES, ...SECTOR_PULSE].filter(({ symbol }) => !crossSymbols.has(symbol));
  const [fredResults, crossResults, pulseResults] = await Promise.all([
    Promise.all(FRED_SERIES.map(fetchFredSeries)),
    Promise.all(CROSS_MARKET.map((cfg) => fetchCrossMarket(cfg, cutoffMs))),
    Promise.all(newQuotes.map((cfg) => fetchCrossMarket(cfg, cutoffMs, 6))),
  ]);
  const fred = {};
  const crossMarket = {};
  const instantDiagnostics = {};
  const hardDataEvidenceCandidates = [];
  const fredById = new Map();
  const marketBySymbol = new Map();

  for (const result of fredResults.filter(Boolean)) {
    const { snapshot: series } = result;
    fred[series.id] = series;
    fredById.set(series.id, result);
    const dayChange = series.change1dBps === null
      ? ""
      : `，较 ${series.prevDate} ${formatSigned(series.change1dBps)} 个基点`;
    hardDataEvidenceCandidates.push(hardDataCandidate({
      sourceId: "fred", source: "FRED", region: "US", role: "physical_or_macro_cause",
      title: `${series.label}（${series.id}）`, url: series.url, date: series.latestDate,
      excerpt: `${series.latestDate} ${series.label}为 ${series.latestValue}%${dayChange}。`,
    }));
  }

  const yieldCurve = calcYieldCurve(fredById.get("DGS10"), fredById.get("DGS2"));
  if (yieldCurve) {
    fred.yieldCurve10s2s = yieldCurve;
    hardDataEvidenceCandidates.push(hardDataCandidate({
      sourceId: "fred", source: "FRED", region: "US", role: "physical_or_macro_cause",
      title: "美国 10 年期与 2 年期国债期限利差",
      url: fred.DGS10.url, urls: [fred.DGS10.url, fred.DGS2.url], date: yieldCurve.latestDate,
      excerpt: `${yieldCurve.latestDate} DGS10 与 DGS2 的同日利差为 ${formatSigned(yieldCurve.spreadPp)} 个百分点（${formatSigned(yieldCurve.spreadBps)} 个基点）。`,
    }));
  }

  for (const result of crossResults.filter(Boolean)) {
    const { snapshot } = result;
    marketBySymbol.set(snapshot.symbol, result);
    crossMarket[snapshot.symbol] = snapshot;
  }

  const benchmark = marketBySymbol.get("SPY");
  const relativePairs = [
    { symbol: "RSP", key: "rspVsSpy", label: "标普 500 等权广度", ahead: "等权跑赢，涨势更广或跌势更轻", behind: "市值加权跑赢，大市值成分股相对占优", flat: "等权与市值加权回报持平" },
    { symbol: "XRT", key: "xrtVsSpy", label: "美国零售板块", ahead: "零售股跑赢大盘", behind: "零售股落后于大盘", flat: "零售股与大盘回报持平" },
    { symbol: "SOXX", key: "soxxVsSpy", label: "美国半导体板块" },
  ];
  for (const pair of relativePairs) {
    const ticker = marketBySymbol.get(pair.symbol);
    const spread = calcRelativeReturns(ticker, benchmark);
    if (!spread) continue;
    const { pct1dDiff, pct5dDiff, latestDate } = spread;
    const hintDiff = pct1dDiff ?? pct5dDiff;
    if (pair.ahead) {
      const hint = hintDiff > 0 ? pair.ahead : hintDiff < 0 ? pair.behind : pair.flat;
      spread.interpretationHint = `${pct1dDiff === null ? "近 5 个共同交易日" : "最近共同交易日"}，${hint}。`;
    }
    instantDiagnostics[pair.key] = spread;
    const windows = [];
    if (pct1dDiff !== null) {
      windows.push(`1 日回报 ${ticker.snapshot.pct1d}% 对 ${benchmark.snapshot.pct1d}%，相差 ${formatSigned(pct1dDiff)} 个百分点`);
    }
    if (pct5dDiff !== null) windows.push(`5 日回报差 ${formatSigned(pct5dDiff)} 个百分点`);
    hardDataEvidenceCandidates.push(hardDataCandidate({
      sourceId: "yahoo-finance", source: "Yahoo Finance", region: "US", role: "market_result",
      title: `${pair.label}（${pair.symbol} vs SPY）`, url: ticker.snapshot.url,
      urls: [ticker.snapshot.url, benchmark.snapshot.url], date: latestDate,
      excerpt: `${latestDate} 收盘，${pair.symbol} 对比 SPY 的${windows.join("，")}。`,
    }));
  }

  for (const { symbol, region } of CROSS_MARKET) {
    const ticker = crossMarket[symbol];
    if (!ticker) continue;
    const role = COMMODITIES.some((commodity) => commodity.symbol === symbol)
      ? "physical_or_macro_cause"
      : "market_result";
    const moves = [[1, ticker.pct1d], [5, ticker.pct5d], [20, ticker.pct20d]]
      .filter(([, value]) => value !== null)
      .map(([days, value]) => `${days} 日 ${formatSigned(value)}%`);
    hardDataEvidenceCandidates.push(hardDataCandidate({
      sourceId: "yahoo-finance", source: "Yahoo Finance", region, role,
      title: `${ticker.name}（${symbol}）`, url: ticker.url, date: ticker.latestDate,
      excerpt: `${ticker.latestDate} ${ticker.name}收盘为 ${ticker.close}${moves.length ? `，${moves.join("，")}` : ""}。`,
    }));
  }

  for (const result of pulseResults.filter(Boolean)) {
    marketBySymbol.set(result.snapshot.symbol, result);
  }
  const commodities = pulseSnapshots(COMMODITIES, marketBySymbol);
  const sectorPulse = pulseSnapshots(SECTOR_PULSE, marketBySymbol);
  const sectorQuotes = Object.values(sectorPulse);
  const industryQuotes = [...sectorQuotes, ...Object.values(commodities)];
  const industryMovers = {
    oneDay: rankMovers(industryQuotes, "pct1d", "previousDate1d"),
    fiveDay: rankMovers(industryQuotes, "pct5d", "previousDate5d"),
  };

  for (const ticker of Object.values(commodities)) {
    if (ticker.symbol === "GC=F" || ticker.pct1d === null) continue;
    hardDataEvidenceCandidates.push(hardDataCandidate({
      sourceId: "yahoo-finance", source: "Yahoo Finance", region: "GLOBAL", role: "physical_or_macro_cause",
      title: `${ticker.name}期货当日表现（${ticker.symbol}）`, url: ticker.url, date: ticker.latestDate,
      excerpt: `${ticker.latestDate} ${ticker.name}期货收盘 ${ticker.close} ${ticker.unit}，较 ${ticker.previousDate1d} ${formatSigned(ticker.pct1d)}%。`,
    }));
  }

  for (const [days, pctKey, startKey] of [[1, "pct1d", "previousDate1d"], [5, "pct5d", "previousDate5d"]]) {
    const { fromDate, latestDate, eligibleCount, gainers, laggards } = rankMovers(sectorQuotes, pctKey, startKey);
    const urls = [...gainers, ...laggards].map(({ url }) => url);
    if (!urls.length) continue;
    const describe = (quotes) => quotes.map((quote) => `${quote.name}（${quote.symbol}）${formatSigned(quote[pctKey])}%`).join("、");
    const moves = [];
    if (gainers.length) moves.push(`领涨 ${describe(gainers)}`);
    if (laggards.length) moves.push(`领跌 ${describe(laggards)}`);
    hardDataEvidenceCandidates.push(hardDataCandidate({
      sourceId: "yahoo-finance", source: "Yahoo Finance", region: "GLOBAL", role: "market_result",
      title: `八大行业 ETF 样本 ${days} 日涨跌对照`, url: urls[0], urls, date: latestDate,
      excerpt: `${fromDate} 至 ${latestDate} 收盘（${eligibleCount} 只同窗 ETF），${moves.join("；")}。`,
    }));
  }

  return {
    macroHardData: { fred, crossMarket, instantDiagnostics, commodities, sectorPulse, industryMovers },
    hardDataEvidenceCandidates,
  };
}

async function main() {
  const editionDate = process.argv[2] || getShanghaiDate();
  const cutoffAt = new Date().toISOString();
  const [{ evidence, sourceHealth }, marketResults, hardData] = await Promise.all([
    collectNews(),
    Promise.all(INDICES.map(fetchMarketSnapshot)),
    collectHardData(Date.parse(cutoffAt)),
  ]);

  const marketSnapshots = marketResults.filter(Boolean);

  const packet = {
    editionDate,
    timeZone: "Asia/Shanghai",
    cutoffAt,
    totalItems: evidence.length,
    sourceHealth,
    evidence,
    marketSnapshots,
    ...hardData,
  };

  const outDir = path.join(process.cwd(), ".data", "packets");
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `packet-${editionDate}.json`);
  await fs.writeFile(outPath, JSON.stringify(packet, null, 2), "utf-8");

  console.log(`PACKET_SAVED=${outPath}`);
  console.log(
    `EDITION_DATE=${editionDate} NEWS_ITEMS=${evidence.length} MARKETS=${marketSnapshots.length}`
  );
  console.log(
    "SOURCE_HEALTH=" +
      sourceHealth.map((s) => `${s.feedId}:${s.ok ? s.count : "ERR"}`).join(", ")
  );
  console.log(`HARD_DATA_CANDIDATES=${hardData.hardDataEvidenceCandidates.length} FULL_TEXT_ITEMS=${evidence.filter((item) => item.fullTextExcerpt).length}`);
  const { commodities, sectorPulse } = hardData.macroHardData;
  console.log(`COMMODITIES=${Object.keys(commodities).length}/${COMMODITIES.length} SECTOR_PULSE=${Object.keys(sectorPulse).length}/${SECTOR_PULSE.length}`);
  console.log("\n=== MARKET SNAPSHOTS (REAL OHLCV) ===");
  for (const m of marketSnapshots) {
    const i = m.indicators;
    console.log(
      `${m.name} (${m.symbol}) [${m.asOfDate}] close=${m.close} 1D=${m.change1dPct}% 5D=${m.change5dPct}% | MA20=${i.ma20} MA50=${i.ma50} RSI14=${i.rsi14} MACD_H=${i.macdHist} VolR=${i.volumeRatio20}x 20D=[${i.low20d}..${i.high20d}]`
    );
  }
  console.log("\n=== CANDIDATE EVIDENCE ===");
  for (const ev of evidence) {
    console.log(
      `[${ev.id}] (${ev.region}/${ev.kind}) ${ev.source} | ${ev.publishedAt.slice(0, 16)}\n  ${ev.title}\n  ${ev.url}\n  ${ev.excerpt}`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
