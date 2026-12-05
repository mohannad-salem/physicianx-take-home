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
    expect(get(list, "job-003").blockedBy).toEqual(["visa", "specialty", "board", "licence"]);
    expect(get(list, "job-005").blockedBy).toEqual(["visa", "licence"]);
    expect(get(list, "job-007").blockedBy).toEqual(["visa", "specialty", "board", "licence"]);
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

  it("the full order is percent, then score before the cap, then job id (all highest or lowest as stated)", () => {
    const list = notAFit();
    const expected = [...list].sort(
      (a, b) => b.percent - a.percent || b.scoreBeforeCap - a.scoreBeforeCap || a.jobId.localeCompare(b.jobId),
    );
    expect(list.map((m) => m.jobId)).toEqual(expected.map((m) => m.jobId));
  });
});
