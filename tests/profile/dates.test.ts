import { describe, expect, it } from "vitest";
import { isAmbiguousDate, parseDate, standardiseDate } from "@/lib/profile";

// Criterion 12 (D-025): standard form is quiet; a date that reads two ways is Please check.
describe("dates", () => {
  it("'03/04/2021' reads two ways, so it is Please check and asks which one", () => {
    const r = standardiseDate("03/04/2021");
    expect(r.state).toBe("check");
    expect(r.reason).toMatch(/two ways/);
    expect(parseDate("03/04/2021")?.readings).toEqual(["2021-03-04", "2021-04-03"]);
  });

  it("Rafael's residency start '7/1/2020' reads two ways (1 July or 7 January)", () => {
    const r = standardiseDate("7/1/2020");
    expect(r.state).toBe("check");
    expect(parseDate("7/1/2020")?.readings).toEqual(["2020-07-01", "2020-01-07"]);
  });

  it("Rafael's '13/03/2021' has one reading (13 March) and stays quiet", () => {
    expect(standardiseDate("13/03/2021")).toEqual({ value: "2021-03-13", state: "from_cv" });
    expect(isAmbiguousDate("13/03/2021")).toBe(false);
  });

  it("decides by code: both numbers 12 or under and different", () => {
    expect(isAmbiguousDate("12/11/2020")).toBe(true);
    expect(isAmbiguousDate("05/05/2020")).toBe(false);
    expect(isAmbiguousDate("12/13/2020")).toBe(false);
    expect(isAmbiguousDate("1/31/2020")).toBe(false);
  });

  it("puts the usual CV forms in standard form without flagging them", () => {
    const quiet = (raw: string, iso: string) => expect(standardiseDate(raw)).toEqual({ value: iso, state: "from_cv" });
    quiet("7/2020", "2020-07");
    quiet("Aug ’23", "2023-08");
    quiet("Aug '23", "2023-08");
    quiet("June 2027", "2027-06");
    quiet("2021", "2021");
    quiet("2026-12-04", "2026-12-04");
    quiet("March 13, 2021", "2021-03-13");
    quiet("13 March 2021", "2021-03-13");
  });

  it("returns null for present and unreadable dates, and asks about unreadable text", () => {
    expect(parseDate("Present")).toBeNull();
    expect(parseDate("31/02/2021")).toBeNull();
    expect(standardiseDate("sometime in spring").state).toBe("check");
  });
});
