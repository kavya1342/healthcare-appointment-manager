import { useEffect, useState } from "react";
import { api } from "../api.js";

const defaultWorkingHours = JSON.stringify(
  [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, start: "09:00", end: "17:00" })),
  null,
  2
);

export default function AdminDashboard() {
  const [doctors, setDoctors] = useState([]);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "Doctor@123",
    specialisation: "",
    slotDurationMinutes: 30,
    workingHours: defaultWorkingHours
  });
  const [leaveDateByDoctor, setLeaveDateByDoctor] = useState({});

  async function loadDoctors() {
    const response = await api.get("/admin/doctors");
    setDoctors(response.data.doctors);
  }

  async function createDoctor(event) {
    event.preventDefault();
    setMessage("");

    try {
      await api.post("/admin/doctors", {
        ...form,
        slotDurationMinutes: Number(form.slotDurationMinutes),
        workingHours: JSON.parse(form.workingHours)
      });
      setForm({
        name: "",
        email: "",
        password: "Doctor@123",
        specialisation: "",
        slotDurationMinutes: 30,
        workingHours: defaultWorkingHours
      });
      setMessage("Doctor created successfully.");
      await loadDoctors();
    } catch (err) {
      setMessage(err.response?.data?.message || "Could not create doctor. Check workingHours JSON.");
    }
  }

  async function addLeave(doctorId) {
    const date = leaveDateByDoctor[doctorId];
    if (!date) return;
    const response = await api.post(`/admin/doctors/${doctorId}/leave`, { date });
    setMessage(`${response.data.message} Affected appointments: ${response.data.affectedAppointments}`);
    await loadDoctors();
  }

  useEffect(() => {
    loadDoctors();
  }, []);

  return (
    <div className="grid two">
      <section className="card">
        <h1>Admin Portal</h1>
        <h2>Create Doctor</h2>
        <form className="form" onSubmit={createDoctor}>
          <label>Name</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <label>Email</label>
          <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <label>Password</label>
          <input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <label>Specialisation</label>
          <input value={form.specialisation} onChange={(e) => setForm({ ...form, specialisation: e.target.value })} />
          <label>Slot duration in minutes</label>
          <input type="number" value={form.slotDurationMinutes} onChange={(e) => setForm({ ...form, slotDurationMinutes: e.target.value })} />
          <label>Working hours JSON</label>
          <textarea value={form.workingHours} onChange={(e) => setForm({ ...form, workingHours: e.target.value })} />
          <button type="submit">Create Doctor</button>
        </form>
        {message && <p className="message">{message}</p>}
      </section>

      <section className="card">
        <h2>Doctors & Leave Management</h2>
        <div className="list">
          {doctors.map((doctor) => (
            <article key={doctor._id} className="listItem">
              <strong>Dr. {doctor.user?.name}</strong>
              <span>{doctor.specialisation} | {doctor.slotDurationMinutes} min slots</span>
              <span>Leave days: {doctor.leaveDays?.join(", ") || "None"}</span>
              <div className="row">
                <input type="date" value={leaveDateByDoctor[doctor._id] || ""} onChange={(e) => setLeaveDateByDoctor({ ...leaveDateByDoctor, [doctor._id]: e.target.value })} />
                <button onClick={() => addLeave(doctor._id)}>Mark Leave</button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
