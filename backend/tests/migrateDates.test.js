import { describe, it, expect } from "vitest";
import { convertLegacyDate } from "../utils/migrateDates.js";

describe("legacy MM/DD/YYYY date conversion", () => {
  it("converts MM/DD/YYYY dates to DD/MM/YYYY", () => {
    expect(convertLegacyDate("12/18/2026")).toBe("18/12/2026");
    expect(convertLegacyDate("01/05/2026")).toBe("05/01/2026");
    expect(convertLegacyDate("2/3/2026")).toBe("03/02/2026");
  });

  it("ignores invalid or non-date values", () => {
    expect(convertLegacyDate("31/02/2026")).toBeNull();
    expect(convertLegacyDate("2026-12-18")).toBeNull();
    expect(convertLegacyDate("")).toBeNull();
    expect(convertLegacyDate(null)).toBeNull();
  });
});
