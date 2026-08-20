const crypto = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");
const { DAYS_OF_WEEK, MEAL_RELATIONS, MEAL_TIMES, validateEnum } = require("../constants/enums");
const { isPlainObject, isValidDocumentId, validateInteger } = require("../utils/validation");

function parseOptionalEnum(body, field, enumValues) {
  if (body[field] === undefined || body[field] === null) return { value: null, valid: true };
  const value = validateEnum(body[field], enumValues);
  return { value, valid: value !== null };
}

function createSchedulePayload(body) {
  if (!isPlainObject(body)) return null;
  const scheduleId = body.scheduleId === undefined ? crypto.randomUUID() : String(body.scheduleId).trim();
  const day = parseOptionalEnum(body, "day", DAYS_OF_WEEK);
  const hour = validateInteger(body.hour, { min: 0, max: 23 });
  const minute = validateInteger(body.minute, { min: 0, max: 59 });
  const mealTime = parseOptionalEnum(body, "mealTime", MEAL_TIMES);
  const beforeAfterMeal = parseOptionalEnum(body, "beforeAfterMeal", MEAL_RELATIONS);

  if (!isValidDocumentId(scheduleId) || !day.valid || hour === null || minute === null || !mealTime.valid || !beforeAfterMeal.valid) return null;

  return {
    scheduleId,
    schedule: {
      day: day.value,
      hour,
      minute,
      mealTime: mealTime.value,
      beforeAfterMeal: beforeAfterMeal.value,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
  };
}

function updateSchedulePayload(body) {
  if (!isPlainObject(body)) return null;
  const update = { updatedAt: FieldValue.serverTimestamp() };
  let hasEditableField = false;
  const fields = [
    ["day", (value) => validateEnum(value, DAYS_OF_WEEK)],
    ["hour", (value) => validateInteger(value, { min: 0, max: 23 })],
    ["minute", (value) => validateInteger(value, { min: 0, max: 59 })],
    ["mealTime", (value) => validateEnum(value, MEAL_TIMES)],
    ["beforeAfterMeal", (value) => validateEnum(value, MEAL_RELATIONS)],
  ];

  for (const [field, validator] of fields) {
    if (body[field] === undefined) continue;
    if (["day", "mealTime", "beforeAfterMeal"].includes(field) && body[field] === null) {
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

module.exports = { createSchedulePayload, updateSchedulePayload };
