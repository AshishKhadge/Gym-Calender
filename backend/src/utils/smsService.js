import { SinchClient, Verification } from "@sinch/sdk-core";

const E164_REGEX = /^\+[1-9]\d{7,14}$/;

/**
 * Normalizes a mobile number into E.164 format (e.g. +919876543210).
 */
export const normalizeMobileNumber = (rawInput, defaultCountryCode = "+91") => {
  const cleaned = String(rawInput ?? "").replace(/[\s\-().]/g, "");
  if (!cleaned) return "";

  let candidate = cleaned;
  if (!candidate.startsWith("+")) {
    const digitsOnly = candidate.replace(/\D/g, "");
    if (digitsOnly.length === 10) {
      candidate = `${defaultCountryCode}${digitsOnly}`;
    } else if (digitsOnly.length >= 8 && digitsOnly.length <= 15) {
      candidate = `+${digitsOnly}`;
    } else {
      return "";
    }
  }

  return E164_REGEX.test(candidate) ? candidate : "";
};

export const maskMobileNumber = (mobileNumber) => {
  const str = String(mobileNumber || "");
  if (str.length <= 6) return str;
  return `${str.slice(0, 3)}••••${str.slice(-4)}`;
};

export const hasSinchVerificationCredentials = () => {
  return Boolean(
    process.env.SINCH_APPLICATION_KEY?.trim() &&
      process.env.SINCH_APPLICATION_SECRET?.trim()
  );
};

const createSinchClient = () => {
  return new SinchClient({
    applicationKey: process.env.SINCH_APPLICATION_KEY?.trim(),
    applicationSecret: process.env.SINCH_APPLICATION_SECRET?.trim(),
  });
};

/**
 * Starts an SMS OTP verification using the official @sinch/sdk-core Verification API.
 */
export const startSinchSmsVerification = async (mobileNumber) => {
  const sinchClient = createSinchClient();
  const requestData =
    Verification.startVerificationHelper.buildSmsRequest(mobileNumber);
  const response = await sinchClient.verification.verifications.startSms(
    requestData
  );

  if (!response?.id) {
    throw new Error("Sinch Verification did not return a verification ID.");
  }

  return {
    verificationId: response.id,
  };
};

/**
 * Reports an SMS OTP code back to Sinch Verification API by verification ID.
 */
export const reportSinchSmsVerification = async ({ verificationId, code }) => {
  const sinchClient = createSinchClient();
  const requestData =
    Verification.reportVerificationByIdHelper.buildSmsRequest(
      verificationId,
      code
    );
  const response = await sinchClient.verification.verifications.reportSmsById(
    requestData
  );

  return {
    verified: response?.status === "SUCCESSFUL",
    status: response?.status || "ERROR",
    reason: response?.reason || "",
  };
};
