import mongoose from "mongoose";

const workingHourSchema = new mongoose.Schema(
  {
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
    start: { type: String, required: true },
    end: { type: String, required: true }
  },
  { _id: false }
);

const doctorSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    specialisation: { type: String, required: true, trim: true },
    workingHours: { type: [workingHourSchema], default: [] },
    slotDurationMinutes: { type: Number, default: 30, min: 5 },
    leaveDays: { type: [String], default: [] }
  },
  { timestamps: true }
);

export const Doctor = mongoose.model("Doctor", doctorSchema);
