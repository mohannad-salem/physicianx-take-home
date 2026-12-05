import type { Draft } from "./editors";
import { STORAGE_PREFIX, type KeyValueStore } from "./storage";

// What the physician has typed into a field but not saved yet. Kept so a refresh or Back never
// loses it (criterion 18). Stored under STORAGE_PREFIX, so "Start over" clears it too.

const key = (id: string) => `${STORAGE_PREFIX}draft.${id}`;

export function saveDraft(store: KeyValueStore, id: string, draft: Draft): void {
  try {
    store.setItem(key(id), JSON.stringify(draft));
  } catch {
    // Storage full or blocked: the draft stays in the page only.
  }
}

export function loadDraft(store: KeyValueStore, id: string): Draft | null {
  try {
    const raw = store.getItem(key(id));
    return raw === null ? null : (JSON.parse(raw) as Draft);
  } catch {
    return null;
  }
}

export function clearDraft(store: KeyValueStore, id: string): void {
  try {
    store.removeItem(key(id));
  } catch {
    // Nothing to clear.
  }
}
