import { describe, it, expect } from "vitest";
import {
  applyReturnOutcome,
  POINTS_PER_OVERDUE_DAY,
  FINE_THRESHOLD,
  FINE_AMOUNT,
} from "../utils/points.js";

describe("points and fine rules", () => {
  it("awards 10 points for an on-time return", () => {
    const result = applyReturnOutcome({
      currentPoints: 0,
      currentFineDue: 0,
      overdueDays: 0,
    });
    expect(result.pointChange).toBe(10);
    expect(result.newPoints).toBe(10);
    expect(result.newFineDue).toBe(0);
  });

  it("deducts 10 points for each overdue day", () => {
    expect(POINTS_PER_OVERDUE_DAY).toBe(10);
    const result = applyReturnOutcome({
      currentPoints: 0,
      currentFineDue: 0,
      overdueDays: 3,
    });
    expect(result.pointChange).toBe(-30);
    expect(result.newPoints).toBe(-30);
    expect(result.newFineDue).toBe(0);
  });

  it("charges a Rs.500 fine when points reach -100", () => {
    expect(FINE_THRESHOLD).toBe(-100);
    expect(FINE_AMOUNT).toBe(500);
    const result = applyReturnOutcome({
      currentPoints: 0,
      currentFineDue: 0,
      overdueDays: 10,
    });
    expect(result.newPoints).toBe(-100);
    expect(result.newFineDue).toBe(500);
    expect(result.fineCharged).toBe(true);
  });

  it("does not charge the fine twice while it is still unpaid", () => {
    const result = applyReturnOutcome({
      currentPoints: -100,
      currentFineDue: 500,
      overdueDays: 2,
    });
    expect(result.newPoints).toBe(-120);
    expect(result.newFineDue).toBe(500);
    expect(result.fineCharged).toBe(false);
  });

  it("charges a fresh fine after the previous one was paid", () => {
    const result = applyReturnOutcome({
      currentPoints: -100,
      currentFineDue: 0,
      overdueDays: 1,
    });
    expect(result.newPoints).toBe(-110);
    expect(result.newFineDue).toBe(500);
    expect(result.fineCharged).toBe(true);
  });
});
