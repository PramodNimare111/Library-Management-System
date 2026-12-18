import { describe, it, expect, vi, afterEach } from "vitest";
import { parseDate, formatDate, daysOverdue } from "../utils/dateHelpers.js";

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
});