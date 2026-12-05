import { canonicalTerm, stateName, totalMonths, type Profile } from "../profile";
import { holds, norm } from "./text";
import { FIT_MAX, type FitCategory, type FitLine, type Job } from "./types";

// Fit points (D-021): 80 in all. Each category is rounded to a whole number.

/** The job's skills and procedures together, on standard terms, duplicates removed. */
export function jobItems(job: Job): string[] {
  return [...new Set([...job.preferredSkills, ...job.preferredProcedures].map((t) => canonicalTerm(t)))];
}

export function specialtyPoints(profile: Profile, job: Job): FitLine {
  const max = FIT_MAX.specialty;
  const want = job.subspecialty;
  if (!want) return line("specialty", max, "Your specialty is what this job needs; it asks for no subspecialty.");
  const sub = profile.clinical.subspecialty.value;
  const mine = [sub && norm(sub) !== "none" ? sub : null, ...(profile.training.fellowships.value ?? []).map((f) => f.specialty)];
  const matches = mine.some((m) => m != null && holds(m, want));
  return matches
    ? line("specialty", max, `Your subspecialty matches: ${want}.`)
    : line("specialty", 15, `This job is in ${want}, which isn't your subspecialty.`);
}

export function skillsPoints(profile: Profile, job: Job): FitLine {
  const items = jobItems(job);
  if (items.length === 0) return line("skillsAndProcedures", FIT_MAX.skillsAndProcedures, "This job lists no particular skills or procedures.");
  const held = new Map<string, number>();
  for (const s of [...profile.skills.skills.items, ...profile.skills.procedures.items]) {
    if (!s.value) continue;
    const key = canonicalTerm(s.value.name);
    held.set(key, Math.max(held.get(key) ?? 0, s.value.level === "limited" ? 0.5 : 1));
  }
  const sum = items.reduce((total, item) => total + (held.get(item) ?? 0), 0);
  const points = Math.round((FIT_MAX.skillsAndProcedures * sum) / items.length);
  const full = items.filter((i) => held.get(i) === 1).length;
  const half = items.filter((i) => held.get(i) === 0.5).length;
  const text = `You have ${full} of the ${items.length} skills and procedures this job lists${half ? `, and ${half} only in a limited way` : ""}.`;
  return line("skillsAndProcedures", points, text);
}

export function yearsPoints(profile: Profile, job: Job): FitLine {
  const years = profile.experience.yearsInPractice;
  const months = years ? totalMonths(years) : 0;
  const extra = months - job.minYearsExperience * 12;
  if (extra < 0) return line("yearsBeyondMinimum", 0, `You have less experience than the ${job.minYearsExperience} years this job prefers.`);
  const points = extra >= 36 ? 10 : extra >= 24 ? 8 : extra >= 12 ? 6 : 4;
  return line("yearsBeyondMinimum", points, `You have ${Math.floor(extra / 12)} years beyond the ${job.minYearsExperience}-year minimum.`);
}

export function locationPoints(profile: Profile, job: Job): FitLine {
  const state = job.location.state.toUpperCase();
  const name = stateName(state) ?? state;
  if ((profile.preferences.preferredStates.value ?? []).some((s) => s.toUpperCase() === state)) {
    return line("location", 10, `${name} is one of your preferred states.`);
  }
  if (profile.preferences.openToRelocation.value === true) {
    return line("location", 6, `${name} isn't a preferred state, but you're open to relocating.`);
  }
  return line("location", 0, `${name} isn't a preferred state, and you're not open to relocating.`);
}

export function languagePoints(profile: Profile, job: Job): FitLine {
  const wanted = job.preferredLanguages.filter((l) => norm(l) !== "english");
  if (wanted.length === 0) return line("languages", 5, "This job prefers no language besides English.");
  const spoken = profile.skills.languages.items.map((i) => i.value).filter((l) => l != null);
  let best = 0;
  for (const w of wanted) {
    const mine = spoken.find((s) => norm(s.name) === norm(w));
    if (!mine) continue;
    best = Math.max(best, mine.fluency === "basic" ? 2 : 5);
  }
  const text =
    best === 5 ? `You speak ${wanted.join(" or ")} fluently.` : best === 2 ? `You speak ${wanted.join(" or ")} at a basic level.` : `You don't speak ${wanted.join(" or ")}, which this job prefers.`;
  return line("languages", best, text);
}

function line(category: FitCategory, points: number, text: string): FitLine {
  return { category, points, max: FIT_MAX[category], line: text };
}

export function fitLines(profile: Profile, job: Job): FitLine[] {
  return [
    specialtyPoints(profile, job),
    skillsPoints(profile, job),
    yearsPoints(profile, job),
    locationPoints(profile, job),
    languagePoints(profile, job),
  ];
}
