import { describe, expect, it } from "vitest";
import { applyDraft, rowSpec } from "@/lib/profile/editors";
import { rowView } from "@/lib/profile/view";
import { matchProfile, readExpected } from "../matching/helpers";
import { loadJobs, scoreJob } from "@/lib/matching";

const spec = rowSpec("earliestStartDate")!;
const jordan = () => matchProfile(readExpected("cv-03-jordan-brooks.json"));
const jobs = loadJobs();

function save(text: string) {
  const r = applyDraft(jordan(), spec, text);
  return r;
}

describe("earliest start date typed by the physician (D-025)", () => {
  it.each([
    ["1 July 2027", "2027-07-01"],
    ["March 1st 2027", "2027-03-01"],
    ["2027-07-01", "2027-07-01"],
  ])("saves %s in standard form", (typed, iso) => {
    const r = save(typed);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.result.profile.preferences.earliestStartDate.value).toBe(iso);
  });

  it("refuses text that is not a date, with a clear error", () => {
    const r = save("when I finish");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/date/i);
  });

  it("reads a two-way date the month-first way, like the other date fields", () => {
    const r = save("03/04/2027");
    expect(r.ok && r.result.profile.preferences.earliestStartDate.value).toBe("2027-03-04");
  });

  it("still shows the date in friendly form", () => {
    const r = save("1 July 2027");
    if (!r.ok) throw new Error(r.error);
    expect(rowView(r.result.profile, spec).text).toBe("1 Jul 2027");
  });

  it("Jordan finishing 2027-06 with a typed '1 July 2027' start passes the board gate on job-008", () => {
    const r = save("1 July 2027");
    if (!r.ok) throw new Error(r.error);
    const job = jobs.find((j) => j.id === "job-008")!;
    const board = scoreJob(r.result.profile, job, null).gates.find((g) => g.gate === "board");
    expect(board?.result).toBe("passed");
  });
});
