import { useEffect, useState } from "react";
import { api } from "../api.js";

export default function PatientDashboard() {
  const [specialisation, setSpecialisation] = useState("");
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState([]);
  const [hold, setHold] = useState(null);
  const [symptoms, setSymptoms] = useState("");
  const [appointments, setAppointments] = useState([]);
  const [message, setMessage] = useState("");

  async function loadDoctors() {
    const response = await api.get(`/doctors?specialisation=${encodeURIComponent(specialisation)}`);
    setDoctors(response.data.doctors);
  }

  async function loadAppointments() {
    const response = await api.get("/patient/appointments");
    setAppointments(response.data.appointments);
  }

  async function loadSlots(doctor) {
    setSelectedDoctor(doctor);
    setHold(null);
    setSlots([]);
    if (!date) {
      setMessage("Select a date first.");
      return;
    }
    const response = await api.get(`/doctors/${doctor._id}/slots?date=${date}`);
    setSlots(response.data.slots);
  }

  async function holdSlot(slot) {
    setMessage("");
    try {
      const response = await api.post("/appointments/hold", {
        doctorId: selectedDoctor._id,
        date,
        startTime: slot.startTime
      });
      setHold(response.data.hold);
      setMessage(response.data.message);
    } catch (err) {
      setMessage(err.response?.data?.message || "Could not hold slot");
    }
  }

  async function bookAppointment() {
    setMessage("");
    try {
      const response = await api.post("/appointments/book", {
        holdId: hold._id,
        symptoms
      });
      setHold(null);
      setSymptoms("");
      setMessage(`Appointment booked. AI urgency: ${response.data.appointment.urgencyLevel}`);
      await loadAppointments();
      if (selectedDoctor) await loadSlots(selectedDoctor);
    } catch (err) {
      setMessage(err.response?.data?.message || "Could not book appointment");
    }
  }

  async function cancelAppointment(id) {
    await api.patch(`/appointments/${id}/cancel`, { reason: "Cancelled by patient" });
    await loadAppointments();
  }

  useEffect(() => {
    loadDoctors();
    loadAppointments();
  }, []);

  return (
    <div className="grid two">
      <section className="card">
        <h1>Patient Portal</h1>
        <div className="form row">
          <input placeholder="Search specialisation" value={specialisation} onChange={(e) => setSpecialisation(e.target.value)} />
          <button onClick={loadDoctors}>Search</button>
        </div>
        <label>Appointment date</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />

        <h2>Doctors</h2>
        <div className="list">
          {doctors.map((doctor) => (
            <article key={doctor._id} className="listItem">
              <strong>Dr. {doctor.user.name}</strong>
              <span>{doctor.specialisation}</span>
              <button onClick={() => loadSlots(doctor)}>View slots</button>
            </article>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Available Slots</h2>
        {selectedDoctor && <p>Doctor: Dr. {selectedDoctor.user.name}</p>}
        <div className="slots">
          {slots.map((slot) => (
            <button key={slot.startTime} disabled={!slot.available} onClick={() => holdSlot(slot)}>
              {slot.startTime} {slot.available ? "" : "Booked"}
            </button>
          ))}
        </div>

        {hold && (
          <div className="bookingBox">
            <h3>Confirm Booking</h3>
            <p>Held slot: {hold.date} at {hold.startTime}</p>
            <textarea placeholder="Describe symptoms before confirming" value={symptoms} onChange={(e) => setSymptoms(e.target.value)} />
            <button disabled={!symptoms.trim()} onClick={bookAppointment}>Confirm Appointment</button>
          </div>
        )}
        {message && <p className="message">{message}</p>}
      </section>

      <section className="card full">
        <h2>My Appointments</h2>
        <div className="list">
          {appointments.map((appointment) => (
            <article key={appointment._id} className="listItem">
              <strong>{appointment.date} at {appointment.startTime}</strong>
              <span>Dr. {appointment.doctor?.user?.name} | {appointment.status}</span>
              <p><b>Pre-visit:</b> {appointment.preVisitSummary}</p>
              {appointment.postVisitSummary && <p><b>Post-visit:</b> {appointment.postVisitSummary}</p>}
              {appointment.status === "booked" && <button onClick={() => cancelAppointment(appointment._id)}>Cancel</button>}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
