import { Router } from "express";
import {
  getCurrentUser,
  loginUser,
  resendLoginOtp,
  sendRegisterOtp,
  updateExerciseCatalog,
  verifyLoginOtp,
  verifyRegisterOtp,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

router.post("/register/send-otp", sendRegisterOtp);
router.post("/register/verify-otp", verifyRegisterOtp);
router.post("/login", loginUser);
router.post("/login/verify-otp", verifyLoginOtp);
router.post("/login/resend-otp", resendLoginOtp);
router.get("/me", requireAuth, getCurrentUser);
router.put("/exercises", requireAuth, updateExerciseCatalog);

export default router;
