import { google } from "googleapis";

function hasCalendarConfig() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REDIRECT_URI &&
      process.env.GOOGLE_REFRESH_TOKEN
  );
}

function getCalendarClient() {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );

  oauth2Client.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
  return google.calendar({ version: "v3", auth: oauth2Client });
}

function dateTime(date, time) {
  return `${date}T${time}:00`;
}

export async function createCalendarEvent({ appointment, patient, doctorUser }) {
  try {
    if (!hasCalendarConfig()) {
      console.log("Calendar event skipped because Google OAuth env variables are missing");
      return { skipped: true, eventId: "" };
    }

    const calendar = getCalendarClient();
    const response = await calendar.events.insert({
      calendarId: process.env.GOOGLE_CALENDAR_ID || "primary",
      sendUpdates: "all",
      requestBody: {
        summary: `Clinic appointment with Dr. ${doctorUser.name}`,
        description: `Patient: ${patient.name}\nSymptoms: ${appointment.symptoms}\nPre-visit summary:\n${appointment.preVisitSummary}`,
        start: {
          dateTime: dateTime(appointment.date, appointment.startTime),
          timeZone: "Asia/Kolkata"
        },
        end: {
          dateTime: dateTime(appointment.date, appointment.endTime),
          timeZone: "Asia/Kolkata"
        },
        attendees: [{ email: patient.email }, { email: doctorUser.email }]
      }
    });

    return { eventId: response.data.id };
  } catch (error) {
    console.error("Calendar create failed:", error.message);
    return { eventId: "", error: error.message };
  }
}

export async function deleteCalendarEvent(eventId) {
  try {
    if (!eventId || !hasCalendarConfig()) return { skipped: true };

    const calendar = getCalendarClient();
    await calendar.events.delete({
      calendarId: process.env.GOOGLE_CALENDAR_ID || "primary",
      eventId,
      sendUpdates: "all"
    });

    return { deleted: true };
  } catch (error) {
    console.error("Calendar delete failed:", error.message);
    return { deleted: false, error: error.message };
  }
}
