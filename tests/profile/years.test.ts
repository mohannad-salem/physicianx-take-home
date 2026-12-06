import { describe, expect, it } from "vitest";
import { computeYearsInPractice, emptyProfile, setFieldValue, setListItems, type Profile } from "@/lib/profile";
import { FIXTURE_FILES, readExpected, toProfile } from "./fixture-profile";

// Criterion 13: years in practice come from the dates after training, by code.
describe("years in practice", () => {
  it("reproduces the years in each expected file, with today fixed at its date", () => {
    for (const file of FIXTURE_FILES) {
      const expected = readExpected(file);
      const profile = toProfile(expected);
      expect(computeYearsInPractice(profile, expected.today), file).toEqual(
        expected.expectedProfile.experience.yearsInPractice,
      );
    }
  });

  it("Rafael: 3 years 4 months, the research post during residency doesn't count", () => {
    const profile = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    expect(computeYearsInPractice(profile, "2026-12-04")).toEqual({ years: 3, months: 4 });
  });

  it("counts a month only once its day of the month is reached", () => {
    const profile = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    expect(computeYearsInPractice(profile, "2026-12-01")).toEqual({ years: 3, months: 4 });
    expect(computeYearsInPractice(profile, "2026-11-30")).toEqual({ years: 3, months: 3 });
  });

  it("is 0 while in training", () => {
    const profile = toProfile(readExpected("cv-03-jordan-brooks.json"));
    expect(computeYearsInPractice(profile, "2026-12-04")).toEqual({ years: 0, months: 0 });
  });

  it("counts overlapping jobs once and ends finished jobs where they ended", () => {
    let p: Profile = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    p = setListItems(p, { group: "experience", key: "jobs" }, [
      { role: "A", organisation: "X", start: "2023-07", end: "2024-06", bullets: [] },
      { role: "B", organisation: "Y", start: "2023-07", end: "2024-06", bullets: [] },
      { role: "C", organisation: "Z", start: "2025-01", end: "2025-06", bullets: [] },
    ]).profile;
    // 12 months + 6 months
    expect(computeYearsInPractice(p, "2026-12-04")).toEqual({ years: 1, months: 6 });
  });

  it("can't be worked out without training dates or jobs", () => {
    expect(computeYearsInPractice(emptyProfile(), "2026-12-04")).toBeNull();
    const p = setFieldValue(emptyProfile(), { group: "training", key: "inTraining" }, {
      inTraining: false, pgyLevel: null, expectedFinish: null,
    }).profile;
    expect(computeYearsInPractice(p, "2026-12-04")).toBeNull();
  });

  // D-013: a date that can't be read leaves years unknown, never 0.
  it("is unknown (null) when a job's start or end can't be read", () => {
    const base = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    const jobs = (start: string, end: string | null) =>
      setListItems(base, { group: "experience", key: "jobs" }, [
        { role: "A", organisation: "X", start, end, bullets: [] },
      ]).profile;
    expect(computeYearsInPractice(jobs("sometime in 2023", null), "2026-12-04")).toBeNull();
    expect(computeYearsInPractice(jobs("2023-07", "last spring"), "2026-12-04")).toBeNull();
    expect(computeYearsInPractice(jobs("2023-07", null), "2026-12-04")).not.toBeNull();
  });

  it("is unknown (null) when a residency or fellowship end can't be read", () => {
    const base = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    const residency = base.training.residency.value!;
    const p = setFieldValue(base, { group: "training", key: "residency" }, { ...residency, end: "June-ish" }).profile;
    expect(computeYearsInPractice(p, "2026-12-04")).toBeNull();
  });
});
