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
  LOAN_PERIOD_DAYS,
} from "../utils/dateHelpers.js";

afterEach(() => {
  vi.useRealTimers(); // always restore fake timers
});

describe("date helpers", () => {
  it("formats MM/DD/YYYY with zero padding", () => {
    expect(formatDate(new Date(2026, 0, 5))).toBe("01/05/2026");
  });

  it("parses MM/DD/YYYY", () => {
    const d = parseDate("12/18/2026");
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(11);
    expect(d.getDate()).toBe(18);
  });

  it("returns 0 when due today", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 18, 10, 0, 0));
    expect(daysOverdue("12/18/2026")).toBe(0);
  });

  it("counts overdue days", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 18, 10, 0, 0));
    expect(daysOverdue("12/15/2026")).toBe(3);
  });

  it("returns negative for future due dates", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 18));
    expect(daysOverdue("12/20/2026")).toBe(-2);
  });

  it("adds days across month and year boundaries", () => {
    expect(addDays("12/25/2026", 10)).toBe("01/04/2027");
    expect(addDays("01/05/2026", 10)).toBe("01/15/2026");
  });

  it("computes the due date for a fixed 10 day loan period", () => {
    expect(LOAN_PERIOD_DAYS).toBe(10);
    expect(dueDateFor("12/18/2026")).toBe("12/28/2026");
  });

  it("validates MM/DD/YYYY dates", () => {
    expect(isValidDateString("12/18/2026")).toBe(true);
    expect(isValidDateString("2/3/2026")).toBe(true);
    expect(isValidDateString("13/40/2026")).toBe(false);
    expect(isValidDateString("2026-12-18")).toBe(false);
    expect(isValidDateString("")).toBe(false);
  });

  it("detects past dates by calendar day", () => {
    const now = new Date(2026, 11, 18, 15, 30);
    expect(isPastDate("12/18/2026", now)).toBe(false);
    expect(isPastDate("12/19/2026", now)).toBe(false);
    expect(isPastDate("12/17/2026", now)).toBe(true);
  });

  it("detects future dates by calendar day", () => {
    const now = new Date(2026, 11, 18, 15, 30);
    expect(isFutureDate("12/18/2026", now)).toBe(false);
    expect(isFutureDate("12/17/2026", now)).toBe(false);
    expect(isFutureDate("12/19/2026", now)).toBe(true);
  });
});