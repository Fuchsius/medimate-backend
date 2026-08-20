const crypto = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");
const { MEDICINE_STATUSES, validateEnum } = require("../constants/enums");
const { parseOptionalDateTime } = require("../utils/dateTime");
const { isPlainObject, isValidDocumentId, validateString } = require("../utils/validation");

function firstDefined(object, fields) {
  for (const field of fields) {
    if (object[field] !== undefined) return object[field];
  }
  return undefined;
}

function dateTimeFromFrontendDateAndTime(date, time) {
  if (typeof date !== "string" || typeof time !== "string") return time;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}(:\d{2})?$/.test(time)) return time;
  return `${date}T${time.length === 5 ? `${time}:00` : time}`;
}




function normaliseMedicineUseLogBody(body) {
  if (!isPlainObject(body)) return body;

  const normalised = { ...body };
  if (normalised.logId === undefined) normalised.logId = firstDefined(body, ["id", "log_id"]);
  if (normalised.medicineId === undefined) {
    normalised.medicineId = firstDefined(body, ["medicationScheduleId", "medication_schedule_id"]);
  }
  if (normalised.takenTime === undefined) normalised.takenTime = firstDefined(body, ["takenAt", "taken_at"]);
  if (normalised.note === undefined) normalised.note = firstDefined(body, ["notes"]);
  if (normalised.medicineName === undefined) normalised.medicineName = firstDefined(body, ["medicine_name"]);
  if (normalised.displayDate === undefined) normalised.displayDate = firstDefined(body, ["date"]);

  const frontendTime = firstDefined(body, ["scheduled_time"]);
  if (normalised.displayTime === undefined) {
    normalised.displayTime = frontendTime === undefined ? body.scheduledTime : frontendTime;
  }
  if (normalised.scheduledTime === undefined) {
    normalised.scheduledTime = dateTimeFromFrontendDateAndTime(body.date, frontendTime);
  }
  if (typeof normalised.status === "string") normalised.status = normalised.status.toUpperCase();
  return normalised;
}

function parseOptionalDocumentId(body, field) {
  if (body[field] === undefined || body[field] === null) return { value: null, valid: true };
  const value = String(body[field]).trim();
  return { value, valid: isValidDocumentId(value) };
}

function parseOptionalNote(body) {
  if (body.note === undefined || body.note === null) return { value: null, valid: true };
  const value = validateString(body.note, { min: 0, max: 2_000 });
  return { value, valid: value !== null };
}

function parseOptionalText(body, field, max) {
  if (body[field] === undefined || body[field] === null) return { value: null, valid: true };
  const value = validateString(body[field], { min: 1, max });
  return { value, valid: value !== null };
}

function createMedicineUseLogPayload(body) {
  body = normaliseMedicineUseLogBody(body);
  if (!isPlainObject(body)) return null;
  const logId = body.logId === undefined ? crypto.randomUUID() : String(body.logId).trim();
  const medicineId = String(body.medicineId || "").trim();
  const scheduleId = parseOptionalDocumentId(body, "scheduleId");
  const scheduledTime = parseOptionalDateTime(body, "scheduledTime");
  const takenTime = parseOptionalDateTime(body, "takenTime");
  const status = body.status === undefined ? "PENDING" : validateEnum(body.status, MEDICINE_STATUSES);
  const note = parseOptionalNote(body);
  const displayDate = parseOptionalText(body, "displayDate", 30);
  const displayTime = parseOptionalText(body, "displayTime", 10);
  const medicineName = parseOptionalText(body, "medicineName", 150);

  if (!isValidDocumentId(logId) || !isValidDocumentId(medicineId) || !scheduleId.valid || !scheduledTime.valid
    || !takenTime.valid || !status || !note.valid || !displayDate.valid || !displayTime.valid || !medicineName.valid) return null;

  return {
    logId,
    medicineId,
    scheduleId: scheduleId.value,
    log: {
      medicineId,
      scheduleId: scheduleId.value,
      scheduledTime: scheduledTime.value,
      takenTime: takenTime.value,
      status,
      note: note.value,
      displayDate: displayDate.value,
      displayTime: displayTime.value,
      medicineName: medicineName.value,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
  };
}

function updateMedicineUseLogPayload(body) {
  body = normaliseMedicineUseLogBody(body);
  if (!isPlainObject(body)) return null;
  const update = { updatedAt: FieldValue.serverTimestamp() };
  let hasEditableField = false;

  if (body.status !== undefined) {
    const status = validateEnum(body.status, MEDICINE_STATUSES);
    if (!status) return null;
    update.status = status;
    hasEditableField = true;
  }
  for (const field of ["scheduledTime", "takenTime"]) {
    if (body[field] === undefined) continue;
    const parsed = parseOptionalDateTime(body, field);
    if (!parsed.valid) return null;
    update[field] = parsed.value;
    hasEditableField = true;
  }
  if (body.note !== undefined) {
    const note = parseOptionalNote(body);
    if (!note.valid) return null;
    update.note = note.value;
    hasEditableField = true;
  }

  return hasEditableField ? update : null;
}

module.exports = { createMedicineUseLogPayload, updateMedicineUseLogPayload };
