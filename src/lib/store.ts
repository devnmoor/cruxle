"use client";
/**
 * Local-first persistence. The whole learner model lives in localStorage under
 * one versioned key, syncs across tabs, and can be exported/imported as JSON.
 * Swapping this for a server-backed store later only touches this file.
 */
import { useSyncExternalStore } from "react";
import { createLearner, migrate, type LearnerState } from "@/lib/engine/state";

const KEY = "cruxle:learner:v1";
const SERVER_SNAPSHOT = createLearner(new Date(0), "server");

let current: LearnerState | null = null;
const listeners = new Set<() => void>();

function read(): LearnerState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const migrated = migrate(parsed);
      if (migrated) {
        if (parsed?.v !== migrated.v) write(migrated);
        return migrated;
      }
    }
  } catch {
    // Private mode or corrupted data: start fresh rather than crash.
  }
  const fresh = createLearner(new Date());
  write(fresh);
  return fresh;
}

function write(state: LearnerState) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked; the session still works in memory.
  }
}

export function getLearner(): LearnerState {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  if (!current) current = read();
  return current;
}

export function updateLearner(fn: (s: LearnerState) => LearnerState) {
  current = { ...fn(getLearner()), updatedAt: new Date().toISOString() };
  write(current);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      current = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useLearner(): LearnerState {
  return useSyncExternalStore(subscribe, getLearner, () => SERVER_SNAPSHOT);
}

/** True after hydration, so pages can avoid flashing server placeholder data. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export function exportLearner(): string {
  return JSON.stringify(getLearner(), null, 1);
}

export function importLearner(json: string): { ok: true } | { ok: false; error: string } {
  try {
    const migrated = migrate(JSON.parse(json));
    if (!migrated || !migrated.createdAt) return { ok: false, error: "That file isn't a Cruxle progress export." };
    updateLearner(() => migrated);
    return { ok: true };
  } catch {
    return { ok: false, error: "That file couldn't be read as JSON." };
  }
}

export function resetLearner() {
  updateLearner(() => createLearner(new Date()));
}
