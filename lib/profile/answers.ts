import { confirmField, type EditResult } from "./edit";
import { fieldState } from "./profile";
import type { RowSpec } from "./editors";
import type { ListField, Profile } from "./types";

// The answer buttons on a Please check field (criterion 17). "Change" only opens the editor and is
// handled by the screen; the answers below change the profile here.

/** Answers a single (non-list) Please check field with "That's right". */
export function answerCheck(profile: Profile, spec: RowSpec): EditResult {
  return confirmField(profile, spec.ref);
}

/**
 * Answers one flagged value of a list, leaving every other value as it was. The field stays Please
 * check until each flagged value has been answered.
 */
export function answerItem(
  profile: Profile,
  spec: RowSpec,
  index: number,
  action: "confirm" | "mark_active" | "remove_checked",
): EditResult {
  const stateBefore = fieldState(profile, spec.ref);
  const next = structuredClone(profile);
  const group = next[spec.ref.group] as unknown as Record<string, ListField<{ status?: string }>>;
  const list = group[spec.ref.key];
  const item = list.items[index];
  if (!item || item.state !== "check") return { profile, changed: false, stateBefore };

  if (action === "confirm") {
    item.state = "from_cv";
    return { profile: next, changed: false, stateBefore };
  }
  if (action === "mark_active") {
    item.value = { ...item.value, status: "active" };
    item.state = "from_cv";
    item.origin = "added_by_you";
  } else {
    list.items.splice(index, 1);
  }
  return { profile: next, changed: true, stateBefore };
}
