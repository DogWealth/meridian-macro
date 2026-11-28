import fs from "node:fs/promises";
import path from "node:path";
import { SAMPLE_COMPANIES, type SampleCompanyConfig } from "./sec-edgar";
import {
  lookupLineMeta,
  translateNoteTitle,
  type CrossLinkGroup,
} from "./accounting-glossary";

const SEC_HEADERS = {
  "User-Agent": "DailyDeskFinanceStudy/1.0 (contact@dailydesk.local)",
  Accept: "application/json, text/xml, text/html, */*",
};

const CACHE_DIR = path.join(process.cwd(), ".data", "filings");

export type StatementKey =
  | "income"
  | "balance_sheet"
  | "cash_flow"
  | "equity"
  | "comprehensive_income"
  | "other";

export interface SecFilingSummaryItem {
  accessionNumber: string;
  form: "10-K" | "10-Q";
  reportDate: string;
  filingDate: string;
  primaryDocument: string;
  secDocumentUrl: string;
  secIndexUrl: string;
}

export interface SecStatementCell {
  rawText: string;
  numericValue: number | null;
  isNegative: boolean;
}

export interface SecStatementRow {
  rowId: string;
  xbrlTag: string | null;
  labelEn: string;
  labelZh: string | null;
  isAbstract: boolean;
  isSubtotal: boolean;
  isTotal: boolean;
  indentLevel: number;
  crossLinkGroup: CrossLinkGroup | null;
  cells: SecStatementCell[];
}

export interface SecStatementTable {
  statementKey: StatementKey;
  titleZh: string;
  shortNameEn: string;
  htmlFile: string;
  secTableUrl: string;
  unitHeader: string;
  periodBanner: string;
  columns: string[];
  rows: SecStatementRow[];
}

export interface SecFilingNoteItem {
  htmlFile: string;
  shortName: string;
  titleZh?: string;
  category: "Notes" | "Tables";
  secUrl: string;
}

export interface SecFullFilingSnapshot {
  ticker: string;
  cik: string;
  companyName: string;
  englishName: string;
  businessModel: string;
  isBank: boolean;
  accessionNumber: string;
  form: "10-K" | "10-Q";
  reportDate: string;
  filingDate: string;
  primaryDocument: string;
  secDocumentUrl: string;
  secIndexUrl: string;
  availableFilings: SecFilingSummaryItem[];
  statements: SecStatementTable[];
  notes: SecFilingNoteItem[];
  noteTables: SecFilingNoteItem[];
  fetchedAt: string;
  sourceMode: "sec-live" | "cached-snapshot" | "bundled-verified";
}

export interface SecNoteDetail {
  htmlFile: string;
  title: string;
  secUrl: string;
  tables: Array<{
    columns: string[];
    rows: Array<{ label: string; isHeader: boolean; isTotal: boolean; values: string[] }>;
  }>;
  paragraphs: string[];
}

const memoryCache = new Map<string, SecFullFilingSnapshot>();

function decodeEntities(input: string): string {
  return input
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/\u00a0/g, " ");
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<br\s*\/?>/gi, " · ").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function parseCellNumber(rawText: string): { numericValue: number | null; isNegative: boolean } {
  const cleaned = rawText.trim();
  if (!cleaned || cleaned === "—" || cleaned === "-" || cleaned === "–") {
    return { numericValue: null, isNegative: false };
  }
  const isNegative = /^\(.*\)$/.test(cleaned) || cleaned.startsWith("-");
  const stripped = cleaned.replace(/[$,%()\s]/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(stripped)) {
    return { numericValue: null, isNegative: false };
  }
  const val = Number(stripped);
  if (!Number.isFinite(val)) return { numericValue: null, isNegative: false };
  return {
    numericValue: isNegative ? -Math.abs(val) : val,
    isNegative,
  };
}

function classifyStatement(
  shortName: string,
  role: string
): { key: StatementKey; titleZh: string; order: number } | null {
  const combined = `${shortName} ${role}`.toLowerCase();
  if (combined.includes("parenthetical")) return null;
  if (combined.includes("comprehensive")) {
    return { key: "comprehensive_income", titleZh: "综合收益表", order: 5 };
  }
  if (
    combined.includes("income") ||
    combined.includes("operations") ||
    combined.includes("earnings")
  ) {
    if (!combined.includes("cash") && !combined.includes("equity")) {
      return { key: "income", titleZh: "利润表", order: 1 };
    }
  }
  if (
    combined.includes("balance sheet") ||
    combined.includes("financial position") ||
    combined.includes("financial condition")
  ) {
    return { key: "balance_sheet", titleZh: "资产负债表", order: 2 };
  }
  if (combined.includes("cash flow")) {
    return { key: "cash_flow", titleZh: "现金流量表", order: 3 };
  }
  if (
    combined.includes("equity") ||
    combined.includes("stockholders") ||
    combined.includes("shareholders")
  ) {
    return { key: "equity", titleZh: "股东权益变动表", order: 4 };
  }
  return null;
}

export function parseSecReportTable(
  html: string,
  statementKey: StatementKey,
  titleZh: string,
  shortNameEn: string,
  htmlFile: string,
  secTableUrl: string
): SecStatementTable | null {
  const tableMatch = html.match(/<table[^>]*class="report"[^>]*>([\s\S]*?)<\/table>/i);
  if (!tableMatch) return null;

  const trMatches = [...tableMatch[1].matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/gi)];
  const headerRows: Array<Array<{ text: string; colspan: number; rowspan: number; cls: string }>> = [];
  const dataRows: SecStatementRow[] = [];

  let unitHeader = "";
  let periodBanner = "";
  let rowIndex = 0;

  for (const [, trAttrs, trInner] of trMatches) {
    const trClass = (trAttrs.match(/class="([^"]+)"/i) || [])[1] || "";
    const cellMatches = [
      ...trInner.matchAll(/<(th|td)([^>]*)>([\s\S]*?)<\/\1>/gi),
    ];
    if (cellMatches.length === 0) continue;

    const isHeaderRow = cellMatches.every((m) => m[1].toLowerCase() === "th");
    if (isHeaderRow) {
      headerRows.push(
        cellMatches.map((m) => ({
          text: stripTags(m[3]),
          colspan: Number((m[2].match(/colspan="(\d+)"/i) || [])[1] || 1),
          rowspan: Number((m[2].match(/rowspan="(\d+)"/i) || [])[1] || 1),
          cls: (m[2].match(/class="([^"]+)"/i) || [])[1] || "",
        }))
      );
      continue;
    }

    const firstCell = cellMatches[0];
    const firstHtml = firstCell[3];
    const labelEn = stripTags(firstHtml);
    if (!labelEn) continue;

    // Skip generic boilerplate top abstract row like "Income Statement [Abstract]"
    if (/\[abstract\]/i.test(labelEn)) continue;

    const xbrlMatch = firstHtml.match(/defref_([a-zA-Z0-9_-]+)/);
    const xbrlTag = xbrlMatch ? xbrlMatch[1] : null;
    const hasStrong = /<strong/i.test(firstHtml);

    const valueCells: SecStatementCell[] = cellMatches.slice(1).map((m) => {
      const rawText = stripTags(m[3]);
      const parsed = parseCellNumber(rawText);
      return {
        rawText,
        numericValue: parsed.numericValue,
        isNegative: parsed.isNegative,
      };
    });

    const hasAnyValue = valueCells.some((c) => c.rawText.length > 0);
    const isAbstract = !hasAnyValue;
    const isUnderlineClass = trClass.includes("reu") || trClass.includes("rou");
    const isGrandTotal =
      isUnderlineClass &&
      (/^(total assets|total liabilities|total liabilities and|total (shareholders'|stockholders') equity|net income|net earnings|operating income|gross profit|net cash (provided|used|from)|cash and cash equivalents at end)/i.test(
        labelEn
      ) ||
        /(^|_)(Assets|Liabilities|StockholdersEquity|LiabilitiesAndStockholdersEquity|NetIncomeLoss|OperatingIncomeLoss|GrossProfit|NetCashProvidedByUsedInOperatingActivities|NetCashProvidedByUsedInInvestingActivities|NetCashProvidedByUsedInFinancingActivities)$/i.test(
          xbrlTag || ""
        ));

    const meta = lookupLineMeta(xbrlTag, labelEn, statementKey);
    const indentLevel = isAbstract || isGrandTotal ? 0 : isUnderlineClass ? 0 : hasStrong ? 0 : 1;

    rowIndex += 1;
    dataRows.push({
      rowId: `${statementKey}:r${rowIndex}`,
      xbrlTag,
      labelEn,
      labelZh: meta?.labelZh ?? null,
      isAbstract,
      isSubtotal: isUnderlineClass,
      isTotal: isGrandTotal,
      indentLevel,
      crossLinkGroup: meta?.crossLink?.group ?? null,
      cells: valueCells,
    });
  }

  // Extract unit header & column dates from headerRows
  let columns: string[] = [];
  if (headerRows.length === 1) {
    unitHeader = headerRows[0][0]?.text || shortNameEn;
    columns = headerRows[0].slice(1).map((c) => c.text);
  } else if (headerRows.length >= 2) {
    unitHeader = headerRows[0][0]?.text || shortNameEn;
    const bannerParts = headerRows[0]
      .slice(1)
      .map((c) => c.text)
      .filter(Boolean);
    periodBanner = bannerParts.join(" · ");
    // Expand second header row (date columns)
    const lastRow = headerRows[headerRows.length - 1];
    // If row 0 had rowspan=2 on cell 0, lastRow starts directly with date columns
    const row0FirstRowspan = headerRows[0][0]?.rowspan ?? 1;
    columns = (row0FirstRowspan >= 2 ? lastRow : lastRow.slice(1)).map((c) => c.text);
  }

  // Normalize column count to match actual data rows
  const maxDataCols = dataRows.reduce((m, r) => Math.max(m, r.cells.length), 0);
  if (columns.length === 0 && maxDataCols > 0) {
    columns = Array.from({ length: maxDataCols }, (_, i) => `期间 ${i + 1}`);
  } else if (columns.length > maxDataCols && maxDataCols > 0) {
    columns = columns.slice(0, maxDataCols);
  }

  // Ensure every row has exact column length
  for (const row of dataRows) {
    while (row.cells.length < columns.length) {
      row.cells.push({ rawText: "", numericValue: null, isNegative: false });
    }
    if (row.cells.length > columns.length && columns.length > 0) {
      row.cells = row.cells.slice(0, columns.length);
    }
  }

  return {
    statementKey,
    titleZh,
    shortNameEn,
    htmlFile,
    secTableUrl,
    unitHeader,
    periodBanner,
    columns,
    rows: dataRows,
  };
}

function getCachePath(ticker: string, accessionNumber: string): string {
  const safeAccn = accessionNumber.replace(/[^0-9A-Za-z-]/g, "");
  return path.join(CACHE_DIR, `${ticker.toUpperCase()}-${safeAccn}.json`);
}

function hydrateSnapshotGlossary(
  snapshot: SecFullFilingSnapshot
): SecFullFilingSnapshot {
  return {
    ...snapshot,
    statements: snapshot.statements.map((stmt) => ({
      ...stmt,
      rows: stmt.rows.map((row) => {
        const meta = lookupLineMeta(row.xbrlTag, row.labelEn, stmt.statementKey);
        return {
          ...row,
          labelZh: meta?.labelZh ?? row.labelZh ?? null,
          crossLinkGroup: meta?.crossLink?.group ?? row.crossLinkGroup ?? null,
        };
      }),
    })),
    notes: snapshot.notes.map((n) => ({
      ...n,
      titleZh: n.titleZh || translateNoteTitle(n.shortName),
    })),
    noteTables: snapshot.noteTables.map((n) => ({
      ...n,
      titleZh: n.titleZh || translateNoteTitle(n.shortName),
    })),
  };
}

async function readDiskCache(
  ticker: string,
  accessionNumber: string
): Promise<SecFullFilingSnapshot | null> {
  try {
    const raw = await fs.readFile(getCachePath(ticker, accessionNumber), "utf-8");
    const parsed = JSON.parse(raw) as SecFullFilingSnapshot;
    return hydrateSnapshotGlossary({ ...parsed, sourceMode: "cached-snapshot" });
  } catch {
    return null;
  }
}

async function writeDiskCache(snapshot: SecFullFilingSnapshot): Promise<void> {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(
      getCachePath(snapshot.ticker, snapshot.accessionNumber),
      JSON.stringify(snapshot, null, 2),
      "utf-8"
    );
  } catch {
    // Non-fatal in read-only runtimes
  }
}

async function readBundledNvdaSnapshot(): Promise<SecFullFilingSnapshot | null> {
  try {
    const bundledPath = path.join(process.cwd(), "src", "data", "nvda-fy2026-10k.json");
    const raw = await fs.readFile(bundledPath, "utf-8");
    const parsed = JSON.parse(raw) as SecFullFilingSnapshot;
    return hydrateSnapshotGlossary({ ...parsed, sourceMode: "bundled-verified" });
  } catch {
    return null;
  }
}

export async function fetchSecFullFiling(params: {
  ticker: string;
  form?: "10-K" | "10-Q";
  accession?: string;
}): Promise<SecFullFilingSnapshot | null> {
  const cfg: SampleCompanyConfig | undefined = SAMPLE_COMPANIES.find(
    (c) => c.ticker.toUpperCase() === params.ticker.toUpperCase()
  );
  if (!cfg) return null;

  // Fast path: bundled verified NVDA FY2026 10-K when requesting NVDA 10-K without specific different accession
  if (
    cfg.ticker === "NVDA" &&
    (!params.form || params.form === "10-K") &&
    (!params.accession || params.accession === "0001045810-26-000021")
  ) {
    const bundled = await readBundledNvdaSnapshot();
    if (bundled) return bundled;
  }

  // Check memory cache if accession is specified
  if (params.accession) {
    const memKey = `${cfg.ticker}:${params.accession}`;
    const memHit = memoryCache.get(memKey);
    if (memHit) return memHit;
    const diskHit = await readDiskCache(cfg.ticker, params.accession);
    if (diskHit) {
      memoryCache.set(memKey, diskHit);
      return diskHit;
    }
  }

  const cikNum = String(Number(cfg.cik));
  const subUrl = `https://data.sec.gov/submissions/CIK${cfg.cik}.json`;
  const subRes = await fetch(subUrl, {
    headers: SEC_HEADERS,
    signal: AbortSignal.timeout(12000),
    next: { revalidate: 3600 },
  });
  if (!subRes.ok) return null;

  const subJson = (await subRes.json()) as {
    name?: string;
    filings?: {
      recent?: {
        accessionNumber: string[];
        form: string[];
        reportDate: string[];
        filingDate: string[];
        primaryDocument: string[];
      };
    };
  };

  const recent = subJson.filings?.recent;
  if (!recent || !Array.isArray(recent.form)) return null;

  const availableFilings: SecFilingSummaryItem[] = [];
  for (let i = 0; i < recent.form.length && availableFilings.length < 8; i++) {
    const f = recent.form[i];
    if (f !== "10-K" && f !== "10-Q") continue;
    const accn = recent.accessionNumber[i];
    const accnNoDash = accn.replace(/-/g, "");
    const primaryDocument = recent.primaryDocument[i];
    availableFilings.push({
      accessionNumber: accn,
      form: f,
      reportDate: recent.reportDate[i],
      filingDate: recent.filingDate[i],
      primaryDocument,
      secDocumentUrl: `https://www.sec.gov/Archives/edgar/data/${cikNum}/${accnNoDash}/${primaryDocument}`,
      secIndexUrl: `https://www.sec.gov/Archives/edgar/data/${cikNum}/${accnNoDash}/${accn}-index.htm`,
    });
  }

  if (availableFilings.length === 0) return null;

  const chosen =
    (params.accession
      ? availableFilings.find((f) => f.accessionNumber === params.accession)
      : undefined) ||
    (params.form
      ? availableFilings.find((f) => f.form === params.form)
      : undefined) ||
    availableFilings.find((f) => f.form === "10-K") ||
    availableFilings[0];

  // Check disk/memory cache for resolved accession
  const resolvedMemKey = `${cfg.ticker}:${chosen.accessionNumber}`;
  const resolvedMem = memoryCache.get(resolvedMemKey);
  if (resolvedMem) {
    return { ...resolvedMem, availableFilings };
  }
  const resolvedDisk = await readDiskCache(cfg.ticker, chosen.accessionNumber);
  if (resolvedDisk) {
    const merged = { ...resolvedDisk, availableFilings };
    memoryCache.set(resolvedMemKey, merged);
    return merged;
  }

  const accnNoDash = chosen.accessionNumber.replace(/-/g, "");
  const archiveBase = `https://www.sec.gov/Archives/edgar/data/${cikNum}/${accnNoDash}/`;

  const sumRes = await fetch(`${archiveBase}FilingSummary.xml`, {
    headers: SEC_HEADERS,
    signal: AbortSignal.timeout(12000),
    next: { revalidate: 3600 },
  });
  if (!sumRes.ok) return null;
  const sumXml = await sumRes.text();

  const reportBlocks = sumXml.split("<Report ").slice(1).map((block) => {
    const get = (tag: string) => {
      const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "i"));
      return m ? decodeEntities(m[1]).trim() : "";
    };
    return {
      shortName: get("ShortName"),
      htmlFile: get("HtmlFileName"),
      category: get("MenuCategory"),
      role: get("Role"),
    };
  });

  // Identify primary statements dynamically (never hardcode R2/R4/R6)
  const stmtCandidates: Array<{
    key: StatementKey;
    titleZh: string;
    order: number;
    shortName: string;
    htmlFile: string;
  }> = [];
  const seenKeys = new Set<StatementKey>();

  for (const b of reportBlocks) {
    if (b.category !== "Statements" || !b.htmlFile) continue;
    const cls = classifyStatement(b.shortName, b.role);
    if (!cls) continue;
    if (cls.key === "comprehensive_income") continue; // Keep primary 4 statements uncluttered
    if (seenKeys.has(cls.key)) continue;
    seenKeys.add(cls.key);
    stmtCandidates.push({
      ...cls,
      shortName: b.shortName,
      htmlFile: b.htmlFile,
    });
  }
  stmtCandidates.sort((a, b) => a.order - b.order);

  // Fetch all primary statement HTML tables in parallel
  const parsedStatements = (
    await Promise.all(
      stmtCandidates.map(async (c) => {
        try {
          const rRes = await fetch(`${archiveBase}${c.htmlFile}`, {
            headers: SEC_HEADERS,
            signal: AbortSignal.timeout(12000),
          });
          if (!rRes.ok) return null;
          const html = await rRes.text();
          return parseSecReportTable(
            html,
            c.key,
            c.titleZh,
            c.shortName,
            c.htmlFile,
            `${archiveBase}${c.htmlFile}`
          );
        } catch {
          return null;
        }
      })
    )
  ).filter((s): s is SecStatementTable => s !== null && s.rows.length > 0);

  const notes: SecFilingNoteItem[] = reportBlocks
    .filter((b) => b.category === "Notes" && b.htmlFile)
    .map((b) => ({
      htmlFile: b.htmlFile,
      shortName: b.shortName,
      titleZh: translateNoteTitle(b.shortName),
      category: "Notes",
      secUrl: `${archiveBase}${b.htmlFile}`,
    }));

  const noteTables: SecFilingNoteItem[] = reportBlocks
    .filter((b) => b.category === "Tables" && b.htmlFile)
    .map((b) => ({
      htmlFile: b.htmlFile,
      shortName: b.shortName,
      titleZh: translateNoteTitle(b.shortName),
      category: "Tables",
      secUrl: `${archiveBase}${b.htmlFile}`,
    }));

  const snapshot: SecFullFilingSnapshot = {
    ticker: cfg.ticker,
    cik: cfg.cik,
    companyName: cfg.companyName,
    englishName: subJson.name || cfg.englishName,
    businessModel: cfg.businessModel,
    isBank: cfg.businessModel === "银行与金融",
    accessionNumber: chosen.accessionNumber,
    form: chosen.form,
    reportDate: chosen.reportDate,
    filingDate: chosen.filingDate,
    primaryDocument: chosen.primaryDocument,
    secDocumentUrl: chosen.secDocumentUrl,
    secIndexUrl: chosen.secIndexUrl,
    availableFilings,
    statements: parsedStatements,
    notes,
    noteTables,
    fetchedAt: new Date().toISOString(),
    sourceMode: "sec-live",
  };

  memoryCache.set(resolvedMemKey, snapshot);
  await writeDiskCache(snapshot);
  return snapshot;
}

/**
 * Fetches an official SEC Note or Note-Table R*.htm on demand and extracts clean
 * structured tables + readable text paragraphs for in-app inspection.
 */
export async function fetchSecNoteDetail(params: {
  ticker: string;
  accession: string;
  htmlFile: string;
}): Promise<SecNoteDetail | null> {
  const cfg = SAMPLE_COMPANIES.find(
    (c) => c.ticker.toUpperCase() === params.ticker.toUpperCase()
  );
  if (!cfg) return null;
  if (!/^R\d+\.htm$/i.test(params.htmlFile)) return null;

  const cikNum = String(Number(cfg.cik));
  const accnNoDash = params.accession.replace(/-/g, "");
  const url = `https://www.sec.gov/Archives/edgar/data/${cikNum}/${accnNoDash}/${params.htmlFile}`;

  const res = await fetch(url, {
    headers: SEC_HEADERS,
    signal: AbortSignal.timeout(12000),
    next: { revalidate: 3600 },
  });
  if (!res.ok) return null;
  const html = await res.text();

  // Extract title from outer report table th.tl
  const titleMatch = html.match(/<th[^>]*class="tl"[^>]*>([\s\S]*?)<\/th>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : params.htmlFile;

  // Extract inner nested tables (SEC Notes/Tables embed real disclosure tables inside <td class="text">)
  const tables: SecNoteDetail["tables"] = [];
  const innerTables = [...html.matchAll(/<table(?![^>]*class="report")[^>]*>([\s\S]*?)<\/table>/gi)];
  for (const [, inner] of innerTables.slice(0, 6)) {
    const trs = [...inner.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
    const parsedRows: Array<{ label: string; isHeader: boolean; isTotal: boolean; values: string[] }> = [];
    let maxCols = 0;
    for (const [, tr] of trs) {
      const cells = [...tr.matchAll(/<(th|td)[^>]*>([\s\S]*?)<\/\1>/gi)]
        .map((c) => stripTags(c[2]))
        .filter((txt, idx, arr) => txt.length > 0 || (idx > 0 && idx < arr.length - 1));
      if (cells.length < 2) continue;
      const nonEmpty = cells.filter(Boolean);
      if (nonEmpty.length === 0) continue;
      maxCols = Math.max(maxCols, nonEmpty.length);
      const isTotal = /^(total|net |subtotal)/i.test(nonEmpty[0]);
      parsedRows.push({
        label: nonEmpty[0],
        isHeader: parsedRows.length === 0,
        isTotal,
        values: nonEmpty.slice(1),
      });
    }
    if (parsedRows.length >= 2 && maxCols >= 2) {
      const header = parsedRows[0];
      tables.push({
        columns: [header.label, ...header.values],
        rows: parsedRows.slice(1, 25),
      });
    }
  }

  // Extract clean readable paragraphs from <p> or <div> blocks (up to 10 key paragraphs)
  const paragraphs: string[] = [];
  const pMatches = [...html.matchAll(/<(?:p|div)[^>]*>([\s\S]*?)<\/(?:p|div)>/gi)];
  const seen = new Set<string>();
  for (const [, inner] of pMatches) {
    if (/<table/i.test(inner) || /<div/i.test(inner)) continue;
    const text = stripTags(inner);
    if (text.length < 60 || text.length > 1400) continue;
    if (seen.has(text)) continue;
    seen.add(text);
    paragraphs.push(text);
    if (paragraphs.length >= 10) break;
  }

  return {
    htmlFile: params.htmlFile,
    title,
    secUrl: url,
    tables,
    paragraphs,
  };
}
