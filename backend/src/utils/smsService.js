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

/**
 * Sends an OTP via Twilio if configured, or via local dev mode outside production.
 */
export const sendOtpSms = async ({ mobileNumber, otp, purpose }) => {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_PHONE_NUMBER?.trim();

  if (sid && token && from) {
    const body = new URLSearchParams({
      To: mobileNumber,
      From: from,
      Body: `Your CalBreaker ${purpose === "register" ? "registration" : "login"} OTP is ${otp}. Valid for 5 minutes.`,
    });

    const auth = Buffer.from(`${sid}:${token}`).toString("base64");
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`SMS delivery failed: ${errorText}`);
    }

    return { deliveredVia: "twilio" };
  }

  if (process.env.NODE_ENV === "production") {
    const err = new Error(
      "SMS provider is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER."
    );
    err.statusCode = 503;
    throw err;
  }

  console.log(`[DEV OTP] (${purpose}) ${mobileNumber} => ${otp}`);
  return { deliveredVia: "dev", devOtp: otp };
};
