import type { Profile } from "./types";
import { GROUPS } from "./types";

// The profile is saved only in the browser's localStorage (D-015). The CV file is never saved.

/** Every key this app writes starts with this, so "Start over" can clear all of them (criterion 20). */
export const STORAGE_PREFIX = "physicianx.";
export const PROFILE_KEY = `${STORAGE_PREFIX}profile`;
const VERSION = 1;

/** The part of the Storage interface we use, so tests can pass a plain fake. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  readonly length: number;
  key(index: number): string | null;
}

function looksLikeProfile(x: unknown): x is Profile {
  if (typeof x !== "object" || x === null) return false;
  const p = x as Record<string, unknown>;
  return GROUPS.every((g) => typeof p[g] === "object" && p[g] !== null) && typeof p.flags === "object" && p.flags !== null;
}

/** Saves at once on every edit (criterion 18). Returns false if the browser refused (full, private mode). */
export function saveProfile(store: KeyValueStore, profile: Profile): boolean {
  try {
    store.setItem(PROFILE_KEY, JSON.stringify({ version: VERSION, profile }));
    return true;
  } catch {
    return false;
  }
}

/** The saved profile, or null when none is saved or what is saved can't be trusted. */
export function loadProfile(store: KeyValueStore): Profile | null {
  try {
    const raw = store.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: number; profile?: unknown };
    if (parsed.version !== VERSION || !looksLikeProfile(parsed.profile)) return null;
    return parsed.profile;
  } catch {
    return null;
  }
}

/** Opening rule (criterion 1): a saved profile opens the main screen, otherwise the upload screen. */
export function hasSavedProfile(store: KeyValueStore): boolean {
  return loadProfile(store) !== null;
}

/**
 * "Start over" (criterion 20): clears the profile, the experience-fit results and the dismissals,
 * which all live under STORAGE_PREFIX.
 */
export function clearAll(store: KeyValueStore): void {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i += 1) {
    const k = store.key(i);
    if (k && k.startsWith(STORAGE_PREFIX)) keys.push(k);
  }
  for (const k of keys) store.removeItem(k);
}
