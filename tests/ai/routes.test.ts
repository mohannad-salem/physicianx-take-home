// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cvText, fakeExtractAnswer, fakeFitAnswer, fakeGemini, type FakeGemini } from "../fixtures/ai/fake-gemini";

// The routes are called as functions, with Gemini faked underneath: no key, no network.
let client: FakeGemini | null = null;
vi.mock("@/lib/ai/gemini", async (orig) => {
  const real = await orig<typeof import("@/lib/ai/gemini")>();
  const { AiError } = await import("@/lib/ai/errors");
  return {
    ...real,
    createGeminiClient: () => {
      if (!client) throw new AiError("no_key");
      return client;
    },
  };
});

import { POST as extract } from "@/app/api/extract/route";
import { POST as experienceFit } from "@/app/api/experience-fit/route";

const upload = (name: string, type: string, body: BlobPart) => {
  const form = new FormData();
  form.set("file", new File([body], name, { type }));
  return new Request("http://localhost/api/extract", { method: "POST", body: form });
};
const fitRequest = (body: unknown) =>
  new Request("http://localhost/api/experience-fit", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });

beforeEach(() => {
  client = null;
});

describe("POST /api/extract", () => {
  it("returns the profile for a .txt CV", async () => {
    client = fakeGemini(fakeExtractAnswer("cv-02-rafael-montes-vega"));
    const res = await extract(upload("cv.txt", "text/plain", cvText("cv-02-rafael-montes-vega")));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.profile.who.name.value).toBe("Rafael Montes Vega");
    expect(client.calls).toHaveLength(1);
  });

  it("with no key it answers 'no Gemini key' in plain words and nothing else", async () => {
    const res = await extract(upload("cv.txt", "text/plain", "Some CV text"));
    const body = await res.json();
    expect(res.status).toBe(503);
    expect(body).toEqual({
      ok: false,
      error: { kind: "no_key", message: "The app has no Gemini key yet, so it can't read your CV.", how: expect.stringContaining("GEMINI_API_KEY") },
    });
  });

  it("refuses another file type or no file, without calling Gemini", async () => {
    client = fakeGemini("{}");
    const doc = await extract(upload("cv.docx", "application/msword", "x"));
    expect(doc.status).toBe(415);
    expect((await doc.json()).error.kind).toBe("wrong_type");
    const none = await extract(new Request("http://localhost/api/extract", { method: "POST", body: "nothing" }));
    expect((await none.json()).error.kind).toBe("wrong_type");
    expect(client.calls).toHaveLength(0);
  });

  it("a Gemini failure with raw text inside never reaches the browser (criterion 7)", async () => {
    client = {
      calls: [],
      async generateJson() {
        throw Object.assign(new Error("429 RESOURCE_EXHAUSTED at fetch (/srv/node_modules/x.js:1:1) key=AIzaSECRET"), { status: 429 });
      },
    };
    const res = await extract(upload("cv.txt", "text/plain", "Some CV text"));
    const text = JSON.stringify(await res.json());
    expect(res.status).toBe(429);
    expect(text).toContain("free_limit");
    expect(text).not.toMatch(/AIzaSECRET|node_modules|RESOURCE_EXHAUSTED|\.js:1/);
  });
});

describe("POST /api/experience-fit", () => {
  it("returns a level for each of the 12 jobs", async () => {
    client = fakeGemini(fakeFitAnswer("cv-02-rafael-montes-vega"));
    const res = await experienceFit(fitRequest({ roles: [{ role: "Hospitalist (locums)", organisation: "Various NJ sites", bullets: ["~ census 14-18, nights mix"] }] }));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.perJob).toHaveLength(12);
    expect(body.perJob.find((p: { jobId: string }) => p.jobId === "job-004")).toEqual({ jobId: "job-004", level: "good", quote: "~ census 14-18, nights mix" });
  });

  it("with no key it answers 'no Gemini key'", async () => {
    const res = await experienceFit(fitRequest({ roles: [{ role: "Hospitalist", organisation: "X", bullets: ["Placed central lines"] }] }));
    expect(res.status).toBe(503);
    expect((await res.json()).error.kind).toBe("no_key");
  });

  it("ignores a body that isn't the expected shape: nothing to rate, and no call", async () => {
    client = fakeGemini("{}");
    for (const body of ["not json", { bullets: "text" }, { roles: "text" }, { jobs: [] }, { roles: [1, null, { role: 1 }] }]) {
      const res = await experienceFit(fitRequest(body));
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.perJob.every((p: { level: string }) => p.level === "none")).toBe(true);
    }
    expect(client.calls).toHaveLength(0);
  });
});
