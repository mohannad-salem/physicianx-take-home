import type { Field, Language, ListField, Profile } from "@/lib/profile";
import { FIXTURE_FILES, readExpected, toProfile } from "../profile/fixture-profile";
import type { AiLevel, ExperienceFit } from "@/lib/matching";

export { FIXTURE_FILES, readExpected };

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const answered = <T,>(value: T): Field<T> => ({ value, state: "from_cv", origin: "added_by_you" });

function confirm<T>(f: Field<T>): Field<T> {
  return f.state === "check" ? { ...f, state: "from_cv" } : f;
}
function confirmList<T>(l: ListField<T>): ListField<T> {
  return { ...l, items: l.items.map(confirm) };
}

/** The profile the matches use: every Please check field confirmed as read, plus the answers under `inputs`. */
export function matchProfile(expected: Raw): Profile {
  const p = toProfile(expected);
  const a = expected.inputs.answersToMissingFields as Raw;
  const out: Profile = {
    ...p,
    clinical: { ...p.clinical, subspecialty: confirm(p.clinical.subspecialty), boards: confirmList(p.clinical.boards) },
    training: { ...p.training, residency: confirm(p.training.residency) },
    eligibility: {
      ...p.eligibility,
      licences: confirmList(p.eligibility.licences),
      workAuthorisation: confirm(p.eligibility.workAuthorisation),
    },
    skills: {
      skills: confirmList(p.skills.skills),
      procedures: confirmList(p.skills.procedures),
      languages: confirmList(p.skills.languages),
    },
    preferences: { ...p.preferences, preferredStates: confirm(p.preferences.preferredStates) },
  };
  if (a.licences === "none") out.eligibility.licences = { state: "answered", items: [] };
  if (Array.isArray(a.languages)) {
    out.skills.languages = { state: "answered", items: a.languages.map((l: Raw) => answered(l as Language)) };
  }
  if (a.citizenship) out.eligibility.citizenship = answered(a.citizenship);
  if (a.workAuthorisation) out.eligibility.workAuthorisation = answered(a.workAuthorisation);
  if (a.licencesICouldGet) out.eligibility.licencesICouldGet = answered(a.licencesICouldGet);
  if (a.ecfmgCertified !== undefined) out.eligibility.ecfmgCertified = answered(a.ecfmgCertified);
  if (a.earliestStartDate) out.preferences.earliestStartDate = answered(a.earliestStartDate);
  if (a.openToRelocation !== undefined) out.preferences.openToRelocation = answered(a.openToRelocation);
  if (a.employmentTypes) out.preferences.employmentTypes = answered(a.employmentTypes);
  if (a.openToRuralOrUnderserved !== undefined) out.preferences.openToRuralOrUnderserved = answered(a.openToRuralOrUnderserved);
  return out;
}

/** A faked experience-fit result with the levels written in the file; every other job is "none". */
export function fakeFit(expected: Raw, jobIds: string[]): ExperienceFit {
  const byJob = expected.inputs.aiLevels.byJob as Record<string, AiLevel>;
  return {
    status: "ready",
    perJob: jobIds.map((jobId) => ({ jobId, level: byJob[jobId] ?? "none", quote: byJob[jobId] ? "a quoted bullet" : null })),
    adjustments: [],
  };
}
