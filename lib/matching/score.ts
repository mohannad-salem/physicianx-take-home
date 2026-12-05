import { matchesLocked, missingMatchFields, type Profile } from "../profile";
import { fitLines } from "./fit";
import { runGates } from "./gates";
import { loadJobs } from "./jobs";
import {
  ADJUSTMENT_LIMIT,
  AI_LEVEL_POINTS,
  BLOCKED_CAP,
  FIT_MAX,
  PARTIAL_PENALTY,
  type Adjustment,
  type AiLine,
  type Dismissal,
  type ExperienceFit,
  type FitCategory,
  type Job,
  type MatchResult,
} from "./types";

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function sameChange(a: Dismissal, b: Dismissal): boolean {
  return a.field === b.field && a.action === b.action && a.value.toLowerCase() === b.value.toLowerCase();
}

/**
 * One job's result: gates, fit points, AI points, adjustments, final %, group and reason lines.
 * The final % is rounded once and kept between 0 and 100 (criterion 26). A blocked job gets no AI
 * points or adjustments and is capped at 40 (D-005, D-012). When the experience fit is unavailable
 * the rules part is scaled to 100 (D-004).
 */
export function scoreJob(
  profile: Profile,
  job: Job,
  experienceFit: ExperienceFit | null,
  dismissals: readonly Dismissal[] = [],
): Omit<MatchResult, "rank"> {
  const gates = runGates(profile, job);
  const lines = fitLines(profile, job);
  const blockedBy = gates.filter((g) => g.result === "blocked").map((g) => g.gate);
  const blocked = blockedBy.length > 0;
  const partials = gates.filter((g) => g.result === "partial").length;
  const partialPenalty = partials * PARTIAL_PENALTY;
  const fitTotal = lines.reduce((sum, l) => sum + l.points, 0);
  const rulesPoints = fitTotal - partialPenalty;

  const fit = Object.fromEntries(lines.map((l) => [l.category, l.points])) as Record<FitCategory, number>;
  const rulesMax = Object.values(FIT_MAX).reduce((a, b) => a + b, 0);

  // The AI part: levels and adjustments never lift a blocked job.
  const entry = experienceFit?.perJob.find((p) => p.jobId === job.id) ?? null;
  const status = experienceFit?.status ?? "unavailable";
  const usable = !blocked && entry != null && status !== "unavailable";

  const adjustments: Adjustment[] =
    blocked || status === "unavailable"
      ? []
      : (experienceFit?.adjustments ?? []).filter(
          (a) => a.jobId === job.id && !dismissals.some((d) => sameChange(d, a.change)),
        );
  const adjustmentPoints = clamp(
    adjustments.reduce((sum, a) => sum + a.points, 0),
    -ADJUSTMENT_LIMIT,
    ADJUSTMENT_LIMIT,
  );

  const aiPoints = usable ? AI_LEVEL_POINTS[entry.level] : 0;
  const aiLine: AiLine = blocked
    ? { status: status === "unavailable" ? "unavailable" : "ready", level: null, points: 0, quote: null }
    : usable
      ? { status, level: entry.level, points: aiPoints, quote: entry.level === "none" ? null : entry.quote }
      : { status: status === "updating" ? "updating" : "unavailable", level: null, points: 0, quote: null };

  let score: number;
  if (blocked) score = rulesPoints;
  else if (usable) score = rulesPoints + aiPoints + adjustmentPoints;
  else score = (rulesPoints * 100) / rulesMax;

  const scoreBeforeCap = score;
  const percent = clamp(Math.round(blocked ? Math.min(score, BLOCKED_CAP) : score), 0, 100);
  const firstBlock = gates.find((g) => g.result === "blocked");

  return {
    jobId: job.id,
    percent,
    group: blocked ? "not_a_fit_now" : "main",
    gates,
    blockedBy,
    fit,
    fitLines: lines,
    partialPenalty,
    rulesPoints,
    scoreBeforeCap,
    aiLine,
    adjustments,
    adjustmentPoints,
    firstReason: firstBlock ? firstBlock.line : null,
  };
}

export type MatchesState =
  | { locked: true; missing: { id: string; label: string }[] }
  | { locked: false; main: MatchResult[]; notAFit: MatchResult[]; all: MatchResult[] };

/**
 * All 12 jobs, worked out from the profile and the experience-fit result. Locked while any field a
 * rule reads is Missing: no % is worked out at all (D-013). Main list highest first; ties by job id
 * so the order never shuffles.
 */
export function computeMatches(
  profile: Profile,
  experienceFit: ExperienceFit | null,
  dismissals: readonly Dismissal[] = [],
  jobs: readonly Job[] = loadJobs(),
): MatchesState {
  if (matchesLocked(profile)) {
    return { locked: true, missing: missingMatchFields(profile).map((f) => ({ id: f.id, label: f.label })) };
  }
  const scored = jobs.map((j) => scoreJob(profile, j, experienceFit, dismissals));
  const order = (a: { percent: number; jobId: string }, b: { percent: number; jobId: string }) =>
    b.percent - a.percent || a.jobId.localeCompare(b.jobId);
  const rank = (group: "main" | "not_a_fit_now") =>
    scored
      .filter((r) => r.group === group)
      .sort(order)
      .map((r, i): MatchResult => ({ ...r, rank: i + 1 }));
  const main = rank("main");
  const notAFit = rank("not_a_fit_now");
  return { locked: false, main, notAFit, all: [...main, ...notAFit] };
}
