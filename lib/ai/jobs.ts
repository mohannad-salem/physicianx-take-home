import jobsFile from "../../starter-pack/jobs.json";

// The 12 jobs as the experience-fit call sees them. Read straight from starter-pack/jobs.json,
// which is never edited (D-007). Only what helps judge experience goes to the model.

export interface JobForAi {
  id: string;
  title: string;
  specialty: string;
  subspecialty: string | null;
  employmentType: string;
  preferredSkills: string[];
  preferredProcedures: string[];
  description: string;
}

export function loadJobsForAi(): JobForAi[] {
  return (jobsFile.jobs as Array<Record<string, unknown>>).map((j) => ({
    id: String(j.id),
    title: String(j.title),
    specialty: String(j.specialty),
    subspecialty: (j.subspecialty as string | null | undefined) ?? null,
    employmentType: String(j.employmentType),
    preferredSkills: (j.preferredSkills as string[] | undefined) ?? [],
    preferredProcedures: (j.preferredProcedures as string[] | undefined) ?? [],
    description: String(j.description),
  }));
}
