import { Router } from "express";
import {
  deleteWorkoutByDate,
  getLatestWorkoutBeforeDate,
  getWorkoutsByMonth,
  upsertWorkout,
} from "../controllers/workoutController.js";

const router = Router();

router.get("/", getWorkoutsByMonth);
router.get("/latest", getLatestWorkoutBeforeDate);
router.post("/", upsertWorkout);
router.delete("/:date", deleteWorkoutByDate);

export default router;
