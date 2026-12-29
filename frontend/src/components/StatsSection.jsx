import { motion } from "framer-motion";
import { FiTrendingUp, FiXCircle, FiZap } from "react-icons/fi";
import { FaFire } from "react-icons/fa";
import AnimatedCounter from "./AnimatedCounter";

const statCardVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: (index) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: index * 0.06,
      duration: 0.45,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

export default function StatsSection({ stats, streak, monthLabel, isLoading }) {
  const cards = [
    {
      id: "calories",
      label: "Calories Burned",
      sublabel:
        stats.completedCount > 0
          ? `${monthLabel} • ${stats.completedCount} ${stats.completedCount === 1 ? "workout" : "workouts"}`
          : `${monthLabel} • This month`,
      value: stats.totalCalories || 0,
      suffix: "",
      unit: "kcal",
      icon: FaFire,
      accentText: "text-[#52ab98]",
      iconBg: "bg-[#52ab98]/15 border-[#52ab98]/35",
      glow: "from-[#c8d8e4]/35 via-transparent to-transparent",
    },
    {
      id: "missed",
      label: "Missed Days",
      sublabel: monthLabel,
      value: stats.missedCount,
      suffix: "",
      icon: FiXCircle,
      accentText: "text-[#EF4444]",
      iconBg: "bg-[#EF4444]/10 border-[#EF4444]/30",
      glow: "from-[#FEE2E2]/45 via-transparent to-transparent",
    },
    {
      id: "streak",
      label: "Current Streak",
      sublabel: streak === 1 ? "Consecutive day" : "Consecutive days",
      value: streak,
      suffix: "d",
      icon: FiZap,
      accentText: "text-[#2b6777]",
      iconBg: "bg-[#c8d8e4]/55 border-[#c8d8e4]",
      glow: "from-[#c8d8e4]/35 via-transparent to-transparent",
    },
    {
      id: "rate",
      label: "Monthly Completion",
      sublabel:
        stats.elapsedCount > 0
          ? `${stats.completedCount} of ${stats.elapsedCount} elapsed`
          : "No elapsed days yet",
      value: stats.completionPercentage,
      suffix: "%",
      icon: FiTrendingUp,
      accentText: "text-[#52ab98]",
      iconBg: "bg-[#52ab98]/15 border-[#52ab98]/35",
      glow: "from-[#52ab98]/15 via-transparent to-transparent",
      progress: stats.completionPercentage,
    },
  ];

  return (
    <section
      aria-label="Workout Statistics"
      className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4"
    >
      {cards.map((card, index) => {
        const Icon = card.icon;
        return (
          <motion.div
            key={card.id}
            custom={index}
            initial="hidden"
            animate="visible"
            variants={statCardVariants}
            whileHover={{ y: -2 }}
            className="group relative overflow-hidden rounded-2xl border border-[#c8d8e4] bg-[#ffffff] p-3.5 shadow-[0_6px_20px_-8px_rgba(43,103,119,0.14)] transition-all duration-200 hover:border-[#52ab98] sm:p-5"
          >
            <div
              className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${card.glow} opacity-80`}
            />

            <div className="relative z-10 flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold leading-snug tracking-wide text-[#2b6777]/80 sm:text-[13px]">
                  {card.label}
                </p>
                <div className="mt-1.5 flex items-baseline gap-1 sm:mt-2 sm:gap-1.5">
                  {isLoading ? (
                    <div className="h-7 w-12 animate-pulse rounded-lg bg-[#f2f2f2] sm:h-8 sm:w-14" />
                  ) : (
                    <>
                      <span className="text-lg font-bold tracking-tight text-[#2b6777] sm:text-2xl xl:text-3xl">
                        <AnimatedCounter
                          value={card.value}
                          suffix={card.suffix}
                        />
                      </span>
                      {card.unit && (
                        <span className="text-xs font-semibold text-[#52ab98] sm:text-sm">
                          {card.unit}
                        </span>
                      )}
                    </>
                  )}
                </div>
                <p className="mt-1 truncate text-[10px] font-medium text-[#64748B] sm:text-[11px]">
                  {card.sublabel}
                </p>
              </div>

              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${card.iconBg} ${card.accentText} transition-transform duration-200 group-hover:scale-105 sm:h-10 sm:w-10`}
              >
                <Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
              </div>
            </div>

            {typeof card.progress === "number" && (
              <div className="relative z-10 mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#f2f2f2]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${card.progress}%` }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full bg-gradient-to-r from-[#2b6777] to-[#52ab98]"
                />
              </div>
            )}
          </motion.div>
        );
      })}
    </section>
  );
}
