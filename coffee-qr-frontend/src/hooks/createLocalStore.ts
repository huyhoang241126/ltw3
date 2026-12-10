import { useCallback, useSyncExternalStore } from 'react';
import { readJson, removeKey, writeJson } from '../utils/storage';

/**
 * Store nhỏ đồng bộ localStorage giữa các component (và giữa các tab)
 * dựa trên useSyncExternalStore.
 */
const listeners = new Map<string, Set<() => void>>();
const snapshotCache = new Map<string, { raw: string | null; value: unknown }>();

function notify(key: string) {
  listeners.get(key)?.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key) notify(event.key);
  });
}

function getSnapshot<T>(key: string, isValid: (v: unknown) => v is T, fallback: T): T {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    raw = null;
  }
  const cached = snapshotCache.get(key);
  if (cached && cached.raw === raw) return cached.value as T;
  const value = raw === null ? fallback : (readJson(key, isValid) ?? fallback);
  snapshotCache.set(key, { raw, value });
  return value;
}

export function setLocalValue(key: string, value: unknown) {
  writeJson(key, value);
  notify(key);
}

export function clearLocalValue(key: string) {
  removeKey(key);
  notify(key);
}

export function useLocalValue<T>(key: string, isValid: (v: unknown) => v is T, fallback: T) {
  const subscribe = useCallback(
    (listener: () => void) => {
      const set = listeners.get(key) ?? new Set();
      set.add(listener);
      listeners.set(key, set);
      return () => set.delete(listener);
    },
    [key],
  );
  const value = useSyncExternalStore(subscribe, () => getSnapshot(key, isValid, fallback));
  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = getSnapshot(key, isValid, fallback);
      const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
      setLocalValue(key, resolved);
    },
    [key, isValid, fallback],
  );
  const clear = useCallback(() => clearLocalValue(key), [key]);
  return [value, setValue, clear] as const;
}
