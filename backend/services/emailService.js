import nodemailer from "nodemailer";
import { NotificationLog } from "../models/NotificationLog.js";

function hasEmailConfig() {
  return Boolean(process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS);
}

function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT || 587),
    secure: Number(process.env.EMAIL_PORT || 587) === 465,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
}

export async function sendEmail({ to, subject, body }) {
  const log = await NotificationLog.create({
    recipient: to,
    subject,
    body,
    status: "pending",
    attempts: 0
  });

  try {
    if (!hasEmailConfig()) {
      console.log("Email skipped because SMTP env variables are missing:", { to, subject });
      log.status = "sent";
      log.attempts = 1;
      await log.save();
      return { skipped: true };
    }

    const transporter = createTransporter();
    await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to,
      subject,
      text: body
    });

    log.status = "sent";
    log.attempts = 1;
    await log.save();
    return { sent: true };
  } catch (error) {
    log.status = "failed";
    log.attempts = 1;
    log.lastError = error.message;
    log.nextRetryAt = new Date(Date.now() + 15 * 60 * 1000);
    await log.save();
    return { sent: false, error: error.message };
  }
}

export async function retryFailedEmails() {
  const dueLogs = await NotificationLog.find({
    status: "failed",
    nextRetryAt: { $lte: new Date() },
    attempts: { $lt: 3 }
  }).limit(20);

  if (!hasEmailConfig()) return;

  const transporter = createTransporter();

  for (const log of dueLogs) {
    try {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
        to: log.recipient,
        subject: log.subject,
        text: log.body
      });

      log.status = "sent";
      log.attempts += 1;
      log.lastError = "";
      log.nextRetryAt = null;
      await log.save();
    } catch (error) {
      log.attempts += 1;
      log.lastError = error.message;
      log.nextRetryAt = new Date(Date.now() + 15 * 60 * 1000);
      await log.save();
    }
  }
}
