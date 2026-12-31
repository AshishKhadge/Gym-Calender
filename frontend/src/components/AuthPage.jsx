import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FiAlertCircle,
  FiArrowRight,
  FiEye,
  FiEyeOff,
  FiLock,
  FiMail,
  FiUser,
} from "react-icons/fi";
import { loginUser, registerUser, setStoredToken } from "../api/workoutsApi";

export default function AuthPage({ onAuthSuccess }) {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const isRegister = mode === "register";

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setError("");
    setIsSubmitting(true);

    try {
      const response = isRegister
        ? await registerUser({ name, email, password })
        : await loginUser({ email, password });

      setStoredToken(response.token);
      onAuthSuccess(response.user);
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          "Authentication failed. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-x-hidden bg-[#ffffff] px-4 py-8 text-[#2b6777]">
      {/* Subtle ambient background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <motion.div
          animate={{ x: [0, 30, -15, 0], y: [0, -20, 15, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -left-28 -top-28 h-[380px] w-[380px] rounded-full bg-[#c8d8e4]/55 blur-[100px]"
        />
        <motion.div
          animate={{ x: [0, -25, 20, 0], y: [0, 25, -15, 0] }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -bottom-32 -right-24 h-[400px] w-[400px] rounded-full bg-[#52ab98]/25 blur-[110px]"
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-[#c8d8e4] bg-[#ffffff] shadow-[0_24px_60px_-20px_rgba(43,103,119,0.28)]"
      >
        {/* Top brand banner */}
        <div className="bg-[#2b6777] px-6 py-6 text-center text-[#ffffff]">
          <div className="mx-auto mb-3 h-16 w-16">
            <img
              src="/logo.png"
              alt="CalBreaker logo"
              className="h-full w-full object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.35)]"
            />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Cal<span className="text-[#c8d8e4]">Breaker</span>
          </h1>
          <p className="mt-1 text-xs font-medium tracking-wider text-[#c8d8e4]">
            PLAN • TRAIN • TRACK
          </p>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-7">
          {/* Mode Switcher */}
          <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] p-1">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`cursor-pointer rounded-xl py-2 text-xs font-bold transition-all sm:text-sm ${
                !isRegister
                  ? "bg-[#2b6777] text-[#ffffff] shadow-sm"
                  : "text-[#2b6777]/75 hover:text-[#2b6777]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`cursor-pointer rounded-xl py-2 text-xs font-bold transition-all sm:text-sm ${
                isRegister
                  ? "bg-[#2b6777] text-[#ffffff] shadow-sm"
                  : "text-[#2b6777]/75 hover:text-[#2b6777]"
              }`}
            >
              Create Account
            </button>
          </div>

          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                key="auth-error"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                role="alert"
                className="mb-4 flex items-center gap-2 rounded-2xl border border-[#EF4444]/40 bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
              >
                <FiAlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="space-y-4">
            <AnimatePresence initial={false}>
              {isRegister && (
                <motion.div
                  key="name-field"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <label
                    htmlFor="auth-name"
                    className="mb-1.5 block text-xs font-semibold text-[#2b6777]"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <FiUser className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52ab98]" />
                    <input
                      id="auth-name"
                      type="text"
                      required={isRegister}
                      minLength={2}
                      maxLength={60}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ashish Khadge"
                      className="w-full rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] py-2.5 pl-10 pr-3.5 text-base text-[#2b6777] placeholder-[#94A3B8] transition-colors focus:border-[#52ab98] focus:bg-[#ffffff] focus:outline-none sm:text-sm"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-semibold text-[#2b6777]"
              >
                Email Address
              </label>
              <div className="relative">
                <FiMail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52ab98]" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] py-2.5 pl-10 pr-3.5 text-base text-[#2b6777] placeholder-[#94A3B8] transition-colors focus:border-[#52ab98] focus:bg-[#ffffff] focus:outline-none sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-xs font-semibold text-[#2b6777]"
              >
                Password
              </label>
              <div className="relative">
                <FiLock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52ab98]" />
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] py-2.5 pl-10 pr-10 text-base text-[#2b6777] placeholder-[#94A3B8] transition-colors focus:border-[#52ab98] focus:bg-[#ffffff] focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[#64748B] hover:text-[#2b6777]"
                >
                  {showPassword ? (
                    <FiEyeOff className="h-4 w-4" />
                  ) : (
                    <FiEye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <motion.button
              type="submit"
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              disabled={isSubmitting}
              className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#2b6777] px-5 py-3 text-sm font-bold text-[#ffffff] shadow-md shadow-[#2b6777]/25 transition-colors hover:bg-[#52ab98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>
                {isSubmitting
                  ? isRegister
                    ? "Creating Account..."
                    : "Signing In..."
                  : isRegister
                    ? "Create Account & Start Tracking"
                    : "Sign In to CalBreaker"}
              </span>
              {!isSubmitting && <FiArrowRight className="h-4 w-4" />}
            </motion.button>
          </form>

          <p className="mt-5 text-center text-[11px] text-[#64748B]">
            Your workouts, custom exercises, and daily increments are saved
            privately to your account.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
