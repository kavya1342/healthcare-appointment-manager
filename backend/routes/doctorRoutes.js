import express from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { Doctor } from "../models/Doctor.js";
import { Appointment } from "../models/Appointment.js";
import { generatePostVisitSummary } from "../services/llmService.js";
import { createMedicationReminders } from "../services/medicationService.js";
import { sendEmail } from "../services/emailService.js";

const router = express.Router();
router.use(requireAuth, requireRole("doctor"));

async function getDoctorProfile(userId) {
  return Doctor.findOne({ user: userId });
}

router.get("/appointments", async (req, res, next) => {
  try {
    const doctor = await getDoctorProfile(req.user._id);
    if (!doctor) return res.status(404).json({ message: "Doctor profile not found" });

    const appointments = await Appointment.find({ doctor: doctor._id })
      .populate("patient", "name email")
      .sort({ date: 1, startTime: 1 });

    res.json({ appointments });
  } catch (error) {
    next(error);
  }
});

router.patch("/appointments/:appointmentId/complete", async (req, res, next) => {
  try {
    const doctor = await getDoctorProfile(req.user._id);
    if (!doctor) return res.status(404).json({ message: "Doctor profile not found" });

    const { doctorNotes, prescription = [] } = req.body;
    if (!doctorNotes) {
      return res.status(400).json({ message: "Doctor notes are required" });
    }

    const appointment = await Appointment.findOne({
      _id: req.params.appointmentId,
      doctor: doctor._id,
      status: "booked"
    }).populate("patient", "name email");

    if (!appointment) {
      return res.status(404).json({ message: "Booked appointment not found" });
    }

    const postVisitSummary = await generatePostVisitSummary(doctorNotes, prescription);

    appointment.doctorNotes = doctorNotes;
    appointment.prescription = prescription;
    appointment.postVisitSummary = postVisitSummary;
    appointment.status = "completed";
    await appointment.save();

    await createMedicationReminders({
      patient: appointment.patient,
      appointment,
      prescription
    });

    await sendEmail({
      to: appointment.patient.email,
      subject: "Your post-visit summary is ready",
      body: `Hello ${appointment.patient.name},\n\nHere is your post-visit summary:\n\n${postVisitSummary}\n\n- Healthcare Appointment Manager`
    });

    res.json({ appointment });
  } catch (error) {
    next(error);
  }
});

export default router;
