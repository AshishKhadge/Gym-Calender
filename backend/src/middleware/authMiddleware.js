import jwt from "jsonwebtoken";
import User from "../models/User.js";

const getJwtSecret = () => {
  return process.env.JWT_SECRET || "calbreaker-dev-jwt-secret-change-me";
};

export const signAuthToken = (userId) => {
  return jwt.sign({ userId: String(userId), scope: "session" }, getJwtSecret(), {
    expiresIn: "30d",
  });
};

export const signLoginChallengeToken = (userId) => {
  return jwt.sign(
    { challengeUserId: String(userId), scope: "login_otp" },
    getJwtSecret(),
    { expiresIn: "5m" }
  );
};

export const verifyLoginChallengeToken = (token) => {
  const decoded = jwt.verify(String(token || ""), getJwtSecret());
  if (decoded?.scope !== "login_otp" || !decoded?.challengeUserId) {
    throw new Error("Invalid login verification token.");
  }
  return decoded.challengeUserId;
};

export const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || "";
    const [scheme, token] = authHeader.split(" ");

    if (scheme !== "Bearer" || !token) {
      return res.status(401).json({
        success: false,
        error: "Authentication required. Please log in.",
      });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded?.scope !== "session" || !decoded?.userId) {
      return res.status(401).json({
        success: false,
        error: "OTP verification required before accessing this resource.",
      });
    }

    const user = await User.findById(decoded.userId).lean();

    if (!user) {
      return res.status(401).json({
        success: false,
        error: "Session is invalid or user no longer exists.",
      });
    }

    req.userId = user._id;
    req.user = user;
    return next();
  } catch (error) {
    if (
      error?.name === "JsonWebTokenError" ||
      error?.name === "TokenExpiredError"
    ) {
      return res.status(401).json({
        success: false,
        error: "Session expired. Please log in again.",
      });
    }
    return next(error);
  }
};
