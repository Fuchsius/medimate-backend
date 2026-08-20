function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isValidDocumentId(value) {
  return typeof value === "string" && value.length >= 1 && value.length <= 128 && !value.includes("/");
}

function validateString(value, { min = 0, max }) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length >= min && text.length <= max ? text : null;
}

function validateInteger(value, { min, max }) {
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : null;
}

function validateDecimal(value, { min, max }) {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : null;
}

function validateDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : value;
}

function validateEmail(value) {
  const email = validateString(value, { min: 3, max: 191 });
  return email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.toLowerCase() : null;
}

function validatePhoneNumber(value) {
  const phoneNumber = validateString(value, { min: 7, max: 30 });
  return phoneNumber && /^[+0-9 ()-]+$/.test(phoneNumber) ? phoneNumber : null;
}

module.exports = {
  isPlainObject,
  isValidDocumentId,
  validateDateOnly,
  validateDecimal,
  validateEmail,
  validateInteger,
  validatePhoneNumber,
  validateString,
};
