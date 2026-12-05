import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import corrections from "@/data/job-corrections.json";
import synonyms from "@/data/term-synonyms.json";

const jobsFile = JSON.parse(readFileSync(path.join(process.cwd(), "starter-pack/jobs.json"), "utf8")) as {
  jobs: { id: string; description: string; boardRequirement: string; minYearsExperience: number }[];
};

// Criterion 28 and D-007: each correction quotes the description sentence that justifies it.
describe("data/job-corrections.json", () => {
  it("covers the four jobs of D-007", () => {
    expect([...new Set(corrections.corrections.map((c) => c.jobId))].sort()).toEqual(["job-002", "job-004", "job-010", "job-011"]);
  });

  it("every correction names a real job and quotes a sentence word for word from its description", () => {
    for (const c of corrections.corrections) {
      const job = jobsFile.jobs.find((j) => j.id === c.jobId);
      expect(job, c.jobId).toBeDefined();
      expect(job!.description, `${c.jobId}: ${c.quote}`).toContain(c.quote);
    }
  });

  it("only changes what the extended job model allows (D-007)", () => {
    const allowed: Record<string, string[] | "string"> = {
      licenceAcceptance: ["eligible_to_obtain"],
      boardRequirementLevel: ["required", "preferred"],
      minYearsLevel: ["required", "preferred"],
      requiresSubspecialtyBoard: "string",
      requiresFellowship: "string",
    };
    for (const c of corrections.corrections) {
      for (const [key, value] of Object.entries(c.change)) {
        expect(Object.keys(allowed), key).toContain(key);
        const rule = allowed[key];
        if (rule === "string") expect(typeof value).toBe("string");
        else expect(rule).toContain(value);
      }
    }
  });

  it("says what each of the four corrections is", () => {
    const by = (id: string) => corrections.corrections.filter((c) => c.jobId === id).map((c) => c.change);
    expect(by("job-004")).toEqual([{ licenceAcceptance: "eligible_to_obtain" }]);
    expect(by("job-010")).toEqual([{ boardRequirementLevel: "preferred" }, { minYearsLevel: "preferred" }]);
    expect(by("job-002")).toEqual([{ requiresSubspecialtyBoard: "Interventional Cardiology" }]);
    expect(by("job-011")).toEqual([
      { requiresFellowship: "Critical Care", requiresSubspecialtyBoard: "Critical Care" },
      { minYearsLevel: "preferred" },
    ]);
  });

  it("the jobs file itself still says what the company wrote (never edited)", () => {
    const job010 = jobsFile.jobs.find((j) => j.id === "job-010")!;
    expect(job010.boardRequirement).toBe("certified");
    expect(job010.minYearsExperience).toBe(1);
  });
});

describe("data/term-synonyms.json", () => {
  it("has no duplicate wording inside one kind", () => {
    const seen = new Set<string>();
    const terms = new Set<string>();
    for (const e of synonyms.synonyms) {
      // A standard term may head more than one entry (one per source); its other wordings may not repeat.
      const first = !terms.has(`${e.kind}:${e.term.toLowerCase()}`);
      terms.add(`${e.kind}:${e.term.toLowerCase()}`);
      for (const w of first ? [e.term, ...e.sameAs] : e.sameAs) {
        const key = `${e.kind}:${w.toLowerCase()}`;
        expect(seen.has(key), key).toBe(false);
        seen.add(key);
      }
    }
  });

  it("each quote can be found in the expected-results file or decision it names", () => {
    for (const e of synonyms.synonyms) {
      const file = e.source.replace(" (_notes)", "");
      if (file.startsWith("tests/")) {
        const notes = (JSON.parse(readFileSync(path.join(process.cwd(), file), "utf8")) as { _notes: string[] })._notes.join(" ");
        for (const part of e.quote.split("; ")) {
          const clause = part.replace(/ \(.*\)$/, "");
          expect(notes, `${e.term}: ${part}`).toContain(clause.split(" (")[0]);
        }
      }
    }
  });
});
