import { parseDate } from "./dates";
import type { FieldRef } from "./fields";
import { setFieldValue, setListItems, type EditResult } from "./edit";
import { normaliseStateCode } from "./states";
import type { Profile } from "./types";

// How each profile field is edited (criteria 17 to 18, 22). The screen reads these specs, so the
// components hold no rules about what a field's value looks like.

export type Option = { value: string; label: string };

export interface Column {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "select" | "lines" | "bool";
  options?: readonly Option[];
  required?: boolean;
}

export type Editor =
  | { kind: "text"; none?: boolean; date?: boolean }
  | { kind: "choice"; options: readonly Option[] }
  | { kind: "bool" }
  | { kind: "codes"; none: boolean }
  | { kind: "multi"; options: readonly Option[] }
  | { kind: "object"; columns: readonly Column[] }
  | { kind: "objects"; columns: readonly Column[]; none: boolean }
  | { kind: "items"; columns: readonly Column[]; none: boolean }
  | { kind: "derived" };

const YES_NO: readonly Option[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

export const WORK_AUTHORISATION: readonly Option[] = [
  { value: "citizen_or_green_card", label: "US citizen or green card" },
  { value: "tn", label: "TN visa" },
  { value: "needs_h1b", label: "Needs an H-1B" },
  { value: "needs_j1_waiver", label: "Needs a J-1 waiver" },
  { value: "other", label: "Something else" },
];
export const EMPLOYMENT_TYPES: readonly Option[] = [
  { value: "full_time", label: "Full-time" },
  { value: "locum_tenens", label: "Locum tenens" },
  { value: "part_time", label: "Part-time" },
  { value: "open_to_any", label: "Open to any" },
];
export const BOARD_STATUS: readonly Option[] = [
  { value: "certified", label: "Certified" },
  { value: "eligible_exam_pending", label: "Exam taken, result pending" },
  { value: "eligible", label: "Eligible" },
  { value: "in_training", label: "In training" },
];
const LICENCE_STATUS: readonly Option[] = [
  { value: "active", label: "Active" },
  { value: "pending", label: "Pending" },
];
const SKILL_LEVEL: readonly Option[] = [
  { value: "normal", label: "Normal" },
  { value: "limited", label: "Limited" },
];
const FLUENCY: readonly Option[] = [
  { value: "native", label: "Native" },
  { value: "fluent", label: "Fluent" },
  { value: "basic", label: "Basic" },
];

export interface RowSpec {
  /** Equal to the field key. */
  id: string;
  ref: FieldRef;
  label: string;
  editor: Editor;
}

const row = (group: FieldRef["group"], key: string, label: string, editor: Editor): RowSpec => ({
  id: key,
  ref: { group, key },
  label,
  editor,
});

/** Every field on the review screen, in group order. */
export const ROW_SPECS: readonly RowSpec[] = [
  row("who", "name", "Name", { kind: "text" }),
  row("who", "email", "Email", { kind: "text" }),
  row("who", "phone", "Phone", { kind: "text" }),
  row("who", "currentLocation", "Current location", {
    kind: "object",
    columns: [
      { key: "city", label: "City", type: "text" },
      { key: "stateOrProvince", label: "State or province", type: "text" },
      { key: "country", label: "Country", type: "text" },
    ],
  }),
  row("clinical", "primarySpecialty", "Primary specialty", { kind: "text" }),
  row("clinical", "subspecialty", "Subspecialty", { kind: "text", none: true }),
  row("clinical", "boards", "Board certifications", {
    kind: "items",
    none: true,
    columns: [
      { key: "board", label: "Board", type: "text", required: true },
      { key: "specialty", label: "Specialty", type: "text", required: true },
      { key: "status", label: "Status", type: "select", options: BOARD_STATUS },
      { key: "year", label: "Year", type: "number" },
    ],
  }),
  row("training", "medicalDegree", "Medical degree", {
    kind: "object",
    columns: [
      { key: "school", label: "School", type: "text", required: true },
      { key: "year", label: "Year", type: "number" },
    ],
  }),
  row("training", "residency", "Residency", {
    kind: "object",
    columns: [
      { key: "program", label: "Programme", type: "text", required: true },
      { key: "specialty", label: "Specialty", type: "text" },
      { key: "start", label: "Start", type: "date" },
      { key: "end", label: "End", type: "date" },
    ],
  }),
  row("training", "fellowships", "Fellowships", {
    kind: "objects",
    none: true,
    columns: [
      { key: "specialty", label: "Specialty", type: "text", required: true },
      { key: "start", label: "Start", type: "date" },
      { key: "end", label: "End", type: "date" },
    ],
  }),
  row("training", "inTraining", "In training, and finish date", {
    kind: "object",
    columns: [
      { key: "inTraining", label: "Still in training", type: "bool" },
      { key: "pgyLevel", label: "PGY level", type: "number" },
      { key: "expectedFinish", label: "Expected finish", type: "date" },
    ],
  }),
  row("experience", "jobs", "Experience", {
    kind: "items",
    none: true,
    columns: [
      { key: "role", label: "Role", type: "text", required: true },
      { key: "organisation", label: "Organisation", type: "text" },
      { key: "start", label: "Start", type: "date" },
      { key: "end", label: "End (empty if current)", type: "date" },
      { key: "bullets", label: "What you did, one line each", type: "lines" },
    ],
  }),
  row("experience", "yearsInPractice", "Years in practice", { kind: "derived" }),
  row("eligibility", "licences", "Licences", {
    kind: "items",
    none: true,
    columns: [
      { key: "state", label: "State", type: "text", required: true },
      { key: "status", label: "Status", type: "select", options: LICENCE_STATUS },
    ],
  }),
  row("eligibility", "licencesICouldGet", "Licences I could get", { kind: "codes", none: true }),
  row("eligibility", "citizenship", "Citizenship", { kind: "text" }),
  row("eligibility", "workAuthorisation", "Work authorisation", { kind: "choice", options: WORK_AUTHORISATION }),
  row("eligibility", "ecfmgCertified", "ECFMG certified", { kind: "bool" }),
  row("skills", "skills", "Skills", {
    kind: "items",
    none: true,
    columns: [
      { key: "name", label: "Skill", type: "text", required: true },
      { key: "level", label: "Level", type: "select", options: SKILL_LEVEL },
    ],
  }),
  row("skills", "procedures", "Procedures", {
    kind: "items",
    none: true,
    columns: [
      { key: "name", label: "Procedure", type: "text", required: true },
      { key: "level", label: "Level", type: "select", options: SKILL_LEVEL },
    ],
  }),
  row("skills", "languages", "Languages", {
    kind: "items",
    none: true,
    columns: [
      { key: "name", label: "Language", type: "text", required: true },
      { key: "fluency", label: "Fluency", type: "select", options: FLUENCY },
    ],
  }),
  row("preferences", "preferredStates", "Preferred states", { kind: "codes", none: true }),
  row("preferences", "openToRelocation", "Open to relocation", { kind: "bool" }),
  row("preferences", "employmentTypes", "Employment types", { kind: "multi", options: EMPLOYMENT_TYPES }),
  row("preferences", "earliestStartDate", "Earliest start", { kind: "text", date: true }),
  row("preferences", "openToRuralOrUnderserved", "Rural or underserved", { kind: "bool" }),
];

export function rowSpec(id: string): RowSpec | undefined {
  return ROW_SPECS.find((r) => r.id === id);
}

// --- drafts: what the physician typed, as plain strings ---

export type Draft = string | string[] | Record<string, string> | Record<string, string>[];
export type ApplyResult = { ok: true; result: EditResult } | { ok: false; error: string };

const fail = (error: string): ApplyResult => ({ ok: false, error });
const ok = (result: EditResult): ApplyResult => ({ ok: true, result });

export function yesNoOptions(): readonly Option[] {
  return YES_NO;
}

function readColumn(col: Column, raw: string): { value: unknown } | { error: string } {
  const text = (raw ?? "").trim();
  if (col.required && !text) return { error: `${col.label} can't be empty.` };
  switch (col.type) {
    case "number": {
      if (!text) return { value: null };
      const n = Number(text);
      return Number.isFinite(n) ? { value: n } : { error: `${col.label} should be a number.` };
    }
    case "date": {
      if (!text) return { value: null };
      return { value: parseDate(text)?.iso ?? text };
    }
    case "bool":
      return { value: text === "yes" };
    case "lines":
      return { value: text.split("\n").map((l) => l.trim()).filter(Boolean) };
    default:
      return { value: text };
  }
}

function readObject(columns: readonly Column[], rec: Record<string, string>): { value: Record<string, unknown> } | { error: string } {
  const out: Record<string, unknown> = {};
  for (const col of columns) {
    const r = readColumn(col, rec[col.key] ?? "");
    if ("error" in r) return r;
    out[col.key] = r.value;
  }
  return { value: out };
}

/** What a field's editor starts from, as plain strings. */
export function draftFor(profile: Profile, spec: RowSpec): Draft {
  const entry = (profile[spec.ref.group] as unknown as Record<string, unknown>)[spec.ref.key] as {
    value?: unknown;
    items?: { value: unknown }[];
  } | null;
  const asText = (v: unknown): string => (v === null || v === undefined ? "" : Array.isArray(v) ? v.join("\n") : typeof v === "boolean" ? (v ? "yes" : "no") : String(v));
  const toRec = (v: unknown, columns: readonly Column[]): Record<string, string> => {
    const o = (v ?? {}) as Record<string, unknown>;
    return Object.fromEntries(columns.map((c) => [c.key, asText(o[c.key])]));
  };
  const e = spec.editor;
  switch (e.kind) {
    case "text":
    case "choice":
    case "bool":
      return entry?.value === "none" ? "" : asText(entry?.value);
    case "codes":
      return ((entry?.value as string[] | null) ?? []).join(", ");
    case "multi":
      return (entry?.value as string[] | null) ?? [];
    case "object":
      return toRec(entry?.value, e.columns);
    case "objects":
      return ((entry?.value as unknown[] | null) ?? []).map((v) => toRec(v, e.columns));
    case "items":
      return (entry?.items ?? []).map((i) => toRec(i.value, e.columns));
    default:
      return "";
  }
}

/** A blank row for an "add another" button. */
export function blankRow(columns: readonly Column[]): Record<string, string> {
  return Object.fromEntries(columns.map((c) => [c.key, c.type === "select" ? (c.options?.[0].value ?? "") : ""]));
}

/** Applies what the physician typed through lib/profile's edit functions (origin "added_by_you"). */
export function applyDraft(profile: Profile, spec: RowSpec, draft: Draft): ApplyResult {
  const e = spec.editor;
  const finish = (r: EditResult) => ok({ ...r, profile: r.profile });
  switch (e.kind) {
    case "text": {
      const text = String(draft).trim();
      if (!text) return fail(e.none ? "Type a value, or press None." : "Type a value first.");
      if (e.date) {
        const d = parseDate(text);
        if (!d) return fail("That doesn't look like a date. Try “1 July 2027” or “2027-07-01”.");
        return finish(setFieldValue(profile, spec.ref, d.iso));
      }
      return finish(setFieldValue(profile, spec.ref, text));
    }
    case "choice": {
      const v = String(draft);
      if (!e.options.some((o) => o.value === v)) return fail("Pick one of the choices.");
      return finish(setFieldValue(profile, spec.ref, v));
    }
    case "bool": {
      if (draft !== "yes" && draft !== "no") return fail("Pick Yes or No.");
      return finish(setFieldValue(profile, spec.ref, draft === "yes"));
    }
    case "codes": {
      const parts = String(draft).split(/[,\n;]/).map((s) => s.trim()).filter(Boolean);
      if (parts.length === 0) return fail("Add at least one state, or press None.");
      const codes: string[] = [];
      for (const p of parts) {
        const code = normaliseStateCode(p);
        if (!code) return fail(`“${p}” isn't a US state. Use a name or a two-letter code.`);
        if (!codes.includes(code)) codes.push(code);
      }
      return finish(setFieldValue(profile, spec.ref, codes));
    }
    case "multi": {
      const picked = draft as string[];
      if (picked.length === 0) return fail("Pick at least one.");
      return finish(setFieldValue(profile, spec.ref, picked));
    }
    case "object": {
      const r = readObject(e.columns, draft as Record<string, string>);
      if ("error" in r) return fail(r.error);
      return finish(setFieldValue(profile, spec.ref, r.value));
    }
    case "objects":
    case "items": {
      const rows = draft as Record<string, string>[];
      const values: Record<string, unknown>[] = [];
      for (const rec of rows) {
        const r = readObject(e.columns, rec);
        if ("error" in r) return fail(r.error);
        if (spec.id === "licences" || spec.id === "preferredStates") {
          const code = normaliseStateCode(String(r.value.state ?? ""));
          if (!code) return fail(`“${r.value.state}” isn't a US state. Use a name or a two-letter code.`);
          r.value.state = code;
        }
        values.push(r.value);
      }
      if (values.length === 0) return fail("Add one, or press None.");
      return finish(e.kind === "items" ? setListItems(profile, spec.ref, values) : setFieldValue(profile, spec.ref, values));
    }
    default:
      return fail("This is worked out for you.");
  }
}
