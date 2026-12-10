import { normaliseStateCode } from "../profile/states";

// Preferred places as a CV words them, turned into state or province codes (criterion 14).
// Regions are expanded by this table, never by the AI. "Northeast" is the nine Census Northeast
// states, in the order Mohannad's expected profile for Jordan lists them (D-032).

const REGIONS: Record<string, readonly string[]> = {
  northeast: ["CT", "ME", "MA", "NH", "RI", "VT", "NJ", "NY", "PA"],
  "new england": ["CT", "ME", "MA", "NH", "RI", "VT"],
  "mid atlantic": ["NJ", "NY", "PA", "DE", "MD", "DC"],
  midwest: ["IL", "IN", "IA", "KS", "MI", "MN", "MO", "NE", "ND", "OH", "SD", "WI"],
  south: ["AL", "AR", "DE", "DC", "FL", "GA", "KY", "LA", "MD", "MS", "NC", "OK", "SC", "TN", "TX", "VA", "WV"],
  southeast: ["AL", "AR", "FL", "GA", "KY", "LA", "MS", "NC", "SC", "TN", "VA", "WV"],
  southwest: ["AZ", "NM", "OK", "TX"],
  west: ["AK", "AZ", "CA", "CO", "HI", "ID", "MT", "NV", "NM", "OR", "UT", "WA", "WY"],
  "west coast": ["CA", "OR", "WA"],
  "pacific northwest": ["OR", "WA", "ID"],
};

const PROVINCES: Record<string, string> = {
  alberta: "AB", "british columbia": "BC", manitoba: "MB", "new brunswick": "NB",
  "newfoundland and labrador": "NL", "nova scotia": "NS", ontario: "ON",
  "prince edward island": "PE", quebec: "QC", saskatchewan: "SK",
};
const PROVINCE_CODES = new Set(Object.values(PROVINCES));

function key(text: string): string {
  return text.toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\b(the|region|area)\b/g, " ").replace(/\s+/g, " ").trim();
}

/** A US state or Canadian province as its code ("New Jersey" → "NJ", "Ontario" → "ON"), else null. */
export function placeCode(raw: string): string | null {
  const state = normaliseStateCode(raw);
  if (state) return state;
  const k = key(raw);
  if (PROVINCES[k]) return PROVINCES[k];
  const upper = raw.trim().replace(/\./g, "").toUpperCase();
  return PROVINCE_CODES.has(upper) ? upper : null;
}

/** The states in a region ("Northeast"), or null when the text isn't a region we know. */
export function expandRegion(raw: string): readonly string[] | null {
  return REGIONS[key(raw)] ?? null;
}

export interface PlacesResult {
  codes: string[];
  /** True when at least one region was turned into states. */
  expanded: boolean;
  /** Wordings we couldn't place. */
  unknown: string[];
}

/** Reads a list of places: states and provinces become codes, regions become their states. */
export function readPlaces(items: readonly string[]): PlacesResult {
  const codes: string[] = [];
  const unknown: string[] = [];
  let expanded = false;
  const add = (c: string) => {
    if (!codes.includes(c)) codes.push(c);
  };
  for (const item of items) {
    const code = placeCode(item);
    if (code) {
      add(code);
      continue;
    }
    const region = expandRegion(item);
    if (region) {
      expanded = true;
      region.forEach(add);
      continue;
    }
    if (item.trim()) unknown.push(item.trim());
  }
  return { codes, expanded, unknown };
}
