import mongoose from "mongoose";

const slotHoldSchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true }
);

slotHoldSchema.index({ doctor: 1, date: 1, startTime: 1 }, { unique: true });
slotHoldSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const SlotHold = mongoose.model("SlotHold", slotHoldSchema);
