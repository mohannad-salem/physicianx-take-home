import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { orderByReach, MATCH_FIELDS, emptyProfile, type Profile } from "@/lib/profile";
import {
  RAW_JOBS,
  computeMatches,
  correctJob,
  fieldReach,
  loadJobs,
  scoreJob,
  type Adjustment,
  type ExperienceFit,
  type MatchResult,
} from "@/lib/matching";
import { fakeFit, matchProfile, readExpected } from "./helpers";

const jobs = loadJobs();
const ids = jobs.map((j) => j.id);
const job = (id: string) => jobs.find((j) => j.id === id)!;

function unlocked(profile: Profile, fit: ExperienceFit | null, dismissals = [] as { field: string; action: "add" | "mark_limited"; value: string }[]) {
  const s = computeMatches(profile, fit, dismissals);
  if (s.locked) throw new Error("locked");
  return s;
}

const rafael = () => readExpected("cv-02-rafael-montes-vega.json");
const camille = () => readExpected("cv-01-camille-fortier.json");
const jordan = () => readExpected("cv-03-jordan-brooks.json");

describe("job corrections (criterion 28, D-007)", () => {
  it("leaves starter-pack/jobs.json unchanged on disk", () => {
    const onDisk = JSON.parse(readFileSync(path.join(process.cwd(), "starter-pack/jobs.json"), "utf8")).jobs;
    expect(RAW_JOBS).toEqual(onDisk);
    expect(job("job-004").requiredLicenses).toEqual(["FL"]);
  });

  it("applies all six corrections and their five change keys", () => {
    expect(job("job-004").licenceAcceptance).toBe("eligible_to_obtain");
    expect(job("job-010").boardRequirementLevel).toBe("preferred");
    expect(job("job-010").minYearsLevel).toBe("preferred");
    expect(job("job-002").requiresSubspecialtyBoard).toBe("Interventional Cardiology");
    expect(job("job-011").requiresFellowship).toBe("Critical Care");
    expect(job("job-011").requiresSubspecialtyBoard).toBe("Critical Care");
    expect(job("job-011").minYearsLevel).toBe("preferred");
    expect(job("job-001").licenceAcceptance).toBe("active");
    expect(correctJob(RAW_JOBS[0], []).minYearsLevel).toBe("required");
  });

  it("job-004 passes the licence gate for a physician who lists Florida under licences they could get", () => {
    const p = matchProfile(rafael());
    expect(scoreJob(p, job("job-004"), null).gates.find((g) => g.gate === "licence")!.result).toBe("passed");
    expect(scoreJob(p, job("job-005"), null).gates.find((g) => g.gate === "licence")!.result).toBe("blocked");
  });
});

describe("Rafael's worked example (criterion 27)", () => {
  const profile = matchProfile(rafael());
  const fit = { ...fakeFit(rafael(), ids) };

  it("job-004 shows 94% (rules 80, AI 14)", () => {
    const m = unlocked(profile, fit).all.find((r) => r.jobId === "job-004")!;
    expect(m.rulesPoints).toBe(80);
    expect(m.aiLine.points).toBe(14);
    expect(m.percent).toBe(94);
  });

  it("removing Inpatient medicine drops skills to 21 and job-004 to 90%", () => {
    const without: Profile = {
      ...profile,
      skills: { ...profile.skills, skills: { ...profile.skills.skills, items: profile.skills.skills.items.filter((i) => i.value?.name !== "inpatient medicine") } },
    };
    const m = unlocked(without, fit).all.find((r) => r.jobId === "job-004")!;
    expect(m.fit.skillsAndProcedures).toBe(21);
    expect(m.percent).toBe(90);
  });

  it("brief check: Rafael's best fit is job-004", () => {
    expect(unlocked(profile, fit).main[0].jobId).toBe("job-004");
  });
});

describe("brief checks", () => {
  it("Camille isn't credited for interventional cardiology", () => {
    const s = unlocked(matchProfile(camille()), fakeFit(camille(), ids));
    const m = s.all.find((r) => r.jobId === "job-002")!;
    expect(m.group).toBe("not_a_fit_now");
    expect(m.blockedBy).toEqual(["subspecialtyBoardOrFellowship"]);
    expect(m.fit.specialty).toBe(15);
    expect(m.percent).toBeLessThanOrEqual(40);
  });

  it("Jordan's US is ultrasound: it scores on job-007 and job-008", () => {
    const p = matchProfile(jordan());
    const without: Profile = {
      ...p,
      skills: { ...p.skills, skills: { ...p.skills.skills, items: p.skills.skills.items.filter((i) => i.value?.name !== "ultrasound") } },
    };
    for (const id of ["job-007", "job-008"]) {
      expect(scoreJob(p, job(id), null).fit.skillsAndProcedures).toBeGreaterThan(scoreJob(without, job(id), null).fit.skillsAndProcedures);
    }
  });

  it("Jordan with licences he could get answered None: all 12 jobs are blocked and the main list is empty (D-012, D-029)", () => {
    const p = matchProfile(jordan());
    p.eligibility.licencesICouldGet = { value: [], state: "from_cv", origin: "added_by_you" };
    const s = unlocked(p, fakeFit(jordan(), ids));
    expect(s.main).toHaveLength(0);
    expect(s.notAFit).toHaveLength(12);
    for (const m of s.notAFit) expect(m.blockedBy).toContain("licence");
  });
});

describe("scoring rules (criteria 25 and 26)", () => {
  const profile = matchProfile(rafael());
  const ready = (level: "none" | "some" | "good" | "strong", adjustments: Adjustment[] = []): ExperienceFit => ({
    status: "ready",
    perJob: ids.map((jobId) => ({ jobId, level, quote: level === "none" ? null : "q" })),
    adjustments,
  });
  const adj = (points: number, value = "x"): Adjustment => ({
    jobId: "job-004",
    points,
    quote: "q",
    ruleDisagreedWith: "r",
    change: { field: "skills", action: "add", value },
  });

  it("AI levels are worth 0 / 7 / 14 / 20", () => {
    const at = (l: "none" | "some" | "good" | "strong") => unlocked(profile, ready(l)).all.find((r) => r.jobId === "job-004")!.aiLine.points;
    expect([at("none"), at("some"), at("good"), at("strong")]).toEqual([0, 7, 14, 20]);
  });

  it("blocked jobs get no AI points or adjustments and are capped at 40", () => {
    const fit = ready("strong", [{ ...adj(5), jobId: "job-010" }]);
    const m = unlocked(profile, fit).all.find((r) => r.jobId === "job-010")!;
    expect(m.group).toBe("not_a_fit_now");
    expect(m.aiLine.points).toBe(0);
    expect(m.adjustments).toEqual([]);
    expect(m.percent).toBe(40);
  });

  it("adjustments total at most ±5 per job and the % stays between 0 and 100", () => {
    const up = unlocked(profile, ready("strong", [adj(5, "a"), adj(5, "b")])).all.find((r) => r.jobId === "job-004")!;
    expect(up.adjustmentPoints).toBe(5);
    expect(up.percent).toBe(100);
    const down = unlocked(profile, ready("none", [adj(-5, "a"), adj(-4, "b")])).all.find((r) => r.jobId === "job-004")!;
    expect(down.adjustmentPoints).toBe(-5);
    expect(down.percent).toBe(75);
  });

  it("a dismissed change is never counted or shown again", () => {
    const fit = ready("good", [adj(3, "Echo")]);
    const dismissed = [{ field: "skills", action: "add" as const, value: "echo" }];
    const m = unlocked(profile, fit, dismissed).all.find((r) => r.jobId === "job-004")!;
    expect(m.adjustments).toEqual([]);
    expect(m.percent).toBe(94);
  });

  it("when the experience fit is unavailable, the rules part is scaled to 100", () => {
    const m = unlocked(profile, { status: "unavailable", perJob: [], adjustments: [] }).all.find((r) => r.jobId === "job-004")!;
    expect(m.percent).toBe(100);
    expect(m.aiLine.status).toBe("unavailable");
    const m2 = unlocked(profile, null).all.find((r) => r.jobId === "job-010")!;
    expect(m2.percent).toBe(40);
  });

  it("scales the rules part after the partial penalty, rounding once", () => {
    const m = unlocked(matchProfile(camille()), null).all.find((r) => r.jobId === "job-003")!;
    expect(m.rulesPoints).toBe(51);
    expect(m.percent).toBe(64); // 51 * 100 / 80 = 63.75
  });

  it("keeps the last AI result while it updates, and scales when there is none yet", () => {
    const has: ExperienceFit = { ...ready("good"), status: "updating" };
    const m = unlocked(profile, has).all.find((r) => r.jobId === "job-004")!;
    expect(m.percent).toBe(94);
    expect(m.aiLine.status).toBe("updating");
    const none = unlocked(profile, { status: "updating", perJob: [], adjustments: [] }).all.find((r) => r.jobId === "job-004")!;
    expect(none.aiLine.status).toBe("updating");
    expect(none.percent).toBe(100);
  });
});

describe("gates (D-012, D-020)", () => {
  const gate = (profile: Profile, id: string, g: string) => scoreJob(profile, job(id), null).gates.find((x) => x.gate === g)!.result;
  const base = () => matchProfile(rafael());

  it("licence: active passes, pending is partial, could-get is partial, none is blocked", () => {
    const p = base();
    expect(gate(p, "job-005", "licence")).toBe("blocked");
    p.eligibility.licences.items.push({ value: { state: "TX", status: "pending" }, state: "from_cv", origin: "cv" });
    expect(gate(p, "job-005", "licence")).toBe("partial");
    p.eligibility.licences.items[p.eligibility.licences.items.length - 1].value = { state: "TX", status: "active" };
    expect(gate(p, "job-005", "licence")).toBe("passed");
    const q = base();
    q.eligibility.licencesICouldGet.value = ["TX"];
    expect(gate(q, "job-005", "licence")).toBe("partial");
  });

  it("visa: each work authorisation against what the job sponsors", () => {
    const p = base();
    const set = (a: Profile["eligibility"]["workAuthorisation"]["value"]) => { p.eligibility.workAuthorisation.value = a; };
    set("needs_j1_waiver");
    expect(gate(p, "job-004", "visa")).toBe("passed");
    expect(gate(p, "job-005", "visa")).toBe("blocked");
    set("needs_h1b");
    expect(gate(p, "job-003", "visa")).toBe("passed");
    expect(gate(p, "job-001", "visa")).toBe("blocked");
    set("tn");
    expect(gate(p, "job-011", "visa")).toBe("passed");
    set("citizen_or_green_card");
    expect(gate(p, "job-001", "visa")).toBe("passed");
  });

  it("board: certified required, exam pending is partial, not taken is blocked", () => {
    const p = base();
    expect(gate(p, "job-005", "board")).toBe("partial");
    p.clinical.boards.items[0].value!.status = "eligible";
    expect(gate(p, "job-005", "board")).toBe("blocked");
    expect(gate(p, "job-004", "board")).toBe("passed");
    p.clinical.boards.items[0].value!.status = "certified";
    expect(gate(p, "job-005", "board")).toBe("passed");
  });

  it("board: only preferred and the physician is eligible is partial (job-010)", () => {
    expect(gate(base(), "job-010", "board")).toBe("partial");
  });

  it("board: a resident passes a board-eligible job when they finish before their start date, else partial", () => {
    const p = matchProfile(jordan());
    expect(gate(p, "job-007", "board")).toBe("passed");
    p.preferences.earliestStartDate.value = "2027-01-01";
    expect(gate(p, "job-007", "board")).toBe("partial");
    expect(gate(p, "job-012", "board")).toBe("blocked");
  });

  it("required years: below a required minimum is blocked; a preferred minimum never blocks", () => {
    const p = base();
    p.experience.yearsInPractice = { years: 1, months: 11 };
    expect(gate(p, "job-005", "requiredYears")).toBe("blocked");
    expect(gate(p, "job-011", "requiredYears")).toBe("passed"); // minimum is only preferred
    p.experience.yearsInPractice = { years: 3, months: 0 };
    expect(gate(p, "job-005", "requiredYears")).toBe("passed");
  });

  it("specialty: another specialty is blocked", () => {
    expect(gate(base(), "job-001", "specialty")).toBe("blocked");
    expect(gate(base(), "job-004", "specialty")).toBe("passed");
  });

  it("subspecialty board or fellowship: required ones are blocked without them", () => {
    const p = base();
    expect(gate(p, "job-011", "subspecialtyBoardOrFellowship")).toBe("blocked");
    p.training.fellowships.value = [{ specialty: "Critical Care Medicine", start: "2020-07", end: "2023-06" }];
    p.clinical.boards.items.push({ value: { board: "ABIM", specialty: "Critical Care Medicine", status: "certified", year: 2023 }, state: "from_cv", origin: "cv" });
    expect(gate(p, "job-011", "subspecialtyBoardOrFellowship")).toBe("passed");
    expect(gate(base(), "job-004", "subspecialtyBoardOrFellowship")).toBe("passed");
  });

  it("employment type: a type the physician ruled out is blocked with a plain reason; open to any passes", () => {
    const p = base();
    p.preferences.employmentTypes.value = ["full_time"];
    const r = scoreJob(p, job("job-009"), null);
    expect(r.gates.find((g) => g.gate === "employmentType")!.result).toBe("blocked");
    expect(r.gates.find((g) => g.gate === "employmentType")!.line).toBe("You said full-time only; this is a locum role.");
    p.preferences.employmentTypes.value = ["open_to_any"];
    expect(gate(p, "job-009", "employmentType")).toBe("passed");
  });

  it("each partial costs a flat 10 points", () => {
    const r = scoreJob(matchProfile(camille()), job("job-003"), null);
    expect(r.gates.filter((g) => g.result === "partial")).toHaveLength(1);
    expect(r.partialPenalty).toBe(10);
  });
});

describe("fit points (D-021)", () => {
  const fit = (profile: Profile, id: string) => scoreJob(profile, job(id), null).fit;

  it("years beyond the minimum: 10 / 8 / 6 / 4, and 0 below a preferred minimum", () => {
    const p = matchProfile(rafael());
    const at = (y: number, m: number) => { p.experience.yearsInPractice = { years: y, months: m }; return fit(p, "job-010").yearsBeyondMinimum; }; // minimum 1
    expect(at(4, 0)).toBe(10);
    expect(at(3, 11)).toBe(8);
    expect(at(3, 0)).toBe(8);
    expect(at(2, 11)).toBe(6);
    expect(at(2, 0)).toBe(6);
    expect(at(1, 11)).toBe(4);
    expect(at(1, 0)).toBe(4);
    expect(at(0, 11)).toBe(0);
  });

  it("location: 10 preferred state, 6 open to relocation, 0 otherwise", () => {
    const p = matchProfile(rafael());
    expect(fit(p, "job-004").location).toBe(10);
    expect(fit(p, "job-010").location).toBe(6);
    p.preferences.openToRelocation.value = false;
    expect(fit(p, "job-010").location).toBe(0);
  });

  it("languages: 5 if none preferred or fluent, 2 if basic, 0 if none; English never counts", () => {
    const p = matchProfile(rafael());
    expect(fit(p, "job-010").languages).toBe(5);
    expect(fit(p, "job-004").languages).toBe(5);
    p.skills.languages.items = [{ value: { name: "Spanish", fluency: "basic" }, state: "from_cv", origin: "cv" }];
    expect(fit(p, "job-004").languages).toBe(2);
    p.skills.languages.items = [{ value: { name: "English", fluency: "native" }, state: "from_cv", origin: "cv" }];
    expect(fit(p, "job-004").languages).toBe(0);
  });

  it("skills and procedures: deduplicated on synonym pairs, limited counts half, none asked is 25", () => {
    const camilleFit = fit(matchProfile(camille()), "job-002");
    expect(camilleFit.skillsAndProcedures).toBe(3); // limited catheterisation, half of 1 in 4 items
    expect(fit(matchProfile(rafael()), "job-004").skillsAndProcedures).toBe(25);
    const none = { ...job("job-004"), preferredSkills: [], preferredProcedures: [] };
    expect(scoreJob(matchProfile(rafael()), none, null).fit.skillsAndProcedures).toBe(25);
  });

  it("specialty: 30 with no subspecialty or a matching one, 15 otherwise", () => {
    expect(fit(matchProfile(camille()), "job-003").specialty).toBe(30);
    expect(fit(matchProfile(camille()), "job-001").specialty).toBe(30);
    expect(fit(matchProfile(camille()), "job-002").specialty).toBe(15);
    expect(fit(matchProfile(rafael()), "job-005").specialty).toBe(30);
  });
});

describe("matches lock and order (criteria 21, 23, 24)", () => {
  it("is locked, with the missing fields, until nothing a rule reads is Missing; no % at all", () => {
    const s = computeMatches(emptyProfile(), null);
    expect(s.locked).toBe(true);
    if (s.locked) expect(s.missing.length).toBeGreaterThan(0);
  });

  it("main list is highest first, blocked jobs follow in their own list", () => {
    const s = unlocked(matchProfile(camille()), fakeFit(camille(), ids));
    const pcts = s.notAFit.map((m: MatchResult) => m.percent);
    expect(pcts).toEqual([...pcts].sort((a, b) => b - a));
    expect(s.notAFit.every((m) => m.firstReason)).toBe(true);
    expect(s.main.every((m) => m.firstReason === null)).toBe(true);
  });

  it("field reach covers every match field and feeds orderByReach", () => {
    const reach = fieldReach();
    for (const f of MATCH_FIELDS) expect(reach[f.id]).toBeGreaterThan(0);
    expect(reach.skills).toBe(12);
    expect(reach.languages).toBe(jobs.filter((j) => j.preferredLanguages.length > 0).length);
    const ordered = orderByReach(MATCH_FIELDS, reach);
    expect(ordered[ordered.length - 1].id).toBe("languages");
    expect(ordered[0].id).toBe("primarySpecialty");
  });
});

describe("specialty names (reviewer fix: synonyms live only in data/term-synonyms.json)", () => {
  it("a Cardiovascular Disease board still counts for a Cardiology job, through the board pair in the data file", async () => {
    const { sameSpecialty } = await import("@/lib/matching/text");
    expect(sameSpecialty("Cardiovascular Disease", "Cardiology")).toBe(true);
    expect(sameSpecialty("Cardiology", "cardiovascular disease")).toBe(true);
    expect(sameSpecialty("Internal Medicine", "Internal Medicine")).toBe(true);
    expect(sameSpecialty("Internal Medicine", "Cardiology")).toBe(false);
    const gate = scoreJob(matchProfile(camille()), job("job-003"), null).gates.find((g) => g.gate === "board")!;
    expect(gate.result).toBe("passed");
  });

  it("holds no specialty alias in code", () => {
    const src = readFileSync(path.join(process.cwd(), "lib/matching/text.ts"), "utf8");
    expect(src.toLowerCase()).not.toContain("cardiovascular");
  });
});
