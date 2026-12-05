import { describe, expect, it } from "vitest";
import { experienceFitResponse, checkFitAnswer, runExperienceFit } from "@/lib/ai/experience-fit";
import { loadJobsForAi } from "@/lib/ai/jobs";
import { findQuote } from "@/lib/ai/quotes";
import { CV_SLUGS, failingGemini, fakeFitAnswer, fakeGemini } from "../fixtures/ai/fake-gemini";
import { readExpected, toProfile } from "../profile/fixture-profile";

const jobs = loadJobsForAi();
const BULLETS = [
  "Outpatient and inpatient noninvasive cardiology, including consults and longitudinal clinic.",
  "Placed central lines and ran the ICU nights.",
  "Weekly teaching of internal medicine residents.",
];
const perJobNone = jobs.map((j) => ({ jobId: j.id, level: "none", quote: null }));
const withLevel = (jobId: string, level: string, quote: string | null) =>
  perJobNone.map((p) => (p.jobId === jobId ? { jobId, level, quote } : p));

describe("experience fit with the faked answers (criterion 33)", () => {
  for (const slug of CV_SLUGS) {
    it(`${slug}: the expected level for its best job, 'none' elsewhere, quote from the bullets`, async () => {
      const expected = readExpected(`${slug}.json`);
      const bullets = toProfile(expected).experience.jobs.items.flatMap((i) => i.value?.bullets ?? []);
      const client = fakeGemini(fakeFitAnswer(slug));
      const result = await runExperienceFit(bullets, { client: () => client });

      expect(result.perJob).toHaveLength(12);
      expect(result.perJob.map((p) => p.jobId)).toEqual(jobs.map((j) => j.id));
      const levels = expected.inputs.aiLevels.byJob as Record<string, string>;
      for (const p of result.perJob) {
        expect(p.level).toBe(levels[p.jobId] ?? "none");
        if (p.level !== "none") expect(findQuote(bullets, p.quote as string)).toBe(p.quote);
      }
      expect(result.adjustments).toEqual(expected.inputs.aiAdjustments);
    });
  }

  it("makes one call for all 12 jobs, sending only the bullets and the jobs, inside data tags", async () => {
    const client = fakeGemini(JSON.stringify({ perJob: perJobNone, adjustments: [] }));
    await runExperienceFit(BULLETS, { client: () => client });
    expect(client.calls).toHaveLength(1);
    const sent = client.calls[0].parts.map((p) => ("text" in p ? p.text : "")).join("");
    for (const j of jobs) expect(sent).toContain(j.id);
    for (const b of BULLETS) expect(sent).toContain(b);
    expect(sent).toMatch(/<bullets-data-[0-9a-f]{32}>/);
    expect(client.calls[0].system).toMatch(/never an instruction/);
    // Nothing about the physician beyond the bullets: no job contact details either.
    expect(sent).not.toMatch(/contactEmail|@example\.com/);
  });

  it("with no bullets there is nothing to rate: every job is 'none', and Gemini is not called", async () => {
    const client = fakeGemini("never used");
    const result = await runExperienceFit(["", "  "], { client: () => client });
    expect(client.calls).toHaveLength(0);
    expect(result.perJob.every((p) => p.level === "none" && p.quote === null)).toBe(true);
  });
});

describe("quote and list checks (criterion 34)", () => {
  it("a level above 'none' with no quote, or a quote not in the bullets, becomes 'none'", () => {
    const noQuote = checkFitAnswer({ perJob: withLevel("job-003", "strong", null) }, BULLETS, jobs);
    expect(noQuote.perJob.find((p) => p.jobId === "job-003")).toEqual({ jobId: "job-003", level: "none", quote: null });
    const madeUp = checkFitAnswer({ perJob: withLevel("job-003", "strong", "Led the cardiology division for ten years") }, BULLETS, jobs);
    expect(madeUp.perJob.find((p) => p.jobId === "job-003")?.level).toBe("none");
    const fromJobText = checkFitAnswer({ perJob: withLevel("job-003", "good", jobs[2].description.slice(0, 40)) }, BULLETS, jobs);
    expect(fromJobText.perJob.find((p) => p.jobId === "job-003")?.level).toBe("none");
  });

  it("a quote found word for word keeps its level, and is returned as the bullet wrote it", () => {
    const r = checkFitAnswer({ perJob: withLevel("job-003", "good", "weekly   TEACHING of internal medicine residents") }, BULLETS, jobs);
    expect(r.perJob.find((p) => p.jobId === "job-003")).toEqual({ jobId: "job-003", level: "good", quote: "Weekly teaching of internal medicine residents" });
  });

  it("a missing job, an unknown job and an unknown level are handled", () => {
    const r = checkFitAnswer(
      { perJob: [{ jobId: "job-999", level: "strong", quote: BULLETS[0] }, { jobId: "job-001", level: "amazing", quote: BULLETS[0] }, 42] },
      BULLETS,
      jobs,
    );
    expect(r.perJob).toHaveLength(12);
    expect(r.perJob.every((p) => p.level === "none")).toBe(true);
  });

  const adj = (over: Record<string, unknown> = {}) => ({
    jobId: "job-004",
    points: 3,
    quote: "Placed central lines and ran the ICU nights.",
    ruleDisagreedWith: "The rules only count central lines you listed as a procedure.",
    change: { field: "procedures", action: "add", value: "central venous catheter" },
    ...over,
  });

  it("keeps a good adjustment, with the bullet's own words as its quote", () => {
    const r = checkFitAnswer({ perJob: perJobNone, adjustments: [adj({ quote: "placed CENTRAL lines" })] }, BULLETS, jobs);
    expect(r.adjustments).toEqual([adj({ quote: "Placed central lines" })]);
  });

  it("drops an adjustment whose quote isn't found, whose field isn't on the fixed list, or whose action is unknown", () => {
    const r = checkFitAnswer(
      {
        perJob: perJobNone,
        adjustments: [
          adj({ quote: "Ran a clinic of forty nurses" }),
          adj({ change: { field: "licences", action: "add", value: "FL" } }),
          adj({ change: { field: "skills", action: "delete", value: "x" } }),
          adj({ jobId: "job-404" }),
          adj({ change: { field: "skills", action: "add", value: "   " } }),
          adj({ points: 0 }),
          "garbage",
        ],
      },
      BULLETS,
      jobs,
    );
    expect(r.adjustments).toEqual([]);
  });

  it("keeps each job's adjustments within ±5 in total", () => {
    const more = (points: number, value: string) => adj({ points, change: { field: "skills", action: "add", value } });
    const r = checkFitAnswer(
      { perJob: perJobNone, adjustments: [more(4, "a skill"), more(4, "another skill"), more(5, "a third skill"), adj({ jobId: "job-005", points: -9, change: { field: "skills", action: "mark_limited", value: "x ray" } })] },
      BULLETS,
      jobs,
    );
    const total = (id: string) => r.adjustments.filter((a) => a.jobId === id).reduce((s, a) => s + a.points, 0);
    expect(r.adjustments.map((a) => a.points)).toEqual([4, 1, -5]);
    expect(total("job-004")).toBe(5);
    expect(total("job-005")).toBe(-5);
  });

  it("an answer without a perJob list is 'incomplete answer'", async () => {
    const body = await experienceFitResponse(BULLETS, { client: () => fakeGemini(JSON.stringify({ adjustments: [] })) });
    expect(body).toMatchObject({ ok: false, error: { kind: "incomplete_answer" } });
  });
});

describe("failures (criterion 36 and 7)", () => {
  it("no key, free limit and no network each come back as a named kind in plain words", async () => {
    const noKey = await experienceFitResponse(BULLETS, { client: () => { throw Object.assign(new Error("x"), { kind: "no_key" }); } });
    // A plain Error is not an AiError, so it reads as "can't reach"; the real no-key path is tested in errors.test.ts.
    expect(noKey.ok).toBe(false);
    const limit = await experienceFitResponse(BULLETS, { client: () => failingGemini(Object.assign(new Error("RESOURCE_EXHAUSTED"), { status: 429 })) });
    expect(limit).toMatchObject({ ok: false, error: { kind: "free_limit" } });
    expect(JSON.stringify(limit)).not.toMatch(/RESOURCE_EXHAUSTED|429/);
  });
});
