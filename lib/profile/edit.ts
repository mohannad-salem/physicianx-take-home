import type { FieldRef } from "./fields";
import { fieldState } from "./profile";
import type { Field, FieldState, ListField, Origin, Profile } from "./types";

// Every change to the profile goes through here: a manual edit, an answer to a check, and an
// accepted AI adjustment (origin "accepted_ai", D-018) all take the same path.

export interface EditResult {
  profile: Profile;
  /** True when the value actually changed (drives field_corrected, criterion 38). */
  changed: boolean;
  /** The field's state before the edit, for field_corrected. */
  stateBefore: FieldState;
}

function clone(profile: Profile): Profile {
  return structuredClone(profile);
}

function slot(profile: Profile, ref: FieldRef): Record<string, unknown> {
  return profile[ref.group] as unknown as Record<string, unknown>;
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Same value regardless of key order. */
function canonical(v: unknown): string {
  return JSON.stringify(v, (_k, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1)))
      : x,
  );
}

function filledField<T>(value: T, origin: Origin): Field<T> {
  return { value, state: "from_cv", origin };
}

/**
 * Sets a single field's value. The field becomes quiet (From your CV) and its origin says who
 * added it. An explicit "None" or "Not needed" answer is a filled-in empty value (D-013).
 */
export function setFieldValue<T>(
  profile: Profile,
  ref: FieldRef,
  value: T,
  origin: Origin = "added_by_you",
): EditResult {
  const stateBefore = fieldState(profile, ref);
  const next = clone(profile);
  const current = slot(next, ref)[ref.key] as Field<T>;
  const changed = current.state === "missing" || !sameValue(current.value, value);
  slot(next, ref)[ref.key] = filledField(value, origin);
  return { profile: next, changed, stateBefore };
}

/** Replaces a whole list with items the physician (or an accepted adjustment) supplies. */
export function setListItems<T>(
  profile: Profile,
  ref: FieldRef,
  items: T[],
  origin: Origin = "added_by_you",
): EditResult {
  const stateBefore = fieldState(profile, ref);
  const next = clone(profile);
  const current = slot(next, ref)[ref.key] as ListField<T>;
  const changed =
    current.state === "missing" || !sameValue(current.items.map((i) => canonical(i.value)), items.map(canonical));
  const unused = [...(current.items ?? [])];
  slot(next, ref)[ref.key] = {
    state: "answered",
    // An item that didn't change keeps its state, origin and source (criterion 17); only new or
    // changed items take the new origin.
    items: items.map((value) => {
      const key = canonical(value);
      const at = unused.findIndex((i) => canonical(i.value) === key);
      if (at >= 0) return unused.splice(at, 1)[0];
      return filledField(value, origin);
    }),
  } satisfies ListField<T>;
  return { profile: next, changed, stateBefore };
}

/** The explicit answer "None": filled in, empty, never the same as Missing. */
export function answerNone(profile: Profile, ref: FieldRef): EditResult {
  const entry = (profile[ref.group] as unknown as Record<string, unknown>)[ref.key];
  if (typeof entry === "object" && entry !== null && "items" in entry) {
    return setListItems(profile, ref, []);
  }
  const text = ref.key === "subspecialty";
  return setFieldValue(profile, ref, text ? "none" : []);
}

/** "That's right": a Please check field becomes quiet and keeps its origin and source (criterion 17). */
export function confirmField(profile: Profile, ref: FieldRef): EditResult {
  const stateBefore = fieldState(profile, ref);
  const next = clone(profile);
  const entry = slot(next, ref)[ref.key] as Field<unknown> | ListField<unknown>;
  if ("items" in entry) {
    for (const item of entry.items) if (item.state === "check") item.state = "from_cv";
  } else if (entry.state === "check") {
    entry.state = "from_cv";
  }
  return { profile: next, changed: false, stateBefore };
}

/** "Got it" on the hidden-instructions warning; saved with the profile (criterion 19). */
export function acknowledgeInstructions(profile: Profile): Profile {
  const next = clone(profile);
  next.flags.instructionsAcknowledged = true;
  return next;
}
