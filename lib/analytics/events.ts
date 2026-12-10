// The three analytics events (D-014, D-030). No CV text, name, email, phone or file name ever goes
// into an event, so the data shapes below have no free-text fields.

export type CvErrorKind =
  | "wrong_type"
  | "too_big"
  | "unreadable"
  | "not_a_physician_cv"
  | "no_key"
  | "free_limit"
  | "gemini_busy"
  | "cannot_reach_gemini"
  | "incomplete_answer";

export interface CvExtractedData {
  success: boolean;
  fileType: "pdf" | "txt" | "other";
  seconds: number;
  /** Number of fields to check and missing, on success. */
  toCheck?: number;
  missing?: number;
  /** On failure (D-030). */
  errorKind?: CvErrorKind;
}

export interface FieldCorrectedData {
  /** The field's id, e.g. "licences". Never its value. */
  field: string;
  stateBefore: "from_cv" | "check" | "missing";
}

export interface MatchOpenedData {
  jobId: string;
  percent: number;
  /** Position in its group, starting at 1. */
  place: number;
  group: "main" | "not_a_fit_now";
  secondsSinceUpload: number;
  edits: number;
  jobsPerGroup: { main: number; not_a_fit_now: number };
  topPercent: number;
  uncheckedFieldsLeft: number;
}

export interface EventMap {
  cv_extracted: CvExtractedData;
  field_corrected: FieldCorrectedData;
  match_opened: MatchOpenedData;
}

export type EventName = keyof EventMap;

export interface AnalyticsEvent<N extends EventName = EventName> {
  name: N;
  data: EventMap[N];
  /** ISO time */
  at: string;
}

/** The keys each event may carry; anything else is dropped before sending. */
export const ALLOWED_KEYS: { [N in EventName]: readonly (keyof EventMap[N])[] } = {
  cv_extracted: ["success", "fileType", "seconds", "toCheck", "missing", "errorKind"],
  field_corrected: ["field", "stateBefore"],
  match_opened: [
    "jobId", "percent", "place", "group", "secondsSinceUpload", "edits",
    "jobsPerGroup", "topPercent", "uncheckedFieldsLeft",
  ],
};
