import crypto from "crypto";
import bcrypt from "bcryptjs";
import OtpCode from "../models/OtpCode.js";
import User from "../models/User.js";
import {
  signAuthToken,
  signLoginChallengeToken,
  verifyLoginChallengeToken,
} from "../middleware/authMiddleware.js";
import {
  maskEmailAddress,
  normalizeMobileNumber,
} from "../utils/identityUtils.js";
import {
  DEFAULT_EXERCISE_CATALOG,
  sanitizeExerciseCatalog,
} from "../utils/workoutUtils.js";

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_OTP_ATTEMPTS = 5;

const formatUserResponse = (user) => ({
  id: String(user._id),
  name: user.name,
  mobileNumber: user.mobileNumber,
  email: user.email,
  isVerified: Boolean(user.isVerified),
  exerciseCatalog:
    Array.isArray(user.exerciseCatalog) && user.exerciseCatalog.length > 0
      ? user.exerciseCatalog
      : DEFAULT_EXERCISE_CATALOG,
});

const issueAndStoreOtp = async ({ mobileNumber, email, purpose }) => {
  const otp = String(crypto.randomInt(100000, 1000000));
  const codeHash = await bcrypt.hash(otp, 8);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await OtpCode.findOneAndUpdate(
    { mobileNumber, purpose },
    {
      $set: {
        email,
        codeHash,
        attempts: 0,
        expiresAt,
      },
    },
    { upsert: true, new: true }
  );

  return otp;
};

const verifyStoredOtp = async ({ mobileNumber, purpose, rawOtp }) => {
  const cleanOtp = String(rawOtp ?? "").replace(/\D/g, "");
  if (!/^\d{6}$/.test(cleanOtp)) {
    return { ok: false, status: 400, error: "Please enter a valid 6-digit OTP." };
  }

  const record = await OtpCode.findOne({ mobileNumber, purpose });
  if (!record) {
    return {
      ok: false,
      status: 400,
      error: "OTP expired or not requested. Please request a new OTP.",
    };
  }

  if (record.expiresAt.getTime() < Date.now()) {
    await OtpCode.deleteOne({ _id: record._id });
    return {
      ok: false,
      status: 400,
      error: "OTP has expired. Please request a new OTP.",
    };
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    await OtpCode.deleteOne({ _id: record._id });
    return {
      ok: false,
      status: 429,
      error: "Too many invalid OTP attempts. Please request a new OTP.",
    };
  }

  const isMatch = await bcrypt.compare(cleanOtp, record.codeHash);
  if (!isMatch) {
    await OtpCode.updateOne({ _id: record._id }, { $inc: { attempts: 1 } });
    return { ok: false, status: 400, error: "Invalid OTP code. Please try again." };
  }

  await OtpCode.deleteOne({ _id: record._id });
  return { ok: true };
};

/**
 * POST /api/auth/register/send-otp
 * Validates registration fields and generates an OTP stored in MongoDB for React EmailJS delivery.
 */
export const sendRegisterOtp = async (req, res, next) => {
  try {
    const {
      name = "",
      mobileNumber = "",
      email = "",
      password = "",
    } = req.body ?? {};
    const cleanName = String(name).trim();
    const normalizedPhone = normalizeMobileNumber(mobileNumber);
    const cleanEmail = String(email).trim().toLowerCase();
    const rawPassword = String(password);

    if (cleanName.length < 2) {
      return res.status(400).json({
        success: false,
        error: "Name must be at least 2 characters.",
      });
    }

    if (!normalizedPhone) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid mobile number with country code.",
      });
    }

    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid email address for OTP verification.",
      });
    }

    if (rawPassword.length < 6) {
      return res.status(400).json({
        success: false,
        error: "Password must be at least 6 characters.",
      });
    }

    const existingPhone = await User.findOne({ mobileNumber: normalizedPhone }).lean();
    if (existingPhone) {
      return res.status(409).json({
        success: false,
        error: "An account with this mobile number already exists.",
      });
    }

    const existingEmail = await User.findOne({ email: cleanEmail }).lean();
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        error: "An account with this email address already exists.",
      });
    }

    const otp = await issueAndStoreOtp({
      mobileNumber: normalizedPhone,
      email: cleanEmail,
      purpose: "register",
    });

    return res.status(200).json({
      success: true,
      otp,
      name: cleanName,
      email: cleanEmail,
      mobileNumber: normalizedPhone,
      maskedEmail: maskEmailAddress(cleanEmail),
      expiresInSeconds: OTP_TTL_MS / 1000,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/auth/register/verify-otp
 * Verifies the registration OTP, creates the user in MongoDB, and issues a session JWT.
 */
export const verifyRegisterOtp = async (req, res, next) => {
  try {
    const {
      name = "",
      mobileNumber = "",
      email = "",
      password = "",
      otp = "",
    } = req.body ?? {};
    const cleanName = String(name).trim();
    const normalizedPhone = normalizeMobileNumber(mobileNumber);
    const cleanEmail = String(email).trim().toLowerCase();
    const rawPassword = String(password);

    if (cleanName.length < 2) {
      return res.status(400).json({
        success: false,
        error: "Name must be at least 2 characters.",
      });
    }

    if (!normalizedPhone) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid mobile number with country code.",
      });
    }

    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid email address.",
      });
    }

    if (rawPassword.length < 6) {
      return res.status(400).json({
        success: false,
        error: "Password must be at least 6 characters.",
      });
    }

    const existingPhone = await User.findOne({ mobileNumber: normalizedPhone }).lean();
    if (existingPhone) {
      return res.status(409).json({
        success: false,
        error: "An account with this mobile number already exists.",
      });
    }

    const existingEmail = await User.findOne({ email: cleanEmail }).lean();
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        error: "An account with this email address already exists.",
      });
    }

    const otpCheck = await verifyStoredOtp({
      mobileNumber: normalizedPhone,
      purpose: "register",
      rawOtp: otp,
    });

    if (!otpCheck.ok) {
      return res.status(otpCheck.status).json({
        success: false,
        error: otpCheck.error,
      });
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const user = await User.create({
      name: cleanName,
      mobileNumber: normalizedPhone,
      email: cleanEmail,
      isVerified: true,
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
        error: "An account with this mobile number or email already exists.",
      });
    }
    return next(error);
  }
};

/**
 * POST /api/auth/login
 * Verifies mobile number + password, then generates an OTP for React EmailJS after-login verification.
 */
export const loginUser = async (req, res, next) => {
  try {
    const { mobileNumber = "", password = "" } = req.body ?? {};
    const normalizedPhone = normalizeMobileNumber(mobileNumber);
    const rawPassword = String(password);

    if (!normalizedPhone || !rawPassword) {
      return res.status(400).json({
        success: false,
        error: "Mobile number and password are required.",
      });
    }

    const user = await User.findOne({ mobileNumber: normalizedPhone }).lean();
    if (!user) {
      return res.status(401).json({
        success: false,
        error: "Invalid mobile number or password.",
      });
    }

    const isMatch = await bcrypt.compare(rawPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: "Invalid mobile number or password.",
      });
    }

    const otp = await issueAndStoreOtp({
      mobileNumber: user.mobileNumber,
      email: user.email,
      purpose: "login",
    });

    const challengeToken = signLoginChallengeToken(user._id);

    return res.status(200).json({
      success: true,
      requiresOtp: true,
      challengeToken,
      otp,
      name: user.name,
      email: user.email,
      mobileNumber: user.mobileNumber,
      maskedEmail: maskEmailAddress(user.email),
      expiresInSeconds: OTP_TTL_MS / 1000,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/auth/login/verify-otp
 * Completes the after-login OTP verification and issues the full session JWT.
 */
export const verifyLoginOtp = async (req, res, next) => {
  try {
    const { challengeToken = "", otp = "" } = req.body ?? {};

    let userId;
    try {
      userId = verifyLoginChallengeToken(challengeToken);
    } catch {
      return res.status(401).json({
        success: false,
        error: "Login verification session expired. Please sign in again.",
      });
    }

    const user = await User.findById(userId).lean();
    if (!user) {
      return res.status(401).json({
        success: false,
        error: "User account not found.",
      });
    }

    const otpCheck = await verifyStoredOtp({
      mobileNumber: user.mobileNumber,
      purpose: "login",
      rawOtp: otp,
    });

    if (!otpCheck.ok) {
      return res.status(otpCheck.status).json({
        success: false,
        error: otpCheck.error,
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

/**
 * POST /api/auth/login/resend-otp
 * Generates a new OTP for an active login challenge for React EmailJS delivery.
 */
export const resendLoginOtp = async (req, res, next) => {
  try {
    const { challengeToken = "" } = req.body ?? {};

    let userId;
    try {
      userId = verifyLoginChallengeToken(challengeToken);
    } catch {
      return res.status(401).json({
        success: false,
        error: "Login verification session expired. Please sign in again.",
      });
    }

    const user = await User.findById(userId).lean();
    if (!user) {
      return res.status(401).json({
        success: false,
        error: "User account not found.",
      });
    }

    const otp = await issueAndStoreOtp({
      mobileNumber: user.mobileNumber,
      email: user.email,
      purpose: "login",
    });

    return res.status(200).json({
      success: true,
      otp,
      name: user.name,
      email: user.email,
      mobileNumber: user.mobileNumber,
      maskedEmail: maskEmailAddress(user.email),
      expiresInSeconds: OTP_TTL_MS / 1000,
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
