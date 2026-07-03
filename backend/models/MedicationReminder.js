import mongoose from "mongoose";

const medicationReminderSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true },
    medicineName: { type: String, required: true },
    dose: { type: String, default: "" },
    frequency: { type: String, required: true },
    instructions: { type: String, default: "" },
    nextRunAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const MedicationReminder = mongoose.model("MedicationReminder", medicationReminderSchema);
