import { GoogleGenAI, FinishReason } from "@google/genai";
import { AiError, classifyError } from "./errors";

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
const DEFAULT_MODEL = "gemini-3.8-flash";

/** The real client. Throws AiError("no_key") when GEMINI_API_KEY is empty. */
export function createGeminiClient(env: Record<string, string | undefined> = process.env): GeminiClient {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new AiError("no_key");
  const model = env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: TIMEOUT_MS } });

  return {
    async generateJson({ system, parts }) {
      try {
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
      } catch (err) {
        throw err instanceof AiError ? err : new AiError(classifyError(err), err);
      }
    },
  };
}
