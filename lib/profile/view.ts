import { stateName } from "./states";
import { ROW_SPECS, EMPLOYMENT_TYPES, WORK_AUTHORISATION, BOARD_STATUS, type RowSpec } from "./editors";
import { fieldState, orderByReach, otherSkillListHasItems } from "./profile";
import { MATCH_FIELDS, getMatchField } from "./fields";
import type { Field, FieldState, Group, ListField, Profile } from "./types";

// What the review screen shows for each field: its state, a plain-words value, the CV line it
// came from, and the two answer buttons that fit the question (criteria 9, 16, 17).

export const GROUP_LABELS: Record<Group, string> = {
  who: "Who you are",
  clinical: "Clinical",
  training: "Training",
  experience: "Experience",
  eligibility: "Eligibility",
  skills: "Skills and procedures",
  preferences: "Preferences",
};

export interface Chip {
  text: string;
  /** The CV's own wording, when the value was rewritten with a trusted pair. */
  source?: string;
  needsCheck: boolean;
}

export type AltAction = "edit" | "mark_active" | "remove_checked";

/** One Please check value inside a list, answered on its own. */
export interface FlaggedItem {
  /** Position in the list's items. */
  index: number;
  text: string;
  reason: string | null;
  quote: string | null;
  answers: NonNullable<RowView["answers"]>;
}

export interface RowView {
  id: string;
  label: string;
  group: Group;
  state: FieldState;
  /** One plain line; chips are used for lists. */
  text: string | null;
  chips: Chip[];
  /** Small monospace note after the value, e.g. from “J-1 (waiver needed)”. */
  source: string | null;
  reason: string | null;
  quote: string | null;
  addedByYou: boolean;
  /** Jobs with a rule that reads this field; 0 for fields no rule reads. */
  affects: number;
  readsMatch: boolean;
  /** Every Please check value of a list, each with its own reason, CV line and buttons. */
  flagged: FlaggedItem[];
  answers: { confirm: string; alt: string; altAction: AltAction } | null;
}

const label = (options: readonly { value: string; label: string }[], v: string) =>
  options.find((o) => o.value === v)?.label ?? v;

function stateLabel(code: string): string {
  return stateName(code) ?? code;
}

function monthName(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (!m) return y;
  const name = months[Number(m) - 1] ?? m;
  return d ? `${Number(d)} ${name} ${y}` : `${name} ${y}`;
}

const range = (start?: string | null, end?: string | null, open = "now") =>
  start || end ? `${monthName(start) || "?"} to ${end ? monthName(end) : open}` : "";

function describeOne(spec: RowSpec, value: unknown): string {
  const v = value as Record<string, unknown> | string | boolean | string[] | null;
  switch (spec.id) {
    case "earliestStartDate":
      return monthName(String(v));
    case "workAuthorisation":
      return label(WORK_AUTHORISATION, String(v));
    case "employmentTypes":
      return (v as string[]).map((t) => label(EMPLOYMENT_TYPES, t)).join(", ");
    case "licencesICouldGet":
    case "preferredStates":
      return (v as string[]).length ? (v as string[]).map(stateLabel).join(", ") : "None";
    case "currentLocation": {
      const l = v as Record<string, string | null>;
      return [l.city, l.stateOrProvince, l.country].filter(Boolean).join(", ");
    }
    case "medicalDegree": {
      const d = v as Record<string, unknown>;
      return `${d.school}${d.year ? `, ${d.year}` : ""}`;
    }
    case "residency": {
      const r = v as Record<string, string | null>;
      return [r.program, range(r.start, r.end)].filter(Boolean).join(" · ");
    }
    case "fellowships": {
      const list = v as unknown as Record<string, string | null>[];
      return list.length ? list.map((f) => `${f.specialty} ${range(f.start, f.end)}`.trim()).join("; ") : "None";
    }
    case "inTraining": {
      const t = v as { inTraining: boolean; pgyLevel: number | null; expectedFinish: string | null };
      return t.inTraining
        ? `Yes${t.pgyLevel ? `, PGY-${t.pgyLevel}` : ""}${t.expectedFinish ? `, finishing ${monthName(t.expectedFinish)}` : ""}`
        : "No";
    }
    case "boards": {
      const b = v as { board: string; specialty: string; status: string; year: number | null };
      return `${b.board}, ${b.specialty} · ${label(BOARD_STATUS, b.status).toLowerCase()}${b.year ? ` ${b.year}` : ""}`;
    }
    case "jobs": {
      const j = v as { role: string; organisation: string; start: string | null; end: string | null };
      return [j.role, j.organisation, range(j.start, j.end)].filter(Boolean).join(" · ");
    }
    case "licences": {
      const l = v as { state: string; status: string };
      return `${stateLabel(l.state)} · ${l.status}`;
    }
    case "skills":
    case "procedures": {
      const s = v as { name: string; level: string };
      return s.level === "limited" ? `${s.name} (limited)` : s.name;
    }
    case "languages": {
      const l = v as { name: string; fluency: string };
      return `${l.name}, ${l.fluency}`;
    }
    default:
      if (typeof v === "boolean") return v ? "Yes" : "No";
      if (v === "none") return "None";
      return String(v);
  }
}

function sourceOf(f: Field<unknown>): string | null {
  if (f.original) return f.original;
  return f.source ?? null;
}

/** The two buttons for one flagged value, fitted to the question (criterion 17). */
export function altFor(spec: RowSpec, value: unknown): NonNullable<RowView["answers"]> {
  if (spec.id === "licences" && (value as { status?: string } | null)?.status === "pending") {
    return { confirm: "Still pending", alt: "It's active now", altAction: "mark_active" };
  }
  if (spec.id === "skills" || spec.id === "procedures") {
    return { confirm: "That's right", alt: "Remove it", altAction: "remove_checked" };
  }
  return { confirm: "That's right", alt: "Change", altAction: "edit" };
}

export function rowView(profile: Profile, spec: RowSpec, reach: Record<string, number> = {}): RowView {
  const state = fieldState(profile, spec.ref);
  const entry = (profile[spec.ref.group] as unknown as Record<string, unknown>)[spec.ref.key];
  const base: RowView = {
    id: spec.id,
    label: spec.label,
    group: spec.ref.group,
    state,
    text: null,
    chips: [],
    source: null,
    reason: null,
    quote: null,
    addedByYou: false,
    affects: reach[spec.id] ?? 0,
    readsMatch: Boolean(getMatchField(spec.id)),
    flagged: [],
    answers: null,
  };

  if (spec.id === "yearsInPractice") {
    const y = entry as { years: number; months: number } | null;
    if (y) base.text = `${y.years} ${y.years === 1 ? "year" : "years"}${y.months ? `, ${y.months} ${y.months === 1 ? "month" : "months"}` : ""}`;
    return base;
  }

  if (entry && typeof entry === "object" && "items" in entry) {
    const list = entry as ListField<unknown>;
    if (list.state === "missing") {
      if (otherSkillListHasItems(profile, spec.ref)) {
        base.text = "None found";
      }
      return base;
    }
    base.chips = list.items.map((item) => ({
      text: describeOne(spec, item.value),
      source: item.origin === "rewritten" && item.state === "from_cv" ? (sourceOf(item) ?? undefined) : undefined,
      needsCheck: item.state === "check",
    }));
    if (list.items.length === 0) base.text = "None";
    base.flagged = list.items.flatMap((item, index) =>
      item.state === "check"
        ? [{
            index,
            text: describeOne(spec, item.value),
            reason: item.reason ?? null,
            quote: sourceOf(item),
            answers: altFor(spec, item.value),
          }]
        : [],
    );
    base.addedByYou = list.items.length > 0 && list.items.every((i) => i.origin === "added_by_you");
    return base;
  }

  const f = entry as Field<unknown>;
  if (f.state === "missing") return base;
  base.text = describeOne(spec, f.value);
  if (f.state === "check") {
    base.reason = f.reason ?? null;
    base.quote = sourceOf(f);
    base.answers = altFor(spec, f.value);
  } else if (f.origin === "rewritten") {
    base.source = sourceOf(f);
  }
  base.addedByYou = f.origin === "added_by_you";
  return base;
}

export function allRows(profile: Profile, reach: Record<string, number> = {}): RowView[] {
  return ROW_SPECS.map((spec) => rowView(profile, spec, reach));
}

/** Fields still to answer, in "Next to check" order (criterion 16): reach first, ties in group order. */
export function nextToCheckOrder(profile: Profile, reach: Record<string, number>): RowView[] {
  const open = allRows(profile, reach).filter((r) => r.state !== "from_cv");
  const ordered = orderByReach(open, reach);
  return ordered;
}

/** The first match-relevant Missing field, in group order; the target of the locked-panel button. */
export function firstMissingMatchField(profile: Profile): string | null {
  const f = MATCH_FIELDS.find((m) => fieldState(profile, m) === "missing");
  return f ? f.id : null;
}

/** Counts shown in the summary and used to decide the quiet sentence. */
export function summaryLine(toCheck: number, missing: number): string {
  if (toCheck === 0 && missing === 0) return "Nothing left to check. Everything came from your CV or from you.";
  if (toCheck === 0) return "Everything you've checked is quiet. Add what's missing when you can.";
  return "Everything else came straight from your CV.";
}

export interface InstructionWarning {
  quote: string;
  /** True when the text sits in an experience bullet, so the box can link to it (D-028). */
  inBullet: boolean;
}

/** The warning box's content; empty once the physician has pressed "Got it" (criterion 19). */
export function instructionWarnings(profile: Profile): InstructionWarning[] {
  if (profile.flags.instructionsAcknowledged) return [];
  const bullets = profile.experience.jobs.items.flatMap((i) => i.value?.bullets ?? []);
  return profile.flags.suspectedInstructions.map((quote) => ({
    quote,
    inBullet: bullets.some((b) => b.includes(quote)),
  }));
}
