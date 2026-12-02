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
  stats: {
    totalNotes: number;
    totalRipples: number;
    coveredIndustries: number;
    lastUpdatedAt: string | null;
  };
  storageMode: StorageMode;
}

interface StoredIndustryInsights {
  notes: StoredIndustryDeepNote[];
  ripples: StoredIndustryRipple[];
  lastUpdatedAt: string | null;
}

const REDIS_KEY = "dailydesk:industry-notes:v1";
const LOCAL_FILE_PATH = path.join(process.cwd(), ".data", "industry-notes.json");
const MAX_NOTES = 200;
const MAX_RIPPLES = 150;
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
    lastUpdatedAt: typeof data.lastUpdatedAt === "string" ? data.lastUpdatedAt : null,
  };
}

async function readStoredInsights(): Promise<StoredIndustryInsights> {
  const mode = getStorageMode();
  if (mode === "upstash-redis") {
    const raw = await redisRequest(["GET", REDIS_KEY]);
    return typeof raw === "string" ? parseStoredInsights(raw) : EMPTY_INSIGHTS;
  }
  if (mode === "local-file") {
    try {
      return parseStoredInsights(await fs.readFile(LOCAL_FILE_PATH, "utf-8"));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return EMPTY_INSIGHTS;
      throw error;
    }
  }
  return globalStore.__dailyDeskIndustryInsights ?? EMPTY_INSIGHTS;
}

async function writeStoredInsights(insights: StoredIndustryInsights): Promise<void> {
  const mode = getStorageMode();
  if (mode === "upstash-redis") {
    await redisRequest(["SET", REDIS_KEY, JSON.stringify(insights)]);
  }
  if (mode === "local-file") {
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

  return { notes, ripples, lastUpdatedAt: syncedAt ?? new Date().toISOString() };
}

export async function syncBriefingIndustryInsights(
  briefing: DailyBriefing
): Promise<{ addedNotes: number; addedRipples: number }> {
  if (!briefing.industryDeepNotes?.length && !briefing.industryRipples?.length) {
    return { addedNotes: 0, addedRipples: 0 };
  }

  return enqueueWrite(async () => {
    const stored = await readStoredInsights();
    const merged = mergeIndustryInsights(stored, [briefing], new Date().toISOString());
    if (merged === stored) return { addedNotes: 0, addedRipples: 0 };

    await writeStoredInsights(merged);
    const existingNotes = new Set(stored.notes.map((note) => note.id));
    const existingRipples = new Set(stored.ripples.map(rippleKey));
    return {
      addedNotes: merged.notes.filter((note) => !existingNotes.has(note.id)).length,
      addedRipples: merged.ripples.filter((ripple) => !existingRipples.has(rippleKey(ripple))).length,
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
    const baseline = stored ?? globalStore.__dailyDeskIndustryInsights ?? EMPTY_INSIGHTS;
    const merged = mergeIndustryInsights(baseline, briefings);
    if (stored) {
      globalStore.__dailyDeskIndustryInsights = stored;
      if (merged !== stored) await writeStoredInsights(merged).catch(() => {});
    }

    const notesByIndustry = emptyIndustryGroups<StoredIndustryDeepNote>();
    const ripplesByIndustry = emptyIndustryGroups<StoredIndustryRipple>();
    for (const note of merged.notes) notesByIndustry[note.industryId].push(note);
    for (const ripple of merged.ripples) {
      for (const id of new Set([ripple.triggerIndustryId, ...ripple.affectedIndustryIds])) {
        ripplesByIndustry[id].push(ripple);
      }
    }

    return {
      notesByIndustry,
      ripplesByIndustry,
      stats: {
        totalNotes: merged.notes.length,
        totalRipples: merged.ripples.length,
        coveredIndustries: INDUSTRY_IDS.filter(
          (id) => notesByIndustry[id].length > 0 || ripplesByIndustry[id].length > 0
        ).length,
        lastUpdatedAt: merged.lastUpdatedAt,
      },
      storageMode: getStorageMode(),
    };
  });
}
