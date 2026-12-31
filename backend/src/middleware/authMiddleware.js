import jwt from "jsonwebtoken";
import User from "../models/User.js";

const getJwtSecret = () => {
  return process.env.JWT_SECRET || "calbreaker-dev-jwt-secret-change-me";
};

export const signAuthToken = (userId) => {
  return jwt.sign({ userId: String(userId) }, getJwtSecret(), {
    expiresIn: "30d",
  });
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
    if (error?.name === "JsonWebTokenError" || error?.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        error: "Session expired. Please log in again.",
      });
    }
    return next(error);
  }
};
