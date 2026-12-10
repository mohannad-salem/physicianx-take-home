import type { AdjustmentChange, AiLevel } from "@/lib/matching";

/** "+2" or "−2", with the true minus sign. */
export function formatPoints(n: number): string {
  return n < 0 ? `−${Math.abs(n)}` : `+${n}`;
}

const LEVEL: Record<AiLevel, string> = {
  strong: "Strong fit: your experience is very close to this role",
  good: "Good fit: your experience matches much of this role",
  some: "Some fit: part of your experience matches this role",
  none: "No clear fit in your experience",
};

export function levelWords(level: AiLevel): string {
  return LEVEL[level];
}

/** The change an adjustment carries, as a question or label for the physician. */
export function describeChange(change: AdjustmentChange): string {
  const list = change.field === "procedures" ? "procedures" : "skills";
  return change.action === "mark_limited"
    ? `Mark “${change.value}” as limited in your ${list}?`
    : `Add “${change.value}” to your ${list}?`;
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
