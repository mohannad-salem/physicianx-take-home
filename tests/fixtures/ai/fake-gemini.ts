import { readFileSync } from "node:fs";
import path from "node:path";
import type { GeminiClient, GeminiRequest } from "@/lib/ai/gemini";

// Faked Gemini for every test (D-016): no key, no network. The answers are JSON files in
// tests/fixtures/ai/, one per CV and call, written the way the model is asked to answer.

export const CV_SLUGS = ["cv-01-camille-fortier", "cv-02-rafael-montes-vega", "cv-03-jordan-brooks"] as const;
export type CvSlug = (typeof CV_SLUGS)[number];

const root = (...p: string[]) => path.join(process.cwd(), "tests/fixtures", ...p);

export function fakeExtractAnswer(slug: CvSlug): string {
  return readFileSync(root("ai", `extract-${slug}.json`), "utf8");
}
export function fakeFitAnswer(slug: CvSlug): string {
  return readFileSync(root("ai", `fit-${slug}.json`), "utf8");
}
export function cvText(slug: CvSlug): string {
  return readFileSync(root("cvs", `${slug}.txt`), "utf8");
}
export function cvPdfBytes(slug: CvSlug): Uint8Array {
  return new Uint8Array(readFileSync(path.join(process.cwd(), "starter-pack/cvs", `${slug}.pdf`)));
}

export interface FakeGemini extends GeminiClient {
  calls: GeminiRequest[];
}

/** A client that answers every call with `answer` (text), or throws what `answer` returns. */
export function fakeGemini(answer: string | ((request: GeminiRequest) => string)): FakeGemini {
  const calls: GeminiRequest[] = [];
  return {
    calls,
    async generateJson(request) {
      calls.push(request);
      return typeof answer === "function" ? answer(request) : answer;
    },
  };
}

/** A client whose call always fails with `error`. */
export function failingGemini(error: unknown): FakeGemini {
  const calls: GeminiRequest[] = [];
  return {
    calls,
    async generateJson(request) {
      calls.push(request);
      throw error;
    },
  };
}
