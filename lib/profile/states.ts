// US state codes in standard form (D-025): "New Jersey" or "nj" becomes "NJ", quietly.

const STATES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado",
  CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia",
  HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas",
  KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts",
  MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
  NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico",
  NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma",
  OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
  TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington",
  WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};

export const US_STATE_CODES: readonly string[] = Object.keys(STATES);

const BY_NAME: Record<string, string> = Object.fromEntries(
  Object.entries(STATES).map(([code, name]) => [name.toLowerCase(), code]),
);

export function stateName(code: string): string | null {
  return STATES[code.toUpperCase()] ?? null;
}

/** "nj", "N.J." or "New Jersey" → "NJ"; anything else (a province, a typo) → null. */
export function normaliseStateCode(raw: string): string | null {
  const cleaned = raw.trim().replace(/\./g, "").replace(/\s+/g, " ");
  if (!cleaned) return null;
  const upper = cleaned.toUpperCase();
  if (upper in STATES) return upper;
  return BY_NAME[cleaned.toLowerCase()] ?? null;
}
