import { STORAGE_PREFIX, type KeyValueStore } from "../profile/storage";
import type { ExperienceFitSuccess, FitAdjustment } from "../ai/contract";

// Saved under STORAGE_PREFIX, so "Start over" clears both keys (criterion 20).
export const FIT_KEY = `${STORAGE_PREFIX}experience-fit`;
export const DISMISSED_KEY = `${STORAGE_PREFIX}fit-dismissed`;
const VERSION = 1;

export interface StoredFit {
  fingerprint: string;
  result: ExperienceFitSuccess;
}

export function saveFit(store: KeyValueStore, value: StoredFit): void {
  try {
    store.setItem(FIT_KEY, JSON.stringify({ version: VERSION, ...value }));
  } catch {
    /* the browser refused (full, private mode): the result just isn't kept */
  }
}

export function loadFit(store: KeyValueStore): StoredFit | null {
  try {
    const raw = store.getItem(FIT_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as { version?: number; fingerprint?: unknown; result?: ExperienceFitSuccess };
    if (p.version !== VERSION || typeof p.fingerprint !== "string") return null;
    if (!p.result || !Array.isArray(p.result.perJob) || !Array.isArray(p.result.adjustments)) return null;
    return { fingerprint: p.fingerprint, result: p.result };
  } catch {
    return null;
  }
}

/** A dismissal is the profile change itself (field + action + value), not the AI run (D-018). */
export function changeKey(change: FitAdjustment["change"]): string {
  return [change.field, change.action, change.value.trim().toLowerCase()].join("|");
}

export function saveDismissed(store: KeyValueStore, keys: string[]): void {
  try {
    store.setItem(DISMISSED_KEY, JSON.stringify({ version: VERSION, keys }));
  } catch {
    /* not kept */
  }
}

export function loadDismissed(store: KeyValueStore): string[] {
  try {
    const raw = store.getItem(DISMISSED_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as { version?: number; keys?: unknown };
    if (p.version !== VERSION || !Array.isArray(p.keys)) return [];
    return p.keys.filter((k): k is string => typeof k === "string");
  } catch {
    return [];
  }
}
