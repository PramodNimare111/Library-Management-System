export const POINTS_PER_OVERDUE_DAY = 10;
export const FINE_THRESHOLD = -100;
export const FINE_AMOUNT = 500;

/*
 * Works out the points and fine for a returned book.
 * - Penalty only: on-time returns do not add any points
 * - Overdue: -10 points for each overdue day
 * - Points never go above 0 (any legacy positive balance is normalised)
 * - When an overdue return takes points to -100 or below, a Rs.500 fine is
 *   charged once (until the member pays it). On-time returns never trigger a
 *   new fine, even if the member's historic points are still at/below -100
 *   after paying an earlier fine.
 */
export const applyReturnOutcome = ({
  currentPoints = 0,
  currentFineDue = 0,
  overdueDays = 0,
}) => {
  const startingPoints = Math.min(currentPoints || 0, 0);
  const overdue = overdueDays > 0;
  const penalty = overdue ? POINTS_PER_OVERDUE_DAY * overdueDays : 0;
  const newPoints = startingPoints - penalty;
  const pointChange = newPoints - (currentPoints || 0);

  let newFineDue = currentFineDue || 0;
  let fineCharged = false;
  if (
    overdue &&
    newPoints <= FINE_THRESHOLD &&
    newFineDue <= 0
  ) {
    newFineDue = FINE_AMOUNT;
    fineCharged = true;
  }

  return { pointChange, newPoints, newFineDue, fineCharged };
};
