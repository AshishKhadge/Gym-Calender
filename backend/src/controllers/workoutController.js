import Workout from "../models/Workout.js";
import { isValidDateString, isValidMonth } from "../utils/dateUtils.js";
import {
  calculateCaloriesBurned,
  sanitizeExercises,
  sanitizeIncrements,
} from "../utils/workoutUtils.js";

/**
 * GET /api/workouts?month=YYYY-MM
 * Returns actual MongoDB workout records for the requested month.
 */
export const getWorkoutsByMonth = async (req, res, next) => {
  try {
    const { month } = req.query;

    if (!isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        error: "Invalid or missing 'month' query parameter. Expected format: YYYY-MM.",
      });
    }

    const workouts = await Workout.find({
      date: { $regex: `^${month}-` },
    })
      .sort({ date: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      month,
      workouts,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/workouts/latest?before=YYYY-MM-DD
 * Returns the most recent completed workout strictly before the given date.
 */
export const getLatestWorkoutBeforeDate = async (req, res, next) => {
  try {
    const { before } = req.query;

    if (!isValidDateString(before)) {
      return res.status(400).json({
        success: false,
        error: "Invalid or missing 'before' query parameter. Expected format: YYYY-MM-DD.",
      });
    }

    const workout = await Workout.findOne({
      date: { $lt: before },
      status: "completed",
    })
      .sort({ date: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      workout: workout || null,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/workouts
 * Marks a selected date as completed (creates or updates the single record for that date).
 */
export const upsertWorkout = async (req, res, next) => {
  try {
    const { date, notes = "", exercises = {}, increments = {} } = req.body ?? {};

    if (!isValidDateString(date)) {
      return res.status(400).json({
        success: false,
        error: "Invalid 'date'. Expected a real calendar date in YYYY-MM-DD format.",
      });
    }

    if (typeof notes !== "string") {
      return res.status(400).json({
        success: false,
        error: "'notes' must be a string.",
      });
    }

    const sanitizedNotes = notes.trim().slice(0, 500);
    const sanitizedExercises = sanitizeExercises(exercises);
    const sanitizedIncrements = sanitizeIncrements(increments);
    const caloriesBurned = calculateCaloriesBurned(sanitizedExercises);
    const existing = await Workout.findOne({ date }).lean();

    const workout = await Workout.findOneAndUpdate(
      { date },
      {
        $set: {
          status: "completed",
          exercises: sanitizedExercises,
          increments: sanitizedIncrements,
          caloriesBurned,
          notes: sanitizedNotes,
          completedAt: existing?.completedAt ?? new Date(),
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
      }
    ).lean();

    return res.status(existing ? 200 : 201).json({
      success: true,
      workout,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        error: "A workout record for this date already exists.",
      });
    }
    return next(error);
  }
};

/**
 * DELETE /api/workouts/:date
 * Removes/undoes the completion record for a specific YYYY-MM-DD date.
 */
export const deleteWorkoutByDate = async (req, res, next) => {
  try {
    const { date } = req.params;

    if (!isValidDateString(date)) {
      return res.status(400).json({
        success: false,
        error: "Invalid date parameter. Expected a real calendar date in YYYY-MM-DD format.",
      });
    }

    const deleted = await Workout.findOneAndDelete({ date }).lean();

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: `No workout record found for ${date}.`,
      });
    }

    return res.status(200).json({
      success: true,
      date,
      workout: deleted,
    });
  } catch (error) {
    return next(error);
  }
};
