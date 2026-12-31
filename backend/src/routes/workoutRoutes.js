import { Router } from "express";
import {
  deleteWorkoutByDate,
  getLatestWorkoutBeforeDate,
  getWorkoutsByMonth,
  upsertWorkout,
} from "../controllers/workoutController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

router.use(requireAuth);

router.get("/", getWorkoutsByMonth);
router.get("/latest", getLatestWorkoutBeforeDate);
router.post("/", upsertWorkout);
router.delete("/:date", deleteWorkoutByDate);

export default router;
