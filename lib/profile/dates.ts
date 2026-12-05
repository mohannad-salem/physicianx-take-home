// Date handling (D-025). Putting a date in standard form is formatting, not a rewrite, and stays
// quiet. A date that reads two ways ("03/04/2021") is Please check. Code decides, never the AI.

export type DatePrecision = "year" | "month" | "day";

export interface ParsedDate {
  /** Standard form: "YYYY", "YYYY-MM" or "YYYY-MM-DD". For a two-way date, the month-first reading. */
  iso: string;
  precision: DatePrecision;
  /** True when both numbers are 12 or under and different, so it can be read two ways. */
  ambiguous: boolean;
  /** Both readings (month-first first) when ambiguous; otherwise just `iso`. */
  readings: string[];
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5,
  jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

const pad = (n: number) => String(n).padStart(2, "0");

function fullYear(y: string): number {
  const n = Number(y);
  if (y.length >= 4) return n;
  return n <= 69 ? 2000 + n : 1900 + n;
}

function validDay(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function day(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** True when a numeric "a/b/yyyy" date reads two ways: both numbers 12 or under, and different. */
export function isAmbiguousDate(raw: string): boolean {
  return parseDate(raw)?.ambiguous ?? false;
}

/**
 * Reads a date as written on a CV. Returns null for "present", "current", blanks, or anything it
 * can't read (the caller then keeps the text and marks the field Please check).
 */
export function parseDate(raw: string): ParsedDate | null {
  const text = raw
    .trim()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, " ");
  if (!text || /^(present|current|now|ongoing|today)$/i.test(text)) return null;

  const single = (iso: string, precision: DatePrecision): ParsedDate => ({
    iso,
    precision,
    ambiguous: false,
    readings: [iso],
  });

  let m: RegExpMatchArray | null;

  // 2026-12-04, 2026-12, 2026
  if ((m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return validDay(y, mo, d) ? single(day(y, mo, d), "day") : null;
  }
  if ((m = text.match(/^(\d{4})[-/](\d{1,2})$/))) {
    const [y, mo] = [Number(m[1]), Number(m[2])];
    return mo >= 1 && mo <= 12 ? single(`${y}-${pad(mo)}`, "month") : null;
  }
  if ((m = text.match(/^(\d{4})$/))) return single(m[1], "year");

  // 7/2020, 07/20 (month and year)
  if ((m = text.match(/^(\d{1,2})[/.-](\d{4})$/))) {
    const mo = Number(m[1]);
    return mo >= 1 && mo <= 12 ? single(`${m[2]}-${pad(mo)}`, "month") : null;
  }

  // 7/1/2020, 13/03/2021, 03/04/21
  if ((m = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/))) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = fullYear(m[3]);
    const monthFirst = validDay(y, a, b) ? day(y, a, b) : null;
    const dayFirst = validDay(y, b, a) ? day(y, b, a) : null;
    if (monthFirst && dayFirst && a !== b) {
      return { iso: monthFirst, precision: "day", ambiguous: true, readings: [monthFirst, dayFirst] };
    }
    const only = monthFirst ?? dayFirst;
    return only ? single(only, "day") : null;
  }

  // "Aug '23", "Aug 2023", "August 2023", "June 2027"
  if ((m = text.match(/^([A-Za-z]+)\.?,? '?(\d{2}|\d{4})$/))) {
    const mo = MONTHS[m[1].toLowerCase()];
    return mo ? single(`${fullYear(m[2])}-${pad(mo)}`, "month") : null;
  }

  // "March 13, 2021", "13 March 2021", "Mar 13 2021"
  if ((m = text.match(/^([A-Za-z]+)\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/))) {
    const mo = MONTHS[m[1].toLowerCase()];
    const [y, d] = [Number(m[3]), Number(m[2])];
    return mo && validDay(y, mo, d) ? single(day(y, mo, d), "day") : null;
  }
  if ((m = text.match(/^(\d{1,2})(?:st|nd|rd|th)? ([A-Za-z]+)\.?,? (\d{4})$/))) {
    const mo = MONTHS[m[2].toLowerCase()];
    const [y, d] = [Number(m[3]), Number(m[1])];
    return mo && validDay(y, mo, d) ? single(day(y, mo, d), "day") : null;
  }

  return null;
}

export interface DateFieldResult {
  value: string | null;
  state: "from_cv" | "check";
  reason?: string;
}

/**
 * Standard form for a date field plus its state: quiet, unless it reads two ways, which asks
 * which one. Text that can't be read is kept as it is and asked about.
 */
export function standardiseDate(raw: string): DateFieldResult {
  const parsed = parseDate(raw);
  if (!parsed) return { value: raw.trim() || null, state: "check", reason: "We couldn't read this date. Please check it." };
  if (parsed.ambiguous) {
    return {
      value: parsed.iso,
      state: "check",
      reason: `This date can be read two ways (${parsed.readings.join(" or ")}). Which one is it?`,
    };
  }
  return { value: parsed.iso, state: "from_cv" };
}

// --- month arithmetic, used by years in practice ---

/** First instant of a date as UTC day count, with month precision meaning the 1st. */
function toUtc(iso: string): Date {
  const [y, m = "1", d = "1"] = iso.split("-");
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
}

/** Start of a period: "2023-08" is 1 Aug 2023; "2021" is 1 Jan 2021. */
export function periodStart(iso: string): Date {
  return toUtc(iso);
}

/** End of a period, exclusive: "2023-06" ends at 1 Jul 2023; "2021-11-05" ends at 6 Nov 2021. */
export function periodEnd(iso: string): Date {
  const parts = iso.split("-");
  const [y, m, d] = [Number(parts[0]), Number(parts[1] ?? 1), Number(parts[2] ?? 1)];
  if (parts.length === 1) return new Date(Date.UTC(y + 1, 0, 1));
  if (parts.length === 2) return new Date(Date.UTC(y, m, 1));
  return new Date(Date.UTC(y, m - 1, d + 1));
}

/** Whole months from a to b (a ≤ b), counting a month only when the day of month has been reached. */
export function wholeMonthsBetween(a: Date, b: Date): number {
  if (b <= a) return 0;
  let months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  if (b.getUTCDate() < a.getUTCDate()) months -= 1;
  return Math.max(0, months);
}
