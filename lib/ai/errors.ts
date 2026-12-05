import { ERROR_COPY, type ApiFailure, type CvErrorKind } from "./contract";

// The eight named failure kinds (D-026, D-027, D-030). Whatever goes wrong inside lib/ai leaves it
// as one of these, with fixed plain words; raw error text never reaches the browser (criterion 7).

export class AiError extends Error {
  readonly kind: CvErrorKind;
  constructor(kind: CvErrorKind, cause?: unknown) {
    super(kind);
    this.name = "AiError";
    this.kind = kind;
    if (cause !== undefined) this.cause = cause;
  }
}

/** HTTP status for each kind. The browser reads `error.kind`, not the status. */
export const STATUS_FOR_KIND: Record<CvErrorKind, number> = {
  wrong_type: 415,
  too_big: 413,
  unreadable: 422,
  not_a_physician_cv: 422,
  no_key: 503,
  free_limit: 429,
  cannot_reach_gemini: 502,
  incomplete_answer: 502,
};

export function failureBody(kind: CvErrorKind): ApiFailure {
  const { message, how } = ERROR_COPY[kind];
  return { ok: false, error: { kind, message, how } };
}

function statusOf(err: unknown): number | null {
  if (typeof err === "object" && err !== null && "status" in err) {
    const s = (err as { status: unknown }).status;
    if (typeof s === "number") return s;
  }
  return null;
}

function textOf(err: unknown): string {
  return err instanceof Error ? `${err.name} ${err.message}` : String(err);
}

/**
 * Turns whatever the Gemini SDK or the network threw into one of the named kinds.
 * An unknown failure is "can't reach Gemini": the physician can try again.
 */
export function classifyError(err: unknown): CvErrorKind {
  if (err instanceof AiError) return err.kind;
  const status = statusOf(err);
  const text = textOf(err);
  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(text)) return "free_limit";
  if (status === 401 || status === 403 || /API key (not valid|expired|invalid)|API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED/i.test(text)) {
    return "no_key";
  }
  if (status === 400 && /document|pdf|pages|unsupported|mime/i.test(text)) return "unreadable";
  if (status !== null && status >= 500) return "cannot_reach_gemini";
  return "cannot_reach_gemini";
}
