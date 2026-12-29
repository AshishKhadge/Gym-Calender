import { motion } from "framer-motion";
import { FiX } from "react-icons/fi";

const cardVariants = {
  hidden: { opacity: 0, scale: 0.94, y: 8 },
  visible: (index) => ({
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      delay: Math.min(index * 0.014, 0.35),
      duration: 0.32,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

function AnimatedCheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-3.5 w-3.5 text-[#16A34A] sm:h-5 sm:w-5"
      aria-hidden="true"
    >
      <motion.path
        d="M5 13l4 4L19 7"
        stroke="currentColor"
        strokeWidth={2.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      />
    </svg>
  );
}

const BOX_DIMENSIONS =
  "min-w-0 w-full aspect-square sm:aspect-auto sm:min-h-[86px] md:min-h-[98px] lg:min-h-[106px] rounded-lg sm:rounded-2xl";

export default function CalendarDayCard({
  cell,
  index,
  status,
  isToday,
  hasNotes,
  caloriesBurned = 0,
  isMutating,
  onSelect,
}) {
  if (!cell) {
    return (
      <div
        aria-hidden="true"
        className={`${BOX_DIMENSIONS} border border-dashed border-[#c8d8e4]/70 bg-[#f2f2f2]/75`}
      />
    );
  }

  const isCompleted = status === "completed";
  const isMissed = status === "missed";
  const isPendingToday = status === "pending";
  const showCalories = isCompleted && caloriesBurned > 0;

  const stateClasses = isCompleted
    ? "border-[#22C55E] bg-[#DCFCE7] shadow-[0_6px_18px_-8px_rgba(34,197,94,0.45)] hover:border-[#16A34A] hover:bg-[#BBF7D0]/80"
    : isMissed
      ? "border-[#EF4444]/65 bg-[#FEE2E2]/85 shadow-[0_6px_16px_-10px_rgba(239,68,68,0.35)] hover:border-[#EF4444] hover:bg-[#FECACA]/75"
      : isPendingToday
        ? "border-[#2b6777] bg-[#ffffff] shadow-[0_8px_22px_-8px_rgba(43,103,119,0.35)] hover:border-[#52ab98]"
        : "border-[#c8d8e4] bg-[#ffffff] hover:border-[#52ab98] hover:bg-[#c8d8e4]/20";

  const statusLabel = isCompleted
    ? "Completed"
    : isMissed
      ? "Missed"
      : isPendingToday
        ? "Pending"
        : "Upcoming";

  return (
    <motion.button
      type="button"
      custom={index}
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.96 }}
      onClick={() => onSelect(cell.dateStr)}
      aria-label={`${cell.dateStr}, ${statusLabel}${
        showCalories ? `, ${caloriesBurned} kcal burned` : ""
      }${isToday ? ", Today" : ""}`}
      className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden border p-1 text-left transition-colors duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#52ab98] sm:p-2.5 md:p-3 ${BOX_DIMENSIONS} ${stateClasses}`}
    >
      {/* Animated Today indicator ring */}
      {isToday && (
        <motion.span
          aria-hidden="true"
          animate={{ opacity: [0.45, 1, 0.45] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute inset-0 rounded-lg ring-2 ring-inset ring-[#52ab98] sm:rounded-2xl"
        />
      )}

      {/* Top row: Day number + Today pill or note dot */}
      <div className="relative z-10 flex w-full items-start justify-between gap-0.5">
        <span
          className={`font-mono-num text-[11px] font-bold leading-none sm:text-sm md:text-base ${
            isCompleted
              ? "text-[#166534]"
              : isMissed
                ? "text-[#991B1B]"
                : isToday
                  ? "text-[#2b6777]"
                  : "text-[#2b6777]/85"
          }`}
        >
          {cell.day}
        </span>

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          {hasNotes && (
            <span
              title="Has workout notes"
              className="h-1.5 w-1.5 rounded-full bg-[#52ab98] shadow-[0_0_6px_#52ab98]"
            />
          )}
          {isToday && (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-[#2b6777] sm:hidden" />
              <span className="hidden rounded-full bg-[#2b6777] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#ffffff] sm:inline-block">
                Today
              </span>
            </>
          )}
        </div>
      </div>

      {/* Bottom row: Calories / Status + Icon */}
      <div className="relative z-10 flex w-full items-end justify-between gap-1">
        {showCalories ? (
          <>
            <span className="font-mono-num truncate text-[8px] font-bold leading-none text-[#166534] sm:hidden">
              {caloriesBurned}cal
            </span>
            <span className="hidden truncate rounded-md bg-[#ffffff]/80 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#166534] ring-1 ring-[#22C55E]/40 sm:inline-flex sm:items-center md:text-[11px]">
              🔥 {caloriesBurned} kcal
            </span>
          </>
        ) : (
          <span
            className={`hidden truncate text-[11px] font-medium md:inline ${
              isCompleted
                ? "text-[#166534]"
                : isMissed
                  ? "text-[#B91C1C]"
                  : isPendingToday
                    ? "text-[#2b6777]"
                    : "text-[#64748B]"
            }`}
          >
            {statusLabel}
          </span>
        )}

        <div className="ml-auto flex h-4 w-4 shrink-0 items-center justify-center sm:h-6 sm:w-6">
          {isMutating ? (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#2b6777] border-t-transparent sm:h-3.5 sm:w-3.5" />
          ) : isCompleted ? (
            <motion.div
              key={`check-${cell.dateStr}`}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 360, damping: 20 }}
              className="flex h-4 w-4 items-center justify-center rounded-full bg-[#22C55E]/25 sm:h-6 sm:w-6"
            >
              <AnimatedCheckIcon />
            </motion.div>
          ) : isMissed ? (
            <motion.div
              key={`miss-${cell.dateStr}`}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.25 }}
              className="flex h-4 w-4 items-center justify-center rounded-full bg-[#EF4444]/15 text-[#DC2626] sm:h-6 sm:w-6"
            >
              <FiX className="h-2.5 w-2.5 sm:h-4 sm:w-4" />
            </motion.div>
          ) : (
            <span
              className={`h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2 ${
                isToday ? "bg-[#52ab98]" : "bg-[#c8d8e4]"
              }`}
            />
          )}
        </div>
      </div>
    </motion.button>
  );
}
