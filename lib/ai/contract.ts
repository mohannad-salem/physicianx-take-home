// The contract between the browser and the two API routes. Types and plain text only: no server
// code, no Gemini, so the browser can import this file (upload screen, useExperienceFit).

import type { CvErrorKind } from "../analytics/events";
import type { Profile } from "../profile/types";

export type { CvErrorKind };

/** The largest CV the app accepts, in bytes (D-008, criterion 2). */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

// --- /api/extract ---------------------------------------------------------------------------
// POST multipart/form-data with one field, `file` (a PDF or .txt).

export interface ExtractSuccess {
  ok: true;
  profile: Profile;
}

export interface ApiFailure {
  ok: false;
  error: {
    kind: CvErrorKind;
    /** Plain words from upload-states.html. Never raw error text, a stack trace or a status code (criterion 7). */
    message: string;
    /** The next step, also from upload-states.html. */
    how: string;
  };
}

export type ExtractResponse = ExtractSuccess | ApiFailure;

/**
 * The words for each failure (docs/mockups/upload-states.html). File names are never sent back, so
 * the two file-size and file-type lines are generic here; the upload screen can add the name it
 * already holds in the browser.
 */
export const ERROR_COPY: Record<CvErrorKind, { tag: string; message: string; how: string }> = {
  wrong_type: {
    tag: "Not a PDF or .txt",
    message: "This file isn't a PDF or a .txt file.",
    how: "Save your CV as a PDF or plain text, then choose it.",
  },
  too_big: {
    tag: "Over 5 MB",
    message: "This file is over the 5 MB limit.",
    how: "Try a smaller PDF, or save your CV as a .txt file.",
  },
  unreadable: {
    tag: "Couldn't read it",
    message: "We couldn't read this file.",
    how: "Try a PDF or a .txt file under 5 MB. If it's a scan, a clearer copy may work.",
  },
  no_key: {
    tag: "No Gemini key",
    message: "The app has no Gemini key yet, so it can't read your CV.",
    how: "Add GEMINI_API_KEY to .env.local (see README), restart the app, then try again.",
  },
  free_limit: {
    tag: "Free limit reached",
    message: "Google's free Gemini limit is used up for the moment.",
    how: "Wait a minute, then try again. Your file is still here.",
  },
  gemini_busy: {
    tag: "Gemini is busy",
    message: "Gemini is busy right now, so it couldn't read your CV.",
    how: "Try again in a minute. Your file is still here.",
  },
  cannot_reach_gemini: {
    tag: "Can't reach Gemini",
    message: "We couldn't reach Gemini to read your CV.",
    how: "Check your internet connection, then try again. Your file is still here.",
  },
  incomplete_answer: {
    tag: "Answer incomplete",
    message: "Gemini read your CV, but its answer came back incomplete.",
    how: "Try again; it usually works the second time.",
  },
  not_a_physician_cv: {
    tag: "Not a physician's CV",
    message: "This doesn't look like a physician's CV.",
    how: "No profile was made. Choose your own CV as a PDF or .txt file.",
  },
};

// --- /api/experience-fit --------------------------------------------------------------------
// POST application/json: { roles: FitRole[] }, each reviewed role's title, organisation and bullets,
// and nothing else. The server adds the 12 jobs itself. A quote may come from any of the three.

export interface FitRole {
  role: string;
  organisation: string;
  bullets: string[];
}

export interface ExperienceFitRequest {
  roles: FitRole[];
}

export type ExperienceLevel = "none" | "some" | "good" | "strong";

/** Points for each level (D-004). */
export const LEVEL_POINTS: Record<ExperienceLevel, number> = { none: 0, some: 7, good: 14, strong: 20 };

/** The fixed list of profile fields an adjustment may change (criterion 34). */
export const ADJUSTABLE_FIELDS = ["skills", "procedures"] as const;
export type AdjustableField = (typeof ADJUSTABLE_FIELDS)[number];
export const ADJUSTMENT_ACTIONS = ["add", "mark_limited"] as const;
export type AdjustmentAction = (typeof ADJUSTMENT_ACTIONS)[number];

/** At most this many points up or down in total, per job (D-003). */
export const MAX_ADJUSTMENT_TOTAL = 5;

export interface JobFit {
  jobId: string;
  level: ExperienceLevel;
  /** A word-for-word quote from one role title, organisation or bullet; null only when the level is "none". */
  quote: string | null;
}

export interface FitAdjustment {
  jobId: string;
  /** -5 to +5 */
  points: number;
  /** Word for word from one role title, organisation or bullet. */
  quote: string;
  /** The rule the AI thinks undersells or oversells this physician, in plain words. */
  ruleDisagreedWith: string;
  change: { field: AdjustableField; action: AdjustmentAction; value: string };
}

export interface ExperienceFitSuccess {
  ok: true;
  /** One entry for each of the 12 jobs, in jobs.json order. */
  perJob: JobFit[];
  adjustments: FitAdjustment[];
}

export type ExperienceFitResponse = ExperienceFitSuccess | ApiFailure;
