import { XMLParser } from "fast-xml-parser";
import crypto from "crypto";
import type { NewsItem, NewsSource, SourceFetchStatus } from "./types";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
  parseTagValue: false,
});

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.endsWith(".local") ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    });
}

function stripHtml(raw: unknown): string {
  if (!raw) return "";
  const str =
    typeof raw === "string"
      ? raw
      : typeof raw === "object" && raw !== null && "#text" in raw
        ? String((raw as Record<string, unknown>)["#text"] ?? "")
        : String(raw);
  const decoded = decodeHtmlEntities(str);
  return decoded
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractText(val: unknown): string {
  if (typeof val === "string") return decodeHtmlEntities(val).trim();
  if (typeof val === "number") return String(val);
  if (val && typeof val === "object") {
    const obj = val as Record<string, unknown>;
    if (typeof obj["#text"] === "string") {
      return decodeHtmlEntities(obj["#text"]).trim();
    }
    if (typeof obj.name === "string") {
      return decodeHtmlEntities(obj.name).trim();
    }
  }
  return "";
}

function extractLink(val: unknown): string {
  if (typeof val === "string") return val.trim();
  if (Array.isArray(val)) {
    const alternate = val.find(
      (entry) =>
        entry &&
        typeof entry === "object" &&
        ((entry as Record<string, unknown>)["@_rel"] === "alternate" ||
          !(entry as Record<string, unknown>)["@_rel"])
    );
    const chosen = alternate ?? val[0];
    return extractLink(chosen);
  }
  if (val && typeof val === "object") {
    const obj = val as Record<string, unknown>;
    if (typeof obj["@_href"] === "string") return obj["@_href"].trim();
    if (typeof obj["#text"] === "string") return obj["#text"].trim();
  }
  return "";
}

function normalizeDate(val: unknown): string {
  const raw = extractText(val);
  if (!raw) return new Date().toISOString();
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

function asArray<T>(val: T | T[] | undefined | null): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function hashId(sourceId: string, unique: string): string {
  return crypto
    .createHash("sha1")
    .update(`${sourceId}:${unique}`)
    .digest("hex")
    .slice(0, 14);
}

export async function fetchSingleFeed(
  source: NewsSource,
  maxPerSource = 12
): Promise<{ items: NewsItem[]; status: SourceFetchStatus }> {
  if (!isSafeHttpUrl(source.url)) {
    return {
      items: [],
      status: {
        sourceId: source.id,
        sourceName: source.name,
        ok: false,
        count: 0,
        error: "新闻源链接无效或不被允许",
      },
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);

  try {
    const res = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; DailyDesk/1.0)",
        Accept:
          "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
      },
      next: { revalidate: 600 },
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const xml = await res.text();
    const doc = xmlParser.parse(xml) as Record<string, unknown>;

    const items: NewsItem[] = [];

    // RSS 2.0
    const rss = doc.rss as Record<string, unknown> | undefined;
    const channel = (rss?.channel ??
      (doc["rdf:RDF"] as Record<string, unknown> | undefined)) as
      | Record<string, unknown>
      | undefined;

    if (channel && channel.item) {
      const rawItems = asArray(channel.item as Record<string, unknown>[]);
      for (const raw of rawItems.slice(0, maxPerSource)) {
        const title = stripHtml(raw.title);
        const link = extractLink(raw.link) || extractText(raw.guid);
        if (!title || !link) continue;
        const summaryRaw =
          raw.description ?? raw["content:encoded"] ?? raw.summary ?? "";
        const summary = stripHtml(summaryRaw).slice(0, 200);
        const publishedAt = normalizeDate(
          raw.pubDate ?? raw["dc:date"] ?? raw.published ?? raw.updated
        );
        const author = extractText(raw.author ?? raw["dc:creator"]) || undefined;
        items.push({
          id: hashId(source.id, link || title),
          title,
          link,
          summary,
          publishedAt,
          sourceId: source.id,
          sourceName: source.name,
          category: source.category,
          author,
        });
      }
    } else if (doc.feed) {
      // Atom feed
      const feed = doc.feed as Record<string, unknown>;
      const entries = asArray(feed.entry as Record<string, unknown>[]);
      for (const entry of entries.slice(0, maxPerSource)) {
        const title = stripHtml(entry.title);
        const link = extractLink(entry.link) || extractText(entry.id);
        if (!title || !link) continue;
        const summaryRaw = entry.summary ?? entry.content ?? "";
        const summary = stripHtml(summaryRaw).slice(0, 200);
        const publishedAt = normalizeDate(
          entry.published ?? entry.updated ?? entry.issued
        );
        const author = extractText(entry.author) || undefined;
        items.push({
          id: hashId(source.id, link || title),
          title,
          link,
          summary,
          publishedAt,
          sourceId: source.id,
          sourceName: source.name,
          category: source.category,
          author,
        });
      }
    } else {
      throw new Error("未识别的 RSS/Atom 格式");
    }

    return {
      items,
      status: {
        sourceId: source.id,
        sourceName: source.name,
        ok: true,
        count: items.length,
      },
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === "AbortError"
          ? "请求超时"
          : err.message
        : "抓取失败";
    return {
      items: [],
      status: {
        sourceId: source.id,
        sourceName: source.name,
        ok: false,
        count: 0,
        error: message,
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchAllFeeds(
  sources: NewsSource[],
  maxPerSource = 12
): Promise<{
  items: NewsItem[];
  sourceStatuses: SourceFetchStatus[];
  fetchedAt: string;
}> {
  const enabledSources = sources.filter((s) => s.enabled).slice(0, 20);
  const results = await Promise.all(
    enabledSources.map((source) => fetchSingleFeed(source, maxPerSource))
  );

  const seenLinks = new Set<string>();
  const allItems: NewsItem[] = [];
  const sourceStatuses: SourceFetchStatus[] = [];

  for (const res of results) {
    sourceStatuses.push(res.status);
    for (const item of res.items) {
      if (!seenLinks.has(item.link)) {
        seenLinks.add(item.link);
        allItems.push(item);
      }
    }
  }

  allItems.sort(
    (a, b) =>
      new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  return {
    items: allItems,
    sourceStatuses,
    fetchedAt: new Date().toISOString(),
  };
}
