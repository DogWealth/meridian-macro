"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  readPersonalStorage,
  readPersonalStorageSnapshot,
  subscribePersonalStorage,
  writePersonalStorage,
  type PersonalStorageField,
} from "@/lib/personal-learning-sync";

export function usePersonalStorage<T>(field: PersonalStorageField, fallback: T) {
  const getSnapshot = useCallback(() => readPersonalStorageSnapshot(field), [field]);
  const raw = useSyncExternalStore(subscribePersonalStorage, getSnapshot, () => null);
  const value = useMemo(() => {
    try {
      return raw === null ? fallback : JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }, [fallback, raw]);
  const setValue = useCallback((update: (previous: T) => T) => {
    const previous = readPersonalStorage(field, fallback);
    const next = update(previous);
    if (previous !== next) writePersonalStorage(field, next);
  }, [fallback, field]);
  return [value, setValue] as const;
}
