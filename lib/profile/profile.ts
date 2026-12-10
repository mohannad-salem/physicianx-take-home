import { MATCH_FIELDS, readField, type FieldRef, type MatchField } from "./fields";
import type { Field, FieldState, ListField, Profile } from "./types";

export function missingField<T>(): Field<T> {
  return { value: null, state: "missing", origin: null };
}
export function missingList<T>(): ListField<T> {
  return { state: "missing", items: [] };
}

/** A profile with nothing known: every field Missing (criterion 9). */
export function emptyProfile(): Profile {
  return {
    who: {
      name: missingField(),
      email: missingField(),
      phone: missingField(),
      currentLocation: missingField(),
    },
    clinical: { primarySpecialty: missingField(), subspecialty: missingField(), boards: missingList() },
    training: {
      medicalDegree: missingField(),
      residency: missingField(),
      fellowships: missingField(),
      inTraining: missingField(),
    },
    experience: { jobs: missingList(), yearsInPractice: null },
    eligibility: {
      licences: missingList(),
      licencesICouldGet: missingField(),
      citizenship: missingField(),
      workAuthorisation: missingField(),
      ecfmgCertified: missingField(),
    },
    skills: { skills: missingList(), procedures: missingList(), languages: missingList() },
    preferences: {
      preferredStates: missingField(),
      openToRelocation: missingField(),
      employmentTypes: missingField(),
      earliestStartDate: missingField(),
      openToRuralOrUnderserved: missingField(),
    },
    flags: { suspectedInstructions: [], instructionsAcknowledged: false },
  };
}

function isListField(x: unknown): x is ListField<unknown> {
  return typeof x === "object" && x !== null && "items" in x && Array.isArray((x as ListField<unknown>).items);
}

/** D-044: skills and procedures count as one for Missing; true when this is one of them and the other has items. */
export function otherSkillListHasItems(profile: Profile, ref: FieldRef): boolean {
  if (ref.group !== "skills") return false;
  const other = ref.key === "skills" ? profile.skills.procedures : ref.key === "procedures" ? profile.skills.skills : null;
  return !!other && other.state === "answered" && other.items.length > 0;
}

/**
 * The state of one profile entry. For a list: Missing if never answered, Please check if any item
 * is, else From your CV. A derived value (years in practice) is Missing until it can be worked out.
 */
export function fieldState(profile: Profile, ref: FieldRef): FieldState {
  const entry = readField(profile, ref);
  if (ref.group === "experience" && ref.key === "yearsInPractice") {
    return entry ? "from_cv" : "missing";
  }
  if (isListField(entry)) {
    if (entry.state === "missing") return otherSkillListHasItems(profile, ref) ? "from_cv" : "missing";
    return entry.items.some((i) => i.state === "check") ? "check" : "from_cv";
  }
  return (entry as Field<unknown>).state;
}

/** Match-relevant fields that are Missing, in group order. */
export function missingMatchFields(profile: Profile): MatchField[] {
  return MATCH_FIELDS.filter((f) => fieldState(profile, f) === "missing");
}

/** Match-relevant fields that are Please check, in group order. */
export function checkMatchFields(profile: Profile): MatchField[] {
  return MATCH_FIELDS.filter((f) => fieldState(profile, f) === "check");
}

/** No % may be worked out while any field a rule reads is Missing (D-013). */
export function matchesLocked(profile: Profile): boolean {
  return missingMatchFields(profile).length > 0;
}

/**
 * Orders fields for "Next to check": the field read by the most of the 12 jobs first, ties in
 * profile group order (D-010). `reach` maps a field id to how many jobs have a rule reading it;
 * lib/matching supplies it. The list keeps its incoming (group) order for ties.
 */
export function orderByReach<T extends { id: string }>(fields: readonly T[], reach: Record<string, number>): T[] {
  return fields
    .map((f, i) => ({ f, i }))
    .sort((a, b) => (reach[b.f.id] ?? 0) - (reach[a.f.id] ?? 0) || a.i - b.i)
    .map((x) => x.f);
}

/** Every profile entry, not only the match-relevant ones, for the "N to check / N missing" summary. */
export function summarise(profile: Profile): { toCheck: number; missing: number } {
  let toCheck = 0;
  let missing = 0;
  const groups = ["who", "clinical", "training", "experience", "eligibility", "skills", "preferences"] as const;
  for (const group of groups) {
    for (const key of Object.keys(profile[group])) {
      const s = fieldState(profile, { group, key });
      if (s === "check") toCheck += 1;
      else if (s === "missing") missing += 1;
    }
  }
  return { toCheck, missing };
}
