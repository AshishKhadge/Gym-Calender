import mongoose from "mongoose";

const otpCodeSchema = new mongoose.Schema(
  {
    mobileNumber: {
      type: String,
      required: true,
      trim: true,
    },
    purpose: {
      type: String,
      enum: ["register", "login"],
      required: true,
    },
    provider: {
      type: String,
      enum: ["sinch", "dev"],
      default: "dev",
    },
    sinchVerificationId: {
      type: String,
      default: null,
    },
    codeHash: {
      type: String,
      default: null,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

otpCodeSchema.index({ mobileNumber: 1, purpose: 1 }, { unique: true });
otpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const OtpCode = mongoose.model("OtpCode", otpCodeSchema);

export default OtpCode;
