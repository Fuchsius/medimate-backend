const assert = require("node:assert/strict");
const test = require("node:test");

const { createMedicinePayload } = require("../src/schemas/medicineSchema");
const { deviceReminderResponse } = require("../src/controllers/iotController");
const {
  earliestPendingReminder,
  reminderIdFor,
  reminderIsScheduledToday,
  scheduledDateTime,
} = require("../src/services/medicalBoxReminderService");

test("associates every medical-box schedule with its user without device data", () => {
  const baseSchedule = {
    dosageForm: "Tablet",
    dosageStrength: "500 mg",
    quantityPerDose: "1",
    medicationType: "Prescription",
    dosageFrequency: "After breakfast",
    scheduledTimes: ["08:00"],
    specificDays: ["Daily"],
    remindMe: true,
    status: "active",
    startDate: "2026-08-17",
    createdAt: "2026-08-17T08:00:00.000Z",
    reminderType: "MEDICAL_BOX",
  };

  const payload = createMedicinePayload({
    medicineId: "medicine-1",
    name: "Panadol",
    type: "TABLET",
    dosage: "500 mg (1)",
    appSchedule: baseSchedule,
  });
  assert.equal(payload.medicine.appSchedule.reminderType, "MEDICAL_BOX");
  assert.equal(Object.hasOwn(payload.medicine.appSchedule, "deviceId"), false);
});

test("generates a stable per-dose medical-box reminder id", () => {
  const scheduledFor = scheduledDateTime(new Date(2026, 7, 17), "20:05");
  assert.equal(scheduledFor.getHours(), 20);
  assert.equal(reminderIdFor("medicine-1", scheduledFor, "20:05"), "box_medicine-1_20260817_2005");
});

test("keeps the SIM808 active-reminder response compact", () => {
  const response = deviceReminderResponse({
    active: true,
    reminderId: "box_medicine-1_20260817_2005",
    medicineId: "medicine-1",
    medicationName: "A medicine name that is intentionally not sent to the Uno",
    scheduledTime: "20:05",
    scheduledAt: new Date(2026, 7, 17, 20, 5),
    reminderType: "MEDICAL_BOX",
    status: "PENDING",
  });

  assert.deepEqual(response, {
    active: true,
    reminderId: "box_medicine-1_20260817_2005",
    reminderType: "MEDICAL_BOX",
    status: "PENDING",
    compartment: 1,
  });
  assert.ok(Buffer.byteLength(JSON.stringify(response)) < 420);
});

test("keeps an unfinished medical-box reminder active after its grace window", () => {
  const selected = earliestPendingReminder([
    {
      userId: "user-1",
      reminderId: "newer",
      reminderType: "MEDICAL_BOX",
      status: "PENDING",
      scheduledAt: new Date("2026-08-17T08:30:00.000Z"),
    },
    {
      userId: "user-1",
      reminderId: "older",
      reminderType: "MEDICAL_BOX",
      status: "PENDING",
      scheduledAt: new Date("2026-08-17T08:00:00.000Z"),
    },
    {
      userId: "user-2",
      reminderId: "other-user",
      reminderType: "MEDICAL_BOX",
      status: "PENDING",
      scheduledAt: new Date("2026-08-17T07:00:00.000Z"),
    },
  ], "user-1");

  assert.equal(selected.reminderId, "older");
});

test("requires an enabled MEDICAL_BOX schedule before creating a reminder", () => {
  const monday = new Date(2026, 7, 17, 8, 0, 0);
  const schedule = {
    status: "active",
    reminderType: "MEDICAL_BOX",
    remindMe: true,
    specificDays: ["Monday"],
    startDate: "2026-08-17",
    endDate: null,
  };

  assert.equal(reminderIsScheduledToday(schedule, monday), true);
  assert.equal(reminderIsScheduledToday({ ...schedule, remindMe: false }, monday), false);
});
