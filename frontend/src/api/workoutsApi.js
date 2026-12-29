import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/+$/, "") || "/api";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

export const fetchWorkoutsByMonth = async (monthKey) => {
  const { data } = await apiClient.get("/workouts", {
    params: { month: monthKey },
  });
  return data.workouts || [];
};

export const fetchLatestWorkoutBefore = async (dateStr) => {
  const { data } = await apiClient.get("/workouts/latest", {
    params: { before: dateStr },
  });
  return data.workout || null;
};

export const markWorkoutCompleted = async ({
  date,
  notes = "",
  exercises = {},
  increments = {},
}) => {
  const { data } = await apiClient.post("/workouts", {
    date,
    notes,
    exercises,
    increments,
  });
  return data.workout;
};

export const undoWorkoutCompletion = async (date) => {
  const { data } = await apiClient.delete(`/workouts/${date}`);
  return data;
};
