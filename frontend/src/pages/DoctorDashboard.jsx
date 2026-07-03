import { useEffect, useState } from "react";
import { api } from "../api.js";

export default function DoctorDashboard() {
  const [appointments, setAppointments] = useState([]);
  const [selected, setSelected] = useState(null);
  const [doctorNotes, setDoctorNotes] = useState("");
  const [prescriptionText, setPrescriptionText] = useState("Paracetamol|500mg|TWICE_DAILY|3|After food");
  const [message, setMessage] = useState("");

  async function loadAppointments() {
    const response = await api.get("/doctor/appointments");
    setAppointments(response.data.appointments);
  }

  function parsePrescription() {
    if (!prescriptionText.trim()) return [];
    return prescriptionText.split("\n").filter(Boolean).map((line) => {
      const [medicineName, dose, frequency, days, instructions] = line.split("|").map((part) => part.trim());
      return {
        medicineName,
        dose,
        frequency: frequency || "ONCE_DAILY",
        days: Number(days || 1),
        instructions: instructions || ""
      };
    });
  }

  async function completeAppointment() {
    setMessage("");
    try {
      await api.patch(`/doctor/appointments/${selected._id}/complete`, {
        doctorNotes,
        prescription: parsePrescription()
      });
      setSelected(null);
      setDoctorNotes("");
      setMessage("Appointment completed and patient summary sent.");
      await loadAppointments();
    } catch (err) {
      setMessage(err.response?.data?.message || "Could not complete appointment");
    }
  }

  useEffect(() => {
    loadAppointments();
  }, []);

  return (
    <div className="grid two">
      <section className="card">
        <h1>Doctor Portal</h1>
        <button onClick={loadAppointments}>Refresh</button>
        <div className="list">
          {appointments.map((appointment) => (
            <article key={appointment._id} className="listItem">
              <strong>{appointment.date} at {appointment.startTime}</strong>
              <span>Patient: {appointment.patient?.name} | {appointment.status}</span>
              <p><b>Urgency:</b> {appointment.urgencyLevel}</p>
              <p><b>Pre-visit summary:</b> {appointment.preVisitSummary}</p>
              {appointment.status === "booked" && <button onClick={() => setSelected(appointment)}>Add visit notes</button>}
            </article>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Post-visit Notes</h2>
        {selected ? (
          <>
            <p>Completing appointment for {selected.patient?.name} on {selected.date}</p>
            <label>Clinical notes</label>
            <textarea value={doctorNotes} onChange={(e) => setDoctorNotes(e.target.value)} placeholder="Write diagnosis, advice, observations..." />
            <label>Prescription</label>
            <small>Format per line: Medicine|Dose|Frequency|Days|Instructions</small>
            <textarea value={prescriptionText} onChange={(e) => setPrescriptionText(e.target.value)} />
            <button disabled={!doctorNotes.trim()} onClick={completeAppointment}>Complete & Generate Summary</button>
          </>
        ) : (
          <p>Select an appointment to complete it.</p>
        )}
        {message && <p className="message">{message}</p>}
      </section>
    </div>
  );
}
