import { parseDate, periodEnd, wholeMonthsBetween } from "../profile/dates";

// Something still "pending" long after its date is probably out of date (a board exam result, a
// licence application). Code decides that, whatever the model said: the date is read from the CV
// line, and more than 12 months later the field is Please check, with a plain reason.

export const PENDING_MAX_MONTHS = 12;

const MONTH_NAME = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

/** Every year or month-and-year in the text, in standard form ("2023", "2023-08"). */
export function datesIn(text: string): string[] {
  const found: string[] = [];
  const add = (raw: string) => {
    const p = parseDate(raw);
    if (p && p.precision !== "day") found.push(p.iso);
  };
  for (const m of text.matchAll(new RegExp(`\\b(?:${MONTH_NAME})\\.?,? '?(?:\\d{4}|\\d{2})\\b`, "gi"))) add(m[0]);
  for (const m of text.matchAll(/\b(\d{1,2})[/.-](\d{4})\b/g)) add(m[0]);
  // A bare year counts only when no month-and-year in the text already gives that year.
  for (const m of text.matchAll(/\b(?:19|20)\d{2}\b/g)) {
    if (!found.some((f) => f.startsWith(m[0]))) add(m[0]);
  }
  return found;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function label(iso: string): string {
  const [y, m] = iso.split("-");
  return m ? `${MONTHS[Number(m) - 1]} ${y}` : y;
}

/**
 * The reason to check a pending item, or null. `year` is the item's own year (a board's), `source`
 * the CV line it came from. The latest date found counts; with none, nothing is flagged.
 */
export function stalePendingReason(
  year: number | null,
  source: string | null | undefined,
  today: Date,
): string | null {
  const found = datesIn(source ?? "");
  // A bare year counts only when the CV line has no month-and-year in that year.
  const dates = year && !found.some((f) => f.startsWith(String(year))) ? [String(year), ...found] : found;
  if (dates.length === 0) return null;
  const latest = dates.reduce((a, b) => (periodEnd(b) > periodEnd(a) ? b : a));
  if (wholeMonthsBetween(periodEnd(latest), today) <= PENDING_MAX_MONTHS) return null;
  return `Your CV dates this ${label(latest)}, more than a year ago, and still calls it pending. Is it still pending?`;
}
