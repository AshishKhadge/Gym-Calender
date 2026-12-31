import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { signAuthToken } from "../middleware/authMiddleware.js";
import {
  DEFAULT_EXERCISE_CATALOG,
  sanitizeExerciseCatalog,
} from "../utils/workoutUtils.js";

const formatUserResponse = (user) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  exerciseCatalog:
    Array.isArray(user.exerciseCatalog) && user.exerciseCatalog.length > 0
      ? user.exerciseCatalog
      : DEFAULT_EXERCISE_CATALOG,
});

export const registerUser = async (req, res, next) => {
  try {
    const { name = "", email = "", password = "" } = req.body ?? {};
    const cleanName = String(name).trim();
    const cleanEmail = String(email).trim().toLowerCase();
    const rawPassword = String(password);

    if (cleanName.length < 2) {
      return res.status(400).json({
        success: false,
        error: "Name must be at least 2 characters.",
      });
    }

    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        error: "Please provide a valid email address.",
      });
    }

    if (rawPassword.length < 6) {
      return res.status(400).json({
        success: false,
        error: "Password must be at least 6 characters.",
      });
    }

    const existing = await User.findOne({ email: cleanEmail }).lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        error: "An account with this email already exists.",
      });
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      passwordHash,
      exerciseCatalog: DEFAULT_EXERCISE_CATALOG.map((item) => ({ ...item })),
    });

    const token = signAuthToken(user._id);

    return res.status(201).json({
      success: true,
      token,
      user: formatUserResponse(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        error: "An account with this email already exists.",
      });
    }
    return next(error);
  }
};

export const loginUser = async (req, res, next) => {
  try {
    const { email = "", password = "" } = req.body ?? {};
    const cleanEmail = String(email).trim().toLowerCase();
    const rawPassword = String(password);

    if (!cleanEmail || !rawPassword) {
      return res.status(400).json({
        success: false,
        error: "Email and password are required.",
      });
    }

    const user = await User.findOne({ email: cleanEmail }).lean();
    if (!user) {
      return res.status(401).json({
        success: false,
        error: "Invalid email or password.",
      });
    }

    const isMatch = await bcrypt.compare(rawPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: "Invalid email or password.",
      });
    }

    const token = signAuthToken(user._id);

    return res.status(200).json({
      success: true,
      token,
      user: formatUserResponse(user),
    });
  } catch (error) {
    return next(error);
  }
};

export const getCurrentUser = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: formatUserResponse(req.user),
  });
};

export const updateExerciseCatalog = async (req, res, next) => {
  try {
    const { exerciseCatalog } = req.body ?? {};

    if (!Array.isArray(exerciseCatalog)) {
      return res.status(400).json({
        success: false,
        error: "'exerciseCatalog' must be an array of exercises.",
      });
    }

    const sanitizedCatalog = sanitizeExerciseCatalog(exerciseCatalog);

    const updatedUser = await User.findByIdAndUpdate(
      req.userId,
      { $set: { exerciseCatalog: sanitizedCatalog } },
      { new: true, runValidators: true }
    ).lean();

    return res.status(200).json({
      success: true,
      exerciseCatalog: updatedUser.exerciseCatalog,
      user: formatUserResponse(updatedUser),
    });
  } catch (error) {
    return next(error);
  }
};
