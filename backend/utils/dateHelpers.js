export const LOAN_PERIOD_DAYS = 10;
export const LIBRARY_TIMEZONE = process.env.LIBRARY_TIMEZONE || "Asia/Kolkata";

const DAY_MS = 86400000;

const partsOf = (dateString) => {
  if (typeof dateString !== "string") return null;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(dateString.trim());
  if (!match) return null;
  return {
    day: Number(match[1]),
    month: Number(match[2]),
    year: Number(match[3]),
  };
};

const isValidParts = ({ day, month, year }) => {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

const dateStringToUtcMs = (dateString) => {
  const parts = partsOf(dateString);
  if (!parts || !isValidParts(parts)) return null;
  return Date.UTC(parts.year, parts.month - 1, parts.day);
};

const dateToZonedParts = (date, timeZone = LIBRARY_TIMEZONE) => {
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const map = {};
    formatter.formatToParts(date).forEach((part) => {
      map[part.type] = part.value;
    });
    return {
      day: Number(map.day),
      month: Number(map.month),
      year: Number(map.year),
    };
  } catch (err) {
    return {
      day: date.getDate(),
      month: date.getMonth() + 1,
      year: date.getFullYear(),
    };
  }
};

const formatParts = ({ day, month, year }) =>
  `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;

/* Dates are stored as DD/MM/YYYY */
export const formatDate = (date) => formatParts(dateToZonedParts(date));

/* The current calendar day in the library's timezone as DD/MM/YYYY */
export const todayApiDate = (now = new Date(), timeZone = LIBRARY_TIMEZONE) =>
  formatParts(dateToZonedParts(now, timeZone));

/* Completed years between a DD/MM/YYYY date of birth and today */
export const calculateAgeFromDob = (dobString, now = new Date()) => {
  const birth = partsOf(dobString);
  if (!birth || !isValidParts(birth)) return null;
  const today = dateToZonedParts(now);
  const birthIsInFuture =
    birth.year > today.year ||
    (birth.year === today.year && birth.month > today.month) ||
    (birth.year === today.year &&
      birth.month === today.month &&
      birth.day > today.day);
  if (birthIsInFuture) return null;
  let age = today.year - birth.year;
  if (
    today.month < birth.month ||
    (today.month === birth.month && today.day < birth.day)
  ) {
    age -= 1;
  }
  return age;
};

export const parseDate = (dateString) => {
  const [day, month, year] = dateString.split("/").map(Number);
  return new Date(year, month - 1, day);
};

/* Whole calendar days overdue in the library timezone (negative if future) */
export const daysOverdue = (toDateString, now = new Date()) => {
  const dueMs = dateStringToUtcMs(toDateString);
  const todayMs = dateStringToUtcMs(todayApiDate(now));
  if (dueMs === null || todayMs === null) return 0;
  return Math.floor((todayMs - dueMs) / DAY_MS);
};

export const addDays = (dateString, days) => {
  const ms = dateStringToUtcMs(dateString);
  if (ms === null) return "";
  const date = new Date(ms + days * DAY_MS);
  return formatParts({
    day: date.getUTCDate(),
    month: date.getUTCMonth() + 1,
    year: date.getUTCFullYear(),
  });
};

/* Returns the due date for a loan issued / reserved on the given date */
export const dueDateFor = (fromDateString) =>
  addDays(fromDateString, LOAN_PERIOD_DAYS);

export const isValidDateString = (value) => {
  const parts = partsOf(value);
  return Boolean(parts && isValidParts(parts));
};

/* Canonical zero-padded DD/MM/YYYY string, or null when invalid */
export const normalizeDateString = (value) => {
  const parts = partsOf(value);
  if (!parts || !isValidParts(parts)) return null;
  return formatParts(parts);
};

const compareWithToday = (dateString, now) => {
  const targetMs = dateStringToUtcMs(dateString);
  const todayMs = dateStringToUtcMs(todayApiDate(now));
  if (targetMs === null || todayMs === null) return null;
  return targetMs - todayMs;
};

/* True when the date (ignoring time) is before today */
export const isPastDate = (dateString, now = new Date()) => {
  const diff = compareWithToday(dateString, now);
  return diff !== null && diff < 0;
};

/* True when the date (ignoring time) is after today */
export const isFutureDate = (dateString, now = new Date()) => {
  const diff = compareWithToday(dateString, now);
  return diff !== null && diff > 0;
};
