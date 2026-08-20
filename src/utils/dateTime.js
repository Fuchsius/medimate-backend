const { Timestamp } = require("firebase-admin/firestore");

function validateDateTime(value) {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : Timestamp.fromDate(date);
}

function parseOptionalDateTime(body, field) {
  if (body[field] === undefined || body[field] === null) return { value: null, valid: true };
  const value = validateDateTime(body[field]);
  return { value, valid: value !== null };
}

module.exports = { parseOptionalDateTime };
