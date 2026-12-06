import { describe, expect, it } from "vitest";
import {
  MATCH_FIELDS,
  MATCH_FIELD_IDS,
  acknowledgeInstructions,
  answerNone,
  checkMatchFields,
  confirmField,
  emptyProfile,
  fieldState,
  matchesLocked,
  missingMatchFields,
  orderByReach,
  setFieldValue,
  setListItems,
  summarise,
  withYearsInPractice,
} from "@/lib/profile";
import { FIXTURE_FILES, readExpected, toProfile } from "./fixture-profile";

const ref = (group: string, key: string) => ({ group: group as never, key });

describe("profile groups and field states (criteria 8, 9)", () => {
  it("has the seven groups and none of the left-out fields", () => {
    const p = emptyProfile();
    expect(Object.keys(p).filter((k) => k !== "flags")).toEqual([
      "who", "clinical", "training", "experience", "eligibility", "skills", "preferences",
    ]);
    const keys = new Set<string>();
    const walk = (x: unknown) => {
      if (x && typeof x === "object") {
        for (const [k, v] of Object.entries(x)) { keys.add(k.toLowerCase()); walk(v); }
      }
    };
    walk(p);
    for (const left of ["dateofbirth", "birthdate", "address", "streetaddress", "licencenumber", "licensenumber", "usmle", "publications", "memberships", "references"]) {
      expect(keys.has(left), left).toBe(false);
    }
  });

  it("a new profile has every field Missing, never guessed", () => {
    const p = emptyProfile();
    for (const f of MATCH_FIELDS) expect(fieldState(p, f)).toBe("missing");
    expect(p.eligibility.workAuthorisation).toEqual({ value: null, state: "missing", origin: null });
    expect(p.preferences.openToRelocation.state).toBe("missing");
    expect(p.preferences.earliestStartDate.state).toBe("missing");
    expect(p.preferences.employmentTypes.state).toBe("missing");
    expect(p.eligibility.licencesICouldGet.state).toBe("missing");
  });

  it("reproduces the To check and Missing counts in the expected files", () => {
    for (const file of FIXTURE_FILES) {
      const e = readExpected(file);
      expect(summarise(toProfile(e)), file).toEqual(e.expectedProfile.summary);
    }
  });
});

describe("the one list of fields a rule reads (criterion 23)", () => {
  it("lists exactly the fields in docs/data-model.md, in group order", () => {
    expect(MATCH_FIELD_IDS).toEqual([
      "primarySpecialty", "subspecialty", "boards", "fellowships", "inTraining", "yearsInPractice",
      "licences", "licencesICouldGet", "citizenship", "workAuthorisation", "ecfmgCertified",
      "skills", "procedures", "languages", "preferredStates", "openToRelocation", "employmentTypes",
      "earliestStartDate",
    ]);
    const order = ["who", "clinical", "training", "experience", "eligibility", "skills", "preferences"];
    const groups = MATCH_FIELDS.map((f) => order.indexOf(f.group));
    expect(groups).toEqual([...groups].sort((a, b) => a - b));
  });

  it("does not include fields no rule reads (email, phone, rural)", () => {
    for (const id of ["name", "email", "phone", "currentLocation", "openToRuralOrUnderserved", "medicalDegree"]) {
      expect(MATCH_FIELD_IDS).not.toContain(id);
    }
  });

  it("drives the lock: Rafael's five Missing answers lock the matches until they are given (criteria 21, 22)", () => {
    let p = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    expect(missingMatchFields(p).map((f) => f.id)).toEqual([
      "licencesICouldGet", "citizenship", "employmentTypes", "openToRelocation", "earliestStartDate",
    ].sort((a, b) => MATCH_FIELD_IDS.indexOf(a) - MATCH_FIELD_IDS.indexOf(b)));
    expect(matchesLocked(p)).toBe(true);
    p = setFieldValue(p, ref("eligibility", "licencesICouldGet"), ["FL"]).profile;
    p = setFieldValue(p, ref("eligibility", "citizenship"), "Colombia").profile;
    p = setFieldValue(p, ref("preferences", "employmentTypes"), ["open_to_any"]).profile;
    p = setFieldValue(p, ref("preferences", "openToRelocation"), true).profile;
    expect(matchesLocked(p)).toBe(true);
    p = setFieldValue(p, ref("preferences", "earliestStartDate"), "2027-03-01").profile;
    expect(matchesLocked(p)).toBe(false);
  });

  it("fields no rule reads can stay Missing without locking", () => {
    const p = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    const filled = [
      ["eligibility", "licencesICouldGet", ["FL"]],
      ["eligibility", "citizenship", "Colombia"],
      ["preferences", "employmentTypes", ["open_to_any"]],
      ["preferences", "openToRelocation", true],
      ["preferences", "earliestStartDate", "2027-03-01"],
    ] as const;
    let q = p;
    for (const [g, k, v] of filled) q = setFieldValue(q, ref(g, k), v).profile;
    q = { ...q, who: { ...q.who, email: { value: null, state: "missing", origin: null } } };
    expect(summarise(q).missing).toBe(1);
    expect(matchesLocked(q)).toBe(false);
  });

  it("an explicit None counts as filled in, and is not the same as Missing", () => {
    let p = emptyProfile();
    p = answerNone(p, ref("eligibility", "licencesICouldGet")).profile;
    p = answerNone(p, ref("eligibility", "licences")).profile;
    p = answerNone(p, ref("clinical", "subspecialty")).profile;
    expect(p.eligibility.licencesICouldGet).toEqual({ value: [], state: "from_cv", origin: "added_by_you" });
    expect(p.eligibility.licences).toEqual({ state: "answered", items: [] });
    expect(p.clinical.subspecialty.value).toBe("none");
    const ids = missingMatchFields(p).map((f) => f.id);
    expect(ids).not.toContain("licencesICouldGet");
    expect(ids).not.toContain("licences");
    expect(ids).not.toContain("subspecialty");
  });

  it("orders Next to check by how many jobs read a field, ties in group order", () => {
    const fields = MATCH_FIELDS.filter((f) =>
      ["citizenship", "licencesICouldGet", "openToRelocation", "earliestStartDate"].includes(f.id),
    );
    const sorted = orderByReach(fields, { citizenship: 12, licencesICouldGet: 12, openToRelocation: 5, earliestStartDate: 12 });
    expect(sorted.map((f) => f.id)).toEqual(["licencesICouldGet", "citizenship", "earliestStartDate", "openToRelocation"]);
  });

  it("finds the Please check fields among them", () => {
    const p = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    expect(checkMatchFields(p).map((f) => f.id)).toEqual(["subspecialty", "boards", "licences", "skills", "preferredStates"]);
  });
});

describe("edits (criteria 17, 20, 35)", () => {
  it("answering a check makes it quiet and lowers the count; it keeps the source", () => {
    let p = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    const before = summarise(p).toCheck;
    const r = confirmField(p, ref("clinical", "subspecialty"));
    expect(r.stateBefore).toBe("check");
    expect(r.profile.clinical.subspecialty.state).toBe("from_cv");
    expect(r.profile.clinical.subspecialty.original).toBe("Hospitalist (locums)");
    expect(summarise(r.profile).toCheck).toBe(before - 1);
    p = confirmField(r.profile, ref("clinical", "boards")).profile;
    expect(p.clinical.boards.items.every((i) => i.state === "from_cv")).toBe(true);
  });

  it("an edit reports whether the value changed, and the state before (for field_corrected)", () => {
    const p = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    const same = setFieldValue(p, ref("who", "name"), "Rafael Montes Vega");
    expect(same.changed).toBe(false);
    const edited = setFieldValue(p, ref("clinical", "subspecialty"), "Internal Medicine");
    expect(edited.changed).toBe(true);
    expect(edited.stateBefore).toBe("check");
    expect(edited.profile.clinical.subspecialty).toEqual({ value: "Internal Medicine", state: "from_cv", origin: "added_by_you" });
  });

  it("an accepted AI change goes through the same path with origin accepted_ai", () => {
    const p = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    const skills = p.skills.skills.items.map((i) => i.value!);
    const r = setListItems(p, ref("skills", "skills"), [...skills, { name: "sepsis care", level: "normal" }], "accepted_ai");
    expect(r.changed).toBe(true);
    expect(r.profile.skills.skills.items.at(-1)?.origin).toBe("accepted_ai");
  });

  it("never changes the profile it was given", () => {
    const p = emptyProfile();
    const snapshot = JSON.stringify(p);
    setFieldValue(p, ref("who", "name"), "A");
    answerNone(p, ref("eligibility", "licences"));
    acknowledgeInstructions(p);
    expect(JSON.stringify(p)).toBe(snapshot);
  });

  it("'Got it' on the instructions warning is part of the profile", () => {
    const p = acknowledgeInstructions(emptyProfile());
    expect(p.flags.instructionsAcknowledged).toBe(true);
  });

  it("withYearsInPractice fills the derived value", () => {
    const e = readExpected("cv-02-rafael-montes-vega.json");
    const p = { ...toProfile(e), experience: { ...toProfile(e).experience, yearsInPractice: null } };
    expect(fieldState(p, ref("experience", "yearsInPractice"))).toBe("missing");
    const q = withYearsInPractice(p, e.today);
    expect(q.experience.yearsInPractice).toEqual({ years: 3, months: 4 });
    expect(fieldState(q, ref("experience", "yearsInPractice"))).toBe("from_cv");
  });

  it("saving a list keeps unchanged items exactly as they were and marks only new or changed ones", () => {
    const p = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    const r0 = ref("skills", "skills");
    const flagged = structuredClone(p);
    const items = flagged.skills.skills.items;
    items[0].state = "check";
    items[0].origin = "cv";
    const values = items.map((i) => i.value!);
    const r = setListItems(flagged, r0, [...values.slice(0, -1), { name: "sepsis care", level: "normal" }, ]);
    const out = r.profile.skills.skills.items;
    expect(out[0]).toEqual(items[0]);
    expect(out[0].state).toBe("check");
    expect(out.at(-1)?.origin).toBe("added_by_you");
    expect(out.at(-1)?.value).toEqual({ name: "sepsis care", level: "normal" });
  });
});
