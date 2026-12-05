import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@google/genai";
import { extractResponse } from "@/lib/ai/extract";
import { ERROR_COPY } from "@/lib/ai/contract";
import { AiError } from "@/lib/ai/errors";
import { stalePendingReason } from "@/lib/ai/pending";
import { experienceFitResponse, runExperienceFit } from "@/lib/ai/experience-fit";
import { standardTerm } from "@/lib/profile";
import nextConfig from "@/next.config";
import { cvText, fakeExtractAnswer, fakeGemini } from "../fixtures/ai/fake-gemini";

// Problems found in the first live run, which the faked tests could not show (thread T9).

const txt = (text: string) => ({ name: "cv.txt", type: "text/plain", bytes: new TextEncoder().encode(text) });
const rafaelAnswer = () => JSON.parse(fakeExtractAnswer("cv-02-rafael-montes-vega"));
const TODAY = "2026-12-05";

async function profileFrom(answer: unknown) {
  const body = await extractResponse(txt(cvText("cv-02-rafael-montes-vega")), { client: () => fakeGemini(JSON.stringify(answer)), today: TODAY });
  if (!body.ok) throw new Error(`extraction failed: ${body.error.kind}`);
  return body.profile;
}

describe("1. the CV's wording is set to the standard term, whatever the AI wrote", () => {
  const cvc = (answer: ReturnType<typeof rafaelAnswer>) => answer.procedures.find((p: { source: string }) => /CVC/.test(p.source));

  it("'CVC' read by the AI as 'central venous catheterization' becomes 'central venous catheter', quietly", async () => {
    const answer = rafaelAnswer();
    const item = cvc(answer);
    item.value.name = "central venous catheterization";
    item.original = "CVC";
    item.uncertain = null;
    const profile = await profileFrom(answer);
    const field = profile.skills.procedures.items.find((i) => i.value?.name === "central venous catheter");
    expect(field).toBeDefined();
    expect(field).toMatchObject({ state: "from_cv", origin: "rewritten", original: "CVC" });
    expect(profile.skills.procedures.items.some((i) => /catheterization/i.test(i.value?.name ?? ""))).toBe(false);
  });

  it("works when the AI kept the CV's own 'CVC' and set no original", async () => {
    const answer = rafaelAnswer();
    const item = cvc(answer);
    item.value.name = "CVC";
    item.original = null;
    const profile = await profileFrom(answer);
    expect(profile.skills.procedures.items.map((i) => i.value?.name)).toContain("central venous catheter");
  });

  it("a wording in no pair is left as the AI wrote it", async () => {
    const answer = rafaelAnswer();
    const item = cvc(answer);
    item.value.name = "central venous catheterization";
    item.original = "a wording nobody paired";
    const profile = await profileFrom(answer);
    expect(profile.skills.procedures.items.map((i) => i.value?.name)).toContain("central venous catheterization");
  });

  it("sets a language to its standard term too", async () => {
    const answer = rafaelAnswer();
    const port = answer.languages.find((l: { value: { nameWording: string | null } }) => l.value.nameWording === "Port.");
    expect(port).toBeDefined();
    port.value.name = "Brazilian Portuguese";
    const profile = await profileFrom(answer);
    expect(profile.skills.languages.items.map((i) => i.value?.name)).toContain("Portuguese");
  });

  it("standardTerm reads the pair of the right kind only", () => {
    expect(standardTerm("procedure", "CVC")).toBe("central venous catheter");
    expect(standardTerm("procedure", "central lines")).toBe("central venous catheter");
    expect(standardTerm("language", "CVC")).toBeNull();
  });
});

describe("2. the experience-fit call reads titles and organisations (see tests/ai/experience-fit.test.ts)", () => {
  it("a role with a title and organisation but no bullets is still sent", async () => {
    const client = fakeGemini(JSON.stringify({ perJob: [], adjustments: [] }));
    await runExperienceFit([{ role: "Hospitalist (locums)", organisation: "Inland Harbor Medical", bullets: [] }], { client: () => client });
    expect(client.calls).toHaveLength(1);
    expect(JSON.stringify(client.calls[0].parts)).toContain("Hospitalist (locums)");
  });
});

describe("3. anything still pending more than 12 months after its date is Please check", () => {
  const stripAi = (answer: ReturnType<typeof rafaelAnswer>) => {
    answer.boards[0].uncertain = null;
    answer.licences[1].uncertain = null;
    return answer;
  };

  it("Rafael's 'ABIM exam 08/2023 - awaiting' and 'applied PA 2024' are flagged by code even when the AI says nothing", async () => {
    const profile = await profileFrom(stripAi(rafaelAnswer()));
    const board = profile.clinical.boards.items[0];
    const licence = profile.eligibility.licences.items[1];
    expect(board.state).toBe("check");
    expect(board.reason).toMatch(/August 2023.*more than a year ago.*pending/);
    expect(licence.state).toBe("check");
    expect(licence.reason).toMatch(/2024.*more than a year ago.*pending/);
    expect(profile.eligibility.licences.items[0].state).toBe("from_cv"); // the active NJ licence stays quiet
  });

  it("a pending item from this year is not flagged", async () => {
    const answer = stripAi(rafaelAnswer());
    answer.boards[0].source = "ABIM exam 06/2026 - awaiting (eligible)";
    answer.boards[0].value.year = 2026;
    const body = await extractResponse(txt("x"), { client: () => fakeGemini(JSON.stringify(answer)), today: TODAY });
    expect(body.ok && body.profile.clinical.boards.items[0].state).toBe("from_cv");
  });

  it("counts whole months: 12 is fine, 13 is not", () => {
    const today = new Date(Date.UTC(2026, 11, 5));
    expect(stalePendingReason(null, "applied Nov 2025", today)).toBeNull(); // ends Dec 2025: 12 months
    expect(stalePendingReason(null, "applied Oct 2025", today)).toMatch(/October 2025/);
    expect(stalePendingReason(2024, null, today)).toMatch(/2024/); // a bare year counts to its end
    expect(stalePendingReason(2025, null, today)).toBeNull(); // 11 months after the end of 2025
    expect(stalePendingReason(null, "no date here", today)).toBeNull();
  });

  it("only boards awaiting a result and pending licences are looked at", async () => {
    const answer = stripAi(rafaelAnswer());
    answer.boards[0].value.status = "certified";
    answer.boards[0].source = "ABIM exam 08/2023 (certified)";
    const profile = await profileFrom(answer);
    expect(profile.clinical.boards.items[0].state).toBe("from_cv");
  });
});

describe("4. gemini-3.6-flash, retries on busy, and a plain busy message", () => {
  // The fake model: each call takes the next scripted outcome (the last one repeats). A plain
  // function rather than vi.fn(), because vitest reports a rejecting mock's results as unhandled.
  type Outcome = { reply: string } | { error: unknown };
  let script: Outcome[] = [];
  let calls: Array<{ model: string }> = [];
  const generateContent = async (args: { model: string }) => {
    calls.push(args);
    const next = script.length > 1 ? (script.shift() as Outcome) : script[0];
    if ("error" in next) throw next.error;
    return { text: next.reply, candidates: [{ finishReason: "STOP" }] };
  };
  const busy = () => new ApiError({ message: '{"error":{"code":503,"message":"high demand","status":"UNAVAILABLE"}}', status: 503 });
  const ok: Outcome = { reply: "{}" };

  async function client(env: Record<string, string> = { GEMINI_API_KEY: "k" }) {
    vi.resetModules();
    vi.doMock("@google/genai", async (orig) => {
      const real = await orig<typeof import("@google/genai")>();
      return { ...real, GoogleGenAI: class { models = { generateContent }; } };
    });
    const mod = await import("@/lib/ai/gemini");
    return { create: () => mod.createGeminiClient(env, { busyWaitMs: 0 }), mod };
  }
  const run = async (c: Awaited<ReturnType<typeof client>>) =>
    c.create().generateJson({ system: "s", parts: [] }).catch((e: unknown) => e);

  beforeEach(() => {
    script = [];
    calls = [];
  });

  it("the default model is gemini-3.6-flash, in code and in .env.example", async () => {
    const c = await client();
    expect(c.mod.DEFAULT_MODEL).toBe("gemini-3.6-flash");
    script = [ok];
    await run(c);
    expect(calls[0].model).toBe("gemini-3.6-flash");
    const env = readFileSync(path.join(process.cwd(), ".env.example"), "utf8");
    expect(env).toMatch(/^GEMINI_MODEL=gemini-3\.6-flash$/m);
  });

  it("a 503 is tried again, up to twice, and the third try can succeed", async () => {
    script = [{ error: busy() }, { error: busy() }, ok];
    expect(await run(await client())).toBe("{}");
    expect(calls).toHaveLength(3);
  });

  it("an UNAVAILABLE message without a status is retried too", async () => {
    script = [{ error: new Error("UNAVAILABLE: the model is overloaded") }, ok];
    expect(await run(await client())).toBe("{}");
    expect(calls).toHaveLength(2);
  });

  it("still busy after two retries fails as 'Gemini is busy': three tries, no more", async () => {
    script = [{ error: busy() }];
    expect(await run(await client())).toMatchObject({ kind: "gemini_busy" });
    expect(calls).toHaveLength(3);
  });

  it("other failures are not retried", async () => {
    script = [{ error: new ApiError({ message: "RESOURCE_EXHAUSTED", status: 429 }) }];
    expect(await run(await client())).toMatchObject({ kind: "free_limit" });
    expect(calls).toHaveLength(1);
  });

  it("the busy error says Gemini is busy and to try again in a minute, not to check the internet", async () => {
    const { message, how, tag } = ERROR_COPY.gemini_busy;
    expect(`${tag} ${message}`).toMatch(/busy/i);
    expect(`${message} ${how}`).toBe("Gemini is busy right now. Wait a minute, then try again.");
    expect(tag).toBe("Gemini is busy");
    expect(`${tag} ${message} ${how}`).not.toMatch(/internet|connection/i);
    const body = await extractResponse(txt("cv"), {
      client: () => ({ async generateJson() { throw new AiError("gemini_busy", busy()); } }),
    });
    expect(body).toMatchObject({ ok: false, error: { kind: "gemini_busy", message, how } });
    expect(JSON.stringify(body)).not.toMatch(/503|UNAVAILABLE/);
  });
});

describe("4b. both Gemini calls retry, because they share the one client (D-038)", () => {
  it("experience fit that is still busy comes back as a failure, which the screen shows as 'Experience fit unavailable'", async () => {
    const body = await experienceFitResponse([{ role: "Hospitalist", organisation: "X", bullets: ["a b c d e f"] }], {
      client: () => ({ async generateJson() { throw new AiError("gemini_busy"); } }),
    });
    expect(body).toMatchObject({ ok: false, error: { kind: "gemini_busy" } });
  });
});

describe("5. next dev does not write AGENTS.md", () => {
  it("turns off agent rules and upgrade notes in next.config.ts", () => {
    expect(nextConfig.agentRules).toBe(false);
    expect(nextConfig.experimental?.agentUpgrade).toBe(false);
    expect(nextConfig.experimental?.agentFeedback).toBe(false);
  });
});
