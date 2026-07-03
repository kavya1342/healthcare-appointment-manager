import cron from "node-cron";
import { processDueMedicationReminders } from "../services/medicationService.js";
import { retryFailedEmails } from "../services/emailService.js";

export function startReminderJobs() {
  cron.schedule("*/15 * * * *", async () => {
    try {
      await processDueMedicationReminders();
      await retryFailedEmails();
    } catch (error) {
      console.error("Background job failed:", error.message);
    }
  });

  console.log("Background jobs started");
}
