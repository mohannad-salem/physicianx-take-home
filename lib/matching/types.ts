// Types for the matching engine (docs/data-model.md, D-017). Plain data only: lib/matching never
// calls the AI, React or the network. The AI result arrives as data.

export type BoardRequirement = "certified" | "eligible";
export type RequirementLevel = "required" | "preferred";

/** A job as in starter-pack/jobs.json, read unchanged (D-007). */
export interface RawJob {
  id: string;
  title: string;
  specialty: string;
  subspecialty: string | null;
  employmentType: "full_time" | "locum_tenens" | "part_time";
  organization: string;
  location: { city: string; state: string; country: string };
  requiredLicenses: string[];
  boardRequirement: BoardRequirement;
  visaSponsorship: { h1b: boolean; j1Waiver: boolean; tn: boolean };
  minYearsExperience: number;
  preferredSkills: string[];
  preferredProcedures: string[];
  preferredLanguages: string[];
  description: string;
}

/** The change keys a correction may carry (D-007). */
export interface JobChange {
  licenceAcceptance?: "eligible_to_obtain";
  boardRequirementLevel?: RequirementLevel;
  minYearsLevel?: RequirementLevel;
  requiresSubspecialtyBoard?: string;
  requiresFellowship?: string;
}

export interface JobCorrection {
  jobId: string;
  change: JobChange;
  quote: string;
}

/** A job plus its corrections, read as one (the extended job model of D-007). */
export interface Job extends RawJob {
  licenceAcceptance: "active" | "eligible_to_obtain";
  boardRequirementLevel: RequirementLevel;
  minYearsLevel: RequirementLevel;
  requiresSubspecialtyBoard: string | null;
  requiresFellowship: string | null;
}

export type GateId =
  | "licence"
  | "visa"
  | "board"
  | "requiredYears"
  | "specialty"
  | "subspecialtyBoardOrFellowship"
  | "employmentType";
export type GateStatus = "passed" | "partial" | "blocked";

export interface GateResult {
  gate: GateId;
  result: GateStatus;
  /** Plain words for the job card; for partial and blocked it says what would change that. */
  line: string;
}

export type FitCategory = "specialty" | "skillsAndProcedures" | "yearsBeyondMinimum" | "location" | "languages";

export interface FitLine {
  category: FitCategory;
  points: number;
  max: number;
  line: string;
}

export const FIT_MAX: Record<FitCategory, number> = {
  specialty: 30,
  skillsAndProcedures: 25,
  yearsBeyondMinimum: 10,
  location: 10,
  languages: 5,
};

/** Points of each experience-fit level (D-004). */
export type AiLevel = "none" | "some" | "good" | "strong";
export const AI_LEVEL_POINTS: Record<AiLevel, number> = { none: 0, some: 7, good: 14, strong: 20 };

export const BLOCKED_CAP = 40;
export const PARTIAL_PENALTY = 10;
export const ADJUSTMENT_LIMIT = 5;

export interface AdjustmentChange {
  field: string;
  action: "add" | "mark_limited";
  value: string;
}

/** One AI suggestion, already checked by lib/ai (quote found word for word, field on the list). */
export interface Adjustment {
  jobId: string;
  /** -5 to +5 */
  points: number;
  quote: string;
  ruleDisagreedWith: string;
  change: AdjustmentChange;
}

/** The change an adjustment carries; a dismissal hides any adjustment with the same one (D-018). */
export type Dismissal = AdjustmentChange;

export interface ExperienceFitJob {
  jobId: string;
  level: AiLevel;
  quote: string | null;
}

/** What useExperienceFit hands over (D-018). */
export interface ExperienceFit {
  status: "ready" | "updating" | "unavailable";
  perJob: ExperienceFitJob[];
  adjustments: Adjustment[];
}

export interface AiLine {
  status: "ready" | "updating" | "unavailable";
  level: AiLevel | null;
  points: number;
  quote: string | null;
}

export interface MatchResult {
  jobId: string;
  percent: number;
  group: "main" | "not_a_fit_now";
  /** Position inside its group, from 1. */
  rank: number;
  gates: GateResult[];
  /** Gate ids that block the job, in the order of blockedReasons. */
  blockedBy: GateId[];
  fit: Record<FitCategory, number>;
  fitLines: FitLine[];
  partialPenalty: number;
  /** Fit points minus partial penalties, before AI points and the cap. */
  rulesPoints: number;
  /** Rule points plus AI points and adjustments, before the cap and the final rounding. */
  scoreBeforeCap: number;
  aiLine: AiLine;
  /** Adjustments that count (not dismissed, job not blocked); total clamped to ±5. */
  adjustments: Adjustment[];
  adjustmentPoints: number;
  /** Every blocker's line: dead ends first (visa, specialty, subspecialty, required years, board), then fixable ones (licence, employment type). Empty for jobs in the main list. */
  blockedReasons: string[];
  /** Leads the compact row of a blocked job: what would unblock it. Null for jobs in the main list. */
  firstReason: string | null;
}
