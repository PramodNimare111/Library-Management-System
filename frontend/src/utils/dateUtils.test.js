import { calculateAgeFromDob } from "./dateUtils";

describe("calculateAgeFromDob", () => {
  const now = new Date(2026, 11, 19, 12, 0, 0);

  test("counts completed years after the birthday has passed", () => {
    expect(calculateAgeFromDob("10/12/2006", now)).toBe(20);
    expect(calculateAgeFromDob(new Date(2006, 11, 19), now)).toBe(20);
  });

  test("does not count the year before the birthday", () => {
    expect(calculateAgeFromDob("25/12/2006", now)).toBe(19);
    expect(calculateAgeFromDob("20/12/2006", now)).toBe(19);
  });

  test("returns null for invalid or future dates of birth", () => {
    expect(calculateAgeFromDob("31/02/2000", now)).toBeNull();
    expect(calculateAgeFromDob("", now)).toBeNull();
    expect(calculateAgeFromDob("20/12/2026", now)).toBeNull();
  });

  test("returns 0 for a date of birth today", () => {
    expect(calculateAgeFromDob("19/12/2026", now)).toBe(0);
  });
});
