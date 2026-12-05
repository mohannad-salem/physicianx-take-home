import {
  emptyProfile,
  isTrustedPair,
  missingField,
  missingList,
  normaliseTerm,
  standardiseDate,
  withYearsInPractice,
  type Board,
  type EmploymentType,
  type ExperienceJob,
  type Field,
  type Fellowship,
  type Language,
  type Licence,
  type ListField,
  type Profile,
  type Residency,
  type Skill,
  type SynonymKind,
  standardTerm,
} from "../profile";
import { normaliseStateCode } from "../profile/states";
import { placeCode, readPlaces } from "./regions";
import { stalePendingReason } from "./pending";
import { plainReason, splitCombined } from "./plain-words";
import { textHasQuote } from "./quotes";
import type { RawExtraction, RawValue } from "./schemas";

// Turns the model's raw answer into a profile. Code, never the model, decides every state
// (D-023, D-025): a rewrite is quiet only when the pair is in data/term-synonyms.json, a date that
// reads two ways is Please check, and years in practice are worked out from the dates.

type Raw<T> = RawValue<T>;

const asText = (s: string | null | undefined) => (s ?? "").trim();

/** The model's own "I'm not sure" sentence, when it gave one. */
function uncertainReasons(raw: Raw<unknown>): string[] {
  const u = asText(raw.uncertain);
  return u ? [plainReason(u)] : [];
}

interface RewriteInfo {
  rewritten: boolean;
  reasons: string[];
}

/** A value with no wording to compare (a whole group, a list of codes): only the model's doubt counts. */
function plainInfo(raw: Raw<unknown>): RewriteInfo {
  return { rewritten: false, reasons: uncertainReasons(raw) };
}

/**
 * Was the CV's wording changed into a different term, and does that change need checking?
 * With a `kind`, the pair must be in the synonym file; with none (subspecialty, places) every
 * rewrite is Please check.
 */
function rewriteInfo(
  raw: Raw<unknown>,
  value: string,
  kind: SynonymKind | null,
  sameForm: (original: string, value: string) => boolean = () => false,
): RewriteInfo {
  const original = asText(raw.original);
  const uncertain = uncertainReasons(raw);
  if (!original || normaliseTerm(original) === normaliseTerm(value) || sameForm(original, value)) {
    return { rewritten: false, reasons: uncertain };
  }
  if (kind && isTrustedPair(kind, original, value)) return { rewritten: true, reasons: uncertain };
  return {
    rewritten: true,
    reasons: uncertain.length ? uncertain : [`Your CV says "${original}". We read it as "${value}". Is that right?`],
  };
}

/**
 * D-022 to D-024: a skill, procedure or subspecialty that isn't in its own CV line, and isn't a
 * trusted rewrite, was inferred. Code asks about it whatever the model says, so a model that
 * leaves out "original" or "uncertain" can't make a guess quiet. "none" is an absence, not a guess.
 */
function inferredReasons(raw: Raw<unknown>, value: string, info: RewriteInfo): string[] {
  if (info.rewritten || info.reasons.length > 0) return [];
  if (normaliseTerm(value) === "none") return [];
  if (normaliseTerm(asText(raw.source)).includes(normaliseTerm(value))) return [];
  return [`"${value}" isn't written on your CV${asText(raw.source) ? ` line "${asText(raw.source)}"` : ""}, so we inferred it. Is that right?`];
}

function finish<T>(raw: Raw<unknown>, value: T, info: RewriteInfo, extraReasons: string[] = []): Field<T> {
  const reasons = [...info.reasons, ...extraReasons].map(plainReason);
  const state = reasons.length > 0 ? "check" : "from_cv";
  const field: Field<T> = { value, state, origin: info.rewritten ? "rewritten" : "cv" };
  const original = asText(raw.original) || asText(raw.source);
  if (info.rewritten && original) field.original = original;
  if (state === "check") field.reason = reasons.join(" ");
  if ((state === "check" || info.rewritten) && asText(raw.source)) field.source = asText(raw.source);
  return field;
}

/** A US state or Canadian province in standard form is formatting, not a rewrite (D-025). */
const sameState = (original: string, value: string) => {
  const a = placeCode(original);
  return a !== null && a === value.toUpperCase();
};

function textField(raw: Raw<string>, kind: SynonymKind | null = null, mustBeOnCv = false): Field<string> {
  const value = asText(raw.value);
  if (!value) return missingField();
  const info = rewriteInfo(raw, value, kind);
  return finish(raw, value, info, mustBeOnCv ? inferredReasons(raw, value, info) : []);
}

function boolField(raw: Raw<boolean>): Field<boolean> {
  if (raw.value === null) return missingField();
  return finish(raw, raw.value, rewriteInfo(raw, String(raw.value), null));
}

/** A date as the CV wrote it, in standard form, with the reason when it reads two ways. */
function readDate(text: string | null): { value: string | null; reasons: string[] } {
  const t = asText(text);
  if (!t || /^(present|current|now|ongoing|today)$/i.test(t)) return { value: null, reasons: [] };
  const r = standardiseDate(t);
  return { value: r.value, reasons: r.reason ? [r.reason] : [] };
}

/** D-041: does the CV line a board comes from say "awaiting" or "pending"? */
const saysPending = (source: string | null | undefined) => /\b(?:awaiting|pending)\b/i.test(source ?? "");

/** Criterion 50: a combined item becomes separate items, each keeping the CV line it came from. */
function splitItems<V extends { name: string }>(items: Raw<V>[] | null): Raw<V>[] | null {
  if (!items) return items;
  return items.flatMap((item) => {
    if (!item.value) return [item];
    const parts = splitCombined(item.value.name);
    if (parts.length === 1) return [item];
    return parts.map((name) => ({ ...item, value: { ...item.value, name }, original: null, uncertain: null }) as Raw<V>);
  });
}

function toList<R, T>(items: Raw<R>[] | null, build: (raw: Raw<R>, value: R) => Field<T>): ListField<T> {
  const built = (items ?? []).filter((i) => i.value !== null).map((i) => build(i, i.value as R));
  return built.length > 0 ? { state: "answered", items: built } : missingList();
}

/**
 * The standard term for the CV's wording, when that wording is in a pair of this kind in the
 * synonym file, whatever wording the model chose ("CVC" read as "central venous catheterization"
 * still ends up "central venous catheter"). The CV's wording is the model's "original", or the
 * name itself when the model kept the CV's words.
 */
function standardise(
  kind: SynonymKind,
  raw: Raw<unknown>,
  name: string,
): { name: string; raw: Raw<unknown> } {
  const wording = asText(raw.original) || name;
  const term = standardTerm(kind, wording);
  if (!term) return { name, raw };
  if (normaliseTerm(term) === normaliseTerm(wording)) return { name: term, raw: { ...raw, original: null } };
  return { name: term, raw: { ...raw, original: wording } };
}

function skillItem(kind: "skill" | "procedure") {
  return (rawIn: Raw<{ name: string; level: "normal" | "limited" }>, v: { name: string; level: "normal" | "limited" }): Field<Skill> => {
    const std = standardise(kind, rawIn, v.name.trim());
    const raw = std.raw as typeof rawIn;
    const name = std.name;
    const info = rewriteInfo(raw, name, kind);
    return finish(raw, { name, level: v.level }, info, inferredReasons(raw, name, info));
  };
}

function languageItem(raw: Raw<RawLanguage>, vIn: RawLanguage): Field<Language> {
  const wordingIn = asText(vIn.nameWording) || vIn.name.trim();
  const term = standardTerm("language", wordingIn);
  const v: RawLanguage = term ? { ...vIn, name: term, nameWording: wordingIn } : vIn;
  const nameWording = asText(v.nameWording);
  const fluencyWording = asText(v.fluencyWording);
  const uncertain = uncertainReasons(raw);
  const nameChanged = !!nameWording && normaliseTerm(nameWording) !== normaliseTerm(v.name);
  const fluencyChanged = !!fluencyWording && normaliseTerm(fluencyWording) !== normaliseTerm(v.fluency);
  const rewritten = nameChanged || fluencyChanged;
  const trusted =
    (!nameChanged || isTrustedPair("language", nameWording, v.name)) &&
    (!fluencyChanged || isTrustedPair("fluency", fluencyWording, v.fluency));
  const reasons =
    rewritten && !trusted && uncertain.length === 0
      ? [`Your CV says "${asText(raw.original) || asText(raw.source) || nameWording || fluencyWording}". We read it as "${v.name}, ${v.fluency}". Is that right?`]
      : uncertain;
  return finish(raw, { name: v.name.trim(), fluency: v.fluency }, { rewritten, reasons });
}
type RawLanguage = { name: string; fluency: "native" | "fluent" | "basic"; nameWording: string | null; fluencyWording: string | null };

function readExperienceJob(raw: Raw<{ role: string; organisation: string; start: string | null; end: string | null; bullets: string[] | null }>, v: { role: string; organisation: string; start: string | null; end: string | null; bullets: string[] | null }): Field<ExperienceJob> {
  const start = readDate(v.start);
  const end = readDate(v.end);
  const value: ExperienceJob = {
    role: v.role.trim(),
    organisation: v.organisation.trim(),
    start: start.value,
    end: end.value,
    bullets: (v.bullets ?? []).map((b) => b.trim()).filter(Boolean),
  };
  return finish(raw, value, rewriteInfo(raw, value.role, null), [...start.reasons, ...end.reasons]);
}

export interface BuildOptions {
  /** Today, for years in practice. Tests fix it. */
  today?: Date | string;
  /**
   * The CV text when the file was a .txt: lets code check that every quoted source line and every
   * suspected instruction really is in the CV. A PDF goes to Gemini as the file, so there is no
   * text here to check against.
   */
  cvText?: string;
}

function dayOf(today: Date | string): Date {
  if (today instanceof Date) return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function buildProfile(rawAnswer: RawExtraction, options: BuildOptions = {}): Profile {
  const today = dayOf(options.today ?? new Date());
  // The code's own reason for a long-pending item, unless the field is already Please check.
  const pendingReasons = (info: RewriteInfo, year: number | null, source: string | null | undefined): string[] => {
    if (info.reasons.length > 0) return [];
    const reason = stalePendingReason(year, source, today);
    return reason ? [reason] : [];
  };
  // For a .txt, a source line that isn't in the CV counts as no source at all, before any state is
  // set, so a made-up line can't make an inferred value quiet (D-022, D-023).
  const raw = options.cvText === undefined ? rawAnswer : nullUnverifiedSources(structuredClone(rawAnswer), options.cvText);
  const profile = emptyProfile();

  // Who
  profile.who.name = textField(raw.name);
  profile.who.email = textField(raw.email);
  profile.who.phone = textField(raw.phone);
  if (raw.currentLocation.value) {
    const loc = raw.currentLocation.value;
    const country = asText(loc.country);
    const place = asText(loc.stateOrProvince);
    profile.who.currentLocation = finish(
      raw.currentLocation,
      {
        city: asText(loc.city) || null,
        stateOrProvince: place ? (placeCode(place) ?? place) : null,
        country: country ? (country.length === 2 ? country.toUpperCase() : country) : null,
      },
      plainInfo(raw.currentLocation),
    );
  }

  // Clinical
  profile.clinical.primarySpecialty = textField(raw.primarySpecialty);
  profile.clinical.subspecialty = textField(raw.subspecialty, null, true);
  profile.clinical.boards = toList(raw.boards, (r, v): Field<Board> => {
    const info = rewriteInfo(r, v.board, "board");
    // D-041: "awaiting" or "pending" on the CV line means the exam was taken, whatever the model read, except a board it read as certified.
    const status = v.status !== "certified" && saysPending(r.source) ? "eligible_exam_pending" : v.status;
    const stale = status === "eligible_exam_pending" ? pendingReasons(info, v.year, r.source) : [];
    return finish(r, { board: v.board.trim(), specialty: v.specialty.trim(), status, year: v.year }, info, stale);
  });

  // Training
  if (raw.medicalDegree.value) {
    const v = raw.medicalDegree.value;
    profile.training.medicalDegree = finish(raw.medicalDegree, { school: v.school.trim(), year: v.year }, rewriteInfo(raw.medicalDegree, v.school, null));
  }
  if (raw.residency.value) {
    const v = raw.residency.value;
    const start = readDate(v.start);
    const end = readDate(v.end);
    const value: Residency = { program: v.program.trim(), specialty: v.specialty.trim(), start: start.value, end: end.value };
    profile.training.residency = finish(raw.residency, value, rewriteInfo(raw.residency, v.program, null), [...start.reasons, ...end.reasons]);
  }
  if (raw.fellowships.value) {
    const reasons: string[] = [];
    const value: Fellowship[] = raw.fellowships.value.map((f) => {
      const start = readDate(f.start);
      const end = readDate(f.end);
      reasons.push(...start.reasons, ...end.reasons);
      return { specialty: f.specialty.trim(), start: start.value, end: end.value };
    });
    profile.training.fellowships = finish(raw.fellowships, value, plainInfo(raw.fellowships), reasons);
  }
  if (raw.inTraining.value) {
    const v = raw.inTraining.value;
    const finishDate = readDate(v.expectedFinish);
    profile.training.inTraining = finish(
      raw.inTraining,
      { inTraining: v.inTraining, pgyLevel: v.pgyLevel, expectedFinish: finishDate.value },
      plainInfo(raw.inTraining),
      finishDate.reasons,
    );
  }

  // Experience
  profile.experience.jobs = toList(raw.experienceJobs, readExperienceJob);

  // Eligibility. Licences I could get is never read from a CV: it starts Missing (criterion 9).
  profile.eligibility.licences = toList(raw.licences, (r, v): Field<Licence> => {
    const state = normaliseStateCode(v.state) ?? placeCode(v.state) ?? v.state.trim().toUpperCase();
    const info = rewriteInfo(r, state, null, sameState);
    const stale = v.status === "pending" ? pendingReasons(info, null, r.source) : [];
    return finish(r, { state, status: v.status }, info, stale);
  });
  profile.eligibility.citizenship = textField(raw.citizenship);
  if (raw.workAuthorisation.value) {
    profile.eligibility.workAuthorisation = finish(
      raw.workAuthorisation,
      raw.workAuthorisation.value,
      rewriteInfo(raw.workAuthorisation, raw.workAuthorisation.value, "visa"),
    );
  }
  profile.eligibility.ecfmgCertified = boolField(raw.ecfmgCertified);

  // Skills
  profile.skills.skills = toList(splitItems(raw.skills), skillItem("skill"));
  profile.skills.procedures = toList(splitItems(raw.procedures), skillItem("procedure"));
  profile.skills.languages = toList(raw.languages, languageItem);

  // Preferences. Earliest start date and open to relocation are never read from a CV.
  if (raw.preferredStates.value && raw.preferredStates.value.length > 0) {
    const places = readPlaces(raw.preferredStates.value);
    const extra: string[] = [];
    const uncertain = uncertainReasons(raw.preferredStates);
    if (places.expanded) extra.push("You named a region, so we listed its states. Check the list.");
    if (places.unknown.length > 0) extra.push(`We couldn't place: ${places.unknown.join(", ")}.`);
    if (places.codes.length > 0 || extra.length > 0) {
      profile.preferences.preferredStates = finish(
        raw.preferredStates,
        places.codes,
        { rewritten: places.expanded, reasons: uncertain },
        extra,
      );
    }
  }
  if (raw.employmentTypes.value && raw.employmentTypes.value.length > 0) {
    const types: EmploymentType[] = [...new Set(raw.employmentTypes.value)];
    profile.preferences.employmentTypes = finish(raw.employmentTypes, types, plainInfo(raw.employmentTypes));
  }
  profile.preferences.openToRuralOrUnderserved = boolField(raw.openToRuralOrUnderserved);

  // Flags: suspected instructions, quoted (D-006, D-028)
  const seen = new Set<string>();
  profile.flags.suspectedInstructions = (raw.suspectedInstructions ?? [])
    .map((q) => q.trim())
    .filter((q) => {
      if (!q || seen.has(q)) return false;
      seen.add(q);
      return options.cvText === undefined || textHasQuote(options.cvText, q);
    });

  if (options.cvText !== undefined) dropUnverifiedSources(profile, options.cvText);
  return withYearsInPractice(profile, options.today ?? new Date());
}

function nullUnverifiedSources<T>(node: T, cvText: string): T {
  if (Array.isArray(node)) {
    node.forEach((n) => nullUnverifiedSources(n, cvText));
  } else if (typeof node === "object" && node !== null) {
    const record = node as Record<string, unknown>;
    if (typeof record.source === "string" && !textHasQuote(cvText, record.source, 2)) record.source = null;
    for (const key of Object.keys(record)) if (key !== "source") nullUnverifiedSources(record[key], cvText);
  }
  return node;
}

/** For a .txt CV: a "source" line that isn't in the CV word for word is dropped, never shown. */
function dropUnverifiedSources(node: unknown, cvText: string): void {
  if (Array.isArray(node)) {
    node.forEach((n) => dropUnverifiedSources(n, cvText));
  } else if (typeof node === "object" && node !== null) {
    const record = node as Record<string, unknown>;
    if (typeof record.source === "string" && !textHasQuote(cvText, record.source, 2)) delete record.source;
    for (const key of Object.keys(record)) if (key !== "source") dropUnverifiedSources(record[key], cvText);
  }
}
