import { describe, expect, it } from "vitest";
import { extractResponse } from "@/lib/ai/extract";
import { plainReason, splitCombined } from "@/lib/ai/plain-words";
import { EXTRACTION_SYSTEM } from "@/lib/ai/prompts";
import { allRows, answerNone, emptyProfile, matchesLocked, missingMatchFields, nextToCheckOrder, setListItems, summarise } from "@/lib/profile";
import { cvText, fakeExtractAnswer, fakeGemini } from "../fixtures/ai/fake-gemini";

// Live-run fixes, thread T11: criteria 47, 49, 50 and 51 (D-041, D-044).

const txt = (text: string) => ({ name: "cv.txt", type: "text/plain", bytes: new TextEncoder().encode(text) });
const answerFor = (slug: Slug) => JSON.parse(fakeExtractAnswer(slug));
type Slug = "cv-01-camille-fortier" | "cv-02-rafael-montes-vega" | "cv-03-jordan-brooks";
const TODAY = "2026-12-05";

async function profileFrom(slug: Slug, answer: unknown) {
  const body = await extractResponse(txt(cvText(slug)), { client: () => fakeGemini(JSON.stringify(answer)), today: TODAY });
  if (!body.ok) throw new Error(`extraction failed: ${body.error.kind}`);
  return body.profile;
}

describe("47. 'awaiting' or 'pending' on a board line means exam taken, result pending (D-041)", () => {
  it("Rafael's board stays exam taken even when the AI read plain eligible", async () => {
    const answer = answerFor("cv-02-rafael-montes-vega");
    answer.boards[0].value.status = "eligible";
    const profile = await profileFrom("cv-02-rafael-montes-vega", answer);
    expect(profile.clinical.boards.items[0].value?.status).toBe("eligible_exam_pending");
    // D-039 still applies to it: pending more than 12 months.
    expect(profile.clinical.boards.items[0].state).toBe("check");
  });
  it("applies to a board the AI read as certified too, as D-041 says", async () => {
    const answer = answerFor("cv-02-rafael-montes-vega");
    answer.boards[0].value.status = "certified";
    const profile = await profileFrom("cv-02-rafael-montes-vega", answer);
    expect(profile.clinical.boards.items[0].value?.status).toBe("eligible_exam_pending");
  });
  it("a board line without those words keeps what the AI read", async () => {
    const answer = answerFor("cv-02-rafael-montes-vega");
    answer.boards[0].value.status = "eligible";
    answer.boards[0].source = "ABIM exam 08/2023 (eligible)";
    const profile = await profileFrom("cv-02-rafael-montes-vega", answer);
    expect(profile.clinical.boards.items[0].value?.status).toBe("eligible");
  });
  it("the prompt tells the AI the same rule", () => {
    expect(EXTRACTION_SYSTEM).toMatch(/awaiting.*pending.*eligible_exam_pending/s);
  });
});

describe("49. skills and procedures count as one for Missing (D-044)", () => {
  const skill = { name: "Ultrasound", level: "normal" as const };
  it("procedures filled, skills empty: skills is not Missing, shows None found, and does not lock", () => {
    let p = answerNone(emptyProfile(), { group: "skills", key: "languages" }).profile;
    p = setListItems(p, { group: "skills", key: "procedures" }, [skill]).profile;
    expect(missingMatchFields(p).map((f) => f.id)).not.toContain("skills");
    expect(missingMatchFields(p).map((f) => f.id)).not.toContain("procedures");
    const row = allRows(p).find((r) => r.id === "skills")!;
    expect(row.state).toBe("from_cv");
    expect(row.text).toBe("None found");
    expect(nextToCheckOrder(p, {}).map((r) => r.id)).not.toContain("skills");
    expect(summarise(p).missing).toBe(summarise(setListItems(p, { group: "skills", key: "skills" }, [skill]).profile).missing);
  });
  it("skills filled, procedures empty: the same the other way round", () => {
    const p = setListItems(emptyProfile(), { group: "skills", key: "skills" }, [skill]).profile;
    expect(missingMatchFields(p).map((f) => f.id)).not.toContain("procedures");
    expect(allRows(p).find((r) => r.id === "procedures")!.text).toBe("None found");
  });
  it("both empty: both Missing, matches locked", () => {
    const p = emptyProfile();
    expect(missingMatchFields(p).map((f) => f.id)).toEqual(expect.arrayContaining(["skills", "procedures"]));
    expect(matchesLocked(p)).toBe(true);
  });
  it("an AI answer with every item under procedures leaves skills not Missing", async () => {
    const answer = answerFor("cv-02-rafael-montes-vega");
    answer.procedures = [...answer.procedures, ...answer.skills];
    answer.skills = null;
    const profile = await profileFrom("cv-02-rafael-montes-vega", answer);
    expect(allRows(profile).find((r) => r.id === "skills")).toMatchObject({ state: "from_cv", text: "None found" });
  });
});

describe("50. combined items are split", () => {
  it("splits the stress echocardiography example", () => {
    expect(splitCombined("Stress echocardiography and exercise stress testing")).toEqual([
      "Stress echocardiography",
      "Exercise stress testing",
    ]);
  });
  it("leaves one-word halves and single items whole", () => {
    expect(splitCombined("history and physical")).toEqual(["history and physical"]);
    expect(splitCombined("Thoracentesis")).toEqual(["Thoracentesis"]);
  });
  it("splits an item in an extracted profile, each part keeping the CV line", async () => {
    const answer = answerFor("cv-01-camille-fortier");
    const line = "Stress echocardiography and exercise stress testing";
    answer.procedures = [
      { value: { name: line, level: "normal" }, source: line, original: null, uncertain: null },
    ];
    const profile = await profileFrom("cv-01-camille-fortier", answer);
    expect(profile.skills.procedures.items.map((i) => i.value?.name)).toEqual(["Stress echocardiography", "Exercise stress testing"]);
  });
  it("the prompt asks for it", () => {
    expect(EXTRACTION_SYSTEM).toContain("Stress echocardiography and exercise stress testing");
  });
});

describe("51. every reason says 'you' in plain words", () => {
  it("rewrites 'the candidate' and code names", () => {
    expect(plainReason("The candidate has in_training status.")).toBe("You have in training status.");
    expect(plainReason("Board is eligible_exam_pending; the candidate's exam.")).toBe("Board is exam taken, result pending; your exam.");
  });
  it("leaves quoted CV text alone and does not double 'board'", () => {
    expect(plainReason('Your CV says "Board eligible, ABEM". You are board eligible.')).toBe('Your CV says "Board eligible, ABEM". You are board eligible.');
    expect(plainReason('Your CV line "skills: thora, vent mgmt. bedside US" is odd. the candidate was sure.')).toBe(
      'Your CV line "skills: thora, vent mgmt. bedside US" is odd. You were sure.',
    );
  });
  it("keeps the tense of 'candidate was' and 'candidate had'", () => {
    expect(plainReason("The candidate was certified in 2019.")).toBe("You were certified in 2019.");
    expect(plainReason("The candidate had a licence.")).toBe("You had a licence.");
  });
  it("a flagged combined item stays Please check after the split", async () => {
    const answer = answerFor("cv-01-camille-fortier");
    const line = "Stress echocardiography and exercise stress testing";
    answer.procedures = [{ value: { name: line, level: "normal" }, source: line, original: null, uncertain: "Maybe only observed." }];
    const profile = await profileFrom("cv-01-camille-fortier", answer);
    expect(profile.skills.procedures.items.map((i) => i.state)).toEqual(["check", "check"]);
  });
  it("an AI 'uncertain' sentence reaches the profile without 'candidate' or a code name", async () => {
    const answer = answerFor("cv-02-rafael-montes-vega");
    answer.boards[0].uncertain = "The candidate is eligible_exam_pending and may be in_training.";
    const profile = await profileFrom("cv-02-rafael-montes-vega", answer);
    const reason = profile.clinical.boards.items[0].reason ?? "";
    expect(reason).not.toMatch(/candidate|_/i);
    expect(reason).toMatch(/\byou\b/i);
  });
  it("no reason in any faked profile has a code name or 'candidate'", async () => {
    for (const slug of ["cv-01-camille-fortier", "cv-02-rafael-montes-vega", "cv-03-jordan-brooks"] as Slug[]) {
      const profile = await profileFrom(slug, answerFor(slug));
      const reasons = JSON.stringify(profile).match(/"reason":"[^"]*"/g) ?? [];
      for (const r of reasons) expect(r).not.toMatch(/candidate|[a-z]+_[a-z]+/i);
    }
  });
});
