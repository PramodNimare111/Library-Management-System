import { describe, it, expect, vi, afterEach } from "vitest";
import {
  parseDate,
  formatDate,
  daysOverdue,
  addDays,
  dueDateFor,
  isValidDateString,
  isPastDate,
  isFutureDate,
  calculateAgeFromDob,
  LOAN_PERIOD_DAYS,
} from "../utils/dateHelpers.js";

afterEach(() => {
  vi.useRealTimers(); // always restore fake timers
});

describe("date helpers", () => {
  it("formats DD/MM/YYYY with zero padding", () => {
    expect(formatDate(new Date(2026, 0, 5))).toBe("05/01/2026");
  });

  it("parses DD/MM/YYYY", () => {
    const d = parseDate("18/12/2026");
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(11);
    expect(d.getDate()).toBe(18);
  });

  it("returns 0 when due today", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 18, 10, 0, 0));
    expect(daysOverdue("18/12/2026")).toBe(0);
  });

  it("counts overdue days", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 18, 10, 0, 0));
    expect(daysOverdue("15/12/2026")).toBe(3);
  });

  it("returns negative for future due dates", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 18));
    expect(daysOverdue("20/12/2026")).toBe(-2);
  });

  it("adds days across month and year boundaries", () => {
    expect(addDays("25/12/2026", 10)).toBe("04/01/2027");
    expect(addDays("05/01/2026", 10)).toBe("15/01/2026");
  });

  it("computes the due date for a fixed 10 day loan period", () => {
    expect(LOAN_PERIOD_DAYS).toBe(10);
    expect(dueDateFor("18/12/2026")).toBe("28/12/2026");
  });

  it("validates DD/MM/YYYY dates", () => {
    expect(isValidDateString("18/12/2026")).toBe(true);
    expect(isValidDateString("3/2/2026")).toBe(true);
    expect(isValidDateString("40/13/2026")).toBe(false);
    expect(isValidDateString("12/18/2026")).toBe(false);
    expect(isValidDateString("31/02/2026")).toBe(false);
    expect(isValidDateString("2026-12-18")).toBe(false);
    expect(isValidDateString("")).toBe(false);
  });

  it("detects past dates by calendar day", () => {
    const now = new Date(2026, 11, 18, 15, 30);
    expect(isPastDate("18/12/2026", now)).toBe(false);
    expect(isPastDate("19/12/2026", now)).toBe(false);
    expect(isPastDate("17/12/2026", now)).toBe(true);
  });

  it("detects future dates by calendar day", () => {
    const now = new Date(2026, 11, 18, 15, 30);
    expect(isFutureDate("18/12/2026", now)).toBe(false);
    expect(isFutureDate("17/12/2026", now)).toBe(false);
    expect(isFutureDate("19/12/2026", now)).toBe(true);
  });

  it("calculates completed age from a DD/MM/YYYY date of birth", () => {
    const now = new Date(Date.UTC(2026, 11, 19, 12, 0, 0));
    expect(calculateAgeFromDob("10/12/2006", now)).toBe(20);
    expect(calculateAgeFromDob("25/12/2006", now)).toBe(19);
    expect(calculateAgeFromDob("19/12/2000", now)).toBe(26);
    expect(calculateAgeFromDob("19/12/2026", now)).toBe(0);
    expect(calculateAgeFromDob("20/12/2026", now)).toBeNull();
    expect(calculateAgeFromDob("31/02/2000", now)).toBeNull();
  });
});
