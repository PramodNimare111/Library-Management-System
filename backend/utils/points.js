export const POINTS_PER_OVERDUE_DAY = 10;
export const ON_TIME_REWARD_POINTS = 10;
export const FINE_THRESHOLD = -100;
export const FINE_AMOUNT = 500;

/*
 * Works out the points and fine for a returned book.
 * - Overdue: -10 points for each overdue day
 * - On time: +10 points reward
 * - When points reach -100 or below, a Rs.500 fine is charged once
 *   (until the member pays it)
 */
export const applyReturnOutcome = ({
  currentPoints = 0,
  currentFineDue = 0,
  overdueDays = 0,
}) => {
  const pointChange =
    overdueDays > 0
      ? -(POINTS_PER_OVERDUE_DAY * overdueDays)
      : ON_TIME_REWARD_POINTS;
  const newPoints = (currentPoints || 0) + pointChange;

  let newFineDue = currentFineDue || 0;
  let fineCharged = false;
  if (newPoints <= FINE_THRESHOLD && newFineDue <= 0) {
    newFineDue = FINE_AMOUNT;
    fineCharged = true;
  }

  return { pointChange, newPoints, newFineDue, fineCharged };
};
