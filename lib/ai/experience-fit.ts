import {
  ADJUSTABLE_FIELDS,
  ADJUSTMENT_ACTIONS,
  MAX_ADJUSTMENT_TOTAL,
  type ExperienceFitResponse,
  type ExperienceFitSuccess,
  type FitRole,
  type ExperienceLevel,
  type FitAdjustment,
  type JobFit,
} from "./contract";
import { AiError, classifyError, failureBody } from "./errors";
import { createGeminiClient, type GeminiClient } from "./gemini";
import { loadJobsForAi, type JobForAi } from "./jobs";
import { FIT_SYSTEM, fitParts } from "./prompts";
import { findQuote } from "./quotes";
import { RawAdjustmentSchema, RawFitEnvelopeSchema, RawJobFitSchema } from "./schemas";

// Experience fit (D-003, D-004, D-006): one call for all 12 jobs at temperature 0, sent only each
// reviewed role's title, organisation and bullets, and the jobs. Nothing the model says counts until
// its quote is found word for word in one of those texts.

export interface FitDeps {
  client?: () => GeminiClient;
  jobs?: readonly JobForAi[];
}

const LEVELS: readonly ExperienceLevel[] = ["none", "some", "good", "strong"];
const isLevel = (s: string): s is ExperienceLevel => (LEVELS as readonly string[]).includes(s);

/** Every job at "none": what the bullets show when there are no bullets. */
function noneForAll(jobs: readonly JobForAi[]): ExperienceFitSuccess {
  return { ok: true, perJob: jobs.map((j) => ({ jobId: j.id, level: "none", quote: null })), adjustments: [] };
}

/** Checks the model's answer against the quotable texts (role titles, organisations, bullets) and the fixed lists (criterion 34). */
export function checkFitAnswer(json: unknown, bullets: readonly string[], jobs: readonly JobForAi[]): ExperienceFitSuccess {
  const envelope = RawFitEnvelopeSchema.safeParse(json);
  if (!envelope.success) throw new AiError("incomplete_answer");
  const jobIds = new Set(jobs.map((j) => j.id));

  // Levels: a level above "none" needs a quote found word for word, or it becomes "none".
  const byJob = new Map<string, JobFit>();
  for (const item of envelope.data.perJob) {
    const parsed = RawJobFitSchema.safeParse(item);
    if (!parsed.success || !jobIds.has(parsed.data.jobId) || byJob.has(parsed.data.jobId)) continue;
    const level = isLevel(parsed.data.level) ? parsed.data.level : "none";
    const quote = level === "none" || !parsed.data.quote ? null : findQuote(bullets, parsed.data.quote);
    byJob.set(parsed.data.jobId, quote ? { jobId: parsed.data.jobId, level, quote } : { jobId: parsed.data.jobId, level: "none", quote: null });
  }
  const perJob: JobFit[] = jobs.map((j) => byJob.get(j.id) ?? { jobId: j.id, level: "none", quote: null });

  // Adjustments: dropped when the quote isn't in the bullets, or the field or action isn't on the
  // fixed lists; each job's total is kept inside ±5.
  const total = new Map<string, number>();
  const adjustments: FitAdjustment[] = [];
  for (const item of envelope.data.adjustments ?? []) {
    const parsed = RawAdjustmentSchema.safeParse(item);
    if (!parsed.success) continue;
    const a = parsed.data;
    const field = ADJUSTABLE_FIELDS.find((f) => f === a.change.field);
    const action = ADJUSTMENT_ACTIONS.find((x) => x === a.change.action);
    const value = a.change.value.trim();
    const quote = findQuote(bullets, a.quote);
    if (!jobIds.has(a.jobId) || !field || !action || !value || !quote || !Number.isFinite(a.points)) continue;

    const before = total.get(a.jobId) ?? 0;
    const wanted = Math.max(-MAX_ADJUSTMENT_TOTAL, Math.min(MAX_ADJUSTMENT_TOTAL, Math.round(a.points)));
    const after = Math.max(-MAX_ADJUSTMENT_TOTAL, Math.min(MAX_ADJUSTMENT_TOTAL, before + wanted));
    const points = after - before;
    if (points === 0) continue;
    total.set(a.jobId, after);
    adjustments.push({
      jobId: a.jobId,
      points,
      quote,
      ruleDisagreedWith: a.ruleDisagreedWith.trim(),
      change: { field, action, value },
    });
  }
  return { ok: true, perJob, adjustments };
}

/** Trims every text and drops roles with nothing in them. */
export function cleanRoles(roles: readonly FitRole[]): FitRole[] {
  return roles
    .map((r) => ({
      role: r.role.trim(),
      organisation: r.organisation.trim(),
      bullets: r.bullets.map((b) => b.trim()).filter(Boolean),
    }))
    .filter((r) => r.role || r.organisation || r.bullets.length > 0);
}

/** Every text a quote may come from: each role's title, organisation and bullets. */
export function quotableTexts(roles: readonly FitRole[]): string[] {
  return roles.flatMap((r) => [r.role, r.organisation, ...r.bullets]).filter(Boolean);
}

export async function runExperienceFit(roles: readonly FitRole[], deps: FitDeps = {}): Promise<ExperienceFitSuccess> {
  const jobs = deps.jobs ?? loadJobsForAi();
  const clean = cleanRoles(roles);
  if (clean.length === 0) return noneForAll(jobs);

  const client = (deps.client ?? createGeminiClient)();
  const answer = await client.generateJson({ system: FIT_SYSTEM, parts: fitParts(clean, jobs) });
  let json: unknown;
  try {
    json = JSON.parse(answer);
  } catch {
    throw new AiError("incomplete_answer");
  }
  return checkFitAnswer(json, quotableTexts(clean), jobs);
}

/**
 * What /api/experience-fit returns: the checked result, or one named failure. Only the four
 * Gemini kinds can happen here; any other reads as "can't reach Gemini".
 */
export async function experienceFitResponse(roles: readonly FitRole[], deps: FitDeps = {}): Promise<ExperienceFitResponse> {
  try {
    return await runExperienceFit(roles, deps);
  } catch (err) {
    const kind = classifyError(err);
    const fromGemini = kind === "no_key" || kind === "free_limit" || kind === "gemini_busy" || kind === "cannot_reach_gemini" || kind === "incomplete_answer";
    return failureBody(fromGemini ? kind : "cannot_reach_gemini");
  }
}
