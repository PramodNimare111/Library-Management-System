/* Shared date helpers for API dates stored as DD/MM/YYYY */

export const parseApiDate = (dateString) => {
  if (!dateString) return null;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(dateString).trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  date.setHours(0, 0, 0, 0);
  return date;
};

export const formatDdMmYyyy = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getFullYear()}`;
};

/* Completed years between a date of birth and a reference date (default today) */
export const calculateAgeFromDob = (dob, now = new Date()) => {
  const birthDate =
    dob instanceof Date ? new Date(dob.getTime()) : parseApiDate(dob);
  if (!birthDate || Number.isNaN(birthDate.getTime())) return null;
  birthDate.setHours(0, 0, 0, 0);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  if (birthDate > today) return null;
  let age = today.getFullYear() - birthDate.getFullYear();
  const beforeBirthday =
    today.getMonth() < birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() &&
      today.getDate() < birthDate.getDate());
  if (beforeBirthday) age -= 1;
  return age;
};

export const todayApiDate = () => formatDdMmYyyy(new Date());

export const addDaysApiDate = (dateString, days) => {
  const date = parseApiDate(dateString);
  if (!date) return "";
  date.setDate(date.getDate() + days);
  return formatDdMmYyyy(date);
};

export const isFutureApiDate = (dateString, now = new Date()) => {
  const target = parseApiDate(dateString);
  if (!target) return false;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return target > today;
};

/* 10 points per overdue day; 0 when due today or still in the future */
export const penaltyForDueDate = (
  dueDateString,
  pointsPerDay = 10,
  now = new Date()
) => {
  const due = parseApiDate(dueDateString);
  if (!due) return 0;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const overdueDays = Math.floor((today - due) / 86400000);
  return overdueDays > 0 ? overdueDays * pointsPerDay : 0;
};

export const formatPenaltyPoints = (dueDateString, now = new Date()) => {
  const points = penaltyForDueDate(dueDateString, 10, now);
  return points > 0 ? `-${points}` : "0";
};

export const formatIsoDate = (value) => {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return formatDdMmYyyy(date);
};
