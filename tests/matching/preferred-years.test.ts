import { describe, expect, it } from "vitest";
import { requiredYearsGate, loadJobs } from "@/lib/matching";
import { emptyProfile } from "@/lib/profile";

const base = loadJobs()[0];
const withYears = (years: number, months = 0) => {
  const p = emptyProfile();
  p.experience.yearsInPractice = { years, months };
  return p;
};

describe("requiredYearsGate wording (D-021)", () => {
  it("says the job prefers, not requires, when below a preferred minimum", () => {
    const job = { ...base, minYearsExperience: 1, minYearsLevel: "preferred" as const };
    const g = requiredYearsGate(withYears(0, 6), job);
    expect(g.result).toBe("passed");
    expect(g.line).toBe("This job prefers at least 1 year of experience, but doesn't require it.");
  });
  it("uses the right number and plural", () => {
    const job = { ...base, minYearsExperience: 3, minYearsLevel: "preferred" as const };
    expect(requiredYearsGate(withYears(1), job).line).toBe("This job prefers at least 3 years of experience, but doesn't require it.");
  });
  it("still says the minimum is met when it is", () => {
    const job = { ...base, minYearsExperience: 1, minYearsLevel: "preferred" as const };
    expect(requiredYearsGate(withYears(2), job).line).toBe("You meet the 1-year minimum.");
  });
});
