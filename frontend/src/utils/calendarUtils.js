const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const WEEKDAYS_FULL = WEEKDAY_NAMES;

const pad2 = (num) => String(num).padStart(2, "0");

/**
 * Returns today's local calendar date in YYYY-MM-DD format without UTC shift.
 */
export const getLocalTodayString = (now = new Date()) => {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
};

export const getCurrentYearMonth = (now = new Date()) => {
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1, // 1..12
  };
};

export const formatMonthKey = (year, month) => {
  return `${year}-${pad2(month)}`;
};

export const formatDateKey = (year, month, day) => {
  return `${year}-${pad2(month)}-${pad2(day)}`;
};

export const shiftMonth = (year, month, delta) => {
  const date = new Date(year, month - 1 + delta, 1);
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
  };
};

/**
 * Returns exact number of days in a month (1..12), accurately handling leap years.
 */
export const getDaysInMonth = (year, month) => {
  return new Date(year, month, 0).getDate();
};

/**
 * Returns Monday-first column offset (0 = Monday, 6 = Sunday).
 */
export const getMondayFirstOffset = (year, month) => {
  const jsDay = new Date(year, month - 1, 1).getDay(); // 0 = Sunday .. 6 = Saturday
  return (jsDay + 6) % 7;
};

/**
 * Builds the monthly grid with null spacers (never fake dates) so Monday-Sunday align.
 */
export const buildMonthGrid = (year, month) => {
  const daysInMonth = getDaysInMonth(year, month);
  const leadingOffset = getMondayFirstOffset(year, month);
  const cells = [];

  for (let i = 0; i < leadingOffset; i += 1) {
    cells.push(null);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateStr = formatDateKey(year, month, day);
    const weekdayIndex = (leadingOffset + day - 1) % 7;
    cells.push({
      day,
      dateStr,
      weekdayIndex,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return cells;
};

/**
 * Resolves a calendar date's state dynamically against local todayStr and MongoDB records.
 */
export const getDayStatus = (dateStr, todayStr, workoutRecord) => {
  if (workoutRecord?.status === "completed") {
    return "completed";
  }
  if (dateStr < todayStr) {
    return "missed";
  }
  if (dateStr === todayStr) {
    return "pending";
  }
  return "upcoming";
};

export const formatMonthTitle = (year, month) => {
  return {
    monthName: MONTH_NAMES[month - 1],
    year,
  };
};

export const formatDisplayDate = (dateStr) => {
  const [year, month, day] = dateStr.split("-").map(Number);
  const localDate = new Date(year, month - 1, day);
  const weekdayIdx = (localDate.getDay() + 6) % 7;
  return `${WEEKDAY_NAMES[weekdayIdx]}, ${MONTH_NAMES[month - 1]} ${day}, ${year}`;
};

export const subtractOneDay = (dateStr) => {
  const [year, month, day] = dateStr.split("-").map(Number);
  const prev = new Date(year, month - 1, day - 1);
  return getLocalTodayString(prev);
};

/**
 * Computes real monthly statistics from actual MongoDB records and real calendar dates.
 */
export const computeMonthlyStats = ({ year, month, todayStr, workoutsByDate }) => {
  const daysInMonth = getDaysInMonth(year, month);
  let completedCount = 0;
  let missedCount = 0;
  let elapsedCount = 0;
  let totalCalories = 0;

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateStr = formatDateKey(year, month, day);
    const record = workoutsByDate[dateStr];
    const isCompleted = record?.status === "completed";

    if (isCompleted) {
      completedCount += 1;
      totalCalories += Number(record?.caloriesBurned) || 0;
    }

    if (dateStr < todayStr) {
      elapsedCount += 1;
      if (!isCompleted) {
        missedCount += 1;
      }
    } else if (dateStr === todayStr && isCompleted) {
      elapsedCount += 1;
    }
  }

  const completionPercentage =
    elapsedCount === 0 ? 0 : Math.min(100, Math.round((completedCount / elapsedCount) * 100));

  return {
    completedCount,
    missedCount,
    elapsedCount,
    daysInMonth,
    completionPercentage,
    totalCalories,
  };
};

/**
 * Computes the current consecutive workout streak ending today (or yesterday if today is pending).
 */
export const computeCurrentStreak = (todayStr, workoutsByDate) => {
  let cursor =
    workoutsByDate[todayStr]?.status === "completed"
      ? todayStr
      : subtractOneDay(todayStr);

  let streak = 0;
  // Cap loop safely to prevent runaway iteration
  for (let i = 0; i < 3660; i += 1) {
    if (workoutsByDate[cursor]?.status === "completed") {
      streak += 1;
      cursor = subtractOneDay(cursor);
    } else {
      break;
    }
  }

  return streak;
};
