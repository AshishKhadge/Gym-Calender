import mongoose from "mongoose";

const exercisesSchema = new mongoose.Schema(
  {
    pushups: { type: Number, min: 0, default: 0 },
    squats: { type: Number, min: 0, default: 0 },
    mountainClimbers: { type: Number, min: 0, default: 0 },
    planks: { type: Number, min: 0, default: 0 },
    abs: { type: Number, min: 0, default: 0 },
    jumpingJacks: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const incrementsSchema = new mongoose.Schema(
  {
    pushups: { type: Number, min: 0, default: 1 },
    squats: { type: Number, min: 0, default: 1 },
    mountainClimbers: { type: Number, min: 0, default: 2 },
    planks: { type: Number, min: 0, default: 5 },
    abs: { type: Number, min: 0, default: 2 },
    jumpingJacks: { type: Number, min: 0, default: 2 },
  },
  { _id: false }
);

const workoutSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"],
    },
    status: {
      type: String,
      enum: ["completed", "missed"],
      default: "missed",
    },
    exercises: {
      type: exercisesSchema,
      default: () => ({}),
    },
    increments: {
      type: incrementsSchema,
      default: () => ({}),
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

const Workout = mongoose.model("Workout", workoutSchema);

export default Workout;
