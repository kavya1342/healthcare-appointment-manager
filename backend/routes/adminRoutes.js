import express from "express";
import bcrypt from "bcryptjs";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { User } from "../models/User.js";
import { Doctor } from "../models/Doctor.js";
import { Appointment } from "../models/Appointment.js";
import { sendEmail } from "../services/emailService.js";
import { deleteCalendarEvent } from "../services/calendarService.js";

const router = express.Router();
router.use(requireAuth, requireRole("admin"));

router.get("/doctors", async (req, res, next) => {
  try {
    const doctors = await Doctor.find().populate("user", "name email role isActive").sort({ createdAt: -1 });
    res.json({ doctors });
  } catch (error) {
    next(error);
  }
});

router.post("/doctors", async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      specialisation,
      workingHours = [],
      slotDurationMinutes = 30
    } = req.body;

    if (!name || !email || !password || !specialisation) {
      return res.status(400).json({ message: "Name, email, password and specialisation are required" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ message: "Email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash, role: "doctor" });

    const doctor = await Doctor.create({
      user: user._id,
      specialisation,
      workingHours: workingHours.length
        ? workingHours
        : [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, start: "09:00", end: "17:00" })),
      slotDurationMinutes
    });

    res.status(201).json({ doctor: await doctor.populate("user", "name email role") });
  } catch (error) {
    next(error);
  }
});

router.put("/doctors/:doctorId", async (req, res, next) => {
  try {
    const { specialisation, workingHours, slotDurationMinutes } = req.body;
    const doctor = await Doctor.findById(req.params.doctorId);

    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    if (specialisation) doctor.specialisation = specialisation;
    if (workingHours) doctor.workingHours = workingHours;
    if (slotDurationMinutes) doctor.slotDurationMinutes = slotDurationMinutes;

    await doctor.save();
    res.json({ doctor: await doctor.populate("user", "name email role") });
  } catch (error) {
    next(error);
  }
});

router.post("/doctors/:doctorId/leave", async (req, res, next) => {
  try {
    const { date } = req.body;
    const doctor = await Doctor.findById(req.params.doctorId).populate("user", "name email");

    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    if (!date) {
      return res.status(400).json({ message: "Leave date is required" });
    }

    if (!doctor.leaveDays.includes(date)) {
      doctor.leaveDays.push(date);
      await doctor.save();
    }

    const affectedAppointments = await Appointment.find({
      doctor: doctor._id,
      date,
      status: "booked"
    }).populate("patient", "name email");

    for (const appointment of affectedAppointments) {
      appointment.status = "cancelled";
      appointment.cancellationReason = `Doctor ${doctor.user.name} is on leave on ${date}`;
      await appointment.save();

      await deleteCalendarEvent(appointment.calendarEventId);
      await sendEmail({
        to: appointment.patient.email,
        subject: "Appointment cancelled: doctor unavailable",
        body: `Hello ${appointment.patient.name},\n\nYour appointment with Dr. ${doctor.user.name} on ${appointment.date} at ${appointment.startTime} has been cancelled because the doctor is on leave. Please book another slot.\n\n- Healthcare Appointment Manager`
      });
    }

    res.json({
      message: "Leave added. Affected patients were notified.",
      affectedAppointments: affectedAppointments.length,
      doctor
    });
  } catch (error) {
    next(error);
  }
});

export default router;
