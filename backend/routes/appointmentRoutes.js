import express from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { Doctor } from "../models/Doctor.js";
import { Appointment } from "../models/Appointment.js";
import { SlotHold } from "../models/SlotHold.js";
import { buildSlotsForDoctor, findSlotEndTime, isValidDateString, isValidTimeString } from "../utils/timeSlots.js";
import { generatePreVisitSummary } from "../services/llmService.js";
import { sendEmail } from "../services/emailService.js";
import { createCalendarEvent, deleteCalendarEvent } from "../services/calendarService.js";

const router = express.Router();

async function cleanExpiredHolds() {
  await SlotHold.deleteMany({ expiresAt: { $lte: new Date() } });
}

router.get("/doctors", requireAuth, async (req, res, next) => {
  try {
    const query = {};
    if (req.query.specialisation) {
      query.specialisation = { $regex: req.query.specialisation, $options: "i" };
    }

    const doctors = await Doctor.find(query)
      .populate("user", "name email")
      .sort({ specialisation: 1 });

    res.json({ doctors });
  } catch (error) {
    next(error);
  }
});

router.get("/doctors/:doctorId/slots", requireAuth, async (req, res, next) => {
  try {
    const { date } = req.query;

    if (!isValidDateString(date || "")) {
      return res.status(400).json({ message: "Valid date query is required in YYYY-MM-DD format" });
    }

    await cleanExpiredHolds();

    const doctor = await Doctor.findById(req.params.doctorId).populate("user", "name email");
    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    const allSlots = buildSlotsForDoctor(doctor, date);

    const bookedAppointments = await Appointment.find({
      doctor: doctor._id,
      date,
      status: { $in: ["booked", "completed"] }
    }).select("startTime");

    const heldSlots = await SlotHold.find({ doctor: doctor._id, date }).select("startTime expiresAt");

    const unavailable = new Set([
      ...bookedAppointments.map((item) => item.startTime),
      ...heldSlots.map((item) => item.startTime)
    ]);

    const slots = allSlots.map((slot) => ({
      ...slot,
      available: !unavailable.has(slot.startTime)
    }));

    res.json({ doctor, date, slots });
  } catch (error) {
    next(error);
  }
});

router.post("/appointments/hold", requireAuth, requireRole("patient"), async (req, res, next) => {
  try {
    const { doctorId, date, startTime } = req.body;

    if (!doctorId || !isValidDateString(date || "") || !isValidTimeString(startTime || "")) {
      return res.status(400).json({ message: "doctorId, date and startTime are required" });
    }

    await cleanExpiredHolds();

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    if (doctor.leaveDays.includes(date)) {
      return res.status(409).json({ message: "Doctor is on leave on this date" });
    }

    const endTime = findSlotEndTime(doctor, date, startTime);
    if (!endTime) {
      return res.status(400).json({ message: "Selected slot is outside doctor's working hours" });
    }

    const existingAppointment = await Appointment.findOne({
      doctor: doctor._id,
      date,
      startTime,
      status: { $in: ["booked", "completed"] }
    });

    if (existingAppointment) {
      return res.status(409).json({ message: "Slot is already booked" });
    }

    const hold = await SlotHold.create({
      doctor: doctor._id,
      patient: req.user._id,
      date,
      startTime,
      endTime,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000)
    });

    res.status(201).json({
      message: "Slot held for 5 minutes. Confirm booking before it expires.",
      hold
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Slot is temporarily held or already booked" });
    }
    next(error);
  }
});

router.post("/appointments/book", requireAuth, requireRole("patient"), async (req, res, next) => {
  try {
    const { holdId, symptoms } = req.body;

    if (!holdId || !symptoms) {
      return res.status(400).json({ message: "holdId and symptoms are required" });
    }

    await cleanExpiredHolds();

    const hold = await SlotHold.findOne({ _id: holdId, patient: req.user._id });
    if (!hold) {
      return res.status(404).json({ message: "Slot hold not found or expired" });
    }

    const doctor = await Doctor.findById(hold.doctor).populate("user", "name email");
    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    if (doctor.leaveDays.includes(hold.date)) {
      await hold.deleteOne();
      return res.status(409).json({ message: "Doctor is now on leave for this date" });
    }

    const preVisit = await generatePreVisitSummary(symptoms);

    let appointment;
    try {
      appointment = await Appointment.create({
        patient: req.user._id,
        doctor: doctor._id,
        date: hold.date,
        startTime: hold.startTime,
        endTime: hold.endTime,
        symptoms,
        preVisitSummary: preVisit.summary,
        urgencyLevel: preVisit.urgencyLevel,
        status: "booked"
      });
    } catch (error) {
      if (error.code === 11000) {
        await hold.deleteOne();
        return res.status(409).json({ message: "Slot was just booked by another patient. Please choose another slot." });
      }
      throw error;
    }

    const calendarResult = await createCalendarEvent({
      appointment,
      patient: req.user,
      doctorUser: doctor.user
    });

    if (calendarResult.eventId) {
      appointment.calendarEventId = calendarResult.eventId;
      await appointment.save();
    }

    await hold.deleteOne();

    await sendEmail({
      to: req.user.email,
      subject: "Appointment booking confirmed",
      body: `Hello ${req.user.name},\n\nYour appointment with Dr. ${doctor.user.name} is confirmed on ${appointment.date} at ${appointment.startTime}.\n\n- Healthcare Appointment Manager`
    });

    await sendEmail({
      to: doctor.user.email,
      subject: "New appointment booked",
      body: `Hello Dr. ${doctor.user.name},\n\nA new appointment is booked for ${appointment.date} at ${appointment.startTime}.\n\nPre-visit summary:\n${appointment.preVisitSummary}\nUrgency: ${appointment.urgencyLevel}\n\n- Healthcare Appointment Manager`
    });

    res.status(201).json({ appointment });
  } catch (error) {
    next(error);
  }
});

router.patch("/appointments/:appointmentId/cancel", requireAuth, async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.appointmentId)
      .populate("patient", "name email")
      .populate({ path: "doctor", populate: { path: "user", select: "name email" } });

    if (!appointment) {
      return res.status(404).json({ message: "Appointment not found" });
    }

    const isPatientOwner = appointment.patient._id.equals(req.user._id);
    const isDoctorOwner = appointment.doctor.user._id.equals(req.user._id);
    const isAdmin = req.user.role === "admin";

    if (!isPatientOwner && !isDoctorOwner && !isAdmin) {
      return res.status(403).json({ message: "You cannot cancel this appointment" });
    }

    if (appointment.status !== "booked") {
      return res.status(400).json({ message: "Only booked appointments can be cancelled" });
    }

    appointment.status = "cancelled";
    appointment.cancellationReason = req.body.reason || "Cancelled by user";
    await appointment.save();

    await deleteCalendarEvent(appointment.calendarEventId);

    await sendEmail({
      to: appointment.patient.email,
      subject: "Appointment cancelled",
      body: `Hello ${appointment.patient.name},\n\nYour appointment on ${appointment.date} at ${appointment.startTime} has been cancelled. Reason: ${appointment.cancellationReason}\n\n- Healthcare Appointment Manager`
    });

    await sendEmail({
      to: appointment.doctor.user.email,
      subject: "Appointment cancelled",
      body: `Hello Dr. ${appointment.doctor.user.name},\n\nThe appointment on ${appointment.date} at ${appointment.startTime} has been cancelled. Reason: ${appointment.cancellationReason}\n\n- Healthcare Appointment Manager`
    });

    res.json({ appointment });
  } catch (error) {
    next(error);
  }
});

export default router;
