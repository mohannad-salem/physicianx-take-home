import type { Profile, Skill } from "./types";

// Applies the one profile change an accepted AI adjustment carries (D-003, D-018). The new or
// changed item gets origin "accepted_ai"; every other item keeps what it had.

export interface AiChange {
  field: "skills" | "procedures";
  action: "add" | "mark_limited";
  value: string;
}

function same(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** True when the profile already holds this change, so it needs no suggesting and can't apply twice. */
export function changeIsApplied(profile: Profile, change: AiChange): boolean {
  const list = profile.skills[change.field];
  const found = list.items.find((i) => i.value && same(i.value.name, change.value));
  if (!found?.value) return false;
  return change.action === "add" ? true : found.value.level === "limited";
}

/** "Mark limited" needs the skill or procedure to be on the profile already (D-003); "add" always has a target. */
export function changeTargetExists(profile: Profile, change: AiChange): boolean {
  if (change.action === "add") return true;
  return profile.skills[change.field].items.some((i) => i.value && same(i.value.name, change.value));
}

/** Returns the edited profile, or the same profile when there is nothing to change. */
export function applyAiChange(profile: Profile, change: AiChange): Profile {
  if (changeIsApplied(profile, change) || !changeTargetExists(profile, change)) return profile;
  const next = structuredClone(profile);
  const list = next.skills[change.field];
  const level: Skill["level"] = change.action === "mark_limited" ? "limited" : "normal";
  const existing = list.items.find((i) => i.value && same(i.value.name, change.value));
  if (existing?.value) {
    existing.value = { ...existing.value, level };
    existing.state = "from_cv";
    existing.origin = "accepted_ai";
  } else {
    list.items.push({ value: { name: change.value.trim(), level }, state: "from_cv", origin: "accepted_ai" });
  }
  list.state = "answered";
  return next;
}
