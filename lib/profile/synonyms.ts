import synonymsFile from "../../data/term-synonyms.json";

// Reads data/term-synonyms.json (D-021, D-023, D-024). Read-only. This is the only place that
// decides whether a rewrite is trusted; the AI never decides it.

export type SynonymKind = "skill" | "procedure" | "language" | "fluency" | "visa" | "board";

export interface SynonymEntry {
  kind: SynonymKind;
  term: string;
  sameAs: string[];
  source?: string;
  quote?: string;
}

export const SYNONYMS: readonly SynonymEntry[] = synonymsFile.synonyms as SynonymEntry[];

/** Case, spacing, curly quotes and full stops don't make two wordings different. */
export function normaliseTerm(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function wordings(entry: SynonymEntry): string[] {
  return [entry.term, ...entry.sameAs].map(normaliseTerm);
}

function groupsFor(kinds: readonly SynonymKind[], entries: readonly SynonymEntry[]): SynonymEntry[] {
  return entries.filter((e) => kinds.includes(e.kind));
}

/**
 * True when the CV's wording and the standard term are a pair of this kind in the synonym file
 * (or are the same words). The kind matters: "Port." is a language, never a skill (D-024).
 */
export function isTrustedPair(
  kind: SynonymKind,
  original: string,
  value: string,
  entries: readonly SynonymEntry[] = SYNONYMS,
): boolean {
  const a = normaliseTerm(original);
  const b = normaliseTerm(value);
  if (a === b) return true;
  return groupsFor([kind], entries).some((e) => {
    const w = wordings(e);
    return w.includes(a) && w.includes(b);
  });
}

/**
 * The standard term for a wording, for matching. Skills and procedures are one pool (D-021), so
 * both kinds are read. Unknown wordings come back normalised, so exact words still match.
 */
export function canonicalTerm(term: string, entries: readonly SynonymEntry[] = SYNONYMS): string {
  const n = normaliseTerm(term);
  const hit = groupsFor(["skill", "procedure"], entries).find((e) => wordings(e).includes(n));
  return hit ? normaliseTerm(hit.term) : n;
}

/**
 * The standard term (the entry's `term`) when `wording` is one of the wordings of a pair of this
 * kind, or null when it is in no pair. The standard term itself comes back as itself.
 */
export function standardTerm(
  kind: SynonymKind,
  wording: string,
  entries: readonly SynonymEntry[] = SYNONYMS,
): string | null {
  const n = normaliseTerm(wording);
  const hit = groupsFor([kind], entries).find((e) => wordings(e).includes(n));
  return hit ? hit.term : null;
}

export interface RewriteVerdict {
  state: "from_cv" | "check";
  reason?: string;
}

/**
 * The state of a rewritten field (criteria 10 and 11): quiet only when the CV's wording and the
 * standard term are a trusted pair of the field's kind; every other rewrite is Please check.
 */
export function rewriteVerdict(
  kind: SynonymKind,
  original: string,
  value: string,
  entries: readonly SynonymEntry[] = SYNONYMS,
): RewriteVerdict {
  if (isTrustedPair(kind, original, value, entries)) return { state: "from_cv" };
  return { state: "check", reason: `Your CV says "${original}". We read it as "${value}". Is that right?` };
}
