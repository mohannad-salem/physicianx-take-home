import { MATCH_FIELDS, type RuleId } from "../profile";
import { jobItems } from "./fit";
import { loadJobs } from "./jobs";
import type { Job } from "./types";

// "Next to check" order (D-010): how many of the 12 jobs have a rule that reads each field.
// lib/profile's orderByReach takes this as input.

function ruleApplies(rule: RuleId, job: Job): boolean {
  if (rule === "languages") return job.preferredLanguages.some((l) => l.toLowerCase() !== "english");
  if (rule === "skills") return jobItems(job).length > 0;
  if (rule === "years") return true;
  return true;
}

export function fieldReach(jobs: readonly Job[] = loadJobs()): Record<string, number> {
  const reach: Record<string, number> = {};
  for (const f of MATCH_FIELDS) {
    reach[f.id] = jobs.filter((j) => f.rules.some((r) => ruleApplies(r, j))).length;
  }
  return reach;
}
