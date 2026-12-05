// Profile types (docs/data-model.md). The profile holds only what the physician says (D-018).
// A field is "missing" exactly when its state is "missing"; an explicit "None" answer is a field
// that is filled in (state "from_cv", origin "added_by_you") with an empty list (D-013).

export type FieldState = "from_cv" | "check" | "missing";
export type Origin = "cv" | "rewritten" | "added_by_you" | "accepted_ai";

export interface Field<T> {
  value: T | null;
  state: FieldState;
  origin: Origin | null;
  /** The CV's own wording, when origin is "rewritten". */
  original?: string | null;
  /** Short plain words, only when state is "check". */
  reason?: string;
  /** The CV line the value came from. */
  source?: string;
}

/** A list whose items each carry their own state (skills, licences, ...). "missing" = never answered. */
export interface ListField<T> {
  state: "answered" | "missing";
  items: Field<T>[];
}

export type Group =
  | "who"
  | "clinical"
  | "training"
  | "experience"
  | "eligibility"
  | "skills"
  | "preferences";

/** Profile groups in display order (D-009). Ties in "Next to check" fall back to this order. */
export const GROUPS: readonly Group[] = [
  "who",
  "clinical",
  "training",
  "experience",
  "eligibility",
  "skills",
  "preferences",
];

export type BoardStatus = "certified" | "eligible_exam_pending" | "eligible" | "in_training";
export type LicenceStatus = "active" | "pending";
export type WorkAuthorisation =
  | "citizen_or_green_card"
  | "tn"
  | "needs_h1b"
  | "needs_j1_waiver"
  | "other";
export type EmploymentType = "full_time" | "locum_tenens" | "part_time" | "open_to_any";
export type SkillLevel = "normal" | "limited";
export type Fluency = "native" | "fluent" | "basic";

export interface Location {
  city: string | null;
  stateOrProvince: string | null;
  country: string | null;
}
export interface Board {
  board: string;
  specialty: string;
  status: BoardStatus;
  year: number | null;
}
export interface Degree {
  school: string;
  year: number | null;
}
export interface Residency {
  program: string;
  specialty: string;
  /** ISO "YYYY-MM-DD" or "YYYY-MM" */
  start: string | null;
  end: string | null;
}
export interface Fellowship {
  specialty: string;
  start: string | null;
  end: string | null;
}
export interface InTraining {
  inTraining: boolean;
  pgyLevel: number | null;
  expectedFinish: string | null;
}
export interface ExperienceJob {
  role: string;
  organisation: string;
  start: string | null;
  /** null = still there */
  end: string | null;
  bullets: string[];
}
export interface Licence {
  /** State or province code, e.g. "NJ" or "ON" */
  state: string;
  status: LicenceStatus;
}
export interface Skill {
  name: string;
  level: SkillLevel;
}
export interface Language {
  name: string;
  fluency: Fluency;
}
export interface YearsInPractice {
  years: number;
  months: number;
}

export interface Flags {
  /** Quoted text that looks like instructions to the AI (D-006, D-028). */
  suspectedInstructions: string[];
  /** The physician pressed "Got it" on the warning (D-028). Saved, so it stays closed. */
  instructionsAcknowledged: boolean;
  /** Whole seconds the upload screen waited for the CV to be read; shown as "read in N s". Absent in older saved profiles. */
  readSeconds?: number;
}

export interface Profile {
  who: {
    name: Field<string>;
    email: Field<string>;
    phone: Field<string>;
    currentLocation: Field<Location>;
  };
  clinical: {
    primarySpecialty: Field<string>;
    /** "none" is an explicit answer. */
    subspecialty: Field<string>;
    boards: ListField<Board>;
  };
  training: {
    medicalDegree: Field<Degree>;
    residency: Field<Residency>;
    fellowships: Field<Fellowship[]>;
    inTraining: Field<InTraining>;
  };
  experience: {
    jobs: ListField<ExperienceJob>;
    /** Worked out by code from the dates after training, never by the AI (criterion 13). */
    yearsInPractice: YearsInPractice | null;
  };
  eligibility: {
    licences: ListField<Licence>;
    /** US state codes; an empty list is the explicit answer "None". */
    licencesICouldGet: Field<string[]>;
    citizenship: Field<string>;
    workAuthorisation: Field<WorkAuthorisation>;
    ecfmgCertified: Field<boolean>;
  };
  skills: {
    skills: ListField<Skill>;
    procedures: ListField<Skill>;
    languages: ListField<Language>;
  };
  preferences: {
    preferredStates: Field<string[]>;
    openToRelocation: Field<boolean>;
    employmentTypes: Field<EmploymentType[]>;
    earliestStartDate: Field<string>;
    openToRuralOrUnderserved: Field<boolean>;
  };
  flags: Flags;
}
