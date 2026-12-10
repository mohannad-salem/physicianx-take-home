import { vi } from "vitest";
import type { ExperienceFitSuccess, FitAdjustment } from "@/lib/ai/contract";
import { loadJobs } from "@/lib/matching";
import { saveProfile, type Profile } from "@/lib/profile";
import { matchProfile } from "../matching/helpers";
import { readExpected } from "../profile/fixture-profile";

export const QUOTE = "census 14-18, nights mix";

/** Rafael with every match-relevant field filled in and one field still on Please check. */
export function rafaelUnlocked(): Profile {
  const p = matchProfile(readExpected("cv-02-rafael-montes-vega.json"));
  p.clinical.subspecialty = {
    ...p.clinical.subspecialty,
    state: "check",
    reason: "Your CV lists hospitalist work. We read it as hospital medicine.",
    source: "Hospitalist (locums)",
  };
  return p;
}

export function fitBody(adjustments: FitAdjustment[] = []): ExperienceFitSuccess {
  return {
    ok: true,
    perJob: loadJobs().map((j) => ({
      jobId: j.id,
      level: j.id === "job-004" ? ("good" as const) : ("none" as const),
      quote: j.id === "job-004" ? QUOTE : null,
    })),
    adjustments,
  };
}

export const teaching: FitAdjustment = {
  jobId: "job-004",
  points: 2,
  quote: "chief resident last 6 mo - informal",
  ruleDisagreedWith: "The skills rule missed teaching.",
  change: { field: "skills", action: "add", value: "Teaching" },
};

export function stubFit(body: ExperienceFitSuccess | "fail") {
  const fn = vi.fn(async () => {
    if (body === "fail") throw new Error("offline");
    return new Response(JSON.stringify(body), { status: 200 });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

export function save(p: Profile) {
  saveProfile(localStorage, p);
}
