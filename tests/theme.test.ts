import { describe, expect, it } from "vitest";
import { otherTheme, resolveTheme } from "@/lib/theme/theme";

describe("theme", () => {
  it("defaults to dark", () => {
    expect(resolveTheme(null, false)).toBe("dark");
  });
  it("follows a system that asks for light", () => {
    expect(resolveTheme(null, true)).toBe("light");
  });
  it("a saved choice beats the system", () => {
    expect(resolveTheme("dark", true)).toBe("dark");
    expect(resolveTheme("light", false)).toBe("light");
  });
  it("ignores junk in storage", () => {
    expect(resolveTheme("purple", false)).toBe("dark");
  });
  it("switches to the other theme", () => {
    expect(otherTheme("dark")).toBe("light");
    expect(otherTheme("light")).toBe("dark");
  });
});
