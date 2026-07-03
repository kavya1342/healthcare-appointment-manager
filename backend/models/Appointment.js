import mongoose from "mongoose";

const prescriptionSchema = new mongoose.Schema(
  {
    medicineName: { type: String, required: true },
    dose: { type: String, default: "" },
    frequency: {
      type: String,
      enum: ["ONCE_DAILY", "TWICE_DAILY", "THREE_TIMES_DAILY", "EVERY_8_HOURS", "CUSTOM"],
      default: "ONCE_DAILY"
    },
    days: { type: Number, default: 1, min: 1 },
    instructions: { type: String, default: "" }
  },
  { _id: false }
);

const appointmentSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true },
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    symptoms: { type: String, required: true },
    preVisitSummary: { type: String, default: "" },
    urgencyLevel: { type: String, enum: ["Low", "Medium", "High", "Unknown"], default: "Unknown" },
    doctorNotes: { type: String, default: "" },
    prescription: { type: [prescriptionSchema], default: [] },
    postVisitSummary: { type: String, default: "" },
    calendarEventId: { type: String, default: "" },
    status: {
      type: String,
      enum: ["booked", "completed", "cancelled"],
      default: "booked"
    },
    cancellationReason: { type: String, default: "" }
  },
  { timestamps: true }
);

appointmentSchema.index(
  { doctor: 1, date: 1, startTime: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["booked", "completed"] } }
  }
);

export const Appointment = mongoose.model("Appointment", appointmentSchema);
