const EXERCISE_CALORIE_FACTORS = {
  pushups: 0.35,
  squats: 0.4,
  mountainClimbers: 0.25,
  planks: 0.07, // per second
  abs: 0.25,
  jumpingJacks: 0.2,
};

export const DEFAULT_INCREMENTS = {
  pushups: 1,
  squats: 1,
  mountainClimbers: 2,
  planks: 5,
  abs: 2,
  jumpingJacks: 2,
};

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
  return {
    pushups: toNonNegativeInt(source.pushups, DEFAULT_INCREMENTS.pushups),
    squats: toNonNegativeInt(source.squats, DEFAULT_INCREMENTS.squats),
    mountainClimbers: toNonNegativeInt(
      source.mountainClimbers,
      DEFAULT_INCREMENTS.mountainClimbers
    ),
    planks: toNonNegativeInt(source.planks, DEFAULT_INCREMENTS.planks),
    abs: toNonNegativeInt(source.abs, DEFAULT_INCREMENTS.abs),
    jumpingJacks: toNonNegativeInt(
      source.jumpingJacks,
      DEFAULT_INCREMENTS.jumpingJacks
    ),
  };
};

export const calculateCaloriesBurned = (exercises) => {
  const clean = sanitizeExercises(exercises);
  const total =
    clean.pushups * EXERCISE_CALORIE_FACTORS.pushups +
    clean.squats * EXERCISE_CALORIE_FACTORS.squats +
    clean.mountainClimbers * EXERCISE_CALORIE_FACTORS.mountainClimbers +
    clean.planks * EXERCISE_CALORIE_FACTORS.planks +
    clean.abs * EXERCISE_CALORIE_FACTORS.abs +
    clean.jumpingJacks * EXERCISE_CALORIE_FACTORS.jumpingJacks;

  return Math.round(total);
};
