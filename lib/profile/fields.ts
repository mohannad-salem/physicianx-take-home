import type { Group, Profile } from "./types";

// The list of fields a match rule reads (docs/data-model.md, D-010, D-013). Defined only here.
// It drives both the lock on the matches and the "Next to check" order.

export type RuleId =
  | "specialty"
  | "subspecialty"
  | "board"
  | "training"
  | "years"
  | "licence"
  | "visa"
  | "skills"
  | "languages"
  | "location"
  | "employmentType";

export interface FieldRef {
  group: Group;
  key: string;
}

export interface MatchField extends FieldRef {
  /** Stable id; equal to `key`. */
  id: string;
  label: string;
  /** Rules (gates and fit categories) that read it. */
  rules: readonly RuleId[];
}

/** In profile group order, so ties in "Next to check" keep that order. */
export const MATCH_FIELDS: readonly MatchField[] = [
  { id: "primarySpecialty", group: "clinical", key: "primarySpecialty", label: "Primary specialty", rules: ["specialty"] },
  { id: "subspecialty", group: "clinical", key: "subspecialty", label: "Subspecialty", rules: ["subspecialty"] },
  { id: "boards", group: "clinical", key: "boards", label: "Board certifications", rules: ["board", "subspecialty"] },
  { id: "fellowships", group: "training", key: "fellowships", label: "Fellowships", rules: ["subspecialty"] },
  { id: "inTraining", group: "training", key: "inTraining", label: "In training, and finish date", rules: ["board", "training"] },
  { id: "yearsInPractice", group: "experience", key: "yearsInPractice", label: "Years in practice", rules: ["years"] },
  { id: "licences", group: "eligibility", key: "licences", label: "Licences", rules: ["licence"] },
  { id: "licencesICouldGet", group: "eligibility", key: "licencesICouldGet", label: "Licences I could get", rules: ["licence"] },
  { id: "citizenship", group: "eligibility", key: "citizenship", label: "Citizenship", rules: ["visa"] },
  { id: "workAuthorisation", group: "eligibility", key: "workAuthorisation", label: "Work authorisation", rules: ["visa"] },
  { id: "ecfmgCertified", group: "eligibility", key: "ecfmgCertified", label: "ECFMG certified", rules: ["visa"] },
  { id: "skills", group: "skills", key: "skills", label: "Skills", rules: ["skills"] },
  { id: "procedures", group: "skills", key: "procedures", label: "Procedures", rules: ["skills"] },
  { id: "languages", group: "skills", key: "languages", label: "Languages", rules: ["languages"] },
  { id: "preferredStates", group: "preferences", key: "preferredStates", label: "Preferred states", rules: ["location"] },
  { id: "openToRelocation", group: "preferences", key: "openToRelocation", label: "Open to relocation", rules: ["location"] },
  { id: "employmentTypes", group: "preferences", key: "employmentTypes", label: "Employment types", rules: ["employmentType"] },
  { id: "earliestStartDate", group: "preferences", key: "earliestStartDate", label: "Earliest start date", rules: ["board", "training"] },
];

export const MATCH_FIELD_IDS: readonly string[] = MATCH_FIELDS.map((f) => f.id);

export function getMatchField(id: string): MatchField | undefined {
  return MATCH_FIELDS.find((f) => f.id === id);
}

/** Every field a match rule reads is read through here; yearsInPractice is a plain derived value. */
export function readField(profile: Profile, ref: FieldRef): unknown {
  return (profile[ref.group] as unknown as Record<string, unknown>)[ref.key];
}
