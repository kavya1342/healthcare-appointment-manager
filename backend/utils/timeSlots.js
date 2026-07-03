export function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function fromMinutes(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60).toString().padStart(2, "0");
  const minutes = (totalMinutes % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function getUtcDayOfWeek(dateString) {
  return new Date(`${dateString}T00:00:00.000Z`).getUTCDay();
}

export function isValidDateString(dateString) {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateString);
}

export function isValidTimeString(timeString) {
  return /^\d{2}:\d{2}$/.test(timeString);
}

export function buildSlotsForDoctor(doctor, dateString) {
  const dayOfWeek = getUtcDayOfWeek(dateString);
  const workingRule = doctor.workingHours.find((rule) => rule.dayOfWeek === dayOfWeek);

  if (!workingRule || doctor.leaveDays.includes(dateString)) {
    return [];
  }

  const slots = [];
  const start = toMinutes(workingRule.start);
  const end = toMinutes(workingRule.end);
  const step = doctor.slotDurationMinutes;

  for (let current = start; current + step <= end; current += step) {
    slots.push({
      startTime: fromMinutes(current),
      endTime: fromMinutes(current + step)
    });
  }

  return slots;
}

export function findSlotEndTime(doctor, dateString, startTime) {
  const slot = buildSlotsForDoctor(doctor, dateString).find((item) => item.startTime === startTime);
  return slot?.endTime || null;
}
