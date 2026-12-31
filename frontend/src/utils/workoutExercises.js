export const DEFAULT_EXERCISE_CATALOG = [
  {
    key: "pushups",
    label: "Pushups",
    unit: "reps",
    increment: 1,
    calorieFactor: 0.35,
  },
  {
    key: "squats",
    label: "Squats",
    unit: "reps",
    increment: 1,
    calorieFactor: 0.4,
  },
  {
    key: "mountainClimbers",
    label: "Mountain Climbs",
    unit: "reps",
    increment: 2,
    calorieFactor: 0.25,
  },
  {
    key: "planks",
    label: "Planks",
    unit: "sec",
    increment: 5,
    calorieFactor: 0.07,
  },
  {
    key: "abs",
    label: "Abs",
    unit: "reps",
    increment: 2,
    calorieFactor: 0.25,
  },
  {
    key: "jumpingJacks",
    label: "Jumping Jacks",
    unit: "reps",
    increment: 2,
    calorieFactor: 0.2,
  },
];

const toNonNegativeInt = (value, fallback = 0) => {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return fallback;
  }
  return Math.min(100000, Math.floor(num));
};

export const sanitizeNumericInputText = (rawValue) => {
  const digitsOnly = String(rawValue ?? "").replace(/\D/g, "");
  if (!digitsOnly) return "";
  const withoutLeadingZeros = digitsOnly.replace(/^0+/, "");
  return withoutLeadingZeros.slice(0, 6);
};

export const slugifyExerciseKey = (label, existingKeys = new Set()) => {
  const base =
    String(label || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "exercise";

  let candidate = base;
  let idx = 2;
  while (existingKeys.has(candidate)) {
    candidate = `${base}_${idx}`;
    idx += 1;
  }
  return candidate;
};

export const createEmptyExercises = (catalog = DEFAULT_EXERCISE_CATALOG) => {
  const result = {};
  catalog.forEach((item) => {
    result[item.key] = 0;
  });
  return result;
};

export const createIncrementsFromCatalog = (
  catalog = DEFAULT_EXERCISE_CATALOG
) => {
  const result = {};
  catalog.forEach((item) => {
    result[item.key] = toNonNegativeInt(
      item.increment,
      item.unit === "sec" ? 5 : 1
    );
  });
  return result;
};

export const sanitizeExercisesForCatalog = (
  raw = {},
  catalog = DEFAULT_EXERCISE_CATALOG
) => {
  const source = raw && typeof raw === "object" ? raw : {};
  const result = {};
  catalog.forEach((item) => {
    result[item.key] = toNonNegativeInt(source[item.key], 0);
  });
  return result;
};

export const sanitizeIncrementsForCatalog = (
  raw = {},
  catalog = DEFAULT_EXERCISE_CATALOG
) => {
  const source = raw && typeof raw === "object" ? raw : {};
  const result = {};
  catalog.forEach((item) => {
    const fallback = toNonNegativeInt(
      item.increment,
      item.unit === "sec" ? 5 : 1
    );
    result[item.key] = toNonNegativeInt(source[item.key], fallback);
  });
  return result;
};

export const hasAnyExerciseValue = (
  exercises = {},
  catalog = DEFAULT_EXERCISE_CATALOG
) => {
  return catalog.some((item) => toNonNegativeInt(exercises[item.key], 0) > 0);
};

export const buildNextDayExercises = (
  previousExercises = {},
  incrementsMap = {},
  catalog = DEFAULT_EXERCISE_CATALOG
) => {
  const prev = sanitizeExercisesForCatalog(previousExercises, catalog);
  if (!hasAnyExerciseValue(prev, catalog)) {
    return createEmptyExercises(catalog);
  }

  const inc = sanitizeIncrementsForCatalog(incrementsMap, catalog);
  const next = {};
  catalog.forEach((item) => {
    const prevVal = prev[item.key] || 0;
    // Only increment exercises that were actually logged (> 0) or present in prev
    next[item.key] = prevVal + (inc[item.key] ?? 0);
  });
  return next;
};

export const calculateCaloriesBurned = (
  exercises = {},
  catalog = DEFAULT_EXERCISE_CATALOG
) => {
  const factorByKey = new Map();
  DEFAULT_EXERCISE_CATALOG.forEach((item) => {
    factorByKey.set(item.key, item.calorieFactor);
  });
  catalog.forEach((item) => {
    if (item?.key) {
      factorByKey.set(
        item.key,
        Number.isFinite(Number(item.calorieFactor))
          ? Math.max(0, Number(item.calorieFactor))
          : item.unit === "sec"
            ? 0.07
            : 0.25
      );
    }
  });

  let total = 0;
  catalog.forEach((item) => {
    const count = toNonNegativeInt(exercises[item.key], 0);
    const factor = factorByKey.get(item.key) ?? 0.25;
    total += count * factor;
  });

  return Math.round(total);
};

export const areNumberMapsEqual = (
  a = {},
  b = {},
  catalog = DEFAULT_EXERCISE_CATALOG
) => {
  return catalog.every(
    (item) =>
      toNonNegativeInt(a?.[item.key], 0) === toNonNegativeInt(b?.[item.key], 0)
  );
};

export const formatIncrementBadge = (item, incrementValue) => {
  const val = toNonNegativeInt(
    incrementValue,
    toNonNegativeInt(item.increment, item.unit === "sec" ? 5 : 1)
  );
  return item.unit === "sec" ? `+${val}s` : `+${val}`;
};
