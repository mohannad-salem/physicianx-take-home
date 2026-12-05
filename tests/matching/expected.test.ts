import { describe, expect, it } from "vitest";
import { computeMatches, loadJobs, type GateResult, type MatchResult } from "@/lib/matching";
import { FIXTURE_FILES, fakeFit, matchProfile, readExpected } from "./helpers";

// Criterion 27 and D-032: every file in tests/fixtures/expected/ is reproduced exactly. If code and
// file disagree, raise needs-decision; never edit the file.

const jobs = loadJobs();
const gateMap = (gates: GateResult[]) => Object.fromEntries(gates.map((g) => [g.gate, g.result]));
const expectedGates = (gates: { gate: string; result: string }[]) => Object.fromEntries(gates.map((g) => [g.gate, g.result]));

describe.each(FIXTURE_FILES)("expected results: %s", (file) => {
  const expected = readExpected(file);
  const state = computeMatches(matchProfile(expected), fakeFit(expected, jobs.map((j) => j.id)));
  if (state.locked) throw new Error(`${file}: matches are locked, missing ${state.missing.map((m) => m.id).join(", ")}`);
  const byId = (id: string): MatchResult => state.all.find((m) => m.jobId === id)!;

  it("gives all 12 jobs a percent between 0 and 100", () => {
    expect(state.all).toHaveLength(12);
    for (const m of state.all) {
      expect(Number.isInteger(m.percent)).toBe(true);
      expect(m.percent).toBeGreaterThanOrEqual(0);
      expect(m.percent).toBeLessThanOrEqual(100);
    }
  });

  it("lists exactly the expected jobs in the main list, in order", () => {
    expect(state.main.map((m) => m.jobId)).toEqual(expected.topMatches.map((t: { jobId: string }) => t.jobId));
  });

  for (const top of expected.topMatches as Record<string, any>[]) { // eslint-disable-line @typescript-eslint/no-explicit-any
    it(`reproduces top match #${top.rank} (${top.jobId})`, () => {
      const m = byId(top.jobId);
      expect(gateMap(m.gates)).toEqual(expectedGates(top.gates));
      expect(m.fit).toEqual(top.fit);
      expect(m.partialPenalty).toBe(top.partialPenalty);
      expect(m.aiLine.points).toBe(top.ai);
      expect(m.percent).toBe(top.percent);
      expect(m.group).toBe(top.group);
      expect(m.rank).toBe(top.rank);
    });
  }

  const blocked = expected.blockedExample as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  it(`reproduces the blocked job (${blocked.jobId})`, () => {
    const m = byId(blocked.jobId);
    expect(gateMap(m.gates)).toEqual(expectedGates(blocked.gates));
    expect(m.blockedBy).toEqual(blocked.blockedBy);
    expect(m.firstReason).toBe(blocked.firstReason);
    expect(m.fit).toEqual(blocked.fit);
    expect(m.partialPenalty).toBe(blocked.partialPenalty);
    expect(Math.round(m.scoreBeforeCap)).toBe(blocked.scoreBeforeCap);
    expect(m.percent).toBe(blocked.percent);
    expect(m.group).toBe(blocked.group);
    expect(m.aiLine.points).toBe(0);
    expect(m.adjustments).toEqual([]);
  });
});
