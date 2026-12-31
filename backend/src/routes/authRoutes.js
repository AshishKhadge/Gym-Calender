import { Router } from "express";
import {
  getCurrentUser,
  loginUser,
  registerUser,
  updateExerciseCatalog,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/me", requireAuth, getCurrentUser);
router.put("/exercises", requireAuth, updateExerciseCatalog);

export default router;
