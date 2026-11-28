#!/usr/bin/env node
/**
 * DailyDesk Evidence Packet + Live Market OHLCV Collector
 * Fetches live US & China macro/finance RSS feeds AND 4 major equity indices
 * (S&P 500, Nasdaq 100, SSE Composite, Hang Seng Index) with real indicators,
 * freezing a dated JSON packet for back-to-back Gemini + GPT analysis.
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
    limit: 3,
    url: "https://www.ecb.europa.eu/rss/press.html",
  },
  {
    id: "cnbc-markets",
    source: "CNBC Markets",
    region: "US",
    kind: "media_report",
    maxAgeHours: 72,
    limit: 6,
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258",
  },
  {
    id: "cnbc-finance",
    source: "CNBC Finance",
    region: "US",
    kind: "media_report",
    maxAgeHours: 72,
    limit: 5,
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

const INDICES = [
  { symbol: "^GSPC", name: "标普 500", market: "美股" },
  { symbol: "^NDX", name: "纳斯达克 100", market: "美股" },
  { symbol: "000001.SS", name: "上证综指", market: "A股" },
  { symbol: "^HSI", name: "恒生指数", market: "港股" },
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

function getShanghaiDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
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

async function fetchMarketSnapshot(cfg) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(cfg.symbol)}?range=6mo&interval=1d`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (!res.ok) return null;
    const j = await res.json();
    const r = j?.chart?.result?.[0];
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

async function main() {
  const editionDate = process.argv[2] || getShanghaiDate();
  const cutoffAt = new Date().toISOString();
  const [feedResults, marketResults] = await Promise.all([
    Promise.all(FEEDS.map(fetchFeed)),
    Promise.all(INDICES.map(fetchMarketSnapshot)),
  ]);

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

  const marketSnapshots = marketResults.filter(Boolean);

  const packet = {
    editionDate,
    timeZone: "Asia/Shanghai",
    cutoffAt,
    totalItems: evidence.length,
    sourceHealth,
    evidence,
    marketSnapshots,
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
