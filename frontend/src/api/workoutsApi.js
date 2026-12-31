import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/+$/, "") || "/api";

const TOKEN_STORAGE_KEY = "calbreaker_auth_token";

export const getStoredToken = () => {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
};

export const setStoredToken = (token) => {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // Ignore storage errors
  }
};

export const clearStoredToken = () => {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const registerUser = async ({ name, email, password }) => {
  const { data } = await apiClient.post("/auth/register", {
    name,
    email,
    password,
  });
  return data;
};

export const loginUser = async ({ email, password }) => {
  const { data } = await apiClient.post("/auth/login", {
    email,
    password,
  });
  return data;
};

export const fetchCurrentUser = async () => {
  const { data } = await apiClient.get("/auth/me");
  return data.user;
};

export const updateUserExerciseCatalog = async (exerciseCatalog) => {
  const { data } = await apiClient.put("/auth/exercises", {
    exerciseCatalog,
  });
  return data;
};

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
  exerciseSnapshot = [],
}) => {
  const { data } = await apiClient.post("/workouts", {
    date,
    notes,
    exercises,
    increments,
    exerciseSnapshot,
  });
  return data.workout;
};

export const undoWorkoutCompletion = async (date) => {
  const { data } = await apiClient.delete(`/workouts/${date}`);
  return data;
};
