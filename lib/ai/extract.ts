import { z } from "zod";
import { AiError, classifyError, failureBody } from "./errors";
import { buildProfile } from "./build-profile";
import { MAX_FILE_BYTES, type ExtractResponse } from "./contract";
import { createGeminiClient, type GeminiClient } from "./gemini";
import { EXTRACTION_SYSTEM, extractionParts } from "./prompts";
import { RawExtractionSchema } from "./schemas";

// CV to profile (D-008): a PDF goes to Gemini as the file, a .txt as text, and both get the same
// prompt, the same Zod check and the same code checks. The file is read, used once and dropped:
// nothing here writes it anywhere (D-015).

export interface CvFile {
  name: string;
  /** The browser's MIME type; the name's extension is used when it is empty. */
  type: string;
  bytes: Uint8Array;
}

export interface ExtractDeps {
  /** Replaced by a fake in tests. Defaults to the real Gemini client, which needs GEMINI_API_KEY. */
  client?: () => GeminiClient;
  today?: Date | string;
}

type Kind = "pdf" | "text";

function fileKind(file: CvFile): Kind | null {
  const name = file.name.toLowerCase();
  if (file.type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (file.type === "text/plain" || name.endsWith(".txt")) return "text";
  return null;
}

/** The file checks that need no Gemini call: type, size, and that it is really what it says. */
function checkFile(file: CvFile): { kind: Kind; text?: string } {
  const kind = fileKind(file);
  if (!kind) throw new AiError("wrong_type");
  if (file.bytes.byteLength > MAX_FILE_BYTES) throw new AiError("too_big");
  if (file.bytes.byteLength === 0) throw new AiError("unreadable");
  if (kind === "pdf") {
    const head = Buffer.from(file.bytes.subarray(0, 5)).toString("latin1");
    if (head !== "%PDF-") throw new AiError("unreadable");
    return { kind };
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(file.bytes);
  } catch {
    throw new AiError("unreadable");
  }
  if (!text.trim() || text.includes("\u0000")) throw new AiError("unreadable");
  return { kind, text };
}

/** The profile for a CV. Throws AiError with one of the eight kinds. */
export async function extractProfile(file: CvFile, deps: ExtractDeps = {}) {
  const checked = checkFile(file);
  const client = (deps.client ?? createGeminiClient)();

  const answer = await client.generateJson({
    system: EXTRACTION_SYSTEM,
    parts: extractionParts(
      checked.kind === "pdf" ? { kind: "pdf", bytes: file.bytes } : { kind: "text", text: checked.text as string },
    ),
  });

  let json: unknown;
  try {
    json = JSON.parse(answer);
  } catch {
    throw new AiError("incomplete_answer");
  }
  // D-027: not a physician's CV means no profile, so nothing else of the answer is read; the
  // model leaves the other fields empty then, which the full shape below would not accept.
  const verdict = z.object({ isPhysicianCv: z.boolean() }).safeParse(json);
  if (!verdict.success) throw new AiError("incomplete_answer");
  if (!verdict.data.isPhysicianCv) throw new AiError("not_a_physician_cv");

  const parsed = RawExtractionSchema.safeParse(json);
  if (!parsed.success) throw new AiError("incomplete_answer");

  return buildProfile(parsed.data, { today: deps.today, cvText: checked.text });
}

/** What /api/extract returns: the profile, or one named failure in plain words. */
export async function extractResponse(file: CvFile, deps: ExtractDeps = {}): Promise<ExtractResponse> {
  try {
    return { ok: true, profile: await extractProfile(file, deps) };
  } catch (err) {
    return failureBody(classifyError(err));
  }
}
