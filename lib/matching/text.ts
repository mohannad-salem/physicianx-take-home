import { isTrustedPair } from "../profile";

// Small wording helpers shared by the gates and the fit points.

export function norm(text: string): string {
  return text.toLowerCase().replace(/[’‘`]/g, "'").replace(/[().,]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Same specialty, or a board name and a specialty that are a `board` pair in
 * data/term-synonyms.json. No synonym lives in code.
 */
export function sameSpecialty(a: string, b: string): boolean {
  return isTrustedPair("board", a, b);
}

/**
 * True when `have` is `want` or a longer name that contains it ("Critical Care Medicine" holds
 * "Critical Care"). One way only: "Cardiology" does not hold "Interventional Cardiology".
 */
export function holds(have: string, want: string): boolean {
  const h = ` ${norm(have)} `;
  const w = norm(want);
  return w.length > 0 && h.includes(` ${w} `);
}
