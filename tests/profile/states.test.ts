import { describe, expect, it } from "vitest";
import { normaliseStateCode, stateName } from "@/lib/profile";

describe("US state codes (D-025)", () => {
  it("puts codes and names in standard form", () => {
    expect(normaliseStateCode("NJ")).toBe("NJ");
    expect(normaliseStateCode("nj")).toBe("NJ");
    expect(normaliseStateCode("N.J.")).toBe("NJ");
    expect(normaliseStateCode("New Jersey")).toBe("NJ");
    expect(normaliseStateCode("  new   york ")).toBe("NY");
  });
  it("returns null for provinces and junk", () => {
    expect(normaliseStateCode("ON")).toBeNull();
    expect(normaliseStateCode("Ontario")).toBeNull();
    expect(normaliseStateCode("")).toBeNull();
  });
  it("names a code", () => {
    expect(stateName("fl")).toBe("Florida");
    expect(stateName("ZZ")).toBeNull();
  });
});
