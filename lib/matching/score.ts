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
  type GateId,
  type Job,
  type MatchResult,
} from "./types";

/** Blockers worst first: dead ends (visa to board), then ones the physician can fix (licence, employment type). */
const BLOCKER_ORDER: GateId[] = ["visa", "specialty", "subspecialtyBoardOrFellowship", "requiredYears", "board", "licence", "employmentType"];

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
  const allGates = runGates(profile, job);
  // D-043: when the specialty already blocks the job, the board gate is left out of what the physician sees.
  const specialtyBlocked = allGates.some((g) => g.gate === "specialty" && g.result === "blocked");
  const gates = specialtyBlocked ? allGates.filter((g) => g.gate !== "board") : allGates;
  const lines = fitLines(profile, job);
  const blockers = gates
    .filter((g) => g.result === "blocked")
    .sort((a, b) => BLOCKER_ORDER.indexOf(a.gate) - BLOCKER_ORDER.indexOf(b.gate));
  const blockedBy = blockers.map((g) => g.gate);
  const blocked = blockedBy.length > 0;
  const partials = allGates.filter((g) => g.result === "partial").length;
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
    blockedReasons: blockers.map((g) => g.line),
    firstReason: blockers[0]?.line ?? null,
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
  // Ties at the cap (or anywhere) go to the higher score before the cap, then job id so the order never shuffles.
  const order = (a: { percent: number; scoreBeforeCap: number; jobId: string }, b: { percent: number; scoreBeforeCap: number; jobId: string }) =>
    b.percent - a.percent || b.scoreBeforeCap - a.scoreBeforeCap || a.jobId.localeCompare(b.jobId);
  // D-042: "Not a fit right now" puts jobs blocked only by fixable gates (licence, employment type) first,
  // then the rest; within each group by score before the cap, then job id.
  const FIXABLE: GateId[] = ["licence", "employmentType"];
  const onlyFixable = (r: { blockedBy: GateId[] }) => r.blockedBy.every((g) => FIXABLE.includes(g));
  const notAFitOrder = (a: Omit<MatchResult, "rank">, b: Omit<MatchResult, "rank">) =>
    Number(onlyFixable(b)) - Number(onlyFixable(a)) || b.scoreBeforeCap - a.scoreBeforeCap || a.jobId.localeCompare(b.jobId);
  const rank = (group: "main" | "not_a_fit_now") =>
    scored
      .filter((r) => r.group === group)
      .sort(group === "main" ? order : notAFitOrder)
      .map((r, i): MatchResult => ({ ...r, rank: i + 1 }));
  const main = rank("main");
  const notAFit = rank("not_a_fit_now");
  return { locked: false, main, notAFit, all: [...main, ...notAFit] };
}
