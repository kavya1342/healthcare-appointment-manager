import mongoose from "mongoose";

const notificationLogSchema = new mongoose.Schema(
  {
    recipient: { type: String, required: true },
    channel: { type: String, enum: ["email"], default: "email" },
    subject: { type: String, required: true },
    body: { type: String, required: true },
    status: { type: String, enum: ["pending", "sent", "failed"], default: "pending" },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: "" },
    nextRetryAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export const NotificationLog = mongoose.model("NotificationLog", notificationLogSchema);
