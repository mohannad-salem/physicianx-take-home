import corrections from "../../data/job-corrections.json";
import jobsFile from "../../starter-pack/jobs.json";
import type { Job, JobChange, JobCorrection, RawJob } from "./types";

// Reads starter-pack/jobs.json unchanged and lays data/job-corrections.json on top (D-007).

export const RAW_JOBS: readonly RawJob[] = jobsFile.jobs as unknown as RawJob[];
export const JOB_CORRECTIONS: readonly JobCorrection[] = corrections.corrections as JobCorrection[];

/** One job and its corrections, read as one corrected job. The raw job is never modified. */
export function correctJob(raw: RawJob, all: readonly JobCorrection[] = JOB_CORRECTIONS): Job {
  const job: Job = {
    ...raw,
    subspecialty: raw.subspecialty && raw.subspecialty.toLowerCase() !== "none" ? raw.subspecialty : null,
    licenceAcceptance: "active",
    boardRequirementLevel: "required",
    minYearsLevel: "required",
    requiresSubspecialtyBoard: null,
    requiresFellowship: null,
  };
  for (const c of all) {
    if (c.jobId !== raw.id) continue;
    const change: JobChange = c.change;
    if (change.licenceAcceptance) job.licenceAcceptance = "eligible_to_obtain";
    if (change.boardRequirementLevel) job.boardRequirementLevel = change.boardRequirementLevel;
    if (change.minYearsLevel) job.minYearsLevel = change.minYearsLevel;
    if (change.requiresSubspecialtyBoard) job.requiresSubspecialtyBoard = change.requiresSubspecialtyBoard;
    if (change.requiresFellowship) job.requiresFellowship = change.requiresFellowship;
  }
  return job;
}

export function loadJobs(
  raw: readonly RawJob[] = RAW_JOBS,
  all: readonly JobCorrection[] = JOB_CORRECTIONS,
): Job[] {
  return raw.map((j) => correctJob(j, all));
}
