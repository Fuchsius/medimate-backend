const GENDERS = ["MALE", "FEMALE", "OTHER"];
const REMINDER_TYPES = ["MOBILE_APP", "MEDICAL_BOX"];
const MEDICINE_TYPES = ["TABLET", "CAPSULE", "LIQUID", "INJECTION", "CREAM", "DROPS", "INHALER", "OTHER"];
const MEAL_TIMES = ["BREAKFAST", "LUNCH", "DINNER", "NIGHT"];
const MEAL_RELATIONS = ["BEFORE_MEAL", "AFTER_MEAL", "WITH_MEAL", "ANY_TIME"];
const MEDICINE_STATUSES = ["PENDING", "TAKEN", "MISSED", "SKIPPED"];
const DAYS_OF_WEEK = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

function validateEnum(value, allowedValues) {
  return typeof value === "string" && allowedValues.includes(value) ? value : null;
}

module.exports = {
  DAYS_OF_WEEK,
  GENDERS,
  MEAL_RELATIONS,
  MEAL_TIMES,
  MEDICINE_STATUSES,
  MEDICINE_TYPES,
  REMINDER_TYPES,
  validateEnum,
};
