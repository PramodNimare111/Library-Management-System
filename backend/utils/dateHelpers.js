export const LOAN_PERIOD_DAYS = 10;

export const parseDate = (dateString) => {
  const [month, day, year] = dateString.split("/").map(Number);
  return new Date(year, month - 1, day);
};

export const formatDate = (date) => {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${month}/${day}/${date.getFullYear()}`;
};

export const daysOverdue = (toDateString) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = parseDate(toDateString);
  due.setHours(0, 0, 0, 0);
  return Math.floor((today - due) / 86400000);
};

export const addDays = (dateString, days) => {
  const date = parseDate(dateString);
  date.setDate(date.getDate() + days);
  return formatDate(date);
};

/* Returns the due date for a loan issued / reserved on the given date */
export const dueDateFor = (fromDateString) =>
  addDays(fromDateString, LOAN_PERIOD_DAYS);

export const isValidDateString = (value) => {
  if (typeof value !== "string") return false;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!match) return false;
  const [, month, day, year] = match.map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
};

/* True when the date (ignoring time) is before today */
export const isPastDate = (dateString, now = new Date()) => {
  const target = parseDate(dateString);
  target.setHours(0, 0, 0, 0);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return target < today;
};

/* True when the date (ignoring time) is after today */
export const isFutureDate = (dateString, now = new Date()) => {
  const target = parseDate(dateString);
  target.setHours(0, 0, 0, 0);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return target > today;
};
