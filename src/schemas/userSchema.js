const crypto = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");
const { GENDERS, validateEnum } = require("../constants/enums");
const {
  isPlainObject,
  isValidDocumentId,
  validateDateOnly,
  validateDecimal,
  validateEmail,
  validatePhoneNumber,
  validateString,
} = require("../utils/validation");

function firstDefined(object, fields) {
  for (const field of fields) {
    if (object[field] !== undefined) return object[field];
  }
  return undefined;
}

function frontendDateToIso(value) {
  if (typeof value !== "string") return value;
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : value;
}




function normaliseUserBody(body) {
  if (!isPlainObject(body)) return body;

  const normalised = { ...body };
  if (normalised.userId === undefined) normalised.userId = firstDefined(body, ["id", "user_id"]);
  if (normalised.name === undefined) {
    const firstName = firstDefined(body, ["firstName", "first_name"]);
    const lastName = firstDefined(body, ["lastName", "last_name"]);
    if (typeof firstName === "string" || typeof lastName === "string") {
      normalised.name = `${firstName || ""} ${lastName || ""}`.trim();
    }
  }
  if (normalised.dateOfBirth === undefined) {
    normalised.dateOfBirth = frontendDateToIso(firstDefined(body, ["dob", "date_of_birth"]));
  } else {
    normalised.dateOfBirth = frontendDateToIso(normalised.dateOfBirth);
  }
  if (normalised.phoneNumber === undefined) {
    normalised.phoneNumber = firstDefined(body, ["phone_number"]);
  }
  return normalised;
}

function parseOptionalValue(body, field, validator) {
  if (body[field] === undefined) return { value: null, valid: true };
  const value = validator(body[field]);
  return { value, valid: value !== null };
}

function createUserPayload(body) {
  body = normaliseUserBody(body);
  if (!isPlainObject(body)) return null;
  const userId = body.userId === undefined ? crypto.randomUUID() : String(body.userId).trim();
  const name = validateString(body.name, { min: 1, max: 150 });
  const email = validateEmail(body.email);
  const phoneNumber = parseOptionalValue(body, "phoneNumber", validatePhoneNumber);
  const dateOfBirth = parseOptionalValue(body, "dateOfBirth", validateDateOnly);
  const height = parseOptionalValue(body, "height", (value) => validateDecimal(value, { min: 30, max: 300 }));
  const weight = parseOptionalValue(body, "weight", (value) => validateDecimal(value, { min: 1, max: 1_000 }));
  const gender = parseOptionalValue(body, "gender", (value) => validateEnum(value, GENDERS));

  if (!isValidDocumentId(userId) || !name || !email || !phoneNumber.valid || !dateOfBirth.valid || !height.valid
    || !weight.valid || !gender.valid) return null;

  return {
    userId,
    user: {
      name,
      email,
      phoneNumber: phoneNumber.value,
      dateOfBirth: dateOfBirth.value,
      height: height.value,
      weight: weight.value,
      gender: gender.value,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
  };
}

function updateUserPayload(body) {
  body = normaliseUserBody(body);
  if (!isPlainObject(body)) return null;
  const update = { updatedAt: FieldValue.serverTimestamp() };
  let hasEditableField = false;
  const fields = [
    ["name", (value) => validateString(value, { min: 1, max: 150 })],
    ["phoneNumber", validatePhoneNumber],
    ["dateOfBirth", validateDateOnly],
    ["height", (value) => validateDecimal(value, { min: 30, max: 300 })],
    ["weight", (value) => validateDecimal(value, { min: 1, max: 1_000 })],
    ["gender", (value) => validateEnum(value, GENDERS)],
  ];

  for (const [field, validator] of fields) {
    if (body[field] === undefined) continue;
    if (body[field] === null && field !== "name") {
      update[field] = null;
      hasEditableField = true;
      continue;
    }
    const value = validator(body[field]);
    if (value === null) return null;
    update[field] = value;
    hasEditableField = true;
  }

  return hasEditableField ? update : null;
}

module.exports = { createUserPayload, updateUserPayload };
