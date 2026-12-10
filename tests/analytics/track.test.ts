import { afterEach, describe, expect, it, vi } from "vitest";
import { setSink, track, type AnalyticsEvent } from "@/lib/analytics";

afterEach(() => setSink());

function capture() {
  const events: AnalyticsEvent[] = [];
  setSink((e) => events.push(e));
  return events;
}

// Criteria 37 to 40 (D-014, D-030).
describe("track()", () => {
  it("cv_extracted: success carries file type, seconds and the counts", () => {
    const events = capture();
    track("cv_extracted", { success: true, fileType: "pdf", seconds: 12, toCheck: 6, missing: 5 });
    expect(events).toHaveLength(1);
    expect(events[0].name).toBe("cv_extracted");
    expect(events[0].data).toEqual({ success: true, fileType: "pdf", seconds: 12, toCheck: 6, missing: 5 });
    expect(new Date(events[0].at).toString()).not.toBe("Invalid Date");
  });

  it("cv_extracted: failure carries the error kind", () => {
    const events = capture();
    track("cv_extracted", { success: false, fileType: "txt", seconds: 3, errorKind: "free_limit" });
    expect(events[0].data).toMatchObject({ success: false, errorKind: "free_limit" });
  });

  it("field_corrected carries the field and its state before the edit", () => {
    const events = capture();
    track("field_corrected", { field: "licences", stateBefore: "check" });
    expect(events[0].data).toEqual({ field: "licences", stateBefore: "check" });
  });

  it("match_opened carries the job, place, group and context", () => {
    const events = capture();
    const data = {
      jobId: "job-004", percent: 94, place: 1, group: "main" as const, secondsSinceUpload: 40, edits: 2,
      jobsPerGroup: { main: 3, not_a_fit_now: 9 }, topPercent: 94, uncheckedFieldsLeft: 0,
    };
    track("match_opened", data);
    expect(events[0].data).toEqual(data);
  });

  it("drops anything an event isn't allowed to carry: no CV text, name, email, phone or file name", () => {
    const events = capture();
    track("cv_extracted", {
      success: true, fileType: "pdf", seconds: 1,
      fileName: "rafael.pdf", name: "Rafael", email: "r@example.com", phone: "973", cvText: "Dear",
    } as never);
    track("field_corrected", { field: "email", stateBefore: "missing", value: "r@example.com" } as never);
    const json = JSON.stringify(events);
    for (const secret of ["rafael", "Rafael", "r@example.com", "973", "Dear"]) expect(json).not.toContain(secret);
  });

  it("prints to the console by default, and a failing sink never breaks the app", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    track("field_corrected", { field: "citizenship", stateBefore: "missing" });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
    setSink(() => { throw new Error("down"); });
    expect(() => track("field_corrected", { field: "citizenship", stateBefore: "missing" })).not.toThrow();
  });
});
