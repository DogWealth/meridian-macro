#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";

const TIME_ZONE = "Asia/Shanghai";
const SHANGHAI_DATE = new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE });
const MARKET_SYMBOLS = ["^NDX", "SPY", "RSP", "XRT", "000001.SS", "^HSI", "^GSPC", "USDJPY=X", "CNY=X", "3033.HK"];
const FRED_SERIES = ["DFII10", "BAMLH0A0HYM2", "DGS2", "CPIAUCNS"];
const VERDICTS = ["confirmed", "falsified", "premise_untriggered", "insufficient_evidence"];
const WINNERS = ["gemini", "gpt", "both", "neither"];
const AUTO_VERIFIER = "fred_us_cpi_dfii10";
const DATA_TIMEOUT_MS = 10_000;
const API_TIMEOUT_MS = 60_000;

async function loadEnvLocal() {
  try {
    const content = await fs.readFile(path.join(process.cwd(), ".env.local"), "utf-8");
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (key && !(key in process.env)) process.env[key] = value;
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

function trimmedString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function isIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function shanghaiDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : SHANGHAI_DATE.format(date);
}

function shortDateDue(text, lockedAt) {
  const lockedDate = shanghaiDate(lockedAt);
  if (!lockedDate) return null;
  const [lockedYear, lockedMonth] = lockedDate.split("-").map(Number);
  const matches = [...text.matchAll(/(?<![\d/])(?:(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]|(\d{1,2})\s*\/\s*(\d{1,2}))(?![\d/])/g)];
  const [start, end] = matches;
  if (!start) return null;

  const startMonth = Number(start[1] ?? start[3]);
  const startDay = Number(start[2] ?? start[4]);
  const isWindow = end && /^\s*[-–—－~～至到]+\s*$/.test(text.slice(start.index + start[0].length, end.index));
  const endMonth = isWindow ? Number(end[1] ?? end[3]) : startMonth;
  const endDay = isWindow ? Number(end[2] ?? end[4]) : startDay;
  const crossesNewYear = endMonth < startMonth;
  const endYear = crossesNewYear && lockedMonth !== endMonth ? lockedYear + 1 : lockedYear;
  const format = (year, month, day) => `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const startDate = format(endYear - Number(crossesNewYear), startMonth, startDay);
  const endDate = format(endYear, endMonth, endDay);
  return isIsoDate(startDate) && isIsoDate(endDate) && startDate <= endDate ? endDate : null;
}

function getDueDate(record, today) {
  const text = trimmedString(record.dueDate);
  const isoDates = (text.match(/(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)/g) ?? []).filter(isIsoDate);
  if (isoDates.length) {
    const dueDates = isoDates.filter((date) => date <= today).sort();
    return dueDates[0] ?? isoDates[0];
  }

  const eventDate = trimmedString(record.verifier?.eventDate);
  if (isIsoDate(eventDate)) return eventDate;

  if (/每月\s*\d{1,2}\s*日?\s*[-–—－~～至到]+\s*\d{1,2}\s*日/.test(text)) {
    const month = today.slice(0, 7);
    const day = Number(today.slice(8));
    const lastVerified = record.lastVerifiedAt ?? record.verification?.verifiedAt ?? record.verificationHistory?.at(-1)?.verifiedAt;
    return day >= 10 && day <= 18 && shanghaiDate(lastVerified)?.slice(0, 7) !== month ? today : null;
  }

  return shortDateDue(text, record.lockedAt);
}

function mentionedCodes(text, codes) {
  return codes.filter((code) => {
    const literal = code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?<![A-Z0-9_.=^])${literal}(?![A-Z0-9_=]|\\.[A-Z0-9])`, "i").test(text);
  });
}

async function fetchResponse(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

async function fetchMarketSeries(url, frequency, readObservations) {
  try {
    const response = await fetchResponse(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; DailyDeskVerifier/1.0)" },
      signal: AbortSignal.timeout(DATA_TIMEOUT_MS),
    });
    const observations = await readObservations(response);
    if (!observations.length) throw new Error("No available observations");
    return { url, frequency, observations: observations.slice(-15) };
  } catch (error) {
    return { url, frequency, observations: [], error: error.message };
  }
}

function fetchYahooSeries(symbol, collectedAt) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1mo&interval=1d`;
  return fetchMarketSeries(url, "daily", async (response) => {
    const body = await response.json();
    const series = body.chart?.result?.[0];
    const timestamps = series?.timestamp ?? [];
    const quote = series?.indicators?.quote?.[0];
    const marketTimeZone = series?.meta?.exchangeTimezoneName;
    const session = series?.meta?.currentTradingPeriod?.regular;
    const formatter = new Intl.DateTimeFormat("sv-SE", { timeZone: marketTimeZone || "UTC" });
    const latestMarketDate = formatter.format(collectedAt);

    return timestamps.flatMap((timestamp, index) => {
      const close = quote?.close?.[index];
      if (!Number.isFinite(timestamp) || !Number.isFinite(close)) return [];
      const date = formatter.format(timestamp * 1000);
      if (date > latestMarketDate) return [];
      const hasSessionEnd = Number.isFinite(session?.end) && formatter.format(session.end * 1000) === date;
      const sessionComplete = date < latestMarketDate
        ? true
        : hasSessionEnd ? collectedAt.getTime() >= session.end * 1000 : null;
      return [{
        date,
        open: quote?.open?.[index] ?? null,
        high: quote?.high?.[index] ?? null,
        low: quote?.low?.[index] ?? null,
        close,
        volume: quote?.volume?.[index] ?? null,
        sessionComplete,
      }];
    });
  });
}

function fetchFredSeries(series, today) {
  const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(series)}`;
  const frequency = series === "CPIAUCNS" ? "monthly" : "daily";
  return fetchMarketSeries(url, frequency, async (response) => {
    const csv = await response.text();
    return csv.split(/\r?\n/).slice(1).flatMap((line) => {
      const [date, rawValue] = line.split(",");
      if (!isIsoDate(date) || date > today || !rawValue?.trim()) return [];
      const value = Number(rawValue);
      return Number.isFinite(value) ? [{ date, value }] : [];
    });
  });
}

async function postVerification(url, secret, { id, ...input }) {
  if (!secret) throw new Error("BRIEFING_SECRET is required for verification writes");
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "x-briefing-secret": secret,
      },
      body: JSON.stringify({ action: "verify", id, notifyInbox: true, ...input }),
      redirect: "error",
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
  } catch (error) {
    throw new Error(error.name === "TimeoutError" ? "Verification API request timed out" : "Verification API request failed");
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.json().catch(() => null);
  const record = body?.record;
  if (!body?.ok || record?.id !== id || !["pending", ...VERDICTS].includes(record.status)) {
    throw new Error("Invalid verification API response");
  }
  return record.status;
}

async function collect(url, secret, collectedAt, autoOnly) {
  const today = SHANGHAI_DATE.format(collectedAt);
  const response = await fetchResponse(url, { signal: AbortSignal.timeout(API_TIMEOUT_MS) });
  const { records } = await response.json();
  if (!Array.isArray(records)) throw new Error("Track Record API response is missing records");

  const pending = records.filter((record) => record.status === "pending");
  const due = pending.flatMap((record) => {
    const dueDate = getDueDate(record, today);
    const needsReleaseCheck = !dueDate && record.category === "earnings" && record.dueDate === "下一季财报披露窗";
    return (dueDate && dueDate <= today) || needsReleaseCheck ? [{ record, dueDate }] : [];
  });

  let autoVerified = 0;
  for (const { record } of due.filter(({ record }) => record.verifier?.kind === AUTO_VERIFIER)) {
    try {
      const status = await postVerification(url, secret, { id: record.id, forceRefresh: true });
      if (status !== "pending") autoVerified++;
      console.log(`AUTO_CHECKED id=${record.id} status=${status}`);
    } catch (error) {
      console.error(`AUTO_ERROR id=${record.id} ${error.message}`);
      process.exitCode = 1;
    }
  }

  console.log(`TODAY=${today}`);
  console.log(`PENDING_TOTAL=${pending.length}`);
  console.log(`AUTO_VERIFIED=${autoVerified}`);
  if (autoOnly) return;

  const recordsForAgent = due.flatMap(({ record, dueDate }) => {
    if (record.verifier?.kind === AUTO_VERIFIER) return [];
    const { id, origin, category, editionDate, earningsReportId, title, lockedAt, lockedStatement, stances, verifier } = record;
    const ticker = trimmedString(record.ticker);
    const text = [title, ...Object.values(lockedStatement ?? {}), verifier?.dataSourceLabel].join(" ");
    const marketSymbols = dueDate ? mentionedCodes(text, MARKET_SYMBOLS) : [];
    if (dueDate && ticker && !marketSymbols.includes(ticker)) marketSymbols.push(ticker);
    return [{
      id, origin, category, editionDate, earningsReportId, title, lockedAt, lockedStatement, stances, verifier,
      ticker: ticker || undefined,
      dueDate: record.dueDate,
      scheduledDueDate: dueDate,
      marketSymbols,
      fredSeries: mentionedCodes(text, FRED_SERIES),
    }];
  });

  const symbols = [...new Set(recordsForAgent.flatMap((record) => record.marketSymbols))];
  const seriesIds = [...new Set(recordsForAgent.flatMap((record) => record.fredSeries))];
  const [yahoo, fred] = await Promise.all([
    Promise.all(symbols.map(async (symbol) => [symbol, await fetchYahooSeries(symbol, collectedAt)])),
    Promise.all(seriesIds.map(async (series) => [series, await fetchFredSeries(series, today)])),
  ]);

  const packetPath = path.join(".data", "packets", `due-verifications-${today}.json`);
  await fs.mkdir(path.dirname(packetPath), { recursive: true });
  const packet = {
    date: today,
    timeZone: TIME_ZONE,
    collectedAt: collectedAt.toISOString(),
    records: recordsForAgent,
    evidence: { yahoo: Object.fromEntries(yahoo), fred: Object.fromEntries(fred) },
  };
  await fs.writeFile(packetPath, `${JSON.stringify(packet, null, 2)}\n`, "utf-8");
  console.log(`DUE_FOR_AGENT=${recordsForAgent.length}`);
  console.log(`PACKET_PATH=${packetPath}`);
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return /^https?:\/\/\S+$/i.test(value) && ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
}

function parseVerdict(entry, today) {
  const id = trimmedString(entry?.id);
  const status = entry?.status;
  const premiseObserved = trimmedString(entry?.premiseObserved);
  const outcomeObserved = trimmedString(entry?.outcomeObserved);
  const verdictExplanation = trimmedString(entry?.verdictExplanation);
  if (!id || !VERDICTS.includes(status) || !premiseObserved || !outcomeObserved || !verdictExplanation) {
    throw new Error("Expected id, valid status, premiseObserved, outcomeObserved, and verdictExplanation");
  }
  const { winner } = entry;
  if (winner !== undefined && !WINNERS.includes(winner)) {
    throw new Error("winner must be gemini, gpt, both, or neither");
  }
  const takeaway = trimmedString(entry.takeaway);
  if (entry.takeaway !== undefined && !takeaway) {
    throw new Error("takeaway must be a non-empty one-sentence lesson");
  }

  const sourceUrl = trimmedString(entry.sourceUrl);
  const validSourceUrl = isHttpUrl(sourceUrl);
  if ((status === "confirmed" || status === "falsified") && !validSourceUrl && verdictExplanation.length < 8) {
    throw new Error("A confirmed or falsified verdict needs an HTTP(S) source URL or at least 8 characters of explanation");
  }

  const rawNumbers = entry.numbers ?? [];
  if (!Array.isArray(rawNumbers)) throw new Error("numbers must be an array");
  const numbers = rawNumbers.map((item, index) => {
    const label = trimmedString(item?.label);
    const value = Number.isFinite(item?.value) ? String(item.value) : trimmedString(item?.value);
    if (!label || !value) throw new Error(`numbers[${index}] requires label and value`);
    return { label, value, date: trimmedString(item.date) || undefined, note: trimmedString(item.note) || undefined };
  });
  const asOfDate = numbers.map(({ date }) => date).filter(isIsoDate).sort().at(-1) ?? today;

  return {
    id,
    manualInput: {
      status,
      sourceName: trimmedString(entry.sourceLabel) || "回访复核",
      sourceUrl: validSourceUrl ? sourceUrl : undefined,
      asOfDate,
      premiseObserved,
      outcomeObserved,
      verdictExplanation,
      winner,
      takeaway: takeaway || undefined,
      revisionNote: trimmedString(entry.revisionNote) || undefined,
      numbers,
    },
  };
}

async function applyVerdicts(url, secret, filePath, today) {
  const { verdicts } = JSON.parse(await fs.readFile(filePath, "utf-8"));
  if (!Array.isArray(verdicts)) throw new Error("Expected a JSON object with a verdicts array");

  for (const [index, entry] of verdicts.entries()) {
    try {
      const input = parseVerdict(entry, today);
      const status = await postVerification(url, secret, input);
      if (status !== input.manualInput.status) throw new Error(`API returned unexpected status ${status}`);
      console.log(`APPLIED_OK id=${input.id} status=${status}`);
    } catch (error) {
      console.error(`APPLIED_ERROR id=${trimmedString(entry?.id) || `verdicts[${index}]`} ${error.message}`);
      process.exitCode = 1;
    }
  }
}

async function main() {
  const [mode = "--collect", verdictsPath, ...extraArgs] = process.argv.slice(2);
  const collectMode = mode === "--collect" || mode === "--auto-fred";
  if ((!collectMode && mode !== "--apply") || (collectMode && verdictsPath !== undefined) || (mode === "--apply" && !verdictsPath) || extraArgs.length) {
    throw new Error("Usage: node scripts/verify-track-records.mjs [--collect | --auto-fred | --apply <verdicts.json>]");
  }

  await loadEnvLocal();
  const url = process.env.TRACK_RECORD_URL || "http://127.0.0.1:3000/api/track-record";
  const secret = process.env.BRIEFING_SECRET;
  const collectedAt = new Date();
  if (mode === "--apply") {
    await applyVerdicts(url, secret, verdictsPath, SHANGHAI_DATE.format(collectedAt));
  } else {
    await collect(url, secret, collectedAt, mode === "--auto-fred");
  }
}

await main().catch((error) => {
  console.error(`VERIFICATION_ERROR ${error.message}`);
  process.exitCode = 1;
});
