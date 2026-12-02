import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import {
  listBriefings,
  normalizeIndustryDeepNotes,
  normalizeIndustryRipples,
} from "./briefings-store";
import { getStorageMode } from "./inbox-store";
import { INDUSTRY_IDS } from "./types";
import type {
  BriefingIndustryDeepNote,
  BriefingIndustryRipple,
  DailyBriefing,
  IndustryFeatureArticle,
  IndustryId,
  StorageMode,
} from "./types";

export interface StoredIndustryDeepNote extends BriefingIndustryDeepNote {
  id: string;
  briefingId: string;
  editionDate: string;
  briefingHeadline: string;
  addedAt: string;
}

export interface StoredIndustryRipple extends BriefingIndustryRipple {
  briefingId: string;
  editionDate: string;
  briefingHeadline: string;
  addedAt: string;
}

export interface IndustryEvolutionDataset {
  notesByIndustry: Record<IndustryId, StoredIndustryDeepNote[]>;
  ripplesByIndustry: Record<IndustryId, StoredIndustryRipple[]>;
  articlesByIndustry: Record<IndustryId, IndustryFeatureArticle[]>;
  allArticles: IndustryFeatureArticle[];
  stats: {
    totalNotes: number;
    totalRipples: number;
    totalArticles: number;
    coveredIndustries: number;
    lastUpdatedAt: string | null;
  };
  storageMode: StorageMode;
}

interface StoredIndustryInsights {
  notes: StoredIndustryDeepNote[];
  ripples: StoredIndustryRipple[];
  articles?: IndustryFeatureArticle[];
  lastUpdatedAt: string | null;
}

interface StoredIndustrySnapshot {
  insights: StoredIndustryInsights;
  redisValue?: string;
}

const REDIS_KEY = "dailydesk:industry-notes:v1";
// The write queue is process-local. Redis also checks the snapshot before replacing it.
const REDIS_COMPARE_AND_SET = [
  'if (redis.call("GET", KEYS[1]) or "") ~= ARGV[1] then return 0 end',
  'redis.call("SET", KEYS[1], ARGV[2])',
  "return 1",
].join("\n");
const LOCAL_FILE_PATH = path.join(process.cwd(), ".data", "industry-notes.json");
const MAX_NOTES = 200;
const MAX_RIPPLES = 150;
const MAX_ARTICLES = 80;
const EMPTY_INSIGHTS: StoredIndustryInsights = {
  notes: [],
  ripples: [],
  lastUpdatedAt: null,
};

const globalStore = globalThis as unknown as {
  __dailyDeskIndustryInsights?: StoredIndustryInsights;
  __dailyDeskIndustryWriteChain?: Promise<void>;
};

function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const base = globalStore.__dailyDeskIndustryWriteChain ?? Promise.resolve();
  const next = base.then(task, task);
  globalStore.__dailyDeskIndustryWriteChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function redisRequest(command: unknown[]): Promise<unknown> {
  const url = process.env.UPSTASH_REDIS_REST_URL!;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN!;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Upstash Redis error: HTTP ${response.status}`);
  }
  const data = (await response.json()) as { result: unknown; error?: string };
  if (data.error) throw new Error(`Upstash Redis error: ${data.error}`);
  return data.result;
}

function parseStoredInsights(raw: string): StoredIndustryInsights {
  const data = JSON.parse(raw) as StoredIndustryInsights | null;
  if (!data || !Array.isArray(data.notes) || !Array.isArray(data.ripples)) {
    throw new Error("Invalid stored industry insights");
  }
  return {
    notes: data.notes,
    ripples: data.ripples,
    // Legacy articles may lack briefing links. Keep them readable and deletable.
    articles: Array.isArray(data.articles) ? data.articles : undefined,
    lastUpdatedAt: typeof data.lastUpdatedAt === "string" ? data.lastUpdatedAt : null,
  };
}

async function readStoredInsights(): Promise<StoredIndustrySnapshot> {
  const mode = getStorageMode();
  if (mode === "upstash-redis") {
    const raw = await redisRequest(["GET", REDIS_KEY]);
    return {
      insights: typeof raw === "string" ? parseStoredInsights(raw) : EMPTY_INSIGHTS,
      redisValue: typeof raw === "string" ? raw : "",
    };
  }
  if (mode === "local-file") {
    try {
      return { insights: parseStoredInsights(await fs.readFile(LOCAL_FILE_PATH, "utf-8")) };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return { insights: EMPTY_INSIGHTS };
      throw error;
    }
  }
  return { insights: globalStore.__dailyDeskIndustryInsights ?? EMPTY_INSIGHTS };
}

async function tryWriteStoredInsights(
  previous: StoredIndustrySnapshot,
  insights: StoredIndustryInsights
): Promise<boolean> {
  if (previous.redisValue !== undefined) {
    const written = await redisRequest([
      "EVAL", REDIS_COMPARE_AND_SET, 1, REDIS_KEY, previous.redisValue, JSON.stringify(insights),
    ]);
    if (written !== 1) return false;
  } else if (getStorageMode() === "local-file") {
    await fs.mkdir(path.dirname(LOCAL_FILE_PATH), { recursive: true });
    const temporaryPath = `${LOCAL_FILE_PATH}.${randomUUID()}.tmp`;
    try {
      await fs.writeFile(temporaryPath, JSON.stringify(insights, null, 2), "utf-8");
      await fs.rename(temporaryPath, LOCAL_FILE_PATH);
    } catch (error) {
      await fs.rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
  }
  globalStore.__dailyDeskIndustryInsights = insights;
  return true;
}

function updateStoredInsights<T>(
  update: (stored: StoredIndustryInsights) => { insights: StoredIndustryInsights; result: T }
): Promise<T> {
  return enqueueWrite(async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const previous = await readStoredInsights();
      const { insights, result } = update(previous.insights);
      if (insights === previous.insights || await tryWriteStoredInsights(previous, insights)) {
        return result;
      }
    }
    throw new Error("Industry insights changed concurrently");
  });
}

function rippleKey(ripple: StoredIndustryRipple): string {
  return `${ripple.briefingId}::${ripple.id}`;
}

function newestFirst(
  a: StoredIndustryDeepNote | StoredIndustryRipple,
  b: StoredIndustryDeepNote | StoredIndustryRipple
): number {
  return b.editionDate.localeCompare(a.editionDate) || b.addedAt.localeCompare(a.addedAt);
}

function newestArticleFirst(a: IndustryFeatureArticle, b: IndustryFeatureArticle): number {
  return b.editionDate.localeCompare(a.editionDate) ||
    Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

function isIndustryId(value: unknown): value is IndustryId {
  return INDUSTRY_IDS.some((id) => id === value);
}

function isEditionDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isThreeColumnRow(value: unknown): boolean {
  return Array.isArray(value) && value.length === 3 &&
    value.every((cell) => typeof cell === "string");
}

export function validateIndustryArticlePayload(
  raw: unknown
): { ok: true; article: IndustryFeatureArticle } | { ok: false; error: string } {
  if (!isRecord(raw)) return { ok: false, error: "Expected an article object" };

  for (const field of ["id", "title", "subtitle", "everydayHook"] as const) {
    if (!isNonEmptyString(raw[field])) {
      return { ok: false, error: `${field} must be a non-empty string` };
    }
  }
  if (!isIndustryId(raw.industryId)) return { ok: false, error: "Invalid industryId" };
  if (!isEditionDate(raw.editionDate)) {
    return { ok: false, error: "editionDate must be a valid YYYY-MM-DD date" };
  }
  if (typeof raw.publishedAt !== "string" || !Number.isFinite(Date.parse(raw.publishedAt))) {
    return { ok: false, error: "publishedAt must be a valid date-time" };
  }
  if (typeof raw.readingMinutes !== "number" ||
      !Number.isFinite(raw.readingMinutes) || raw.readingMinutes <= 0) {
    return { ok: false, error: "readingMinutes must be a positive number" };
  }
  if (raw.source !== "builtin" && raw.source !== "scheduled" && raw.source !== "manual") {
    return { ok: false, error: "source must be builtin, scheduled, or manual" };
  }

  if (!Array.isArray(raw.sections) || raw.sections.length === 0) {
    return { ok: false, error: "sections must be a non-empty array" };
  }
  for (const [index, section] of raw.sections.entries()) {
    const field = `sections[${index}]`;
    if (!isRecord(section) || !isNonEmptyString(section.id) || !isNonEmptyString(section.heading) ||
        !Array.isArray(section.paragraphs) || section.paragraphs.length === 0 ||
        !section.paragraphs.every(isNonEmptyString)) {
      return { ok: false, error: `${field} requires id, heading, and non-empty paragraphs` };
    }
    if (!isOptionalString(section.lifeAnalogy)) {
      return { ok: false, error: `${field}.lifeAnalogy must be a string` };
    }

    const { formulaBlock, comparisonTable } = section;
    if (formulaBlock !== undefined && (
      !isRecord(formulaBlock) || !isNonEmptyString(formulaBlock.title) ||
      !isNonEmptyString(formulaBlock.formula) || !isOptionalString(formulaBlock.boundaryNote) ||
      !Array.isArray(formulaBlock.variableNotes) || !formulaBlock.variableNotes.every((note) =>
        isRecord(note) && isNonEmptyString(note.symbol) && isNonEmptyString(note.meaning)
      )
    )) {
      return { ok: false, error: `${field}.formulaBlock requires title, formula, and valid variableNotes` };
    }
    if (comparisonTable !== undefined && (
      !isRecord(comparisonTable) || !isNonEmptyString(comparisonTable.title) ||
      !isThreeColumnRow(comparisonTable.columns) || !Array.isArray(comparisonTable.rows) ||
      !comparisonTable.rows.every(isThreeColumnRow)
    )) {
      return { ok: false, error: `${field}.comparisonTable requires a title and three columns per row` };
    }
  }

  if (!Array.isArray(raw.howToWatchInLife) || !raw.howToWatchInLife.every((item) =>
    isRecord(item) && isNonEmptyString(item.signal) &&
    isNonEmptyString(item.whatItMeans) && isNonEmptyString(item.whereToSee)
  )) {
    return { ok: false, error: "howToWatchInLife must be an array of signal, whatItMeans, and whereToSee entries" };
  }
  if (!Array.isArray(raw.terms) || !raw.terms.every((term) =>
    isRecord(term) && isNonEmptyString(term.id) && isNonEmptyString(term.term) &&
    isNonEmptyString(term.shortDefinition) && isOptionalString(term.englishTerm) &&
    isOptionalString(term.intuitionNote) && (term.aliases === undefined ||
      (Array.isArray(term.aliases) && term.aliases.every(isNonEmptyString)))
  )) {
    return { ok: false, error: "terms must be an array of valid glossary entries" };
  }

  const { bridgeToBriefing, relatedIndustryIds } = raw;
  if (!isRecord(bridgeToBriefing)) {
    return { ok: false, error: "bridgeToBriefing must be an object" };
  }
  if (!isNonEmptyString(bridgeToBriefing.briefingId)) {
    return { ok: false, error: "bridgeToBriefing.briefingId must be a non-empty string" };
  }
  if (!isEditionDate(bridgeToBriefing.editionDate)) {
    return { ok: false, error: "bridgeToBriefing.editionDate must be a valid YYYY-MM-DD date" };
  }
  if (!isNonEmptyString(bridgeToBriefing.note)) {
    return { ok: false, error: "bridgeToBriefing.note must be a non-empty string" };
  }
  if (relatedIndustryIds !== undefined &&
    (!Array.isArray(relatedIndustryIds) || !relatedIndustryIds.every(isIndustryId))) {
    return { ok: false, error: "relatedIndustryIds must contain valid industry IDs" };
  }

  const article = raw as unknown as IndustryFeatureArticle;
  return {
    ok: true,
    article: {
      ...article,
      bridgeToBriefing: { ...article.bridgeToBriefing, briefingId: bridgeToBriefing.briefingId.trim() },
    },
  };
}

export async function upsertIndustryFeatureArticle(
  article: IndustryFeatureArticle
): Promise<{ action: "created" | "updated"; article: IndustryFeatureArticle }> {
  return updateStoredInsights((stored) => {
    const articlesById = new Map((stored.articles ?? []).map((item) => [item.id, item]));
    const action = articlesById.has(article.id) ? "updated" : "created";
    articlesById.set(article.id, article);

    return {
      insights: {
        ...stored,
        articles: [...articlesById.values()].sort(newestArticleFirst).slice(0, MAX_ARTICLES),
        lastUpdatedAt: new Date().toISOString(),
      },
      result: { action, article },
    };
  });
}

export async function deleteIndustryFeatureArticle(
  articleId: string
): Promise<{ deleted: boolean; articleId: string; remainingArticles: number }> {
  return updateStoredInsights((stored) => {
    const articles = stored.articles ?? [];
    const remaining = articles.filter((article) => article.id !== articleId);
    const deleted = remaining.length !== articles.length;
    return {
      insights: deleted
        ? { ...stored, articles: remaining, lastUpdatedAt: new Date().toISOString() }
        : stored,
      result: { deleted, articleId, remainingArticles: remaining.length },
    };
  });
}

function mergeIndustryInsights(
  stored: StoredIndustryInsights,
  briefings: DailyBriefing[],
  syncedAt?: string
): StoredIndustryInsights {
  const notesById = new Map(stored.notes.map((note) => [note.id, note]));
  const ripplesByKey = new Map(stored.ripples.map((ripple) => [rippleKey(ripple), ripple]));

  for (const briefing of briefings) {
    const { id: briefingId, editionDate, headline: briefingHeadline } = briefing;
    const origin = { briefingId, editionDate, briefingHeadline };
    const addedAt = syncedAt ?? briefing.publishedAt;

    for (const note of normalizeIndustryDeepNotes(briefing.industryDeepNotes) ?? []) {
      const id = `${briefingId}::${note.industryId}::${note.headline}`;
      notesById.set(id, {
        ...note,
        ...origin,
        id,
        addedAt: notesById.get(id)?.addedAt ?? addedAt,
      });
    }

    for (const ripple of normalizeIndustryRipples(briefing.industryRipples) ?? []) {
      const key = `${briefingId}::${ripple.id}`;
      ripplesByKey.set(key, {
        ...ripple,
        ...origin,
        addedAt: ripplesByKey.get(key)?.addedAt ?? addedAt,
      });
    }
  }

  const notes = [...notesById.values()].sort(newestFirst).slice(0, MAX_NOTES);
  const ripples = [...ripplesByKey.values()].sort(newestFirst).slice(0, MAX_RIPPLES);
  if (
    JSON.stringify(notes) === JSON.stringify(stored.notes) &&
    JSON.stringify(ripples) === JSON.stringify(stored.ripples)
  ) {
    return stored;
  }

  return { ...stored, notes, ripples, lastUpdatedAt: syncedAt ?? new Date().toISOString() };
}

export async function syncBriefingIndustryInsights(
  briefing: DailyBriefing
): Promise<{ addedNotes: number; addedRipples: number }> {
  if (!briefing.industryDeepNotes?.length && !briefing.industryRipples?.length) {
    return { addedNotes: 0, addedRipples: 0 };
  }

  return updateStoredInsights((stored) => {
    const merged = mergeIndustryInsights(stored, [briefing], new Date().toISOString());
    if (merged === stored) return { insights: stored, result: { addedNotes: 0, addedRipples: 0 } };

    const existingNotes = new Set(stored.notes.map((note) => note.id));
    const existingRipples = new Set(stored.ripples.map(rippleKey));
    return {
      insights: merged,
      result: {
        addedNotes: merged.notes.filter((note) => !existingNotes.has(note.id)).length,
        addedRipples: merged.ripples.filter((ripple) => !existingRipples.has(rippleKey(ripple))).length,
      },
    };
  });
}

function emptyIndustryGroups<T>(): Record<IndustryId, T[]> {
  return Object.fromEntries<T[]>(INDUSTRY_IDS.map((id) => [id, []])) as Record<IndustryId, T[]>;
}

export async function listIndustryEvolutionDataset(): Promise<IndustryEvolutionDataset> {
  return enqueueWrite(async () => {
    const [stored, briefings] = await Promise.all([
      readStoredInsights().catch(() => null),
      listBriefings(),
    ]);
    const baseline = stored?.insights ?? globalStore.__dailyDeskIndustryInsights ?? EMPTY_INSIGHTS;
    const merged = mergeIndustryInsights(baseline, briefings);
    if (stored) {
      globalStore.__dailyDeskIndustryInsights = stored.insights;
      if (merged !== stored.insights) await tryWriteStoredInsights(stored, merged).catch(() => {});
    }

    const notesByIndustry = emptyIndustryGroups<StoredIndustryDeepNote>();
    const ripplesByIndustry = emptyIndustryGroups<StoredIndustryRipple>();
    const articlesByIndustry = emptyIndustryGroups<IndustryFeatureArticle>();
    const allArticles = [...(merged.articles ?? [])].sort(newestArticleFirst);
    for (const article of allArticles) articlesByIndustry[article.industryId].push(article);
    for (const note of merged.notes) notesByIndustry[note.industryId].push(note);
    for (const ripple of merged.ripples) {
      for (const id of new Set([ripple.triggerIndustryId, ...ripple.affectedIndustryIds])) {
        ripplesByIndustry[id].push(ripple);
      }
    }

    return {
      notesByIndustry,
      ripplesByIndustry,
      articlesByIndustry,
      allArticles,
      stats: {
        totalNotes: merged.notes.length,
        totalRipples: merged.ripples.length,
        totalArticles: allArticles.length,
        coveredIndustries: INDUSTRY_IDS.filter(
          (id) => notesByIndustry[id].length > 0 || ripplesByIndustry[id].length > 0 ||
            articlesByIndustry[id].length > 0
        ).length,
        lastUpdatedAt: merged.lastUpdatedAt,
      },
      storageMode: getStorageMode(),
    };
  });
}
