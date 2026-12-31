import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FiCalendar,
  FiCheck,
  FiClock,
  FiEdit3,
  FiMinus,
  FiPlus,
  FiRotateCcw,
  FiSave,
  FiSliders,
  FiTrendingUp,
  FiX,
} from "react-icons/fi";
import { formatDisplayDate } from "../utils/calendarUtils";
import {
  DEFAULT_EXERCISE_CATALOG,
  areNumberMapsEqual,
  buildNextDayExercises,
  calculateCaloriesBurned,
  createEmptyExercises,
  createIncrementsFromCatalog,
  formatIncrementBadge,
  hasAnyExerciseValue,
  sanitizeExercisesForCatalog,
  sanitizeIncrementsForCatalog,
  sanitizeNumericInputText,
} from "../utils/workoutExercises";

const STATUS_BADGES = {
  completed: {
    label: "Workout Completed",
    classes: "border-[#22C55E]/50 bg-[#DCFCE7] text-[#166534]",
    dot: "bg-[#22C55E]",
  },
  missed: {
    label: "Workout Missed",
    classes: "border-[#EF4444]/50 bg-[#FEE2E2] text-[#991B1B]",
    dot: "bg-[#EF4444]",
  },
  pending: {
    label: "Pending Today",
    classes: "border-[#52ab98]/60 bg-[#52ab98]/15 text-[#2b6777]",
    dot: "bg-[#52ab98]",
  },
  upcoming: {
    label: "Upcoming",
    classes: "border-[#c8d8e4] bg-[#f2f2f2] text-[#64748B]",
    dot: "bg-[#94A3B8]",
  },
};

const toInputMap = (obj, catalog) => {
  const result = {};
  catalog.forEach((item) => {
    const val = obj?.[item.key] ?? 0;
    result[item.key] = val > 0 ? String(val) : "";
  });
  return result;
};

const toIncrementInputMap = (obj, catalog) => {
  const clean = sanitizeIncrementsForCatalog(obj, catalog);
  const result = {};
  catalog.forEach((item) => {
    result[item.key] = String(clean[item.key]);
  });
  return result;
};

const parseInputMap = (inputMap, catalog) => {
  const result = {};
  catalog.forEach((item) => {
    const raw = inputMap?.[item.key] ?? "";
    const parsed = parseInt(raw, 10);
    result[item.key] =
      Number.isFinite(parsed) && parsed > 0 ? Math.min(100000, parsed) : 0;
  });
  return result;
};

export default function WorkoutModal({
  selectedDate,
  status,
  workoutRecord,
  previousWorkout,
  userCatalog = DEFAULT_EXERCISE_CATALOG,
  isToday,
  isMutating,
  onClose,
  onComplete,
  onUndo,
  onOpenExerciseManager,
}) {
  const activeCatalog = useMemo(() => {
    if (
      workoutRecord?.status === "completed" &&
      Array.isArray(workoutRecord.exerciseSnapshot) &&
      workoutRecord.exerciseSnapshot.length > 0
    ) {
      return workoutRecord.exerciseSnapshot;
    }
    return Array.isArray(userCatalog) && userCatalog.length > 0
      ? userCatalog
      : DEFAULT_EXERCISE_CATALOG;
  }, [workoutRecord, userCatalog]);

  const [exerciseInputs, setExerciseInputs] = useState(() =>
    toInputMap(createEmptyExercises(activeCatalog), activeCatalog)
  );
  const [incrementInputs, setIncrementInputs] = useState(() =>
    toIncrementInputMap(
      createIncrementsFromCatalog(activeCatalog),
      activeCatalog
    )
  );
  const [applyNextDayIncrement, setApplyNextDayIncrement] = useState(true);
  const [showIncrementEditor, setShowIncrementEditor] = useState(false);

  const [notes, setNotes] = useState("");
  const [justCompleted, setJustCompleted] = useState(false);
  const [progressedFromDate, setProgressedFromDate] = useState(null);
  const hasUserEditedRef = useRef(false);

  useEffect(() => {
    hasUserEditedRef.current = false;
    setJustCompleted(false);
    setShowIncrementEditor(false);

    if (!selectedDate) {
      return;
    }

    if (workoutRecord?.status === "completed") {
      setExerciseInputs(
        toInputMap(
          sanitizeExercisesForCatalog(workoutRecord.exercises, activeCatalog),
          activeCatalog
        )
      );
      setIncrementInputs(
        toIncrementInputMap(
          sanitizeIncrementsForCatalog(workoutRecord.increments, activeCatalog),
          activeCatalog
        )
      );
      setNotes(workoutRecord.notes || "");
      setProgressedFromDate(null);
      setApplyNextDayIncrement(false);
      return;
    }

    const catalogIncrements = createIncrementsFromCatalog(activeCatalog);
    const mergedIncrements = previousWorkout?.increments
      ? sanitizeIncrementsForCatalog(
          { ...catalogIncrements, ...previousWorkout.increments },
          activeCatalog
        )
      : catalogIncrements;

    // Prefer user's latest catalog increments when user configured them in Manage Exercises
    const effectiveIncrements = sanitizeIncrementsForCatalog(
      catalogIncrements,
      activeCatalog
    );
    setIncrementInputs(toIncrementInputMap(effectiveIncrements, activeCatalog));

    if (
      previousWorkout &&
      hasAnyExerciseValue(previousWorkout.exercises, activeCatalog)
    ) {
      setApplyNextDayIncrement(true);
      setExerciseInputs(
        toInputMap(
          buildNextDayExercises(
            previousWorkout.exercises,
            effectiveIncrements,
            activeCatalog
          ),
          activeCatalog
        )
      );
      setProgressedFromDate(previousWorkout.date);
    } else {
      setApplyNextDayIncrement(true);
      setExerciseInputs(
        toInputMap(createEmptyExercises(activeCatalog), activeCatalog)
      );
      setProgressedFromDate(null);
    }
    setNotes("");
    void mergedIncrements;
  }, [selectedDate, workoutRecord, activeCatalog]);

  // Apply async previousWorkout progression or catalog updates before user edits
  useEffect(() => {
    if (
      !selectedDate ||
      workoutRecord?.status === "completed" ||
      hasUserEditedRef.current
    ) {
      return;
    }

    const catalogIncrements = createIncrementsFromCatalog(activeCatalog);
    setIncrementInputs(toIncrementInputMap(catalogIncrements, activeCatalog));

    if (
      previousWorkout &&
      hasAnyExerciseValue(previousWorkout.exercises, activeCatalog)
    ) {
      setExerciseInputs(
        toInputMap(
          applyNextDayIncrement
            ? buildNextDayExercises(
                previousWorkout.exercises,
                catalogIncrements,
                activeCatalog
              )
            : sanitizeExercisesForCatalog(
                previousWorkout.exercises,
                activeCatalog
              ),
          activeCatalog
        )
      );
      setProgressedFromDate(previousWorkout.date);
    } else {
      setExerciseInputs(
        toInputMap(createEmptyExercises(activeCatalog), activeCatalog)
      );
      setProgressedFromDate(null);
    }
  }, [
    selectedDate,
    workoutRecord,
    previousWorkout,
    applyNextDayIncrement,
    activeCatalog,
  ]);

  useEffect(() => {
    if (!selectedDate) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedDate, onClose]);

  const exercises = useMemo(
    () => parseInputMap(exerciseInputs, activeCatalog),
    [exerciseInputs, activeCatalog]
  );

  const increments = useMemo(
    () => parseInputMap(incrementInputs, activeCatalog),
    [incrementInputs, activeCatalog]
  );

  const isCompleted = status === "completed";
  const isUpcoming = status === "upcoming";
  const badge = STATUS_BADGES[status] || STATUS_BADGES.upcoming;
  const hasPreviousExercises = Boolean(
    previousWorkout &&
      hasAnyExerciseValue(previousWorkout.exercises, activeCatalog)
  );

  const estimatedCalories = useMemo(
    () => calculateCaloriesBurned(exercises, activeCatalog),
    [exercises, activeCatalog]
  );

  const trimmedNotes = notes.trim();
  const savedNotes = (workoutRecord?.notes || "").trim();
  const hasNotesChanged = trimmedNotes !== savedNotes;
  const hasExercisesChanged = !areNumberMapsEqual(
    exercises,
    workoutRecord?.exercises,
    activeCatalog
  );
  const hasIncrementsChanged = !areNumberMapsEqual(
    increments,
    workoutRecord?.increments,
    activeCatalog
  );
  const hasChanges =
    hasNotesChanged || hasExercisesChanged || hasIncrementsChanged;

  const handleExerciseTextChange = (key, rawValue) => {
    hasUserEditedRef.current = true;
    const cleaned = sanitizeNumericInputText(rawValue);
    setExerciseInputs((prev) => ({ ...prev, [key]: cleaned }));
  };

  const handleExerciseFocus = (key) => {
    setExerciseInputs((prev) => {
      if (prev[key] === "0") {
        return { ...prev, [key]: "" };
      }
      return prev;
    });
  };

  const handleStepExercise = (key, delta) => {
    hasUserEditedRef.current = true;
    setExerciseInputs((prev) => {
      const current = parseInt(prev[key], 10) || 0;
      const next = Math.max(0, Math.min(100000, current + delta));
      return { ...prev, [key]: next > 0 ? String(next) : "" };
    });
  };

  const handleIncrementTextChange = (key, rawValue) => {
    const cleaned = sanitizeNumericInputText(rawValue);
    const updatedMap = { ...incrementInputs, [key]: cleaned };
    setIncrementInputs(updatedMap);

    if (
      !isCompleted &&
      hasPreviousExercises &&
      applyNextDayIncrement &&
      !hasUserEditedRef.current
    ) {
      const parsedInc = parseInputMap(updatedMap, activeCatalog);
      setExerciseInputs(
        toInputMap(
          buildNextDayExercises(
            previousWorkout.exercises,
            parsedInc,
            activeCatalog
          ),
          activeCatalog
        )
      );
    }
  };

  const handleIncrementFocus = (key) => {
    setIncrementInputs((prev) => {
      if (prev[key] === "0") {
        return { ...prev, [key]: "" };
      }
      return prev;
    });
  };

  const handleToggleAutoIncrement = () => {
    if (!hasPreviousExercises || isUpcoming || isMutating) return;
    const nextEnabled = !applyNextDayIncrement;
    setApplyNextDayIncrement(nextEnabled);
    hasUserEditedRef.current = false;

    if (nextEnabled) {
      setExerciseInputs(
        toInputMap(
          buildNextDayExercises(
            previousWorkout.exercises,
            increments,
            activeCatalog
          ),
          activeCatalog
        )
      );
    } else {
      setExerciseInputs(
        toInputMap(
          sanitizeExercisesForCatalog(previousWorkout.exercises, activeCatalog),
          activeCatalog
        )
      );
    }
  };

  const handleResetCatalogIncrements = () => {
    const defaults = createIncrementsFromCatalog(activeCatalog);
    setIncrementInputs(toIncrementInputMap(defaults, activeCatalog));

    if (
      !isCompleted &&
      hasPreviousExercises &&
      applyNextDayIncrement &&
      !hasUserEditedRef.current
    ) {
      setExerciseInputs(
        toInputMap(
          buildNextDayExercises(
            previousWorkout.exercises,
            defaults,
            activeCatalog
          ),
          activeCatalog
        )
      );
    }
  };

  const handleMarkComplete = async () => {
    setJustCompleted(true);
    await onComplete(
      selectedDate,
      trimmedNotes,
      exercises,
      increments,
      activeCatalog
    );
  };

  const handleUndo = async () => {
    setJustCompleted(false);
    await onUndo(selectedDate);
  };

  return (
    <AnimatePresence>
      {selectedDate && (
        <motion.div
          key="workout-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#2b6777]/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            key="workout-modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="workout-modal-title"
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#c8d8e4] bg-[#ffffff] p-4 pb-6 shadow-2xl sm:rounded-3xl sm:p-6"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#c8d8e4] sm:hidden"
            />

            <div
              className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b ${
                isCompleted
                  ? "from-[#DCFCE7]/70"
                  : status === "missed"
                    ? "from-[#FEE2E2]/70"
                    : "from-[#c8d8e4]/40"
              } to-transparent`}
            />

            {/* Header */}
            <div className="relative z-10 flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#c8d8e4] bg-[#f2f2f2] px-2.5 py-1 font-mono-num text-xs font-semibold text-[#2b6777]">
                    <FiCalendar className="h-3.5 w-3.5 text-[#52ab98]" />
                    {selectedDate}
                  </span>
                  {isToday && (
                    <span className="rounded-full bg-[#2b6777] px-2.5 py-0.5 text-[11px] font-semibold text-[#ffffff]">
                      Today
                    </span>
                  )}
                </div>

                <h2
                  id="workout-modal-title"
                  className="mt-2 text-lg font-bold tracking-tight text-[#2b6777] sm:text-xl"
                >
                  {formatDisplayDate(selectedDate)}
                </h2>
              </div>

              <motion.button
                type="button"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                onClick={onClose}
                aria-label="Close modal"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#c8d8e4] bg-[#f2f2f2] text-[#2b6777] transition-colors hover:border-[#52ab98] hover:bg-[#c8d8e4]/35"
              >
                <FiX className="h-4 w-4" />
              </motion.button>
            </div>

            {/* Status + Calories summary bar */}
            <div className="relative z-10 mt-3.5 grid grid-cols-2 gap-2.5">
              <div className="flex flex-col justify-between rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] px-3.5 py-2.5">
                <span className="text-[11px] font-semibold text-[#2b6777]/75">
                  Status
                </span>
                <span
                  className={`mt-1 inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.classes}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                  {badge.label}
                </span>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] px-3.5 py-2.5">
                <span className="text-[11px] font-semibold text-[#2b6777]/75">
                  Calories Burned
                </span>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="font-mono-num text-lg font-bold text-[#2b6777]">
                    🔥 {estimatedCalories}
                  </span>
                  <span className="text-xs font-semibold text-[#52ab98]">
                    kcal
                  </span>
                </div>
              </div>
            </div>

            {/* Progressive overload banner when previous record exists */}
            {progressedFromDate && !isCompleted && !isUpcoming && (
              <div className="relative z-10 mt-3 flex items-start gap-2 rounded-2xl border border-[#c8d8e4] bg-[#c8d8e4]/35 px-3.5 py-2.5 text-xs text-[#2b6777]">
                <FiTrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-[#52ab98]" />
                <span>
                  {applyNextDayIncrement ? (
                    <>
                      Loaded from{" "}
                      <strong className="font-mono-num">
                        {progressedFromDate}
                      </strong>{" "}
                      with your daily increments applied.
                    </>
                  ) : (
                    <>
                      Showing exact numbers from{" "}
                      <strong className="font-mono-num">
                        {progressedFromDate}
                      </strong>{" "}
                      (next-day increment off).
                    </>
                  )}
                </span>
              </div>
            )}

            {/* Completion celebration micro-animation */}
            <AnimatePresence>
              {(isCompleted || justCompleted) && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: "auto", marginTop: 12 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  className="relative z-10 overflow-hidden"
                >
                  <div className="flex items-center gap-3 rounded-2xl border border-[#22C55E]/50 bg-[#DCFCE7] px-3.5 py-2.5">
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 420, damping: 20 }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#22C55E]/25 text-[#16A34A]"
                    >
                      <FiCheck className="h-3.5 w-3.5 stroke-[2.5]" />
                    </motion.div>
                    <p className="text-xs font-semibold text-[#166534]">
                      Session saved to your account ({estimatedCalories} kcal burned).
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Exercise Header + Controls */}
            <div className="relative z-10 mt-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-wide text-[#2b6777]">
                  Workout Exercises
                </span>

                {!isUpcoming && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!isCompleted && hasPreviousExercises && (
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={handleToggleAutoIncrement}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                          applyNextDayIncrement
                            ? "border-[#2b6777] bg-[#2b6777] text-[#ffffff]"
                            : "border-[#c8d8e4] bg-[#f2f2f2] text-[#2b6777] hover:border-[#52ab98]"
                        }`}
                      >
                        <FiTrendingUp className="h-3 w-3" />
                        +Inc: {applyNextDayIncrement ? "ON" : "OFF"}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => setShowIncrementEditor((prev) => !prev)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                        showIncrementEditor
                          ? "border-[#52ab98] bg-[#52ab98] text-[#ffffff]"
                          : "border-[#c8d8e4] bg-[#f2f2f2] text-[#2b6777] hover:border-[#52ab98]"
                      }`}
                    >
                      <FiSliders className="h-3 w-3" />
                      Increments
                    </button>

                    {onOpenExerciseManager && (
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={onOpenExerciseManager}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#c8d8e4] bg-[#ffffff] px-2 py-1 text-[11px] font-semibold text-[#2b6777] transition-colors hover:border-[#52ab98] hover:bg-[#c8d8e4]/25"
                      >
                        <FiEdit3 className="h-3 w-3 text-[#52ab98]" />
                        Edit List
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Expandable Next-Day Increment Numbers Editor */}
              <AnimatePresence>
                {showIncrementEditor && !isUpcoming && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                    animate={{ opacity: 1, height: "auto", marginBottom: 12 }}
                    exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] p-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#2b6777]">
                          Session Increment Numbers
                        </span>
                        <button
                          type="button"
                          onClick={handleResetCatalogIncrements}
                          className="cursor-pointer text-[11px] font-semibold text-[#52ab98] underline-offset-2 hover:text-[#2b6777] hover:underline"
                        >
                          Reset to Plan
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {activeCatalog.map((item) => (
                          <div
                            key={`inc-${item.key}`}
                            className="flex items-center justify-between gap-1.5 rounded-xl border border-[#c8d8e4] bg-[#ffffff] px-2.5 py-1.5"
                          >
                            <label
                              htmlFor={`inc-input-${item.key}`}
                              className="truncate text-[11px] font-medium text-[#2b6777]"
                            >
                              {item.label}
                            </label>
                            <div className="flex shrink-0 items-center gap-0.5">
                              <span className="text-[11px] font-bold text-[#52ab98]">
                                +
                              </span>
                              <input
                                id={`inc-input-${item.key}`}
                                type="text"
                                inputMode="numeric"
                                placeholder="0"
                                disabled={isMutating}
                                value={incrementInputs[item.key] ?? ""}
                                onFocus={() => handleIncrementFocus(item.key)}
                                onChange={(e) =>
                                  handleIncrementTextChange(
                                    item.key,
                                    e.target.value
                                  )
                                }
                                className="font-mono-num w-10 rounded-md border border-[#c8d8e4] bg-[#f2f2f2] px-1 py-0.5 text-center text-sm font-bold text-[#2b6777] placeholder-[#94A3B8] focus:border-[#52ab98] focus:bg-[#ffffff] focus:outline-none sm:text-xs"
                              />
                              {item.unit === "sec" && (
                                <span className="text-[10px] text-[#64748B]">
                                  s
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Exercise Inputs Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                {activeCatalog.map((item) => {
                  const rawInput = exerciseInputs[item.key] ?? "";
                  const numericValue = exercises[item.key] ?? 0;
                  const stepDelta =
                    increments[item.key] ||
                    item.increment ||
                    (item.unit === "sec" ? 5 : 1);
                  const factor = Number.isFinite(Number(item.calorieFactor))
                    ? Number(item.calorieFactor)
                    : item.unit === "sec"
                      ? 0.07
                      : 0.25;

                  return (
                    <div
                      key={item.key}
                      className="rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] p-2.5 transition-colors focus-within:border-[#52ab98] focus-within:bg-[#ffffff]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <label
                          htmlFor={`exercise-${item.key}`}
                          className="truncate text-xs font-semibold text-[#2b6777]"
                        >
                          {item.label}
                        </label>
                        <span className="shrink-0 rounded-md bg-[#c8d8e4]/60 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#2b6777]">
                          {formatIncrementBadge(item, increments[item.key])}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center gap-1">
                        <button
                          type="button"
                          disabled={
                            isUpcoming || isMutating || numericValue <= 0
                          }
                          onClick={() =>
                            handleStepExercise(item.key, -stepDelta)
                          }
                          aria-label={`Decrease ${item.label}`}
                          className="flex h-8 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#c8d8e4] bg-[#ffffff] text-[#2b6777] transition-colors hover:border-[#52ab98] hover:bg-[#c8d8e4]/30 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <FiMinus className="h-3 w-3" />
                        </button>

                        <div className="relative min-w-0 flex-1">
                          <input
                            id={`exercise-${item.key}`}
                            type="text"
                            inputMode="numeric"
                            placeholder="0"
                            disabled={isUpcoming || isMutating}
                            value={rawInput}
                            onFocus={() => handleExerciseFocus(item.key)}
                            onChange={(e) =>
                              handleExerciseTextChange(item.key, e.target.value)
                            }
                            className="font-mono-num h-8 w-full rounded-lg border border-[#c8d8e4] bg-[#ffffff] px-1.5 text-center text-base font-bold text-[#2b6777] placeholder-[#94A3B8] focus:border-[#52ab98] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                          />
                        </div>

                        <button
                          type="button"
                          disabled={isUpcoming || isMutating}
                          onClick={() =>
                            handleStepExercise(item.key, stepDelta)
                          }
                          aria-label={`Increase ${item.label}`}
                          className="flex h-8 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#c8d8e4] bg-[#ffffff] text-[#2b6777] transition-colors hover:border-[#52ab98] hover:bg-[#c8d8e4]/30 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <FiPlus className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-[#64748B]">
                        <span>{item.unit}</span>
                        <span className="font-mono-num text-[#52ab98]">
                          ~{Math.round(numericValue * factor)} kcal
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Optional workout notes */}
            <div className="relative z-10 mt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="workout-notes"
                  className="text-xs font-semibold text-[#2b6777]"
                >
                  Additional Notes (Optional)
                </label>
                <span className="font-mono-num text-[11px] text-[#64748B]">
                  {notes.length}/500
                </span>
              </div>
              <textarea
                id="workout-notes"
                rows={2}
                maxLength={500}
                disabled={isUpcoming || isMutating}
                value={notes}
                onChange={(e) => {
                  hasUserEditedRef.current = true;
                  setNotes(e.target.value);
                }}
                placeholder={
                  isUpcoming
                    ? "Notes unlock when this date arrives."
                    : "How did the session feel? Any PRs or extra cardio..."
                }
                className="w-full resize-none rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] px-3.5 py-2.5 text-base text-[#2b6777] placeholder-[#94A3B8] transition-colors focus:border-[#52ab98] focus:bg-[#ffffff] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
              />
            </div>

            {/* Upcoming date notice */}
            {isUpcoming && (
              <div className="relative z-10 mt-3 flex items-center gap-2 rounded-xl border border-[#c8d8e4] bg-[#f2f2f2] px-3 py-2 text-xs text-[#2b6777]">
                <FiClock className="h-4 w-4 shrink-0 text-[#52ab98]" />
                <span>
                  Future dates stay pending until the day arrives.
                </span>
              </div>
            )}

            {/* Action buttons */}
            <div className="relative z-10 mt-4 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              {isCompleted ? (
                <>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    disabled={isMutating}
                    onClick={handleUndo}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#FEE2E2] px-4 py-2.5 text-sm font-semibold text-[#991B1B] transition-colors hover:bg-[#FECACA] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <FiRotateCcw className="h-4 w-4" />
                    Undo Completion
                  </motion.button>

                  {hasChanges && (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      disabled={isMutating}
                      onClick={handleMarkComplete}
                      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2b6777] px-4 py-2.5 text-sm font-semibold text-[#ffffff] shadow-md shadow-[#2b6777]/20 transition-colors hover:bg-[#52ab98] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <FiSave className="h-4 w-4" />
                      Save Changes
                    </motion.button>
                  )}
                </>
              ) : (
                <motion.button
                  type="button"
                  whileHover={!isUpcoming ? { scale: 1.02 } : undefined}
                  whileTap={!isUpcoming ? { scale: 0.98 } : undefined}
                  disabled={isUpcoming || isMutating}
                  onClick={handleMarkComplete}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2b6777] px-5 py-2.5 text-sm font-semibold text-[#ffffff] shadow-md shadow-[#2b6777]/25 transition-colors hover:bg-[#52ab98] disabled:cursor-not-allowed disabled:bg-[#f2f2f2] disabled:text-[#94A3B8] disabled:shadow-none sm:w-auto"
                >
                  <FiCheck className="h-4 w-4 stroke-[2.5]" />
                  {isMutating ? "Saving..." : "Mark as Completed"}
                </motion.button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
