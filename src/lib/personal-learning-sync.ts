import { readLocalStorage, writeLocalStorage } from "./format";

export const REBALANCE_LOGS_STORAGE_KEY = "dailydesk:rebalance-logs:v1";
export const SPACED_REVIEWS_STORAGE_KEY = "dailydesk:spaced-reviews:v1";
export const SAVED_VALUATIONS_STORAGE_KEY = "dailydesk:saved-valuations:v1";
export const PREDICTION_PICKS_STORAGE_KEY = "dailydesk:prediction-picks:v1";

export interface PredictionPickRecord {
  recordId: string;
  choice: "gemini" | "gpt" | "trigger" | "not_trigger";
  pickedAt: string;
}

export interface SpacedReviewRecord {
  chapterKey: string;
  chapterTitle: string;
  firstCompletedAt: string;
  dueAt: string;
  delayedCompletedAt?: string;
  delayedDraft?: string;
}

export interface SavedCharterRecord {
  savedAt: string;
  plainText: string;
  baseCurrency: "CNY" | "USD";
}

interface PersonalStorageState {
  transferDrafts?: Record<string, string>;
  spacedReviews?: Record<string, SpacedReviewRecord>;
  savedValuations?: unknown[];
  rebalanceLogs?: unknown[];
  predictionPicks?: Record<string, PredictionPickRecord>;
  allocationCharter?: SavedCharterRecord | null;
}

const KEYS = {
  transferDrafts: "dailydesk:transfer-drafts:v1",
  spacedReviews: SPACED_REVIEWS_STORAGE_KEY,
  savedValuations: SAVED_VALUATIONS_STORAGE_KEY,
  rebalanceLogs: REBALANCE_LOGS_STORAGE_KEY,
  predictionPicks: PREDICTION_PICKS_STORAGE_KEY,
  allocationCharter: "dailydesk:allocation-charter:v1",
} as const;

export type PersonalStorageField = keyof typeof KEYS;
type CollectionField = Exclude<PersonalStorageField, "allocationCharter">;
const COLLECTIONS: CollectionField[] = [
  "transferDrafts", "spacedReviews", "savedValuations", "rebalanceLogs", "predictionPicks",
];
const FIELDS: PersonalStorageField[] = [...COLLECTIONS, "allocationCharter"];
const QUEUE_KEY = "dailydesk:pending-personal-storage:v3";
const IMPORTED_KEY = "dailydesk:imported-personal-storage:v3";
const CHANGE_EVENT = "dailydesk:personal-storage-changed";

type EntryChanges = Record<string, unknown>;
export type PersonalStorageChanges = Partial<Record<CollectionField, EntryChanges>> & {
  allocationCharter?: SavedCharterRecord | null;
};

function entriesFor(value: unknown): Map<string, unknown> {
  if (Array.isArray(value)) {
    return new Map(value.flatMap(entry =>
      entry && typeof entry.id === "string" ? [[entry.id, entry]] : []
    ));
  }
  if (value && typeof value === "object") return new Map(Object.entries(value));
  return new Map();
}

function sameValue(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function mergeReview(a: SpacedReviewRecord | undefined, b: SpacedReviewRecord): SpacedReviewRecord {
  if (!a) return b;
  const schedule = a.firstCompletedAt <= b.firstCompletedAt ? a : b;
  const completed = a.delayedCompletedAt ? a : b;
  return {
    ...b,
    firstCompletedAt: schedule.firstCompletedAt,
    dueAt: schedule.dueAt,
    delayedCompletedAt: completed.delayedCompletedAt,
    delayedDraft: completed.delayedCompletedAt ? completed.delayedDraft : b.delayedDraft,
  };
}

export function applyPersonalStorageChanges<T extends PersonalStorageState>(
  state: T,
  changes: PersonalStorageChanges
): T {
  const next = { ...state };
  for (const field of COLLECTIONS) {
    const incoming = changes[field];
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) continue;
    const entries = entriesFor(state[field]);
    for (const [id, value] of Object.entries(incoming)) {
      if (value === null) {
        entries.delete(id);
      } else if (field === "transferDrafts" && typeof value === "string") {
        entries.set(id, value);
      } else if (field === "spacedReviews") {
        const review = value as Partial<SpacedReviewRecord> | undefined;
        if (review?.chapterKey !== id || typeof review.chapterTitle !== "string" ||
            !Number.isFinite(Date.parse(review.firstCompletedAt ?? "")) ||
            !Number.isFinite(Date.parse(review.dueAt ?? ""))) continue;
        entries.set(id, mergeReview(entries.get(id) as SpacedReviewRecord | undefined, review as SpacedReviewRecord));
      } else if (field === "predictionPicks") {
        const pick = value as Partial<PredictionPickRecord> | undefined;
        if (pick?.recordId !== id || !pick.choice ||
            !["gemini", "gpt", "trigger", "not_trigger"].includes(pick.choice) ||
            typeof pick.pickedAt !== "string") continue;
        const pickedAt = Date.parse(pick.pickedAt);
        const previous = entries.get(id) as PredictionPickRecord | undefined;
        const previousAt = Date.parse(previous?.pickedAt ?? "");
        if (Number.isFinite(pickedAt) && (!Number.isFinite(previousAt) || pickedAt >= previousAt)) {
          entries.set(id, { recordId: id, choice: pick.choice, pickedAt: pick.pickedAt } satisfies PredictionPickRecord);
        }
      } else if (field === "savedValuations" || field === "rebalanceLogs") {
        if ((value as { id?: unknown })?.id === id) entries.set(id, value);
      }
    }

    if (field === "transferDrafts") {
      next.transferDrafts = Object.fromEntries(entries) as Record<string, string>;
    } else if (field === "spacedReviews") {
      next.spacedReviews = Object.fromEntries(entries) as Record<string, SpacedReviewRecord>;
    } else if (field === "predictionPicks") {
      next.predictionPicks = Object.fromEntries(entries) as Record<string, PredictionPickRecord>;
    } else {
      const timestamp = field === "savedValuations" ? "savedAt" : "recordedAt";
      const dateOf = (entry: unknown) => String((entry as Record<string, unknown>)?.[timestamp] ?? "");
      next[field] = [...entries.values()].sort((a, b) => dateOf(b).localeCompare(dateOf(a)));
    }
  }
  const charter = changes.allocationCharter;
  if (charter === null || (typeof charter?.savedAt === "string" &&
    typeof charter.plainText === "string" && ["CNY", "USD"].includes(charter.baseCurrency))) {
    next.allocationCharter = charter;
  }
  return next;
}

export function readPersonalStorage<T>(field: PersonalStorageField, fallback: T): T {
  return readLocalStorage(KEYS[field], fallback);
}

export function readPersonalStorageSnapshot(field: PersonalStorageField): string | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(KEYS[field]);
  } catch {
    return null;
  }
}

export function subscribePersonalStorage(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === QUEUE_KEY || FIELDS.some(field => KEYS[field] === event.key)) listener();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, listener);
  };
}

export function pendingPersonalStorageChanges(): PersonalStorageChanges {
  return readLocalStorage(QUEUE_KEY, {});
}

export function writePersonalStorage<T>(field: PersonalStorageField, value: T): void {
  const previous = readPersonalStorage<unknown>(field, null);
  if (sameValue(previous, value)) return;
  const pending = pendingPersonalStorageChanges();
  if (field === "allocationCharter") {
    pending.allocationCharter = value as SavedCharterRecord | null;
  } else {
    const oldEntries = entriesFor(previous);
    const newEntries = entriesFor(value);
    const delta = new Map(entriesFor(pending[field]));
    for (const [id, entry] of oldEntries) {
      if (!newEntries.has(id)) delta.set(id, null);
      else if (!sameValue(entry, newEntries.get(id))) delta.set(id, newEntries.get(id));
    }
    for (const [id, entry] of newEntries) {
      if (!oldEntries.has(id)) delta.set(id, entry);
    }
    pending[field] = Object.fromEntries(delta);
  }
  writeLocalStorage(KEYS[field], value);
  writeLocalStorage(QUEUE_KEY, pending);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function acknowledgePersonalStorageChanges(sent: PersonalStorageChanges): void {
  const pending = pendingPersonalStorageChanges();
  for (const field of COLLECTIONS) {
    const delta = entriesFor(pending[field]);
    for (const [id, value] of entriesFor(sent[field])) {
      if (sameValue(delta.get(id), value)) delta.delete(id);
    }
    if (delta.size > 0) pending[field] = Object.fromEntries(delta);
    else delete pending[field];
  }
  if (sameValue(pending.allocationCharter, sent.allocationCharter)) delete pending.allocationCharter;
  writeLocalStorage(QUEUE_KEY, pending);
}

export function restorePersonalStorage(serverState: PersonalStorageState | null): void {
  const pending = pendingPersonalStorageChanges();
  const server = serverState ?? {};
  if (!readLocalStorage(IMPORTED_KEY, false)) {
    for (const field of COLLECTIONS) {
      const remote = entriesFor(server[field]);
      const unsynced = entriesFor(pending[field]);
      for (const [id, entry] of entriesFor(readPersonalStorage(field, null))) {
        if (!remote.has(id) && !unsynced.has(id)) unsynced.set(id, entry);
      }
      if (unsynced.size > 0) pending[field] = Object.fromEntries(unsynced);
    }
    const legacyCharter = readPersonalStorage<SavedCharterRecord | null>("allocationCharter", null);
    if (legacyCharter && !server.allocationCharter && pending.allocationCharter === undefined) {
      pending.allocationCharter = legacyCharter;
    }
    writeLocalStorage(QUEUE_KEY, pending);
    writeLocalStorage(IMPORTED_KEY, true);
  }
  const next = applyPersonalStorageChanges(server, pending);
  for (const field of FIELDS) {
    // Older servers can omit newly synced fields until their first write.
    if (next[field] !== undefined) writeLocalStorage(KEYS[field], next[field]);
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
