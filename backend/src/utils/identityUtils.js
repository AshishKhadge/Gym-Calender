const E164_REGEX = /^\+[1-9]\d{7,14}$/;

/**
 * Normalizes a mobile number into E.164 format (e.g. +919876543210).
 */
export const normalizeMobileNumber = (rawInput, defaultCountryCode = "+91") => {
  const cleaned = String(rawInput ?? "").replace(/[\s\-().]/g, "");
  if (!cleaned) return "";

  let candidate = cleaned;
  if (!candidate.startsWith("+")) {
    const digitsOnly = candidate.replace(/\D/g, "").replace(/^0+/, "");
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

export const maskEmailAddress = (email) => {
  const str = String(email || "").trim();
  const [local, domain] = str.split("@");
  if (!local || !domain) return str;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${"•".repeat(Math.max(2, local.length - visible.length))}@${domain}`;
};
