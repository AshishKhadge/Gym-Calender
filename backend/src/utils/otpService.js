import nodemailer from "nodemailer";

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

export const maskEmailAddress = (email) => {
  const str = String(email || "").trim();
  const [local, domain] = str.split("@");
  if (!local || !domain) return str;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${"•".repeat(Math.max(2, local.length - visible.length))}@${domain}`;
};

const buildOtpEmailHtml = ({ otp, purpose, mobileNumber }) => {
  const actionLabel =
    purpose === "register" ? "Account Registration" : "Login Verification";

  return `
    <div style="font-family: Inter, Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #ffffff; border: 1px solid #c8d8e4; border-radius: 16px; overflow: hidden;">
      <div style="background: #2b6777; padding: 20px 24px; color: #ffffff;">
        <h2 style="margin: 0; font-size: 20px; letter-spacing: -0.3px;">CalBreaker</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #c8d8e4;">${actionLabel}</p>
      </div>
      <div style="padding: 24px; color: #2b6777;">
        <p style="margin: 0 0 12px; font-size: 14px; line-height: 1.5;">
          Use the 6-digit verification code below for mobile account <strong>${mobileNumber}</strong>:
        </p>
        <div style="margin: 18px 0; padding: 16px; background: #f2f2f2; border: 1px solid #c8d8e4; border-radius: 12px; text-align: center;">
          <span style="font-family: monospace; font-size: 30px; font-weight: 700; letter-spacing: 8px; color: #2b6777;">${otp}</span>
        </div>
        <p style="margin: 0; font-size: 12px; color: #64748B;">
          This OTP expires in 5 minutes. If you did not request this code, you can ignore this email.
        </p>
      </div>
    </div>
  `;
};

/**
 * Sends a free 6-digit OTP email using Resend API or Gmail/SMTP via Nodemailer,
 * with a non-production dev fallback when no email credentials are configured yet.
 */
export const sendOtpEmail = async ({ email, mobileNumber, otp, purpose }) => {
  const subject =
    purpose === "register"
      ? "CalBreaker — Verify Your Registration OTP"
      : "CalBreaker — Your Login Verification OTP";
  const html = buildOtpEmailHtml({ otp, purpose, mobileNumber });
  const text = `Your CalBreaker ${purpose} OTP for ${mobileNumber} is ${otp}. Valid for 5 minutes.`;

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const fromAddress =
    process.env.EMAIL_FROM?.trim() ||
    smtpUser ||
    "CalBreaker <onboarding@resend.dev>";

  if (resendApiKey) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [email],
        subject,
        html,
        text,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Resend email delivery failed: ${errorText}`);
    }

    return { deliveredVia: "resend" };
  }

  if (smtpUser && smtpPass) {
    const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
    const port = Number(process.env.SMTP_PORT) || 465;
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: fromAddress.includes("<") ? fromAddress : `CalBreaker <${fromAddress}>`,
      to: email,
      subject,
      text,
      html,
    });

    return { deliveredVia: "smtp" };
  }

  if (process.env.NODE_ENV === "production") {
    const err = new Error(
      "Email OTP provider is not configured. Set SMTP_USER + SMTP_PASS (Gmail App Password) or RESEND_API_KEY."
    );
    err.statusCode = 503;
    throw err;
  }

  console.log(`[DEV EMAIL OTP] (${purpose}) ${email} [${mobileNumber}] => ${otp}`);
  return { deliveredVia: "dev", devOtp: otp };
};
