import { confirmField, type EditResult } from "./edit";
import { fieldState } from "./profile";
import type { RowSpec } from "./editors";
import type { AltAction } from "./view";
import type { ListField, Profile } from "./types";

// The two answer buttons on a Please check field (criterion 17). "edit" opens the editor and is
// handled by the screen; the other two change the profile here.

/** Answers a Please check field. Returns null for "edit", which only opens the editor. */
export function answerCheck(
  profile: Profile,
  spec: RowSpec,
  action: "confirm" | Exclude<AltAction, "edit">,
): EditResult {
  if (action === "confirm") return confirmField(profile, spec.ref);

  const stateBefore = fieldState(profile, spec.ref);
  const next = structuredClone(profile);
  const group = next[spec.ref.group] as unknown as Record<string, ListField<{ status?: string }>>;
  const list = group[spec.ref.key];
  if (action === "mark_active") {
    for (const item of list.items) {
      if (item.state === "check" && item.value?.status === "pending") {
        item.value = { ...item.value, status: "active" };
        item.state = "from_cv";
        item.origin = "added_by_you";
      }
    }
  } else {
    list.items = list.items.filter((i) => i.state !== "check");
  }
  return { profile: next, changed: true, stateBefore };
}
