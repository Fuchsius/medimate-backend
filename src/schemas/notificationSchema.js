const crypto = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");
const { parseOptionalDateTime } = require("../utils/dateTime");
const { isPlainObject, isValidDocumentId, validateString } = require("../utils/validation");

function parseOptionalMedicineId(body) {
  if (body.medicineId === undefined || body.medicineId === null) return { value: null, valid: true };
  const value = String(body.medicineId).trim();
  return { value, valid: isValidDocumentId(value) };
}

function createNotificationPayload(body) {
  if (!isPlainObject(body)) return null;
  const notificationId = body.notificationId === undefined ? crypto.randomUUID() : String(body.notificationId).trim();
  const medicineId = parseOptionalMedicineId(body);
  const title = validateString(body.title, { min: 1, max: 200 });
  const message = validateString(body.message, { min: 1, max: 5_000 });
  const scheduledAt = parseOptionalDateTime(body, "scheduledAt");
  const sentAt = parseOptionalDateTime(body, "sentAt");
  const isRead = body.isRead === undefined ? false : body.isRead;

  if (!isValidDocumentId(notificationId) || !medicineId.valid || !title || !message || !scheduledAt.valid
    || !sentAt.valid || typeof isRead !== "boolean") return null;

  return {
    notificationId,
    medicineId: medicineId.value,
    notification: {
      medicineId: medicineId.value,
      title,
      message,
      isRead,
      scheduledAt: scheduledAt.value,
      sentAt: sentAt.value,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
  };
}

function updateNotificationPayload(body) {
  if (!isPlainObject(body)) return null;
  const update = { updatedAt: FieldValue.serverTimestamp() };
  let hasEditableField = false;
  const textFields = [
    ["title", 200],
    ["message", 5_000],
  ];

  for (const [field, max] of textFields) {
    if (body[field] === undefined) continue;
    const value = validateString(body[field], { min: 1, max });
    if (!value) return null;
    update[field] = value;
    hasEditableField = true;
  }
  if (body.isRead !== undefined) {
    if (typeof body.isRead !== "boolean") return null;
    update.isRead = body.isRead;
    hasEditableField = true;
  }
  for (const field of ["scheduledAt", "sentAt"]) {
    if (body[field] === undefined) continue;
    const parsed = parseOptionalDateTime(body, field);
    if (!parsed.valid) return null;
    update[field] = parsed.value;
    hasEditableField = true;
  }

  return hasEditableField ? update : null;
}

module.exports = { createNotificationPayload, updateNotificationPayload };
