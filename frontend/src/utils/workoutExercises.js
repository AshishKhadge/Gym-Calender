export const EXERCISE_CONFIG = [
  {
    key: "pushups",
    label: "Pushups",
    unit: "reps",
    defaultIncrement: 1,
    calorieFactor: 0.35,
  },
  {
    key: "squats",
    label: "Squats",
    unit: "reps",
    defaultIncrement: 1,
    calorieFactor: 0.4,
  },
  {
    key: "mountainClimbers",
    label: "Mountain Climbs",
    unit: "reps",
    defaultIncrement: 2,
    calorieFactor: 0.25,
  },
  {
    key: "planks",
    label: "Planks",
    unit: "sec",
    defaultIncrement: 5,
    calorieFactor: 0.07,
  },
  {
    key: "abs",
    label: "Abs",
    unit: "reps",
    defaultIncrement: 2,
    calorieFactor: 0.25,
  },
  {
    key: "jumpingJacks",
    label: "Jumping Jacks",
    unit: "reps",
    defaultIncrement: 2,
    calorieFactor: 0.2,
  },
];

export const createEmptyExercises = () => ({
  pushups: 0,
  squats: 0,
  mountainClimbers: 0,
  planks: 0,
  abs: 0,
  jumpingJacks: 0,
});

export const createDefaultIncrements = () => ({
  pushups: 1,
  squats: 1,
  mountainClimbers: 2,
  planks: 5,
  abs: 2,
  jumpingJacks: 2,
});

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

export const sanitizeExercises = (raw = {}) => {
  const source = raw && typeof raw === "object" ? raw : {};
  return {
    pushups: toNonNegativeInt(source.pushups, 0),
    squats: toNonNegativeInt(source.squats, 0),
    mountainClimbers: toNonNegativeInt(source.mountainClimbers, 0),
    planks: toNonNegativeInt(source.planks, 0),
    abs: toNonNegativeInt(source.abs, 0),
    jumpingJacks: toNonNegativeInt(source.jumpingJacks, 0),
  };
};

export const sanitizeIncrements = (raw = {}) => {
  const source = raw && typeof raw === "object" ? raw : {};
  const defaults = createDefaultIncrements();
  return {
    pushups: toNonNegativeInt(source.pushups, defaults.pushups),
    squats: toNonNegativeInt(source.squats, defaults.squats),
    mountainClimbers: toNonNegativeInt(
      source.mountainClimbers,
      defaults.mountainClimbers
    ),
    planks: toNonNegativeInt(source.planks, defaults.planks),
    abs: toNonNegativeInt(source.abs, defaults.abs),
    jumpingJacks: toNonNegativeInt(source.jumpingJacks, defaults.jumpingJacks),
  };
};

export const hasAnyExerciseValue = (exercises) => {
  const clean = sanitizeExercises(exercises);
  return EXERCISE_CONFIG.some(({ key }) => clean[key] > 0);
};

export const buildNextDayExercises = (
  previousExercises,
  customIncrements = createDefaultIncrements()
) => {
  const prev = sanitizeExercises(previousExercises);
  if (!hasAnyExerciseValue(prev)) {
    return createEmptyExercises();
  }

  const inc = sanitizeIncrements(customIncrements);
  const next = {};
  EXERCISE_CONFIG.forEach(({ key }) => {
    next[key] = prev[key] + inc[key];
  });
  return next;
};

export const calculateCaloriesBurned = (exercises) => {
  const clean = sanitizeExercises(exercises);
  const total = EXERCISE_CONFIG.reduce(
    (sum, { key, calorieFactor }) => sum + clean[key] * calorieFactor,
    0
  );
  return Math.round(total);
};

export const areExercisesEqual = (a, b) => {
  const cleanA = sanitizeExercises(a);
  const cleanB = sanitizeExercises(b);
  return EXERCISE_CONFIG.every(({ key }) => cleanA[key] === cleanB[key]);
};

export const areIncrementsEqual = (a, b) => {
  const cleanA = sanitizeIncrements(a);
  const cleanB = sanitizeIncrements(b);
  return EXERCISE_CONFIG.every(({ key }) => cleanA[key] === cleanB[key]);
};

export const formatIncrementBadge = (item, incrementValue) => {
  const val = toNonNegativeInt(incrementValue, item.defaultIncrement);
  return item.unit === "sec" ? `+${val}s` : `+${val}`;
};
