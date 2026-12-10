import { z } from "zod";

// Zod shapes for what Gemini sends back (D-006, D-016). Nothing the model says is used until it
// has passed these and the code checks after them.

/** A missing or null value is read as null, so the model can leave a key out. */
const orNull = <T extends z.ZodType>(schema: T) => schema.nullish().transform((v) => v ?? null);

/** One value from the CV, with where it came from and how sure the model is. */
function rawValue<T extends z.ZodType>(value: T) {
  return z.object({
    value: orNull(value),
    /** The CV line the value came from, copied as written. */
    source: orNull(z.string()),
    /** The CV's own wording, only when the model changed it to a different term. */
    original: orNull(z.string()),
    /** One plain sentence when the model isn't sure; null when it is. */
    uncertain: orNull(z.string()),
  });
}
const rawList = <T extends z.ZodType>(value: T) => orNull(z.array(rawValue(value)));

const str = z.string();
const dateText = orNull(z.string());

export const RawExtractionSchema = z.object({
  isPhysicianCv: z.boolean(),
  /** Text in the CV that looks like instructions to an AI, quoted as written (D-006). */
  suspectedInstructions: orNull(z.array(z.string())),

  name: rawValue(str),
  email: rawValue(str),
  phone: rawValue(str),
  currentLocation: rawValue(
    z.object({ city: orNull(str), stateOrProvince: orNull(str), country: orNull(str) }),
  ),

  primarySpecialty: rawValue(str),
  subspecialty: rawValue(str),
  boards: rawList(
    z.object({
      board: str,
      specialty: str,
      status: z.enum(["certified", "eligible_exam_pending", "eligible", "in_training"]),
      year: orNull(z.number().int()),
    }),
  ),

  medicalDegree: rawValue(z.object({ school: str, year: orNull(z.number().int()) })),
  residency: rawValue(z.object({ program: str, specialty: str, start: dateText, end: dateText })),
  fellowships: rawValue(z.array(z.object({ specialty: str, start: dateText, end: dateText }))),
  inTraining: rawValue(
    z.object({ inTraining: z.boolean(), pgyLevel: orNull(z.number().int()), expectedFinish: dateText }),
  ),

  experienceJobs: rawList(
    z.object({
      role: str,
      organisation: str,
      start: dateText,
      end: dateText,
      bullets: orNull(z.array(z.string())),
    }),
  ),

  licences: rawList(z.object({ state: str, status: z.enum(["active", "pending"]) })),
  citizenship: rawValue(str),
  workAuthorisation: rawValue(
    z.enum(["citizen_or_green_card", "tn", "needs_h1b", "needs_j1_waiver", "other"]),
  ),
  ecfmgCertified: rawValue(z.boolean()),

  skills: rawList(z.object({ name: str, level: z.enum(["normal", "limited"]) })),
  procedures: rawList(z.object({ name: str, level: z.enum(["normal", "limited"]) })),
  languages: rawList(
    z.object({
      name: str,
      fluency: z.enum(["native", "fluent", "basic"]),
      /** The CV's word for the language when changed ("Port."), null otherwise. */
      nameWording: orNull(str),
      /** The CV's word for the level when changed ("some"), null otherwise. */
      fluencyWording: orNull(str),
    }),
  ),

  /** Places as written ("NJ", "Florida", "Northeast"); code expands regions. */
  preferredStates: rawValue(z.array(z.string())),
  employmentTypes: rawValue(z.array(z.enum(["full_time", "locum_tenens", "part_time", "open_to_any"]))),
  openToRuralOrUnderserved: rawValue(z.boolean()),
});

export type RawExtraction = z.output<typeof RawExtractionSchema>;
export type RawValue<T> = {
  value: T | null;
  source: string | null;
  original: string | null;
  uncertain: string | null;
};

// --- experience fit: each item is checked alone, so one bad item doesn't throw the rest away ---

export const RawFitEnvelopeSchema = z.object({
  perJob: z.array(z.unknown()),
  adjustments: orNull(z.array(z.unknown())),
});

export const RawJobFitSchema = z.object({
  jobId: z.string(),
  level: z.string(),
  quote: orNull(z.string()),
});

export const RawAdjustmentSchema = z.object({
  jobId: z.string(),
  points: z.number(),
  quote: z.string(),
  ruleDisagreedWith: z.string(),
  change: z.object({ field: z.string(), action: z.string(), value: z.string() }),
});

/** The JSON Schemas shown to the model in the prompts. */
export function jsonSchemaFor(schema: z.ZodType): string {
  return JSON.stringify(z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }));
}
