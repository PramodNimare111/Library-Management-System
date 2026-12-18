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