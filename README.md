# Healthcare Appointment & Follow-up Manager

A full-stack healthcare appointment platform with patient, doctor, and admin portals. Patients can search doctors, hold/book slots, submit symptoms, receive AI-generated summaries, and get appointment/medication reminders. Doctors receive pre-visit summaries, submit clinical notes/prescriptions, and generate patient-friendly post-visit summaries. Admins manage doctor profiles, working hours, slot duration, and leave days.

## 1. Tech Stack

### Backend
- Node.js
- Express.js
- MongoDB + Mongoose
- JWT role-based authentication
- Nodemailer for email
- Google Calendar API using OAuth 2.0
- OpenAI-compatible LLM API using native `fetch`
- node-cron for medication reminders and notification retries

### Frontend
- React + Vite
- React Router
- Axios

## 2. Project Structure

```txt
healthcare-appointment-manager/
  backend/
    config/
    jobs/
    middleware/
    models/
    routes/
    services/
    utils/
    server.js
    package.json
  frontend/
    src/
      components/
      pages/
      api.js
      App.jsx
      main.jsx
      styles.css
    package.json
  .env.example
  .gitignore
  SYSTEM_DESIGN.md
  README.md
```

## 3. Setup Guide

### Step 1: Clone and install

```bash
git clone https://github.com/kavya1342/healthcare-appointment-manager.git
cd healthcare-appointment-manager
```

Install backend dependencies:

```bash
cd backend
npm install
```

Install frontend dependencies:

```bash
cd ../frontend
npm install
```

### Step 2: Configure environment variables

Copy the example environment file:

```bash
cp ../.env.example .env
```

Place the `.env` file inside the `backend/` folder and fill the values.

Required for basic local running:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_secret
CLIENT_URL=http://localhost:5173
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=Admin@12345
```

Email, Google Calendar, and LLM values are optional for local testing. If they are missing, the app will still run and store a safe fallback/log.

### Step 3: Run backend

```bash
cd backend
npm run dev
```

Backend runs at:

```txt
http://localhost:5000
```

### Step 4: Run frontend

```bash
cd frontend
npm run dev
```

Frontend runs at:

```txt
http://localhost:5173
```

## 4. Roles

### Patient
- Register and log in
- Search doctors by specialisation
- View available slots
- Hold a slot temporarily
- Submit symptoms and confirm booking
- View appointments and summaries
- Cancel appointment

### Doctor
- Log in
- View assigned appointments
- Read AI pre-visit summary and urgency level
- Submit notes and prescription
- Generate AI post-visit patient-friendly summary

### Admin
- Log in
- Create doctor accounts
- Manage doctor specialisation, working hours, slot duration, and leave days
- Mark doctor leave and notify affected patients

## 5. Database Schema Summary

### User
```js
{
  name,
  email,
  passwordHash,
  role: "patient" | "doctor" | "admin",
  isActive
}
```

### Doctor
```js
{
  user,
  specialisation,
  workingHours: [{ dayOfWeek, start, end }],
  slotDurationMinutes,
  leaveDays: ["YYYY-MM-DD"]
}
```

### SlotHold
```js
{
  doctor,
  patient,
  date,
  startTime,
  endTime,
  expiresAt
}
```

### Appointment
```js
{
  patient,
  doctor,
  date,
  startTime,
  endTime,
  symptoms,
  preVisitSummary,
  urgencyLevel,
  doctorNotes,
  prescription,
  postVisitSummary,
  calendarEventId,
  status
}
```

### NotificationLog
```js
{
  recipient,
  channel,
  subject,
  body,
  status,
  attempts,
  lastError,
  nextRetryAt
}
```

### MedicationReminder
```js
{
  patient,
  appointment,
  medicineName,
  dose,
  frequency,
  nextRunAt,
  endAt,
  active
}
```

## 6. Important API Docs

Base URL:

```txt
http://localhost:5000/api
```

### Auth

#### Register patient
```http
POST /auth/register
```
```json
{
  "name": "Patient One",
  "email": "patient@example.com",
  "password": "Password@123"
}
```

#### Login
```http
POST /auth/login
```
```json
{
  "email": "admin@example.com",
  "password": "Admin@12345"
}
```

### Admin

#### Create doctor
```http
POST /admin/doctors
Authorization: Bearer <admin_token>
```
```json
{
  "name": "Dr Meera Sharma",
  "email": "doctor@example.com",
  "password": "Doctor@123",
  "specialisation": "Dermatology",
  "slotDurationMinutes": 30,
  "workingHours": [
    { "dayOfWeek": 1, "start": "09:00", "end": "17:00" },
    { "dayOfWeek": 2, "start": "09:00", "end": "17:00" }
  ]
}
```

#### Add leave date
```http
POST /admin/doctors/:doctorId/leave
Authorization: Bearer <admin_token>
```
```json
{
  "date": "2026-07-15"
}
```

### Patient

#### Search doctors
```http
GET /doctors?specialisation=Dermatology
Authorization: Bearer <patient_token>
```

#### Get slots
```http
GET /doctors/:doctorId/slots?date=2026-07-15
Authorization: Bearer <patient_token>
```

#### Hold slot
```http
POST /appointments/hold
Authorization: Bearer <patient_token>
```
```json
{
  "doctorId": "doctor_profile_id",
  "date": "2026-07-15",
  "startTime": "10:00"
}
```

#### Book held slot
```http
POST /appointments/book
Authorization: Bearer <patient_token>
```
```json
{
  "holdId": "slot_hold_id",
  "symptoms": "Fever and cough for three days"
}
```

### Doctor

#### Complete appointment
```http
PATCH /doctor/appointments/:appointmentId/complete
Authorization: Bearer <doctor_token>
```
```json
{
  "doctorNotes": "Patient has viral fever. Rest advised.",
  "prescription": [
    {
      "medicineName": "Paracetamol",
      "dose": "500mg",
      "frequency": "TWICE_DAILY",
      "days": 3,
      "instructions": "After food"
    }
  ]
}
```

## 7. LLM Prompts

### Pre-visit summary prompt
```txt
Analyse these symptoms and return JSON with urgencyLevel (Low / Medium / High), chiefComplaint, and three suggestedQuestions for the doctor. Symptoms: <symptoms>
```

### Post-visit summary prompt
```txt
Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps. Return simple language. Notes: <notes>
```

## 8. Google Calendar Setup Steps

1. Create a project in Google Cloud Console.
2. Enable Google Calendar API.
3. Create OAuth 2.0 Client ID.
4. Add OAuth consent details.
5. Use OAuth Playground or your OAuth screen to generate a refresh token with Calendar scope.
6. Put these values in backend `.env`:

```env
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=
GOOGLE_REFRESH_TOKEN=
GOOGLE_CALENDAR_ID=primary
```

When a booking is created, the backend creates a Google Calendar event and adds patient and doctor emails as attendees. If calendar credentials are missing, booking still succeeds and the failure is stored/logged safely.

## 9. Deployment

### Backend
Deploy on Render or Railway.

Set environment variables in the hosting dashboard.

### Frontend
Deploy on Vercel.

Set:

```env
VITE_API_URL=https://your-backend-url.onrender.com/api
```

## 10. Submission Checklist

Before submitting:

- Push code to GitHub.
- Branch name must be `main`.
- Repository must be public.
- Do not commit `node_modules/`.
- Do not commit `.env`.
- Do not commit `dist/`, `.next/`, `out/`, or build artifacts.
- Add hosted application URL in this README.
- Test login, doctor creation, booking, leave conflict, doctor completion, and reminders.

## 11. Hosted Application

### Frontend
https://healthcare-appointment-manager-ten.vercel.app

### Backend
https://healthcare-appointment-manager-backend.onrender.com

### GitHub Repository
https://github.com/kavya1342/healthcare-appointment-manager
