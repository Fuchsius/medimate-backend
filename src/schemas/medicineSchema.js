const crypto = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");
const { MEDICINE_TYPES, REMINDER_TYPES, validateEnum } = require("../constants/enums");
const { isPlainObject, isValidDocumentId, validateString } = require("../utils/validation");

function firstDefined(object, fields) {
  for (const field of fields) {
    if (object[field] !== undefined) return object[field];
  }
  return undefined;
}

function medicineTypeFromDosageForm(value) {
  if (typeof value !== "string") return null;
  const type = value.trim().toUpperCase();
  return MEDICINE_TYPES.includes(type) ? type : "OTHER";
}




function normaliseMedicineBody(body) {
  if (!isPlainObject(body)) return body;

  const normalised = { ...body };
  if (normalised.medicineId === undefined) normalised.medicineId = firstDefined(body, ["id", "medicine_id"]);
  if (normalised.name === undefined) normalised.name = firstDefined(body, ["medicineName", "medicine_name"]);
  if (normalised.description === undefined) {
    normalised.description = firstDefined(body, ["specialInstructions", "special_instructions"]);
  }
  if (normalised.additionalNote === undefined) {
    normalised.additionalNote = firstDefined(body, ["medicationType", "medication_type"]);
  }

  if (normalised.appSchedule === undefined) {
    const dosageForm = firstDefined(body, ["dosageForm", "dosage_form"]);
    const dosageStrength = firstDefined(body, ["dosageStrength", "dosage_strength"]);
    const quantityPerDose = firstDefined(body, ["quantityPerDose", "quantity_per_dose"]);
    const medicationType = firstDefined(body, ["medicationType", "medication_type"]);
    const dosageFrequency = firstDefined(body, ["dosageFrequency", "dosage_frequency"]);
    const scheduledTimes = firstDefined(body, ["scheduledTimes", "scheduled_times"]);
    const specificDays = firstDefined(body, ["specificDays", "specific_days"]);
    const hasFrontendSchedule = [
      dosageForm,
      dosageStrength,
      quantityPerDose,
      medicationType,
      dosageFrequency,
      scheduledTimes,
      specificDays,
    ].some((value) => value !== undefined);

    if (hasFrontendSchedule) {
      normalised.appSchedule = {
        dosageForm,
        dosageStrength,
        quantityPerDose,
        medicationType,
        dosageFrequency,
        scheduledTimes,
        specificDays,
        specialInstructions: firstDefined(body, ["specialInstructions", "special_instructions"]),
        remindMe: firstDefined(body, ["remindMe", "remind_me"]),
        reminderType: firstDefined(body, ["reminderType", "reminder_type"]),
        status: body.status,
        startDate: firstDefined(body, ["startDate", "start_date"]),
        endDate: firstDefined(body, ["endDate", "end_date"]),
        startTime: firstDefined(body, ["startTime", "start_time"]),
        endTime: firstDefined(body, ["endTime", "end_time"]),
        createdAt: firstDefined(body, ["createdAt", "created_at"]),
        updatedAt: firstDefined(body, ["updatedAt", "updated_at"]),
      };
    }
  }

  const appSchedule = isPlainObject(normalised.appSchedule) ? normalised.appSchedule : null;
  if (normalised.type === undefined && appSchedule) {
    normalised.type = medicineTypeFromDosageForm(appSchedule.dosageForm);
  }
  if (normalised.dosage === undefined && appSchedule) {
    normalised.dosage = `${appSchedule.dosageStrength || ""} (${appSchedule.quantityPerDose || ""})`.trim();
  }
  return normalised;
}

function parseOptionalText(body, field, max) {
  if (body[field] === undefined) return { value: null, valid: true };
  if (body[field] === null) return { value: null, valid: true };
  const value = validateString(body[field], { min: 0, max });
  return { value, valid: value !== null };
}

function parseAppSchedule(value) {
  if (!isPlainObject(value)) return null;

  const requiredTextFields = [
    ["dosageForm", 100],
    ["dosageStrength", 100],
    ["quantityPerDose", 100],
    ["medicationType", 100],
    ["dosageFrequency", 150],
    ["status", 20],
    ["startDate", 30],
    ["createdAt", 40],
  ];
  const optionalTextFields = [
    ["specialInstructions", 2_000],
    ["endDate", 30],
    ["startTime", 10],
    ["endTime", 10],
    ["updatedAt", 40],
  ];
  const schedule = {};

  for (const [field, max] of requiredTextFields) {
    const parsed = validateString(value[field], { min: 1, max });
    if (!parsed) return null;
    schedule[field] = parsed;
  }
  for (const [field, max] of optionalTextFields) {
    if (value[field] === undefined || value[field] === null) {
      schedule[field] = null;
      continue;
    }
    const parsed = validateString(value[field], { min: 0, max });
    if (parsed === null) return null;
    schedule[field] = parsed;
  }

  if (typeof value.remindMe !== "boolean" || !["active", "ended"].includes(schedule.status)) return null;
  if (!Array.isArray(value.scheduledTimes) || !Array.isArray(value.specificDays)
    || value.scheduledTimes.length > 24 || value.specificDays.length > 7) return null;

  const scheduledTimes = value.scheduledTimes.map((item) => validateString(item, { min: 1, max: 10 }));
  const specificDays = value.specificDays.map((item) => validateString(item, { min: 1, max: 20 }));
  if (scheduledTimes.some((item) => item === null) || specificDays.some((item) => item === null)) return null;

  const reminderType = value.reminderType === undefined
    ? "MOBILE_APP"
    : validateEnum(value.reminderType, REMINDER_TYPES);
  if (!reminderType) return null;

  return {
    ...schedule,
    remindMe: value.remindMe,
    reminderType,
    scheduledTimes,
    specificDays,
  };
}

function createMedicinePayload(body) {
  body = normaliseMedicineBody(body);
  if (!isPlainObject(body)) return null;
  const medicineId = body.medicineId === undefined ? crypto.randomUUID() : String(body.medicineId).trim();
  const name = validateString(body.name, { min: 1, max: 150 });
  const type = validateEnum(body.type, MEDICINE_TYPES);
  const dosage = validateString(body.dosage, { min: 1, max: 100 });
  const description = parseOptionalText(body, "description", 2_000);
  const additionalNote = parseOptionalText(body, "additionalNote", 2_000);
  const parsedAppSchedule = body.appSchedule === undefined ? null : parseAppSchedule(body.appSchedule);
  const appSchedule = {
    value: parsedAppSchedule,
    valid: body.appSchedule === undefined || parsedAppSchedule !== null,
  };

  if (!isValidDocumentId(medicineId) || !name || !type || !dosage || !description.valid || !additionalNote.valid || !appSchedule.valid) return null;

  return {
    medicineId,
    medicine: {
      name,
      description: description.value,
      type,
      dosage,
      additionalNote: additionalNote.value,
      appSchedule: appSchedule.value,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
  };
}

function updateMedicinePayload(body) {
  body = normaliseMedicineBody(body);
  if (!isPlainObject(body)) return null;
  const update = { updatedAt: FieldValue.serverTimestamp() };
  let hasEditableField = false;
  const fields = [
    ["name", (value) => validateString(value, { min: 1, max: 150 })],
    ["type", (value) => validateEnum(value, MEDICINE_TYPES)],
    ["dosage", (value) => validateString(value, { min: 1, max: 100 })],
    ["description", (value) => validateString(value, { min: 0, max: 2_000 })],
    ["additionalNote", (value) => validateString(value, { min: 0, max: 2_000 })],
  ];

  for (const [field, validator] of fields) {
    if (body[field] === undefined) continue;
    if ((field === "description" || field === "additionalNote") && body[field] === null) {
      update[field] = null;
      hasEditableField = true;
      continue;
    }
    const value = validator(body[field]);
    if (value === null) return null;
    update[field] = value;
    hasEditableField = true;
  }

  if (body.appSchedule !== undefined) {
    const appSchedule = parseAppSchedule(body.appSchedule);
    if (!appSchedule) return null;
    update.appSchedule = appSchedule;
    hasEditableField = true;
  }

  return hasEditableField ? update : null;
}

module.exports = { createMedicinePayload, updateMedicinePayload };
