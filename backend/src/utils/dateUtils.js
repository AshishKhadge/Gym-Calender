const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a valid YYYY-MM month.
 */
export const isValidMonth = (monthStr) => {
  return typeof monthStr === "string" && MONTH_REGEX.test(monthStr);
};

/**
 * Validates that a string is a real calendar date in YYYY-MM-DD format
 * (including proper leap year and month-length checks).
 */
export const isValidDateString = (dateStr) => {
  if (typeof dateStr !== "string" || !DATE_REGEX.test(dateStr)) {
    return false;
  }

  const [year, month, day] = dateStr.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
};
