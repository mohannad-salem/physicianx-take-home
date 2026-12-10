import { parseDate, periodEnd, periodStart, wholeMonthsBetween } from "./dates";
import type { Profile, YearsInPractice } from "./types";

function asDate(today: Date | string): Date {
  if (today instanceof Date) return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Months to a { years, months } pair. */
export function monthsToYears(totalMonths: number): YearsInPractice {
  return { years: Math.floor(totalMonths / 12), months: totalMonths % 12 };
}

export function totalMonths(y: YearsInPractice): number {
  return y.years * 12 + y.months;
}

/** A stored date we can do arithmetic on. Anything else (free text, a half-typed date) is unreadable. */
function readable(iso: string): boolean {
  return parseDate(iso)?.iso === iso;
}

/** An end date that means "still going" rather than a date. */
function isOngoing(raw: string | null | undefined): boolean {
  return !raw || /^\s*(present|current|now|ongoing|today)\s*$/i.test(raw);
}

/**
 * Years in practice, worked out by code from dates after training, never by the AI (criterion 13).
 * Counts time in jobs from the end of the last residency or fellowship to today (or the job's end),
 * ignoring anything that happened during training, and counting overlapping jobs once.
 * Returns null when it can't be worked out (training end or job dates unknown).
 */
export function computeYearsInPractice(profile: Profile, today: Date | string = new Date()): YearsInPractice | null {
  const now = asDate(today);

  const training = profile.training.inTraining.value;
  if (profile.training.inTraining.state !== "missing" && training?.inTraining) {
    return { years: 0, months: 0 };
  }

  if (profile.experience.jobs.state === "missing") return null;

  const ends: Date[] = [];
  const residencyEnd = profile.training.residency.value?.end;
  if (residencyEnd) {
    if (!readable(residencyEnd)) return null;
    ends.push(periodEnd(residencyEnd));
  }
  for (const f of profile.training.fellowships.value ?? []) {
    if (!f.end) continue;
    if (!readable(f.end)) return null;
    ends.push(periodEnd(f.end));
  }
  if (ends.length === 0) return null;
  const trainingEnd = new Date(Math.max(...ends.map((d) => d.getTime())));

  const spans: { from: Date; to: Date }[] = [];
  for (const item of profile.experience.jobs.items) {
    const job = item.value;
    if (!job?.start) continue;
    // A date we can't read means the years are unknown, not zero (D-013).
    if (!readable(job.start) || (!isOngoing(job.end) && !readable(job.end!))) return null;
    const from = new Date(Math.max(periodStart(job.start).getTime(), trainingEnd.getTime()));
    const rawTo = !isOngoing(job.end) ? periodEnd(job.end!) : now;
    const to = rawTo > now ? now : rawTo;
    if (to > from) spans.push({ from, to });
  }

  spans.sort((a, b) => a.from.getTime() - b.from.getTime());
  const merged: { from: Date; to: Date }[] = [];
  for (const s of spans) {
    const last = merged[merged.length - 1];
    if (last && s.from <= last.to) {
      if (s.to > last.to) last.to = s.to;
    } else {
      merged.push({ ...s });
    }
  }

  const months = merged.reduce((sum, s) => sum + wholeMonthsBetween(s.from, s.to), 0);
  return monthsToYears(months);
}

/** Returns the profile with years in practice recomputed from its dates. */
export function withYearsInPractice(profile: Profile, today: Date | string = new Date()): Profile {
  return {
    ...profile,
    experience: { ...profile.experience, yearsInPractice: computeYearsInPractice(profile, today) },
  };
}
