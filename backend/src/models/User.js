import mongoose from "mongoose";
import { DEFAULT_EXERCISE_CATALOG } from "../utils/workoutUtils.js";

export const exerciseCatalogItemSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true, maxlength: 40 },
    unit: { type: String, enum: ["reps", "sec"], default: "reps" },
    increment: { type: Number, min: 0, default: 1 },
    calorieFactor: { type: Number, min: 0, default: 0.25 },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [60, "Name cannot exceed 60 characters"],
    },
    mobileNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: [/^\+[1-9]\d{7,14}$/, "Please enter a valid mobile number with country code"],
    },
    isPhoneVerified: {
      type: Boolean,
      default: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    exerciseCatalog: {
      type: [exerciseCatalogItemSchema],
      default: () => DEFAULT_EXERCISE_CATALOG.map((item) => ({ ...item })),
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const User = mongoose.model("User", userSchema);

export default User;
