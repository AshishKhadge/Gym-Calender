import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FiAlertCircle,
  FiChevronLeft,
  FiChevronRight,
  FiLogOut,
  FiRefreshCw,
  FiSliders,
} from "react-icons/fi";
import {
  clearStoredToken,
  fetchCurrentUser,
  fetchLatestWorkoutBefore,
  fetchWorkoutsByMonth,
  getStoredToken,
  getStoredUser,
  markWorkoutCompleted,
  setStoredUser,
  undoWorkoutCompletion,
  updateUserExerciseCatalog,
} from "./api/workoutsApi";
import AuthPage from "./components/AuthPage";
import CalendarDayCard from "./components/CalendarDayCard";
import ExerciseManagerModal from "./components/ExerciseManagerModal";
import StatsSection from "./components/StatsSection";
import WorkoutModal from "./components/WorkoutModal";
import {
  WEEKDAYS_FULL,
  WEEKDAYS_SHORT,
  buildMonthGrid,
  computeCurrentStreak,
  computeMonthlyStats,
  formatMonthKey,
  formatMonthTitle,
  getCurrentYearMonth,
  getDayStatus,
  getLocalTodayString,
  shiftMonth,
} from "./utils/calendarUtils";
import {
  DEFAULT_EXERCISE_CATALOG,
  calculateCaloriesBurned,
} from "./utils/workoutExercises";

const monthTransitionVariants = {
  enter: (direction) => ({
    opacity: 0,
    x: direction >= 0 ? 28 : -28,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
  },
  exit: (direction) => ({
    opacity: 0,
    x: direction >= 0 ? -28 : 28,
    transition: { duration: 0.2, ease: [0.4, 0, 1, 1] },
  }),
};

export default function App() {
  const [user, setUser] = useState(() =>
    getStoredToken() ? getStoredUser() : null
  );
  const [isCheckingAuth, setIsCheckingAuth] = useState(() =>
    Boolean(getStoredToken()) && !getStoredUser()
  );

  const [todayStr, setTodayStr] = useState(() => getLocalTodayString());
  const [viewDate, setViewDate] = useState(() => getCurrentYearMonth());
  const [direction, setDirection] = useState(0);

  const [workoutsByDate, setWorkoutsByDate] = useState({});
  const [isLoadingMonth, setIsLoadingMonth] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [actionError, setActionError] = useState("");

  const [selectedDate, setSelectedDate] = useState(null);
  const [previousWorkout, setPreviousWorkout] = useState(null);
  const [isExerciseManagerOpen, setIsExerciseManagerOpen] = useState(false);
  const [mutatingDates, setMutatingDates] = useState({});
  const mutatingRef = useRef(new Set());

  const activeMonthKey = formatMonthKey(viewDate.year, viewDate.month);
  const currentSystemMonth = getCurrentYearMonth();
  const isCurrentMonthView =
    viewDate.year === currentSystemMonth.year &&
    viewDate.month === currentSystemMonth.month;

  const userCatalog = useMemo(() => {
    return Array.isArray(user?.exerciseCatalog) &&
      user.exerciseCatalog.length > 0
      ? user.exerciseCatalog
      : DEFAULT_EXERCISE_CATALOG;
  }, [user]);

  // Keep existing session active until explicit logout (refresh profile in background; only clear on 401)
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setIsCheckingAuth(false);
      return;
    }

    let cancelled = false;
    fetchCurrentUser()
      .then((currentUser) => {
        if (!cancelled) {
          setUser(currentUser);
          setStoredUser(currentUser);
        }
      })
      .catch((error) => {
        if (error?.response?.status === 401) {
          clearStoredToken();
          if (!cancelled) {
            setUser(null);
          }
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsCheckingAuth(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Keep local todayStr fresh across midnight or tab reactivation
  useEffect(() => {
    const syncToday = () => {
      const latest = getLocalTodayString();
      setTodayStr((prev) => (prev === latest ? prev : latest));
    };

    const intervalId = setInterval(syncToday, 60_000);
    window.addEventListener("focus", syncToday);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", syncToday);
    };
  }, []);

  const handleLogout = useCallback(() => {
    clearStoredToken();
    setUser(null);
    setWorkoutsByDate({});
    setSelectedDate(null);
    setPreviousWorkout(null);
    setIsExerciseManagerOpen(false);
    setFetchError("");
    setActionError("");
  }, []);

  // Load workouts for the active month for the logged-in user
  const loadMonthWorkouts = useCallback(
    async (monthKey) => {
      if (!user) return;
      setIsLoadingMonth(true);
      setFetchError("");

      try {
        const records = await fetchWorkoutsByMonth(monthKey);

        setWorkoutsByDate((prev) => {
          const next = { ...prev };
          Object.keys(next).forEach((dateKey) => {
            if (dateKey.startsWith(`${monthKey}-`)) {
              delete next[dateKey];
            }
          });
          records.forEach((record) => {
            next[record.date] = record;
          });
          return next;
        });
      } catch (error) {
        if (error?.response?.status === 401) {
          handleLogout();
          return;
        }
        const message =
          error?.response?.data?.error ||
          error?.message ||
          "Unable to load workouts from the server.";
        setFetchError(message);
      } finally {
        setIsLoadingMonth(false);
      }
    },
    [user, handleLogout]
  );

  // Hydrate streak history across month boundaries
  const loadStreakContext = useCallback(
    async (currentTodayStr) => {
      if (!user) return;
      try {
        const [y, m] = currentTodayStr.split("-").map(Number);
        let cursor = shiftMonth(y, m, 0);
        const collected = {};

        for (let i = 0; i < 6; i += 1) {
          const key = formatMonthKey(cursor.year, cursor.month);
          const records = await fetchWorkoutsByMonth(key);
          records.forEach((record) => {
            collected[record.date] = record;
          });

          const firstOfMonth = `${key}-01`;
          const hasFirstCompleted =
            collected[firstOfMonth]?.status === "completed";
          if (!hasFirstCompleted) {
            break;
          }
          cursor = shiftMonth(cursor.year, cursor.month, -1);
        }

        if (Object.keys(collected).length > 0) {
          setWorkoutsByDate((prev) => ({ ...prev, ...collected }));
        }
      } catch {
        // Primary month loader handles errors
      }
    },
    [user]
  );

  useEffect(() => {
    if (user) {
      loadMonthWorkouts(activeMonthKey);
    }
  }, [user, activeMonthKey, loadMonthWorkouts]);

  useEffect(() => {
    if (user) {
      loadStreakContext(todayStr);
    }
  }, [user, todayStr, loadStreakContext]);

  // Resolve the most recent completed workout before selectedDate
  useEffect(() => {
    if (!user || !selectedDate) {
      setPreviousWorkout(null);
      return;
    }

    const currentRecord = workoutsByDate[selectedDate];
    if (currentRecord?.status === "completed") {
      setPreviousWorkout(null);
      return;
    }

    const localPreviousDates = Object.keys(workoutsByDate)
      .filter(
        (dateKey) =>
          dateKey < selectedDate &&
          workoutsByDate[dateKey]?.status === "completed"
      )
      .sort();

    if (localPreviousDates.length > 0) {
      const latestLocal =
        workoutsByDate[localPreviousDates[localPreviousDates.length - 1]];
      setPreviousWorkout(latestLocal);
    } else {
      setPreviousWorkout(null);
    }

    let isCancelled = false;
    fetchLatestWorkoutBefore(selectedDate)
      .then((serverLatest) => {
        if (!isCancelled && serverLatest) {
          setPreviousWorkout((prev) => {
            if (!prev || serverLatest.date >= prev.date) {
              return serverLatest;
            }
            return prev;
          });
        }
      })
      .catch(() => {
        // Fallback to local state
      });

    return () => {
      isCancelled = true;
    };
  }, [user, selectedDate, workoutsByDate]);

  const handleAuthSuccess = (authenticatedUser) => {
    setWorkoutsByDate({});
    setSelectedDate(null);
    setPreviousWorkout(null);
    setFetchError("");
    setActionError("");
    setUser(authenticatedUser);
  };

  const handleSaveExerciseCatalog = async (nextCatalog) => {
    const data = await updateUserExerciseCatalog(nextCatalog);
    setUser((prev) => {
      const updated = {
        ...prev,
        exerciseCatalog: data.exerciseCatalog,
      };
      setStoredUser(updated);
      return updated;
    });
  };

  const handlePrevMonth = () => {
    setDirection(-1);
    setViewDate((prev) => shiftMonth(prev.year, prev.month, -1));
  };

  const handleNextMonth = () => {
    setDirection(1);
    setViewDate((prev) => shiftMonth(prev.year, prev.month, 1));
  };

  const handleGoToday = () => {
    const now = getCurrentYearMonth();
    if (now.year === viewDate.year && now.month === viewDate.month) {
      return;
    }
    const isForward =
      now.year > viewDate.year ||
      (now.year === viewDate.year && now.month > viewDate.month);
    setDirection(isForward ? 1 : -1);
    setViewDate(now);
  };

  const setDateMutating = (dateStr, active) => {
    if (active) {
      mutatingRef.current.add(dateStr);
    } else {
      mutatingRef.current.delete(dateStr);
    }
    setMutatingDates((prev) => {
      const next = { ...prev };
      if (active) {
        next[dateStr] = true;
      } else {
        delete next[dateStr];
      }
      return next;
    });
  };

  const handleCompleteWorkout = async (
    dateStr,
    notes = "",
    exercises = {},
    increments = {},
    exerciseSnapshot = userCatalog
  ) => {
    if (dateStr > todayStr || mutatingRef.current.has(dateStr)) {
      return;
    }

    setActionError("");
    const previousRecord = workoutsByDate[dateStr];
    const caloriesBurned = calculateCaloriesBurned(exercises, exerciseSnapshot);

    const optimisticRecord = {
      date: dateStr,
      status: "completed",
      exercises,
      increments,
      exerciseSnapshot,
      caloriesBurned,
      notes,
      completedAt: previousRecord?.completedAt || new Date().toISOString(),
    };

    setWorkoutsByDate((prev) => ({
      ...prev,
      [dateStr]: optimisticRecord,
    }));
    setDateMutating(dateStr, true);

    try {
      const savedWorkout = await markWorkoutCompleted({
        date: dateStr,
        notes,
        exercises,
        increments,
        exerciseSnapshot,
      });
      setWorkoutsByDate((prev) => ({
        ...prev,
        [dateStr]: savedWorkout,
      }));
      setSelectedDate(null);
    } catch (error) {
      if (error?.response?.status === 401) {
        handleLogout();
        return;
      }
      setWorkoutsByDate((prev) => {
        const rolledBack = { ...prev };
        if (previousRecord) {
          rolledBack[dateStr] = previousRecord;
        } else {
          delete rolledBack[dateStr];
        }
        return rolledBack;
      });
      setActionError(
        error?.response?.data?.error ||
          "Failed to save workout. Changes were reverted."
      );
    } finally {
      setDateMutating(dateStr, false);
    }
  };

  const handleUndoWorkout = async (dateStr) => {
    if (mutatingRef.current.has(dateStr)) {
      return;
    }

    setActionError("");
    const previousRecord = workoutsByDate[dateStr];

    setWorkoutsByDate((prev) => {
      const next = { ...prev };
      delete next[dateStr];
      return next;
    });
    setDateMutating(dateStr, true);

    try {
      await undoWorkoutCompletion(dateStr);
      setSelectedDate(null);
    } catch (error) {
      if (error?.response?.status === 401) {
        handleLogout();
        return;
      }
      if (previousRecord) {
        setWorkoutsByDate((prev) => ({
          ...prev,
          [dateStr]: previousRecord,
        }));
      }
      setActionError(
        error?.response?.data?.error ||
          "Failed to undo workout. Changes were reverted."
      );
    } finally {
      setDateMutating(dateStr, false);
    }
  };

  const calendarCells = useMemo(
    () => buildMonthGrid(viewDate.year, viewDate.month),
    [viewDate.year, viewDate.month]
  );

  const { monthName, year } = useMemo(
    () => formatMonthTitle(viewDate.year, viewDate.month),
    [viewDate.year, viewDate.month]
  );

  const stats = useMemo(
    () =>
      computeMonthlyStats({
        year: viewDate.year,
        month: viewDate.month,
        todayStr,
        workoutsByDate,
      }),
    [viewDate.year, viewDate.month, todayStr, workoutsByDate]
  );

  const streak = useMemo(
    () => computeCurrentStreak(todayStr, workoutsByDate),
    [todayStr, workoutsByDate]
  );

  const selectedRecord = selectedDate ? workoutsByDate[selectedDate] : null;
  const selectedStatus = selectedDate
    ? getDayStatus(selectedDate, todayStr, selectedRecord)
    : "upcoming";
  const isMutatingAny = Object.keys(mutatingDates).length > 0;

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#ffffff] text-[#2b6777]">
        <div className="flex items-center gap-3 rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] px-5 py-3 text-sm font-semibold shadow-sm">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#52ab98] border-t-transparent" />
          Restoring your CalBreaker session...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="relative min-h-[100dvh] overflow-x-hidden bg-[#ffffff] text-[#2b6777]">
      {/* Subtle animated background ambient gradients */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <motion.div
          animate={{
            x: [0, 35, -20, 0],
            y: [0, -25, 20, 0],
            scale: [1, 1.08, 0.96, 1],
          }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full bg-[#c8d8e4]/45 blur-[110px]"
        />
        <motion.div
          animate={{
            x: [0, -30, 25, 0],
            y: [0, 30, -20, 0],
            scale: [1, 0.94, 1.06, 1],
          }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -bottom-40 -right-28 h-[460px] w-[460px] rounded-full bg-[#52ab98]/20 blur-[120px]"
        />
      </div>

      {/* Main container */}
      <motion.main
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-4 px-2.5 py-4 sm:gap-6 sm:px-6 sm:py-8 lg:px-8"
      >
        {/* Top Navigation Header Bar (#2b6777 anchor) */}
        <header className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#2b6777]/15 bg-[#2b6777] px-3.5 py-3 text-[#ffffff] shadow-[0_12px_30px_-12px_rgba(43,103,119,0.45)] sm:rounded-3xl sm:px-5 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            <div className="h-11 w-11 shrink-0 sm:h-12 sm:w-12">
              <img
                src="/logo.png"
                alt="CalBreaker logo"
                className="h-full w-full object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold tracking-tight text-[#ffffff] sm:text-2xl">
                Cal<span className="text-[#c8d8e4]">Breaker</span>
              </h1>
              <p className="truncate text-[11px] text-[#c8d8e4] sm:text-sm">
                Welcome, <span className="font-semibold text-[#ffffff]">{user.name}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setIsExerciseManagerOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#c8d8e4]/35 bg-[#52ab98] px-2.5 py-1.5 text-[11px] font-bold text-[#ffffff] shadow-sm transition-colors hover:bg-[#ffffff] hover:text-[#2b6777] sm:px-3.5 sm:py-2 sm:text-xs"
            >
              <FiSliders className="h-3.5 w-3.5" />
              <span className="hidden xs:inline sm:inline">Exercises</span>
            </button>

            <div className="hidden items-center gap-1.5 rounded-full border border-[#c8d8e4]/30 bg-[#ffffff]/10 px-2.5 py-1 text-[11px] font-medium text-[#ffffff] backdrop-blur-md sm:inline-flex sm:gap-2 sm:px-3 sm:py-1.5 sm:text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  fetchError
                    ? "bg-[#EF4444]"
                    : isMutatingAny || isLoadingMonth
                      ? "animate-pulse bg-[#c8d8e4]"
                      : "bg-[#52ab98]"
                }`}
              />
              <span className="whitespace-nowrap">
                {fetchError
                  ? "Sync Error"
                  : isMutatingAny
                    ? "Saving..."
                    : isLoadingMonth
                      ? "Loading..."
                      : "Synced"}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#c8d8e4]/30 bg-[#ffffff]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#ffffff] transition-colors hover:bg-[#EF4444] hover:border-[#EF4444] sm:px-3 sm:py-2 sm:text-xs"
            >
              <FiLogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Action / Optimistic rollback error banner */}
        <AnimatePresence>
          {actionError && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              role="alert"
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#EF4444]/40 bg-[#FEE2E2] px-4 py-3 text-xs text-[#991B1B] sm:text-sm"
            >
              <div className="flex items-center gap-2.5">
                <FiAlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                <span>{actionError}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionError("")}
                className="cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-[#991B1B] hover:bg-[#EF4444]/15"
              >
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Statistics Section */}
        <StatsSection
          stats={stats}
          streak={streak}
          monthLabel={`${monthName} ${year}`}
          isLoading={isLoadingMonth}
        />

        {/* Main Calendar Shell */}
        <section
          aria-label="Monthly Workout Calendar"
          className="relative overflow-hidden rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] p-2 shadow-[0_18px_45px_-20px_rgba(43,103,119,0.22)] sm:rounded-3xl sm:p-6"
        >
          {/* Calendar Toolbar */}
          <div className="mb-4 flex items-center justify-between gap-2 sm:mb-6 sm:gap-3">
            <div className="min-w-0 flex-1">
              <AnimatePresence mode="wait">
                <motion.h2
                  key={activeMonthKey}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="truncate text-lg font-bold tracking-tight text-[#2b6777] sm:text-2xl"
                >
                  {monthName}{" "}
                  <span className="font-mono-num font-semibold text-[#52ab98]">
                    {year}
                  </span>
                </motion.h2>
              </AnimatePresence>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <motion.button
                type="button"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#c8d8e4] bg-[#ffffff] text-[#2b6777] transition-colors hover:border-[#52ab98] hover:bg-[#c8d8e4]/30 sm:h-10 sm:w-10"
              >
                <FiChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={handleGoToday}
                disabled={isCurrentMonthView}
                className={`h-8 rounded-xl border px-2.5 text-xs font-semibold transition-all sm:h-10 sm:px-4 sm:text-sm ${
                  isCurrentMonthView
                    ? "cursor-default border-[#c8d8e4] bg-[#c8d8e4]/55 text-[#2b6777]"
                    : "cursor-pointer border-[#2b6777] bg-[#2b6777] text-[#ffffff] hover:border-[#52ab98] hover:bg-[#52ab98]"
                }`}
              >
                Today
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleNextMonth}
                aria-label="Next month"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#c8d8e4] bg-[#ffffff] text-[#2b6777] transition-colors hover:border-[#52ab98] hover:bg-[#c8d8e4]/30 sm:h-10 sm:w-10"
              >
                <FiChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
              </motion.button>
            </div>
          </div>

          {/* Fetch Error State */}
          {fetchError && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EF4444]/40 bg-[#FEE2E2] px-4 py-3 text-xs text-[#991B1B] sm:text-sm">
              <div className="flex items-center gap-2">
                <FiAlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                <span>{fetchError}</span>
              </div>
              <button
                type="button"
                onClick={() => loadMonthWorkouts(activeMonthKey)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#EF4444]/40 bg-[#ffffff] px-3 py-1.5 text-xs font-semibold text-[#991B1B] transition-colors hover:bg-[#FECACA]/40"
              >
                <FiRefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          )}

          {/* Weekday Header Row (Monday -> Sunday) */}
          <div className="mb-1.5 grid grid-cols-7 gap-1 sm:mb-3 sm:gap-2.5 md:gap-3">
            {WEEKDAYS_FULL.map((fullName, idx) => (
              <div
                key={fullName}
                className="min-w-0 truncate rounded-lg bg-[#c8d8e4]/45 py-1.5 text-center text-[10px] font-bold uppercase tracking-normal text-[#2b6777] sm:text-xs sm:tracking-wider"
              >
                <span className="lg:hidden">{WEEKDAYS_SHORT[idx]}</span>
                <span className="hidden lg:inline">{fullName}</span>
              </div>
            ))}
          </div>

          {/* Animated 7-Column Calendar Grid */}
          <div className="relative min-h-[220px] sm:min-h-[430px]">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={activeMonthKey}
                custom={direction}
                variants={monthTransitionVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="grid grid-cols-7 gap-1 sm:gap-2.5 md:gap-3"
              >
                {calendarCells.map((cell, index) => {
                  if (!cell) {
                    return (
                      <CalendarDayCard
                        key={`empty-${activeMonthKey}-${index}`}
                        cell={null}
                        index={index}
                      />
                    );
                  }

                  const record = workoutsByDate[cell.dateStr];
                  const status = getDayStatus(cell.dateStr, todayStr, record);

                  return (
                    <CalendarDayCard
                      key={cell.dateStr}
                      cell={cell}
                      index={index}
                      status={status}
                      isToday={cell.dateStr === todayStr}
                      hasNotes={Boolean(record?.notes)}
                      caloriesBurned={record?.caloriesBurned || 0}
                      isMutating={Boolean(mutatingDates[cell.dateStr])}
                      onSelect={setSelectedDate}
                    />
                  );
                })}
              </motion.div>
            </AnimatePresence>

            {/* Subtle loading veil during month transitions */}
            <AnimatePresence>
              {isLoadingMonth && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-2xl bg-[#ffffff]/60 backdrop-blur-[1px]"
                >
                  <div className="flex items-center gap-2.5 rounded-full border border-[#c8d8e4] bg-[#ffffff] px-4 py-2 text-xs font-semibold text-[#2b6777] shadow-lg">
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#52ab98] border-t-transparent" />
                    Syncing {monthName}...
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Status Legend Footer */}
          <div className="mt-4 flex flex-col gap-3 border-t border-[#c8d8e4] pt-3.5 text-[11px] font-medium text-[#2b6777]/80 sm:mt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:pt-4 sm:text-xs">
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#22C55E]" />
                <span>Completed</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#EF4444]" />
                <span>Missed</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#c8d8e4] ring-1 ring-[#94A3B8]/40" />
                <span>Pending / Upcoming</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-[#52ab98]" />
                <span>Today</span>
              </div>
            </div>
            <p className="text-[11px] text-[#64748B]">
              Tap any date to log or update your session
            </p>
          </div>
        </section>
      </motion.main>

      {/* Interactive Workout Modal */}
      <WorkoutModal
        selectedDate={selectedDate}
        status={selectedStatus}
        workoutRecord={selectedRecord}
        previousWorkout={previousWorkout}
        userCatalog={userCatalog}
        isToday={selectedDate === todayStr}
        isMutating={selectedDate ? Boolean(mutatingDates[selectedDate]) : false}
        onClose={() => setSelectedDate(null)}
        onComplete={handleCompleteWorkout}
        onUndo={handleUndoWorkout}
        onOpenExerciseManager={() => {
          setSelectedDate(null);
          setIsExerciseManagerOpen(true);
        }}
      />

      {/* Personal Exercise & Increment Manager Modal */}
      <ExerciseManagerModal
        isOpen={isExerciseManagerOpen}
        exerciseCatalog={userCatalog}
        onClose={() => setIsExerciseManagerOpen(false)}
        onSaveCatalog={handleSaveExerciseCatalog}
      />
    </div>
  );
}
