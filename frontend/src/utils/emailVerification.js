import emailjs from "@emailjs/browser";

export const hasEmailJsConfig = () => {
  return Boolean(
    import.meta.env.VITE_EMAILJS_SERVICE_ID?.trim() &&
      import.meta.env.VITE_EMAILJS_TEMPLATE_ID?.trim() &&
      import.meta.env.VITE_EMAILJS_PUBLIC_KEY?.trim()
  );
};

/**
 * Sends a 6-digit OTP verification email directly from React using @emailjs/browser.
 */
export const sendOtpViaReactEmailJS = async ({
  email,
  name,
  mobileNumber,
  otp,
  purpose,
}) => {
  const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID?.trim();
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID?.trim();
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY?.trim();

  if (!serviceId || !templateId || !publicKey) {
    if (import.meta.env.PROD) {
      throw new Error(
        "EmailJS is not configured. Add VITE_EMAILJS_SERVICE_ID, VITE_EMAILJS_TEMPLATE_ID, and VITE_EMAILJS_PUBLIC_KEY."
      );
    }
    return { deliveredVia: "dev", devOtp: otp };
  }

  const templateParams = {
    to_email: email,
    email,
    to_name: name || "CalBreaker User",
    name: name || "CalBreaker User",
    otp,
    passcode: otp,
    mobile_number: mobileNumber,
    purpose:
      purpose === "register" ? "Account Registration" : "Login Verification",
    app_name: "CalBreaker",
  };

  await emailjs.send(serviceId, templateId, templateParams, { publicKey });
  return { deliveredVia: "emailjs" };
};
