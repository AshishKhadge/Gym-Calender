import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FiAlertCircle,
  FiArrowLeft,
  FiArrowRight,
  FiCheckCircle,
  FiEye,
  FiEyeOff,
  FiLock,
  FiMail,
  FiPhone,
  FiRefreshCw,
  FiShield,
  FiUser,
} from "react-icons/fi";
import {
  loginUser,
  resendLoginOtp,
  sendRegisterOtp,
  setStoredToken,
  setStoredUser,
  verifyLoginOtp,
  verifyRegisterOtp,
} from "../api/workoutsApi";
import { sendOtpViaReactEmailJS } from "../utils/emailVerification";

const COUNTRY_CODES = [
  { code: "+91", label: "IN (+91)" },
  { code: "+1", label: "US (+1)" },
  { code: "+44", label: "UK (+44)" },
  { code: "+61", label: "AU (+61)" },
  { code: "+971", label: "AE (+971)" },
  { code: "+65", label: "SG (+65)" },
];

export default function AuthPage({ onAuthSuccess }) {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [step, setStep] = useState("credentials"); // "credentials" | "otp"

  const [name, setName] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneDigits, setPhoneDigits] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [otp, setOtp] = useState("");
  const [challengeToken, setChallengeToken] = useState("");
  const [maskedTarget, setMaskedTarget] = useState("");
  const [devOtpHint, setDevOtpHint] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const isRegister = mode === "register";
  const isOtpStep = step === "otp";
  const fullMobileNumber = `${countryCode}${phoneDigits.replace(/\D/g, "")}`;

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setStep("credentials");
    setOtp("");
    setChallengeToken("");
    setMaskedTarget("");
    setDevOtpHint("");
    setResendCooldown(0);
    setError("");
  };

  const handleBackToCredentials = () => {
    setStep("credentials");
    setOtp("");
    setChallengeToken("");
    setMaskedTarget("");
    setDevOtpHint("");
    setResendCooldown(0);
    setError("");
  };

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanDigits = phoneDigits.replace(/\D/g, "");
    if (cleanDigits.length < 8 || cleanDigits.length > 15) {
      setError("Please enter a valid mobile number.");
      return;
    }

    setError("");
    setIsSubmitting(true);

    try {
      if (isRegister) {
        const res = await sendRegisterOtp({
          name,
          mobileNumber: fullMobileNumber,
          email,
          password,
        });
        const emailResult = await sendOtpViaReactEmailJS({
          email: res.email,
          name: res.name,
          mobileNumber: res.mobileNumber,
          otp: res.otp,
          purpose: "register",
        });
        setMaskedTarget(res.maskedEmail || email);
        setDevOtpHint(emailResult.devOtp || "");
        setOtp("");
        setStep("otp");
        setResendCooldown(30);
      } else {
        const res = await loginUser({
          mobileNumber: fullMobileNumber,
          password,
        });
        const emailResult = await sendOtpViaReactEmailJS({
          email: res.email,
          name: res.name,
          mobileNumber: res.mobileNumber,
          otp: res.otp,
          purpose: "login",
        });
        setChallengeToken(res.challengeToken);
        setMaskedTarget(res.maskedEmail || "your registered email");
        setDevOtpHint(emailResult.devOtp || "");
        setOtp("");
        setStep("otp");
        setResendCooldown(30);
      }
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          err?.text ||
          err?.message ||
          "Unable to send OTP. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanOtp = otp.replace(/\D/g, "");
    if (cleanOtp.length !== 6) {
      setError("Please enter the 6-digit OTP code.");
      return;
    }

    setError("");
    setIsSubmitting(true);

    try {
      const response = isRegister
        ? await verifyRegisterOtp({
            name,
            mobileNumber: fullMobileNumber,
            email,
            password,
            otp: cleanOtp,
          })
        : await verifyLoginOtp({
            challengeToken,
            otp: cleanOtp,
          });

      setStoredToken(response.token);
      setStoredUser(response.user);
      onAuthSuccess(response.user);
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          "OTP verification failed. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isSubmitting) return;
    setError("");
    setIsSubmitting(true);

    try {
      const res = isRegister
        ? await sendRegisterOtp({
            name,
            mobileNumber: fullMobileNumber,
            email,
            password,
          })
        : await resendLoginOtp({ challengeToken });

      const emailResult = await sendOtpViaReactEmailJS({
        email: res.email,
        name: res.name,
        mobileNumber: res.mobileNumber,
        otp: res.otp,
        purpose: isRegister ? "register" : "login",
      });

      setDevOtpHint(emailResult.devOtp || "");
      setOtp("");
      setResendCooldown(30);
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          err?.text ||
          err?.message ||
          "Failed to resend OTP."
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

          {!isOtpStep ? (
            <form onSubmit={handleCredentialsSubmit} className="space-y-4">
              <AnimatePresence initial={false}>
                {isRegister && (
                  <motion.div
                    key="name-field"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-4 overflow-hidden"
                  >
                    <div>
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
                          placeholder="Your Name"
                          className="w-full rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] py-2.5 pl-10 pr-3.5 text-base text-[#2b6777] placeholder-[#94A3B8] transition-colors focus:border-[#52ab98] focus:bg-[#ffffff] focus:outline-none sm:text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-email"
                        className="mb-1.5 block text-xs font-semibold text-[#2b6777]"
                      >
                        Email Address (for free OTP delivery)
                      </label>
                      <div className="relative">
                        <FiMail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52ab98]" />
                        <input
                          id="auth-email"
                          type="email"
                          required={isRegister}
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@gmail.com"
                          className="w-full rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] py-2.5 pl-10 pr-3.5 text-base text-[#2b6777] placeholder-[#94A3B8] transition-colors focus:border-[#52ab98] focus:bg-[#ffffff] focus:outline-none sm:text-sm"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div>
                <label
                  htmlFor="auth-mobile"
                  className="mb-1.5 block text-xs font-semibold text-[#2b6777]"
                >
                  Mobile Number
                </label>
                <div className="flex gap-2">
                  <select
                    aria-label="Country code"
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="shrink-0 cursor-pointer rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] px-2.5 py-2.5 text-sm font-semibold text-[#2b6777] focus:border-[#52ab98] focus:bg-[#ffffff] focus:outline-none"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>

                  <div className="relative min-w-0 flex-1">
                    <FiPhone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52ab98]" />
                    <input
                      id="auth-mobile"
                      type="tel"
                      inputMode="numeric"
                      required
                      autoComplete="tel-national"
                      maxLength={15}
                      value={phoneDigits}
                      onChange={(e) =>
                        setPhoneDigits(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="9876543210"
                      className="font-mono-num w-full rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] py-2.5 pl-10 pr-3.5 text-base text-[#2b6777] placeholder-[#94A3B8] transition-colors focus:border-[#52ab98] focus:bg-[#ffffff] focus:outline-none sm:text-sm"
                    />
                  </div>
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
                    ? "Sending OTP..."
                    : isRegister
                      ? "Send Verification OTP"
                      : "Sign In & Send OTP"}
                </span>
                {!isSubmitting && <FiArrowRight className="h-4 w-4" />}
              </motion.button>
            </form>
          ) : (
            <form onSubmit={handleOtpSubmit} className="space-y-4">
              <div className="rounded-2xl border border-[#c8d8e4] bg-[#c8d8e4]/30 p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#2b6777]">
                  <FiShield className="h-4 w-4 text-[#52ab98]" />
                  <span>
                    {isRegister
                      ? "Verify Registration OTP"
                      : "After-Login OTP Verification"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#2b6777]/80">
                  {devOtpHint ? (
                    <>
                      EmailJS keys are empty in{" "}
                      <code className="font-mono-num font-semibold">
                        frontend/.env
                      </code>
                      , so no real email was sent. Use the Dev OTP below or add
                      your EmailJS keys to send to{" "}
                      <strong className="font-mono-num">{maskedTarget}</strong>.
                    </>
                  ) : isRegister ? (
                    <>
                      Enter the 6-digit OTP sent to{" "}
                      <strong className="font-mono-num">{maskedTarget}</strong>.
                    </>
                  ) : (
                    <>
                      Credentials verified! Enter the 6-digit OTP sent to{" "}
                      <strong className="font-mono-num">{maskedTarget}</strong>.
                    </>
                  )}
                </p>
              </div>

              {devOtpHint && (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#52ab98]/50 bg-[#52ab98]/10 px-3.5 py-2.5 text-xs text-[#2b6777]">
                  <span>
                    Dev OTP (add EmailJS keys to email):{" "}
                    <strong className="font-mono-num tracking-wider">
                      {devOtpHint}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setOtp(devOtpHint)}
                    className="cursor-pointer rounded-lg bg-[#2b6777] px-2.5 py-1 text-[11px] font-bold text-[#ffffff] hover:bg-[#52ab98]"
                  >
                    Autofill
                  </button>
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="auth-otp"
                    className="text-xs font-semibold text-[#2b6777]"
                  >
                    6-Digit OTP Code
                  </label>
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || isSubmitting}
                    onClick={handleResendOtp}
                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#52ab98] hover:text-[#2b6777] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <FiRefreshCw className="h-3 w-3" />
                    {resendCooldown > 0
                      ? `Resend in ${resendCooldown}s`
                      : "Resend OTP"}
                  </button>
                </div>

                <input
                  id="auth-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="Enter 6-digit OTP"
                  className="font-mono-num w-full rounded-2xl border border-[#c8d8e4] bg-[#f2f2f2] py-3 text-center text-xl font-bold tracking-[0.35em] text-[#2b6777] placeholder:text-sm placeholder:tracking-normal placeholder:font-normal placeholder-[#94A3B8] focus:border-[#52ab98] focus:bg-[#ffffff] focus:outline-none"
                />
              </div>

              <motion.button
                type="submit"
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                disabled={isSubmitting || otp.length !== 6}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#2b6777] px-5 py-3 text-sm font-bold text-[#ffffff] shadow-md shadow-[#2b6777]/25 transition-colors hover:bg-[#52ab98] disabled:cursor-not-allowed disabled:opacity-55"
              >
                <FiCheckCircle className="h-4 w-4" />
                <span>
                  {isSubmitting
                    ? "Verifying OTP..."
                    : isRegister
                      ? "Verify OTP & Create Account"
                      : "Verify OTP & Enter Calendar"}
                </span>
              </motion.button>

              <button
                type="button"
                onClick={handleBackToCredentials}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold text-[#64748B] hover:text-[#2b6777]"
              >
                <FiArrowLeft className="h-3.5 w-3.5" />
                Back to {isRegister ? "registration details" : "sign in"}
              </button>
            </form>
          )}

          <p className="mt-5 text-center text-[11px] text-[#64748B]">
            Log in with your mobile number. Free 6-digit OTPs are delivered to
            your verified email.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
