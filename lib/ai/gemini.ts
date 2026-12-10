import { GoogleGenAI, FinishReason } from "@google/genai";
import { AiError, classifyError, isBusy } from "./errors";

// The one place that talks to Gemini (D-015, D-016). Server only: the key is read from the
// environment here and goes nowhere else. Tests replace `GeminiClient` with a fake.

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

export interface GeminiRequest {
  /** Instructions. The CV or the bullets always travel in `parts`, as data. */
  system: string;
  parts: GeminiPart[];
}

export interface GeminiClient {
  /** Returns the model's answer as JSON text. Throws AiError for every failure. */
  generateJson(request: GeminiRequest): Promise<string>;
}

const TIMEOUT_MS = 90_000;
/** The default model: gemini-3.8-flash took 84 to 113 s per CV and was often busy; this one takes about 19 s. */
export const DEFAULT_MODEL = "gemini-3.6-flash";
/** Extra tries after a 503 / UNAVAILABLE, before the call fails as "Gemini is busy". */
export const BUSY_RETRIES = 2;
const BUSY_WAIT_MS = 2_000;

export interface GeminiClientOptions {
  /** Pause before each retry, in ms. Tests set 0. */
  busyWaitMs?: number;
}

/** The real client. Throws AiError("no_key") when GEMINI_API_KEY is empty. */
export function createGeminiClient(
  env: Record<string, string | undefined> = process.env,
  options: GeminiClientOptions = {},
): GeminiClient {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new AiError("no_key");
  const model = env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: TIMEOUT_MS } });

  const wait = options.busyWaitMs ?? BUSY_WAIT_MS;

  return {
    async generateJson({ system, parts }) {
      for (let attempt = 0; ; attempt += 1) {
        try {
          return await callOnce(system, parts);
        } catch (err) {
          if (attempt < BUSY_RETRIES && isBusy(err)) {
            if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait * (attempt + 1)));
            continue;
          }
          throw err instanceof AiError ? err : new AiError(classifyError(err), err);
        }
      }
    },
  };

  async function callOnce(system: string, parts: GeminiPart[]): Promise<string> {
    const response = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction: system,
        temperature: 0,
        responseMimeType: "application/json",
      },
    });
    const candidate = response.candidates?.[0];
    const text = response.text;
    // A cut-off, blocked or empty answer is "incomplete", never partly used.
    if (!text || (candidate?.finishReason && candidate.finishReason !== FinishReason.STOP)) {
      throw new AiError("incomplete_answer");
    }
    return text;
  }
}
