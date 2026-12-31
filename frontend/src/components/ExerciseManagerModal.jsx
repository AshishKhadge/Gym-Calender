import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FiAlertCircle,
  FiPlus,
  FiRotateCcw,
  FiSave,
  FiSliders,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import {
  DEFAULT_EXERCISE_CATALOG,
  sanitizeNumericInputText,
  slugifyExerciseKey,
} from "../utils/workoutExercises";

export default function ExerciseManagerModal({
  isOpen,
  exerciseCatalog,
  onClose,
  onSaveCatalog,
}) {
  const [items, setItems] = useState([]);
  const [newLabel, setNewLabel] = useState("");
  const [newUnit, setNewUnit] = useState("reps");
  const [newIncrement, setNewIncrement] = useState("1");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setNewLabel("");
    setNewUnit("reps");
    setNewIncrement("1");
    setItems(
      (exerciseCatalog || DEFAULT_EXERCISE_CATALOG).map((item) => ({
        ...item,
        incrementText:
          Number(item.increment) > 0 ? String(item.increment) : "",
      }))
    );
  }, [isOpen, exerciseCatalog]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  const handleUpdateItem = (index, patch) => {
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveItem = (index) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddExercise = (e) => {
    e.preventDefault();
    const cleanLabel = newLabel.trim();
    if (!cleanLabel) {
      setError("Please enter an exercise name.");
      return;
    }

    setError("");
    const existingKeys = new Set(items.map((item) => item.key));
    const key = slugifyExerciseKey(cleanLabel, existingKeys);
    const incVal = parseInt(newIncrement, 10) || 0;
    const calorieFactor = newUnit === "sec" ? 0.07 : 0.25;

    setItems((prev) => [
      ...prev,
      {
        key,
        label: cleanLabel.slice(0, 40),
        unit: newUnit,
        increment: incVal,
        incrementText: incVal > 0 ? String(incVal) : "",
        calorieFactor,
      },
    ]);

    setNewLabel("");
    setNewUnit("reps");
    setNewIncrement("1");
  };

  const handleResetDefaults = () => {
    setError("");
    setItems(
      DEFAULT_EXERCISE_CATALOG.map((item) => ({
        ...item,
        incrementText: String(item.increment),
      }))
    );
  };

  const handleSave = async () => {
    if (isSaving) return;

    const validItems = items
      .map((item) => ({
        key: item.key,
        label: String(item.label || "").trim().slice(0, 40),
        unit: item.unit === "sec" ? "sec" : "reps",
        increment: parseInt(item.incrementText, 10) || 0,
        calorieFactor:
          Number.isFinite(Number(item.calorieFactor)) &&
          Number(item.calorieFactor) >= 0
            ? Number(item.calorieFactor)
            : item.unit === "sec"
              ? 0.07
              : 0.25,
      }))
      .filter((item) => item.label.length > 0);

    if (validItems.length === 0) {
      setError("Keep at least one exercise in your workout plan.");
      return;
    }

    setError("");
    setIsSaving(true);
    try {
      await onSaveCatalog(validItems);
      onClose();
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          "Failed to save exercise plan."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="exercise-manager-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#2b6777]/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            key="exercise-manager-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="exercise-manager-title"
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[#c8d8e4] bg-[#ffffff] p-4 pb-6 shadow-2xl sm:rounded-3xl sm:p-6"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#c8d8e4] sm:hidden"
            />

            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#c8d8e4]/45 px-2.5 py-0.5 text-[11px] font-bold text-[#2b6777]">
                  <FiSliders className="h-3 w-3 text-[#52ab98]" />
                  Personal Exercise Plan
                </div>
                <h2
                  id="exercise-manager-title"
                  className="mt-2 text-lg font-bold tracking-tight text-[#2b6777] sm:text-xl"
                >
                  Manage Exercises &amp; Increments
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Add, remove, or customize exercise units (reps / sec) and
                  daily auto-increment numbers.
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#c8d8e4] bg-[#f2f2f2] text-[#2b6777] transition-colors hover:border-[#52ab98]"
              >
                <FiX className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-3 flex items-center gap-2 rounded-2xl border border-[#EF4444]/40 bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
              >
                <FiAlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                <span>{error}</span>
              </div>
            )}

            {/* Add New Exercise Form */}
            <form
              onSubmit={handleAddExercise}
              className="mt-4 rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] p-3.5"
            >
              <p className="mb-2 text-xs font-bold text-[#2b6777]">
                Add New Exercise
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  maxLength={40}
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Exercise name (e.g. Burpees)"
                  className="rounded-xl border border-[#c8d8e4] bg-[#ffffff] px-3 py-2 text-base text-[#2b6777] placeholder-[#94A3B8] focus:border-[#52ab98] focus:outline-none sm:col-span-5 sm:text-sm"
                />

                <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#c8d8e4] bg-[#ffffff] p-1 sm:col-span-3">
                  <button
                    type="button"
                    onClick={() => {
                      setNewUnit("reps");
                      if (newIncrement === "5") setNewIncrement("1");
                    }}
                    className={`cursor-pointer rounded-lg py-1.5 text-xs font-bold transition-colors ${
                      newUnit === "reps"
                        ? "bg-[#2b6777] text-[#ffffff]"
                        : "text-[#64748B] hover:text-[#2b6777]"
                    }`}
                  >
                    Reps
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewUnit("sec");
                      if (newIncrement === "1") setNewIncrement("5");
                    }}
                    className={`cursor-pointer rounded-lg py-1.5 text-xs font-bold transition-colors ${
                      newUnit === "sec"
                        ? "bg-[#2b6777] text-[#ffffff]"
                        : "text-[#64748B] hover:text-[#2b6777]"
                    }`}
                  >
                    Sec
                  </button>
                </div>

                <div className="flex items-center gap-1 rounded-xl border border-[#c8d8e4] bg-[#ffffff] px-2.5 sm:col-span-2">
                  <span className="text-xs font-bold text-[#52ab98]">+</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={newIncrement}
                    onFocus={() => {
                      if (newIncrement === "0") setNewIncrement("");
                    }}
                    onChange={(e) =>
                      setNewIncrement(sanitizeNumericInputText(e.target.value))
                    }
                    aria-label="New exercise daily increment"
                    className="font-mono-num w-full bg-transparent py-2 text-center text-base font-bold text-[#2b6777] placeholder-[#94A3B8] focus:outline-none sm:text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#52ab98] px-3 py-2 text-xs font-bold text-[#ffffff] transition-colors hover:bg-[#2b6777] sm:col-span-2"
                >
                  <FiPlus className="h-4 w-4" />
                  Add
                </button>
              </div>
            </form>

            {/* Current Exercises List */}
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#2b6777]">
                  Active Exercises ({items.length})
                </span>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#52ab98] hover:text-[#2b6777]"
                >
                  <FiRotateCcw className="h-3 w-3" />
                  Reset Default 6
                </button>
              </div>

              {items.map((item, idx) => (
                <div
                  key={`${item.key}-${idx}`}
                  className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2]/80 p-2.5 sm:flex-nowrap"
                >
                  <input
                    type="text"
                    maxLength={40}
                    value={item.label}
                    onChange={(e) =>
                      handleUpdateItem(idx, { label: e.target.value })
                    }
                    aria-label={`Exercise name for ${item.label}`}
                    className="min-w-[120px] flex-1 rounded-xl border border-[#c8d8e4] bg-[#ffffff] px-2.5 py-1.5 text-base font-semibold text-[#2b6777] focus:border-[#52ab98] focus:outline-none sm:text-sm"
                  />

                  {/* Unit toggle (reps / sec) */}
                  <div className="grid grid-cols-2 gap-0.5 rounded-xl border border-[#c8d8e4] bg-[#ffffff] p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateItem(idx, {
                          unit: "reps",
                          calorieFactor:
                            item.unit === "sec" ? 0.25 : item.calorieFactor,
                        })
                      }
                      className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                        item.unit !== "sec"
                          ? "bg-[#2b6777] text-[#ffffff]"
                          : "text-[#64748B] hover:text-[#2b6777]"
                      }`}
                    >
                      reps
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateItem(idx, {
                          unit: "sec",
                          calorieFactor:
                            item.unit !== "sec" ? 0.07 : item.calorieFactor,
                        })
                      }
                      className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                        item.unit === "sec"
                          ? "bg-[#2b6777] text-[#ffffff]"
                          : "text-[#64748B] hover:text-[#2b6777]"
                      }`}
                    >
                      sec
                    </button>
                  </div>

                  {/* Increment value */}
                  <div className="flex items-center gap-1 rounded-xl border border-[#c8d8e4] bg-[#ffffff] px-2 py-1">
                    <span className="text-xs font-bold text-[#52ab98]">+</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={item.incrementText}
                      onFocus={() => {
                        if (item.incrementText === "0") {
                          handleUpdateItem(idx, { incrementText: "" });
                        }
                      }}
                      onChange={(e) =>
                        handleUpdateItem(idx, {
                          incrementText: sanitizeNumericInputText(
                            e.target.value
                          ),
                        })
                      }
                      aria-label={`Increment for ${item.label}`}
                      className="font-mono-num w-11 bg-transparent text-center text-base font-bold text-[#2b6777] placeholder-[#94A3B8] focus:outline-none sm:text-xs"
                    />
                    <span className="text-[10px] font-medium text-[#64748B]">
                      {item.unit === "sec" ? "s/day" : "/day"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveItem(idx)}
                    aria-label={`Remove ${item.label}`}
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#EF4444]/35 bg-[#FEE2E2] text-[#DC2626] transition-colors hover:bg-[#FECACA]"
                  >
                    <FiTrash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Footer actions */}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-xl border border-[#c8d8e4] bg-[#f2f2f2] px-4 py-2.5 text-sm font-semibold text-[#2b6777] hover:bg-[#c8d8e4]/40"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSave}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2b6777] px-5 py-2.5 text-sm font-bold text-[#ffffff] shadow-md shadow-[#2b6777]/20 transition-colors hover:bg-[#52ab98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <FiSave className="h-4 w-4" />
                {isSaving ? "Saving Plan..." : "Save Exercise Plan"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
