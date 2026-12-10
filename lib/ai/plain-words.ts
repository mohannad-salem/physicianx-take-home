// Every reason line speaks to the physician as "you", in plain words (D-041 to D-044, criterion 51).
// The model's own "I'm not sure" sentence can slip into the third person ("the candidate") or name
// a code value (in_training), so code rewrites those before a reason is saved.

const CODE_NAMES: Record<string, string> = {
  eligible_exam_pending: "exam taken, result pending",
  in_training: "in training",
  citizen_or_green_card: "citizen or green card holder",
  needs_h1b: "needs an H-1B visa",
  needs_j1_waiver: "needs a J-1 waiver",
  full_time: "full time",
  part_time: "part time",
  locum_tenens: "locum tenens",
  open_to_any: "open to any",
  from_cv: "from your CV",
};

const THIRD_PERSON: [RegExp, string][] = [
  [/\b(?:the |this )?candidate(?:'s|’s)\b/gi, "your"],
  [/\b(?:the |this )?candidate is\b/gi, "you are"],
  [/\b(?:the |this )?candidate was\b/gi, "you were"],
  [/\b(?:the |this )?candidate has\b/gi, "you have"],
  [/\b(?:the |this )?candidate had\b/gi, "you had"],
  [/\b(?:the |this )?candidate (?:does|did)\b/gi, "you do"],
  [/\b(?:the |this )?candidates\b/gi, "you"],
  [/\b(?:the |this )?candidate\b/gi, "you"],
];

function capitalise(text: string): string {
  return text.replace(/(^|[.!?]\s+)([a-z])/g, (_m, lead: string, c: string) => lead + c.toUpperCase());
}

/** The reason in plain words: no code names, no "candidate". */
export function plainReason(text: string): string {
  // Text inside quotation marks is the CV's own wording (D-006) and is never touched.
  return text
    .split(/("[^"]*"|“[^”]*”)/)
    .map((part, i) => (i % 2 === 1 ? part : plainUnquoted(part)))
    .join("");
}

function plainUnquoted(text: string): string {
  let out = text;
  for (const [code, words] of Object.entries(CODE_NAMES)) out = out.replace(new RegExp(`\\b${code}\\b`, "g"), words);
  // Any other snake_case code name becomes spaced words.
  out = out.replace(/\b[a-z]+(?:_[a-z0-9]+)+\b/g, (m) => m.replace(/_/g, " "));
  for (const [pattern, replacement] of THIRD_PERSON) out = out.replace(pattern, replacement);
  return out === text ? text : capitalise(out);
}

/**
 * Splits a combined item ("Stress echocardiography and exercise stress testing") into its parts.
 * Only when every part is at least two words, so "history and physical" stays whole.
 */
export function splitCombined(name: string): string[] {
  const parts = name
    .split(/\s+and\s+|\s*;\s*|\s*\/\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2 || parts.some((p) => p.split(/\s+/).length < 2)) return [name.trim()];
  return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1));
}
