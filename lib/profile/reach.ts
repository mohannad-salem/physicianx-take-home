import { MATCH_FIELDS, type RuleId } from "./fields";

// How many of the 12 jobs have a rule that reads each field (D-010). It drives "Next to check"
// order and the "affects N jobs" tag. Which jobs a rule applies to is decided from the job's own
// data only; lib/matching reads the same jobs for the real gates and points.

export interface ReachJob {
  subspecialty?: string | null;
  boardRequirement?: string | null;
}

/** True when the rule has something to judge for this job. */
export function ruleAppliesToJob(rule: RuleId, job: ReachJob): boolean {
  switch (rule) {
    case "subspecialty":
      return Boolean(job.subspecialty);
    case "board":
    case "training":
      return Boolean(job.boardRequirement && job.boardRequirement !== "none");
    default:
      // specialty, years, licence, visa, skills, languages, location and employment type are
      // read for every job.
      return true;
  }
}

/** Field id → number of jobs with a rule that reads it. */
export function fieldReach(jobs: readonly ReachJob[]): Record<string, number> {
  const reach: Record<string, number> = {};
  for (const field of MATCH_FIELDS) {
    reach[field.id] = jobs.filter((job) => field.rules.some((rule) => ruleAppliesToJob(rule, job))).length;
  }
  return reach;
}
