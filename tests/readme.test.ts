import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Criterion 52: the README runs the app in 3 commands or fewer.
const readme = readFileSync("README.md", "utf8");

describe("README", () => {
  it("lists install, env copy and start", () => {
    expect(readme).toContain("npm install");
    expect(readme).toContain("cp .env.example .env.local");
    expect(readme).toContain("npm run dev");
  });
  it("tells Windows PowerShell users to use npm.cmd", () => {
    expect(readme).toMatch(/PowerShell[^\n]*`npm\.cmd`[^\n]*instead of `npm`/);
  });
  it("says where to get a free Gemini key and how to run tests", () => {
    expect(readme).toContain("https://aistudio.google.com/apikey");
    expect(readme).toContain("npm test");
  });
});
