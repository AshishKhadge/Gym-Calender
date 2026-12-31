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

const toNonNegativeFloat = (value, fallback = 0.25) => {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return fallback;
  }
  return Math.min(50, Math.round(num * 1000) / 1000);
};

export const slugifyExerciseKey = (label, fallbackIndex = 0) => {
  const base = String(label || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return base || `exercise_${fallbackIndex}`;
};

export const sanitizeExerciseCatalog = (rawCatalog) => {
  if (!Array.isArray(rawCatalog)) {
    return DEFAULT_EXERCISE_CATALOG.map((item) => ({ ...item }));
  }

  const seenKeys = new Set();
  const sanitized = [];

  rawCatalog.slice(0, 30).forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const label = String(item.label || "").trim().slice(0, 40);
    if (!label) return;

    const unit = item.unit === "sec" ? "sec" : "reps";
    let key = String(item.key || "").trim() || slugifyExerciseKey(label, index);
    key = key.replace(/[^a-zA-Z0-9_-]/g, "_");
    if (!key) key = `exercise_${index}`;

    let uniqueKey = key;
    let suffix = 2;
    while (seenKeys.has(uniqueKey)) {
      uniqueKey = `${key}_${suffix}`;
      suffix += 1;
    }
    seenKeys.add(uniqueKey);

    const defaultFactor = unit === "sec" ? 0.07 : 0.25;
    sanitized.push({
      key: uniqueKey,
      label,
      unit,
      increment: toNonNegativeInt(item.increment, unit === "sec" ? 5 : 1),
      calorieFactor: toNonNegativeFloat(item.calorieFactor, defaultFactor),
    });
  });

  return sanitized;
};

export const sanitizeDynamicNumberMap = (rawMap = {}, allowedKeys = null) => {
  const source =
    rawMap instanceof Map
      ? Object.fromEntries(rawMap.entries())
      : rawMap && typeof rawMap === "object"
        ? rawMap
        : {};

  const result = {};
  Object.entries(source).forEach(([key, value]) => {
    if (allowedKeys && !allowedKeys.has(key)) return;
    result[key] = toNonNegativeInt(value, 0);
  });
  return result;
};

export const calculateCaloriesFromCatalog = (exercisesMap = {}, catalog = []) => {
  const factorByKey = new Map();
  DEFAULT_EXERCISE_CATALOG.forEach((item) => {
    factorByKey.set(item.key, item.calorieFactor);
  });
  catalog.forEach((item) => {
    if (item?.key) {
      factorByKey.set(
        item.key,
        toNonNegativeFloat(
          item.calorieFactor,
          item.unit === "sec" ? 0.07 : 0.25
        )
      );
    }
  });

  let total = 0;
  Object.entries(exercisesMap).forEach(([key, value]) => {
    const count = toNonNegativeInt(value, 0);
    const factor = factorByKey.get(key) ?? 0.25;
    total += count * factor;
  });

  return Math.round(total);
};
