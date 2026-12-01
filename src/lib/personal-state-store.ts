import fs from "fs/promises";
import path from "path";
import {
  applyPersonalStorageChanges,
  type PersonalStorageChanges,
  type PredictionPickRecord,
  type SavedCharterRecord,
  type SpacedReviewRecord,
} from "./personal-learning-sync";
import type {
  DrillUserAttempt,
  QuickLink,
  QuickNote,
  TodoItem,
} from "./types";

export interface PersonalLearningState {
  version: 1;
  updatedAt: string;
  attempts: Record<string, DrillUserAttempt>;
  masteredLessonIds: string[];
  notes: QuickNote[];
  todos: TodoItem[];
  links: QuickLink[];
  transferDrafts: Record<string, string>;
  allocationCharter?: SavedCharterRecord | null;
  spacedReviews?: Record<string, SpacedReviewRecord>;
  predictionPicks?: Record<string, PredictionPickRecord>;
  savedValuations?: unknown[];
  rebalanceLogs?: unknown[];
}

export type PersonalStatePatch = Partial<Omit<PersonalLearningState, "version" | "updatedAt">> & {
  storageChanges?: PersonalStorageChanges;
};

const DATA_DIR = path.join(process.cwd(), ".data");
const STATE_PATH = path.join(DATA_DIR, "personal-state.json");

let writeQueue: Promise<unknown> = Promise.resolve();

function enqueueWrite<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
}

function mergeAttempts(
  existing: Record<string, DrillUserAttempt>,
  incoming: Record<string, DrillUserAttempt>
): Record<string, DrillUserAttempt> {
  const merged = new Map(Object.entries(existing));
  for (const [id, attempt] of Object.entries(incoming)) {
    const previous = merged.get(id);
    const answer = previous?.submittedAnswer;
    merged.set(id, {
      ...previous,
      ...attempt,
      ...(answer !== undefined ? {
        submittedAnswer: answer,
        userAnswer: answer,
        completedAt: previous?.completedAt,
      } : {}),
    });
  }
  return Object.fromEntries(merged);
}

export async function readPersonalState(): Promise<PersonalLearningState | null> {
  try {
    const raw = await fs.readFile(STATE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<PersonalLearningState>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      version: 1,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
      attempts:
        parsed.attempts && typeof parsed.attempts === "object"
          ? parsed.attempts
          : {},
      masteredLessonIds: Array.isArray(parsed.masteredLessonIds)
        ? parsed.masteredLessonIds
        : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      todos: Array.isArray(parsed.todos) ? parsed.todos : [],
      links: Array.isArray(parsed.links) ? parsed.links : [],
      transferDrafts:
        parsed.transferDrafts && typeof parsed.transferDrafts === "object"
          ? parsed.transferDrafts
          : {},
      allocationCharter: parsed.allocationCharter ?? null,
      spacedReviews:
        parsed.spacedReviews && typeof parsed.spacedReviews === "object"
          ? parsed.spacedReviews
          : {},
      predictionPicks:
        parsed.predictionPicks && typeof parsed.predictionPicks === "object"
          ? parsed.predictionPicks
          : {},
      savedValuations: Array.isArray(parsed.savedValuations)
        ? parsed.savedValuations
        : [],
      rebalanceLogs: Array.isArray(parsed.rebalanceLogs)
        ? parsed.rebalanceLogs
        : [],
    };
  } catch {
    return null;
  }
}

export async function savePersonalState(
  patch: PersonalStatePatch
): Promise<PersonalLearningState> {
  return enqueueWrite(async () => {
    const existing = (await readPersonalState()) ?? {
      version: 1 as const,
      updatedAt: new Date().toISOString(),
      attempts: {},
      masteredLessonIds: [],
      notes: [],
      todos: [],
      links: [],
      transferDrafts: {},
      allocationCharter: null,
    };

    const merged = applyPersonalStorageChanges<PersonalLearningState>({
      version: 1,
      updatedAt: new Date().toISOString(),
      attempts:
        patch.attempts !== undefined
          ? mergeAttempts(existing.attempts, patch.attempts)
          : existing.attempts,
      masteredLessonIds:
        patch.masteredLessonIds !== undefined
          ? Array.from(new Set(patch.masteredLessonIds))
          : existing.masteredLessonIds,
      notes: patch.notes !== undefined ? patch.notes : existing.notes,
      todos: patch.todos !== undefined ? patch.todos : existing.todos,
      links: patch.links !== undefined ? patch.links : existing.links,
      transferDrafts:
        patch.transferDrafts !== undefined
          ? { ...existing.transferDrafts, ...patch.transferDrafts }
          : existing.transferDrafts,
      allocationCharter:
        patch.allocationCharter !== undefined
          ? patch.allocationCharter
          : existing.allocationCharter,
      spacedReviews:
        patch.spacedReviews !== undefined
          ? { ...(existing.spacedReviews ?? {}), ...patch.spacedReviews }
          : existing.spacedReviews ?? {},
      predictionPicks:
        patch.predictionPicks !== undefined
          ? { ...(existing.predictionPicks ?? {}), ...patch.predictionPicks }
          : existing.predictionPicks ?? {},
      savedValuations:
        patch.savedValuations !== undefined
          ? patch.savedValuations
          : existing.savedValuations ?? [],
      rebalanceLogs:
        patch.rebalanceLogs !== undefined
          ? patch.rebalanceLogs
          : existing.rebalanceLogs ?? [],
    }, patch.storageChanges ?? {});

    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpPath = `${STATE_PATH}.tmp.${process.pid}.${Date.now()}`;
    await fs.writeFile(tmpPath, JSON.stringify(merged, null, 2), "utf-8");
    await fs.rename(tmpPath, STATE_PATH);
    return merged;
  });
}
