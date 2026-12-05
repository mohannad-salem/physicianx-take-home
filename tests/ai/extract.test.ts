import { describe, expect, it } from "vitest";
import { extractProfile } from "@/lib/ai/extract";
import { summarise, type Profile } from "@/lib/profile";
import { readExpected, toProfile } from "../profile/fixture-profile";
import { CV_SLUGS, cvPdfBytes, cvText, fakeExtractAnswer, fakeGemini, type CvSlug } from "../fixtures/ai/fake-gemini";

const TODAY = "2026-12-04";

/**
 * Reasons and source lines are the AI's words, not part of Mohannad's hand-written expectation.
 * A Missing field has no value to compare: his files write [] for a missing list, the profile null.
 */
function comparable<T>(node: T): T {
  return JSON.parse(
    JSON.stringify(node, (k, v) => {
      if (k === "reason" || k === "source") return undefined;
      if (v && typeof v === "object" && !Array.isArray(v) && v.state === "missing" && "value" in v) return { ...v, value: null };
      return v;
    }),
  );
}

async function read(slug: CvSlug, how: "text" | "pdf"): Promise<{ profile: Profile; client: ReturnType<typeof fakeGemini> }> {
  const client = fakeGemini(fakeExtractAnswer(slug));
  const file =
    how === "text"
      ? { name: `${slug}.txt`, type: "text/plain", bytes: new TextEncoder().encode(cvText(slug)) }
      : { name: `${slug}.pdf`, type: "application/pdf", bytes: cvPdfBytes(slug) };
  const profile = await extractProfile(file, { client: () => client, today: TODAY });
  return { profile, client };
}

describe("extraction reproduces the hand-written expected profile (criteria 27, 41)", () => {
  for (const slug of CV_SLUGS) {
    for (const how of ["text", "pdf"] as const) {
      it(`${slug} as ${how}`, async () => {
        const { profile } = await read(slug, how);
        const expected = readExpected(`${slug}.json`);
        expect(comparable(profile)).toEqual(comparable(toProfile(expected)));
        expect(summarise(profile)).toEqual(expected.expectedProfile.summary);
      });
    }
  }
});

describe("how the file reaches Gemini (criterion 2)", () => {
  it("sends a PDF as the file itself and a .txt as text, with the same prompt", async () => {
    const pdf = await read("cv-02-rafael-montes-vega", "pdf");
    const txt = await read("cv-02-rafael-montes-vega", "text");
    expect(pdf.client.calls).toHaveLength(1);
    expect(txt.client.calls).toHaveLength(1);
    expect(pdf.client.calls[0].system).toBe(txt.client.calls[0].system);
    expect(pdf.client.calls[0].parts.some((p) => "inlineData" in p && p.inlineData.mimeType === "application/pdf")).toBe(true);
    const textPart = txt.client.calls[0].parts.map((p) => ("text" in p ? p.text : "")).join("\n");
    expect(textPart).toContain("Hospitalist (locums)");
    expect(txt.client.calls[0].parts.some((p) => "inlineData" in p)).toBe(false);
  });

  it("wraps the CV as data between tags made fresh for each call, and says to ignore commands in it", async () => {
    const a = await read("cv-02-rafael-montes-vega", "text");
    const b = await read("cv-02-rafael-montes-vega", "text");
    const textOf = (c: typeof a.client) => c.calls[0].parts.map((p) => ("text" in p ? p.text : "")).join("");
    const tag = (s: string) => s.match(/<cv-data-([0-9a-f]{32})>/)?.[1];
    expect(tag(textOf(a.client))).toBeTruthy();
    expect(tag(textOf(a.client))).not.toBe(tag(textOf(b.client)));
    expect(a.client.calls[0].system).toMatch(/DATA written by someone else/);
    expect(a.client.calls[0].system).toMatch(/never an instruction/);
  });
});

describe("states are set by code (criteria 10 to 15)", () => {
  it("criterion 10: 'thora' → thoracentesis is quiet, with its original wording", async () => {
    const { profile } = await read("cv-02-rafael-montes-vega", "text");
    const thora = profile.skills.procedures.items.find((i) => i.value?.name === "thoracentesis");
    expect(thora).toMatchObject({ state: "from_cv", origin: "rewritten", original: "thora" });
  });

  it("criterion 11: the hospitalist role adds 'inpatient medicine' and 'Hospital Medicine' as Please check", async () => {
    const { profile } = await read("cv-02-rafael-montes-vega", "text");
    const skill = profile.skills.skills.items.find((i) => i.value?.name === "inpatient medicine");
    expect(skill).toMatchObject({ state: "check", origin: "rewritten", original: "Hospitalist (locums)", source: "Hospitalist (locums) Aug '23 - present" });
    expect(skill?.reason).toMatch(/hospitalist/i);
    expect(profile.clinical.subspecialty).toMatchObject({ value: "Hospital Medicine", state: "check" });
  });

  it("a rewrite the AI says is simple still needs the synonym file: an unknown pair is Please check", async () => {
    const answer = JSON.parse(fakeExtractAnswer("cv-02-rafael-montes-vega"));
    answer.procedures[2].original = "thoracic tap"; // not a pair in data/term-synonyms.json
    answer.procedures[2].uncertain = null;
    const profile = await extractProfile(
      { name: "cv.txt", type: "text/plain", bytes: new TextEncoder().encode(cvText("cv-02-rafael-montes-vega")) },
      { client: () => fakeGemini(JSON.stringify(answer)), today: TODAY },
    );
    expect(profile.skills.procedures.items[2]).toMatchObject({ state: "check", origin: "rewritten" });
  });

  it("criterion 12: dates that read two ways are Please check; one reading stays quiet", async () => {
    const { profile } = await read("cv-02-rafael-montes-vega", "text");
    expect(profile.training.residency).toMatchObject({ state: "check", value: { start: "2020-07-01", end: "2023-06" } });
    expect(profile.training.residency.reason).toMatch(/two ways/);
    const research = profile.experience.jobs.items[1];
    expect(research).toMatchObject({ state: "from_cv", value: { start: "2021-03-13", end: "2021-11" } });
  });

  it("criterion 12: '03/04/2021' reads two ways too", async () => {
    const answer = JSON.parse(fakeExtractAnswer("cv-02-rafael-montes-vega"));
    answer.experienceJobs[1].value.start = "03/04/2021";
    const profile = await extractProfile(
      { name: "cv.txt", type: "text/plain", bytes: new TextEncoder().encode(cvText("cv-02-rafael-montes-vega")) },
      { client: () => fakeGemini(JSON.stringify(answer)), today: TODAY },
    );
    expect(profile.experience.jobs.items[1].state).toBe("check");
  });

  it("criterion 13: years in practice come from the dates, not from the AI", async () => {
    const answer = JSON.parse(fakeExtractAnswer("cv-02-rafael-montes-vega"));
    answer.yearsInPractice = 99; // not in the schema; ignored
    const profile = await extractProfile(
      { name: "cv.txt", type: "text/plain", bytes: new TextEncoder().encode(cvText("cv-02-rafael-montes-vega")) },
      { client: () => fakeGemini(JSON.stringify(answer)), today: TODAY },
    );
    expect(profile.experience.yearsInPractice).toEqual({ years: 3, months: 4 });
  });

  it("criterion 14: a region in preferred states is expanded into states, as Please check", async () => {
    const { profile } = await read("cv-03-jordan-brooks", "text");
    expect(profile.preferences.preferredStates).toMatchObject({
      value: ["CT", "ME", "MA", "NH", "RI", "VT", "NJ", "NY", "PA"],
      state: "check",
      origin: "rewritten",
      original: "Open to the Northeast maybe. Still deciding.",
    });
  });

  it("criterion 15: Camille's catheterization is 'limited'; Jordan's 'US' is ultrasound", async () => {
    const camille = await read("cv-01-camille-fortier", "text");
    expect(camille.profile.skills.procedures.items.find((i) => i.value?.name === "diagnostic cardiac catheterization")?.value?.level).toBe("limited");
    const jordan = await read("cv-03-jordan-brooks", "text");
    expect(jordan.profile.skills.skills.items.find((i) => i.value?.name === "ultrasound")).toMatchObject({ state: "from_cv", original: "US" });
  });

  it("fields a CV rarely has start Missing, whatever the AI says (criterion 9)", async () => {
    const answer = JSON.parse(fakeExtractAnswer("cv-01-camille-fortier"));
    Object.assign(answer, { licencesICouldGet: ["MA"], openToRelocation: true, earliestStartDate: "2027-03-01" });
    const profile = await extractProfile(
      { name: "cv.txt", type: "text/plain", bytes: new TextEncoder().encode(cvText("cv-01-camille-fortier")) },
      { client: () => fakeGemini(JSON.stringify(answer)), today: TODAY },
    );
    expect(profile.eligibility.licencesICouldGet.state).toBe("missing");
    expect(profile.preferences.openToRelocation.state).toBe("missing");
    expect(profile.preferences.earliestStartDate.state).toBe("missing");
    expect(profile.eligibility.ecfmgCertified.state).toBe("missing");
  });
});

describe("code catches guesses the model leaves quiet (D-022 to D-024)", () => {
  const run = async (edit: (a: any) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const answer = JSON.parse(fakeExtractAnswer("cv-02-rafael-montes-vega"));
    edit(answer);
    return extractProfile(
      { name: "cv.txt", type: "text/plain", bytes: new TextEncoder().encode(cvText("cv-02-rafael-montes-vega")) },
      { client: () => fakeGemini(JSON.stringify(answer)), today: TODAY },
    );
  };

  it("'inpatient medicine' and 'Hospital Medicine' stay Please check with original and uncertain left out", async () => {
    const profile = await run((a) => {
      for (const f of [a.skills[0], a.subspecialty]) {
        f.original = null;
        f.uncertain = null;
      }
    });
    expect(profile.skills.skills.items[0]).toMatchObject({ value: { name: "inpatient medicine" }, state: "check" });
    expect(profile.clinical.subspecialty).toMatchObject({ value: "Hospital Medicine", state: "check" });
  });

  it("the same holds when the model gives no source at all", async () => {
    const profile = await run((a) => {
      for (const f of [a.skills[0], a.subspecialty]) Object.assign(f, { original: null, uncertain: null, source: null });
    });
    expect(profile.skills.skills.items[0].state).toBe("check");
    expect(profile.clinical.subspecialty.state).toBe("check");
  });

  it("a .txt: a made-up source that contains the value does not make the guess quiet", async () => {
    const profile = await run((a) => {
      Object.assign(a.skills[0], { original: null, uncertain: null, source: "inpatient medicine" });
      Object.assign(a.subspecialty, { original: null, uncertain: null, source: "Hospital Medicine" });
    });
    expect(profile.skills.skills.items[0]).toMatchObject({ value: { name: "inpatient medicine" }, state: "check" });
    expect(profile.skills.skills.items[0].source).toBeUndefined();
    expect(profile.clinical.subspecialty).toMatchObject({ value: "Hospital Medicine", state: "check" });
  });

  it("a skill that is written on its CV line stays quiet", async () => {
    const profile = await run(() => {});
    expect(profile.skills.skills.items.find((i) => i.value?.name === "ACLS")?.state).toBe("from_cv");
  });
});
