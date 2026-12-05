import { readFileSync } from "node:fs";
import path from "node:path";
import type { Field, ListField, Profile } from "@/lib/profile";

// Maps Mohannad's hand-written expected profile (D-032) onto the lib/profile types.
// The key names in those files are "a starting point"; no value is changed here.

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const FIXTURE_FILES = [
  "cv-01-camille-fortier.json",
  "cv-02-rafael-montes-vega.json",
  "cv-03-jordan-brooks.json",
] as const;

export function readExpected(file: string): Raw {
  return JSON.parse(readFileSync(path.join(process.cwd(), "tests/fixtures/expected", file), "utf8"));
}

function field<T>(raw: Raw): Field<T> {
  const f: Field<T> = { value: raw.value ?? null, state: raw.state, origin: raw.origin ?? null };
  if (raw.original) f.original = raw.original;
  return f;
}

function list<T>(raw: Raw[] | Raw): ListField<T> {
  if (!Array.isArray(raw)) return { state: "missing", items: [] };
  return { state: "answered", items: raw.map((r) => field<T>(r)) };
}

export function toProfile(expected: Raw): Profile {
  const p = expected.expectedProfile as Raw;
  const years = p.experience.yearsInPractice;
  return {
    who: {
      name: field(p.who.name),
      email: field(p.who.email),
      phone: field(p.who.phone),
      currentLocation: field(p.who.currentLocation),
    },
    clinical: {
      primarySpecialty: field(p.clinical.primarySpecialty),
      subspecialty: field(p.clinical.subspecialty),
      boards: list(p.clinical.boards),
    },
    training: {
      medicalDegree: field(p.training.medicalDegree),
      residency: field(p.training.residency),
      fellowships: field(p.training.fellowships),
      inTraining: field(p.training.inTraining),
    },
    experience: { jobs: list(p.experience.jobs), yearsInPractice: years ?? null },
    eligibility: {
      licences: list(p.eligibility.licences),
      licencesICouldGet: field(p.eligibility.licencesICouldGet),
      citizenship: field(p.eligibility.citizenship),
      workAuthorisation: field(p.eligibility.workAuthorisation),
      ecfmgCertified: field(p.eligibility.ecfmgCertified),
    },
    skills: {
      skills: list(p.skills.skills),
      procedures: list(p.skills.procedures),
      languages: list(p.skills.languages),
    },
    preferences: {
      preferredStates: field(p.preferences.preferredStates),
      openToRelocation: field(p.preferences.openToRelocation),
      employmentTypes: field(p.preferences.employmentTypes),
      earliestStartDate: field(p.preferences.earliestStartDate),
      openToRuralOrUnderserved: field(p.preferences.openToRuralOrUnderserved),
    },
    flags: { suspectedInstructions: [], instructionsAcknowledged: false },
  };
}
