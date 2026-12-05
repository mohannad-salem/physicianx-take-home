// Small wording helpers shared by the gates and the fit points.

export function norm(text: string): string {
  return text.toLowerCase().replace(/[’‘`]/g, "'").replace(/[().,]/g, " ").replace(/\s+/g, " ").trim();
}

/** Different names for the same specialty (a board is called "Cardiovascular Disease"). */
const SPECIALTY_ALIASES: Record<string, string> = {
  "cardiovascular disease": "cardiology",
  "internal medicine": "internal medicine",
  "emergency medicine": "emergency medicine",
};

function canonicalSpecialty(text: string): string {
  const n = norm(text);
  return SPECIALTY_ALIASES[n] ?? n;
}

export function sameSpecialty(a: string, b: string): boolean {
  return canonicalSpecialty(a) === canonicalSpecialty(b);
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
