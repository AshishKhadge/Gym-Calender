import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/+$/, "") || "/api";

const TOKEN_STORAGE_KEY = "calbreaker_auth_token";
const USER_STORAGE_KEY = "calbreaker_auth_user";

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

export const getStoredUser = () => {
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const setStoredUser = (user) => {
  try {
    if (user) {
      window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    }
  } catch {
    // Ignore storage errors
  }
};

export const clearStoredToken = () => {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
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

export const sendRegisterOtp = async ({
  name,
  mobileNumber,
  email,
  password,
}) => {
  const { data } = await apiClient.post("/auth/register/send-otp", {
    name,
    mobileNumber,
    email,
    password,
  });
  return data;
};

export const verifyRegisterOtp = async ({
  name,
  mobileNumber,
  email,
  password,
  otp,
}) => {
  const { data } = await apiClient.post("/auth/register/verify-otp", {
    name,
    mobileNumber,
    email,
    password,
    otp,
  });
  return data;
};

export const loginUser = async ({ mobileNumber, password }) => {
  const { data } = await apiClient.post("/auth/login", {
    mobileNumber,
    password,
  });
  return data;
};

export const verifyLoginOtp = async ({ challengeToken, otp }) => {
  const { data } = await apiClient.post("/auth/login/verify-otp", {
    challengeToken,
    otp,
  });
  return data;
};

export const resendLoginOtp = async ({ challengeToken }) => {
  const { data } = await apiClient.post("/auth/login/resend-otp", {
    challengeToken,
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
