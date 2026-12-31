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
  hasSinchVerificationCredentials,
  maskMobileNumber,
  normalizeMobileNumber,
  reportSinchSmsVerification,
  startSinchSmsVerification,
} from "../utils/smsService.js";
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
  isPhoneVerified: Boolean(user.isPhoneVerified),
  exerciseCatalog:
    Array.isArray(user.exerciseCatalog) && user.exerciseCatalog.length > 0
      ? user.exerciseCatalog
      : DEFAULT_EXERCISE_CATALOG,
});

const issueAndStoreOtp = async ({ mobileNumber, purpose }) => {
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  if (hasSinchVerificationCredentials()) {
    const { verificationId } = await startSinchSmsVerification(mobileNumber);

    await OtpCode.findOneAndUpdate(
      { mobileNumber, purpose },
      {
        $set: {
          provider: "sinch",
          sinchVerificationId: verificationId,
          codeHash: null,
          attempts: 0,
          expiresAt,
        },
      },
      { upsert: true, new: true }
    );

    return { deliveredVia: "sinch" };
  }

  if (process.env.NODE_ENV === "production") {
    const err = new Error(
      "Sinch Verification is not configured. Set SINCH_APPLICATION_KEY and SINCH_APPLICATION_SECRET."
    );
    err.statusCode = 503;
    throw err;
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const codeHash = await bcrypt.hash(otp, 8);

  await OtpCode.findOneAndUpdate(
    { mobileNumber, purpose },
    {
      $set: {
        provider: "dev",
        sinchVerificationId: null,
        codeHash,
        attempts: 0,
        expiresAt,
      },
    },
    { upsert: true, new: true }
  );

  console.log(`[DEV OTP] (${purpose}) ${mobileNumber} => ${otp}`);
  return { deliveredVia: "dev", devOtp: otp };
};

const verifyStoredOtp = async ({ mobileNumber, purpose, rawOtp }) => {
  const cleanOtp = String(rawOtp ?? "").replace(/\D/g, "");
  if (!/^\d{4,8}$/.test(cleanOtp)) {
    return {
      ok: false,
      status: 400,
      error: "Please enter a valid 4 to 8 digit OTP code.",
    };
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

  if (record.provider === "sinch" && record.sinchVerificationId) {
    const result = await reportSinchSmsVerification({
      verificationId: record.sinchVerificationId,
      code: cleanOtp,
    });

    if (result.verified) {
      await OtpCode.deleteOne({ _id: record._id });
      return { ok: true };
    }

    if (
      result.reason === "Expired" ||
      result.status === "ABORTED" ||
      result.status === "DENIED" ||
      result.status === "ERROR"
    ) {
      await OtpCode.deleteOne({ _id: record._id });
      return {
        ok: false,
        status: 400,
        error: result.reason
          ? `Verification failed (${result.reason}). Please request a new OTP.`
          : "Verification expired or failed. Please request a new OTP.",
      };
    }

    await OtpCode.updateOne({ _id: record._id }, { $inc: { attempts: 1 } });
    return {
      ok: false,
      status: 400,
      error: "Invalid OTP code. Please try again.",
    };
  }

  if (!record.codeHash) {
    await OtpCode.deleteOne({ _id: record._id });
    return {
      ok: false,
      status: 400,
      error: "OTP session invalid. Please request a new OTP.",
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
 * Validates registration fields and sends an SMS OTP to the mobile number via Sinch.
 */
export const sendRegisterOtp = async (req, res, next) => {
  try {
    const { name = "", mobileNumber = "", password = "" } = req.body ?? {};
    const cleanName = String(name).trim();
    const normalizedPhone = normalizeMobileNumber(mobileNumber);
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

    if (rawPassword.length < 6) {
      return res.status(400).json({
        success: false,
        error: "Password must be at least 6 characters.",
      });
    }

    const existing = await User.findOne({ mobileNumber: normalizedPhone }).lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        error: "An account with this mobile number already exists.",
      });
    }

    const delivery = await issueAndStoreOtp({
      mobileNumber: normalizedPhone,
      purpose: "register",
    });

    return res.status(200).json({
      success: true,
      mobileNumber: normalizedPhone,
      maskedMobile: maskMobileNumber(normalizedPhone),
      expiresInSeconds: OTP_TTL_MS / 1000,
      ...delivery,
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
      password = "",
      otp = "",
    } = req.body ?? {};
    const cleanName = String(name).trim();
    const normalizedPhone = normalizeMobileNumber(mobileNumber);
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

    if (rawPassword.length < 6) {
      return res.status(400).json({
        success: false,
        error: "Password must be at least 6 characters.",
      });
    }

    const existing = await User.findOne({ mobileNumber: normalizedPhone }).lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        error: "An account with this mobile number already exists.",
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
      isPhoneVerified: true,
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
        error: "An account with this mobile number already exists.",
      });
    }
    return next(error);
  }
};

/**
 * POST /api/auth/login
 * Verifies mobile number + password, then dispatches an SMS OTP via Sinch for after-login verification.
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

    const delivery = await issueAndStoreOtp({
      mobileNumber: user.mobileNumber,
      purpose: "login",
    });

    const challengeToken = signLoginChallengeToken(user._id);

    return res.status(200).json({
      success: true,
      requiresOtp: true,
      challengeToken,
      mobileNumber: user.mobileNumber,
      maskedMobile: maskMobileNumber(user.mobileNumber),
      expiresInSeconds: OTP_TTL_MS / 1000,
      ...delivery,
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
 * Re-sends the after-login OTP for an active login challenge.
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

    const delivery = await issueAndStoreOtp({
      mobileNumber: user.mobileNumber,
      purpose: "login",
    });

    return res.status(200).json({
      success: true,
      maskedMobile: maskMobileNumber(user.mobileNumber),
      expiresInSeconds: OTP_TTL_MS / 1000,
      ...delivery,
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
