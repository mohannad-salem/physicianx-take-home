import { describe, expect, it } from "vitest";
import { computeMatches, loadJobs, type MatchResult } from "@/lib/matching";
import { fakeFit, matchProfile, readExpected } from "./helpers";

const ids = loadJobs().map((j) => j.id);
const rafael = () => readExpected("cv-02-rafael-montes-vega.json");

function notAFit() {
  const s = computeMatches(matchProfile(rafael()), fakeFit(rafael(), ids), []);
  if (s.locked) throw new Error("locked");
  return s.notAFit;
}
const get = (list: MatchResult[], id: string) => list.find((m) => m.jobId === id)!;

describe("blocked jobs list every blocker, dead ends first (criterion 1)", () => {
  it("Rafael's job-003, job-005 and job-007 list visa and the other dead ends before the licence", () => {
    const list = notAFit();
    expect(get(list, "job-003").blockedBy).toEqual(["visa", "specialty", "licence"]);
    expect(get(list, "job-005").blockedBy).toEqual(["visa", "licence"]);
    expect(get(list, "job-007").blockedBy).toEqual(["visa", "specialty", "licence"]);
  });

  it("blockedReasons has one line per blocker in the same order, and firstReason is the first", () => {
    for (const id of ["job-003", "job-005", "job-007"]) {
      const m = get(notAFit(), id);
      const lines = m.gates.filter((g) => g.result === "blocked");
      expect(m.blockedReasons).toEqual(m.blockedBy.map((b) => lines.find((g) => g.gate === b)!.line));
      expect(m.firstReason).toBe(m.blockedReasons[0]);
      expect(m.firstReason).not.toMatch(/licence/i);
      expect(m.blockedReasons.at(-1)).toMatch(/licence/i);
    }
  });

  it("a job blocked only by a fixable gate still leads with it", () => {
    const m = get(notAFit(), readExpected("cv-02-rafael-montes-vega.json").blockedExample.jobId);
    expect(m.blockedBy).toEqual(["licence"]);
  });
});

describe("Not a fit right now: ties at the cap (criterion 2)", () => {
  it("jobs at 40% are sorted by their score before the cap, highest first", () => {
    const list = notAFit();
    const capped = list.filter((m) => m.percent === 40);
    expect(capped.length).toBeGreaterThan(1);
    expect(new Set(capped.map((m) => m.scoreBeforeCap)).size).toBeGreaterThan(1);
    const scores = capped.map((m) => m.scoreBeforeCap);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(list.map((m) => m.rank)).toEqual(list.map((_, i) => i + 1));
  });

});

const FIXABLE = ["licence", "employmentType"];
const onlyFixable = (m: MatchResult) => m.blockedBy.every((g) => FIXABLE.includes(g));

describe("Not a fit right now: fixable blockers first (criterion 24, D-042)", () => {
  it("jobs blocked only by licence or employment type come before the rest", () => {
    for (const file of ["cv-01-camille-fortier.json", "cv-02-rafael-montes-vega.json", "cv-03-jordan-brooks.json"]) {
      const e = readExpected(file);
      const s = computeMatches(matchProfile(e), fakeFit(e, ids), []);
      if (s.locked) throw new Error("locked");
      const flags = s.notAFit.map(onlyFixable);
      expect(flags).toEqual([...flags].sort((a, b) => Number(b) - Number(a)));
    }
  });

  it("within each group the order is score before the cap, then job id", () => {
    const list = notAFit();
    for (const fixable of [true, false]) {
      const group = list.filter((m) => onlyFixable(m) === fixable);
      const expected = [...group].sort((a, b) => b.scoreBeforeCap - a.scoreBeforeCap || a.jobId.localeCompare(b.jobId));
      expect(group.map((m) => m.jobId)).toEqual(expected.map((m) => m.jobId));
    }
  });

  it("a licence-only job sits above a visa-blocked job, whatever their scores", () => {
    const list = notAFit();
    const licenceOnly = list.findIndex((m) => m.blockedBy.join() === "licence");
    const visa = list.findIndex((m) => m.blockedBy.includes("visa"));
    expect(licenceOnly).toBeGreaterThanOrEqual(0);
    expect(licenceOnly).toBeLessThan(visa);
    expect(list.map((m) => m.rank)).toEqual(list.map((_, i) => i + 1));
  });
});

describe("no board line when the specialty blocks the job (criterion 48, D-043)", () => {
  it("Camille's wrong-specialty jobs show no board gate and no board blocker", () => {
    const e = readExpected("cv-01-camille-fortier.json");
    const s = computeMatches(matchProfile(e), fakeFit(e, ids), []);
    if (s.locked) throw new Error("locked");
    const wrong = s.notAFit.filter((m) => m.blockedBy.includes("specialty"));
    expect(wrong.length).toBeGreaterThan(0);
    for (const m of wrong) {
      expect(m.gates.map((g) => g.gate)).not.toContain("board");
      expect(m.blockedBy).not.toContain("board");
      expect(m.blockedReasons.join(" ")).not.toMatch(/board/i);
    }
  });

  it("a job the specialty does not block keeps its board gate", () => {
    const e = readExpected("cv-01-camille-fortier.json");
    const s = computeMatches(matchProfile(e), fakeFit(e, ids), []);
    if (s.locked) throw new Error("locked");
    for (const m of s.all.filter((x) => !x.blockedBy.includes("specialty"))) {
      expect(m.gates.map((g) => g.gate)).toContain("board");
    }
  });
});
