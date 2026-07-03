import { MedicationReminder } from "../models/MedicationReminder.js";
import { sendEmail } from "./emailService.js";

function addHours(date, hours) {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

function intervalHours(frequency) {
  if (frequency === "TWICE_DAILY") return 12;
  if (frequency === "THREE_TIMES_DAILY" || frequency === "EVERY_8_HOURS") return 8;
  return 24;
}

export async function createMedicationReminders({ patient, appointment, prescription }) {
  const now = new Date();
  const reminders = [];

  for (const item of prescription) {
    const days = Number(item.days || 1);
    const endAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    reminders.push({
      patient: patient._id,
      appointment: appointment._id,
      medicineName: item.medicineName,
      dose: item.dose || "",
      frequency: item.frequency || "ONCE_DAILY",
      instructions: item.instructions || "",
      nextRunAt: addHours(now, 1),
      endAt,
      active: true
    });
  }

  if (reminders.length) {
    await MedicationReminder.insertMany(reminders);
  }
}

export async function processDueMedicationReminders() {
  const now = new Date();
  const dueReminders = await MedicationReminder.find({
    active: true,
    nextRunAt: { $lte: now }
  })
    .populate("patient")
    .limit(50);

  for (const reminder of dueReminders) {
    if (reminder.endAt <= now) {
      reminder.active = false;
      await reminder.save();
      continue;
    }

    await sendEmail({
      to: reminder.patient.email,
      subject: `Medication reminder: ${reminder.medicineName}`,
      body: `Hello ${reminder.patient.name},\n\nThis is your reminder to take ${reminder.medicineName} ${reminder.dose || ""}.\nInstructions: ${reminder.instructions || "Follow the prescription."}\n\n- Healthcare Appointment Manager`
    });

    reminder.nextRunAt = addHours(now, intervalHours(reminder.frequency));
    await reminder.save();
  }
}
