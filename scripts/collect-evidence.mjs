#!/usr/bin/env node
/**
 * DailyDesk Evidence Packet Collector
 * Fetches live US & China macro/finance RSS feeds, deduplicates,
 * and freezes a dated JSON packet for back-to-back Gemini + GPT analysis.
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

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
  parseTagValue: false,
});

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
    const alt = val.find((v) => v && typeof v === "object" && (!v["@_rel"] || v["@_rel"] === "alternate"));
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
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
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
      const rawDate = cleanText(raw.pubDate || raw.published || raw.updated || raw["dc:date"]);
      const parsedDate = rawDate ? new Date(rawDate) : new Date();
      const publishedAt = Number.isNaN(parsedDate.getTime())
        ? new Date().toISOString()
        : parsedDate.toISOString();
      if (nowMs - new Date(publishedAt).getTime() > maxAgeMs) continue;
      const excerpt = cleanText(raw.description || raw.summary || raw["content:encoded"] || "").slice(0, 280);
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

async function main() {
  const editionDate = process.argv[2] || getShanghaiDate();
  const cutoffAt = new Date().toISOString();
  const results = await Promise.all(FEEDS.map(fetchFeed));

  const seenUrls = new Set();
  const evidence = [];
  const sourceHealth = [];

  for (const res of results) {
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
      evidence.push({
        id: `e${evidence.length + 1}`,
        ...item,
      });
    }
  }

  const packet = {
    editionDate,
    timeZone: "Asia/Shanghai",
    cutoffAt,
    totalItems: evidence.length,
    sourceHealth,
    evidence,
  };

  const outDir = path.join(process.cwd(), ".data", "packets");
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `packet-${editionDate}.json`);
  await fs.writeFile(outPath, JSON.stringify(packet, null, 2), "utf-8");

  console.log(`PACKET_SAVED=${outPath}`);
  console.log(`EDITION_DATE=${editionDate} ITEMS=${evidence.length}`);
  console.log(
    "SOURCE_HEALTH=" +
      sourceHealth.map((s) => `${s.feedId}:${s.ok ? s.count : "ERR"}`).join(", ")
  );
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
