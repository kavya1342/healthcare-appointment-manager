import express from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { Appointment } from "../models/Appointment.js";

const router = express.Router();
router.use(requireAuth, requireRole("patient"));

router.get("/appointments", async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patient: req.user._id })
      .populate({ path: "doctor", populate: { path: "user", select: "name email" } })
      .sort({ date: 1, startTime: 1 });

    res.json({ appointments });
  } catch (error) {
    next(error);
  }
});

export default router;
