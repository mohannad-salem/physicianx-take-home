import { describe, expect, it } from "vitest";
import { canonicalTerm, isTrustedPair, rewriteVerdict, SYNONYMS } from "@/lib/profile";
import { FIXTURE_FILES, readExpected } from "./fixture-profile";

// Criteria 10 and 11 (D-023, D-024): a rewrite is quiet only when the pair is in the synonym file.
describe("rewrite check", () => {
  it("Rafael's 'thora' → thoracentesis is quiet", () => {
    expect(rewriteVerdict("procedure", "thora", "thoracentesis")).toEqual({ state: "from_cv" });
  });

  it("any other rewrite is Please check, with a reason", () => {
    const v = rewriteVerdict("procedure", "thora", "paracentesis");
    expect(v.state).toBe("check");
    expect(v.reason).toBeTruthy();
  });

  it("'Hospitalist (locums)' → inpatient medicine and → Hospital Medicine are never quiet (D-022, D-024)", () => {
    expect(rewriteVerdict("skill", "Hospitalist (locums)", "inpatient medicine").state).toBe("check");
    expect(rewriteVerdict("skill", "Hospitalist (locums)", "Hospital Medicine").state).toBe("check");
    expect(JSON.stringify(SYNONYMS).toLowerCase()).not.toContain("hospitalist");
    expect(JSON.stringify(SYNONYMS).toLowerCase()).not.toContain("hospital medicine");
  });

  it("uses the pair of the field's own kind: 'Port.' is a language, never a skill", () => {
    expect(isTrustedPair("language", "Port.", "Portuguese")).toBe(true);
    expect(isTrustedPair("skill", "Port.", "Portuguese")).toBe(false);
  });

  it("ignores case, full stops and spacing", () => {
    expect(isTrustedPair("procedure", "ART. LINES", "arterial line")).toBe(true);
    expect(isTrustedPair("skill", "H&P", "History and Physical")).toBe(true);
  });

  it("matching reads skill and procedure pairs as one pool", () => {
    expect(canonicalTerm("central lines")).toBe(canonicalTerm("CVC"));
    expect(canonicalTerm("Central Venous Catheter")).toBe("central venous catheter");
    expect(canonicalTerm("intubation")).toBe("endotracheal intubation");
    expect(canonicalTerm("bedside ultrasound")).toBe(canonicalTerm("US"));
    expect(canonicalTerm("ventilator management")).toBe(canonicalTerm("vent mgmt"));
    expect(canonicalTerm("transesophageal echo")).toBe("transesophageal echocardiography");
    expect(canonicalTerm("something new")).toBe("something new");
  });

  it("every entry has a kind, a term and its quoted sentence", () => {
    const kinds = ["skill", "procedure", "language", "fluency", "visa", "board"];
    for (const e of SYNONYMS) {
      expect(kinds).toContain(e.kind);
      expect(e.term).toBeTruthy();
      expect(e.sameAs.length).toBeGreaterThan(0);
      expect(e.quote).toBeTruthy();
      expect(e.source).toBeTruthy();
    }
  });

  // The expected files say which rewrites are quiet; the synonym file must agree.
  it("agrees with every quiet and Please check rewrite in tests/fixtures/expected/", () => {
    const kindOfList: Record<string, "skill" | "procedure" | "language"> = {
      skills: "skill",
      procedures: "procedure",
      languages: "language",
    };
    let checked = 0;
    for (const file of FIXTURE_FILES) {
      const skills = readExpected(file).expectedProfile.skills;
      for (const [listName, kind] of Object.entries(kindOfList)) {
        const items = Array.isArray(skills[listName]) ? skills[listName] : [];
        for (const item of items) {
          if (item.origin !== "rewritten" || !item.original) continue;
          const value: string = item.value.name;
          const originals: [string, string][] =
            kind === "language"
              ? [[item.original.replace(/\s*\(.*\)$/, ""), value]]
              : [[item.original, value]];
          for (const [orig, val] of originals) {
            expect(rewriteVerdict(kind, orig, val).state, `${file}: ${orig} → ${val}`).toBe(
              item.state === "from_cv" ? "from_cv" : "check",
            );
            checked += 1;
          }
          if (kind === "language") {
            const fluencyWord = /\((.*)\)$/.exec(item.original)?.[1];
            if (fluencyWord) {
              expect(rewriteVerdict("fluency", fluencyWord, item.value.fluency).state).toBe("from_cv");
              checked += 1;
            }
          }
        }
      }
      const auth = readExpected(file).expectedProfile.eligibility.workAuthorisation;
      if (auth.origin === "rewritten") {
        expect(rewriteVerdict("visa", auth.original, auth.value).state).toBe("from_cv");
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(15);
  });
});
