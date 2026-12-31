import mongoose from "mongoose";
import { exerciseCatalogItemSchema } from "./User.js";

const workoutSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    date: {
      type: String,
      required: true,
      trim: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"],
    },
    status: {
      type: String,
      enum: ["completed", "missed"],
      default: "missed",
    },
    exercises: {
      type: Map,
      of: Number,
      default: () => ({}),
    },
    increments: {
      type: Map,
      of: Number,
      default: () => ({}),
    },
    exerciseSnapshot: {
      type: [exerciseCatalogItemSchema],
      default: [],
    },
    caloriesBurned: {
      type: Number,
      min: 0,
      default: 0,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
      maxlength: [500, "Notes cannot exceed 500 characters"],
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

workoutSchema.index({ userId: 1, date: 1 }, { unique: true });

const Workout = mongoose.model("Workout", workoutSchema);

export default Workout;
