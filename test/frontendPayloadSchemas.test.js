const assert = require("node:assert/strict");
const test = require("node:test");

const { createMedicinePayload } = require("../src/schemas/medicineSchema");
const { createMedicineUseLogPayload } = require("../src/schemas/medicineUseLogSchema");
const { createUserPayload } = require("../src/schemas/userSchema");
const { publicUser } = require("../src/utils/publicUser");

test("accepts a UserModel JSON payload from Flutter", () => {
  const payload = createUserPayload({
    id: "user-1",
    first_name: "Asha",
    last_name: "Perera",
    email: "asha@example.com",
    dob: "17-08-2000",
    phone_number: "+94 77 123 4567",
    gender: "FEMALE",
    height: 165.5,
    weight: 62.25,
  });

  assert.equal(payload.userId, "user-1");
  assert.equal(payload.user.name, "Asha Perera");
  assert.equal(payload.user.dateOfBirth, "2000-08-17");
  assert.equal(payload.user.phoneNumber, "+94 77 123 4567");
  assert.equal(payload.user.gender, "FEMALE");
  assert.equal(payload.user.height, 165.5);
  assert.equal(payload.user.weight, 62.25);
});

test("does not expose a user password hash in an API profile", () => {
  const user = publicUser({
    userId: "user-1",
    email: "asha@example.com",
    passwordHash: "$2b$12$private-hash",
  });

  assert.deepEqual(user, { userId: "user-1", email: "asha@example.com" });
});

test("accepts a MedicationScheduleModel JSON payload from Flutter", () => {
  const payload = createMedicinePayload({
    id: "medicine-1",
    user_id: "user-1",
    medicine_name: "Vitamin D",
    dosage_form: "Tablet",
    dosage_strength: "1000 IU",
    quantity_per_dose: "1",
    medication_type: "Regular",
    dosage_frequency: "Daily",
    scheduled_times: ["08:00"],
    specific_days: [],
    special_instructions: null,
    remind_me: true,
    status: "active",
    start_date: "2026-08-17",
    end_date: null,
    start_time: "08:00",
    end_time: "08:00",
    created_at: "2026-08-17T08:00:00.000Z",
    updated_at: "2026-08-17T08:00:00.000Z",
  });

  assert.equal(payload.medicineId, "medicine-1");
  assert.equal(payload.medicine.name, "Vitamin D");
  assert.equal(payload.medicine.type, "TABLET");
  assert.equal(payload.medicine.dosage, "1000 IU (1)");
  assert.deepEqual(payload.medicine.appSchedule.scheduledTimes, ["08:00"]);
});

test("accepts a ScheduleHistoryModel JSON payload from Flutter", () => {
  const payload = createMedicineUseLogPayload({
    id: "dose_medicine-1_2026-08-17_0800",
    user_id: "user-1",
    medication_schedule_id: "medicine-1",
    medicine_name: "Vitamin D",
    scheduled_time: "08:00",
    date: "2026-08-17",
    status: "taken",
    taken_at: "2026-08-17T08:05:00.000Z",
    notes: "Taken with breakfast",
    created_at: "2026-08-17T08:05:00.000Z",
  });

  assert.equal(payload.logId, "dose_medicine-1_2026-08-17_0800");
  assert.equal(payload.medicineId, "medicine-1");
  assert.equal(payload.log.status, "TAKEN");
  assert.equal(payload.log.displayDate, "2026-08-17");
  assert.equal(payload.log.displayTime, "08:00");
  const scheduledAt = payload.log.scheduledTime.toDate();
  assert.equal(scheduledAt.getFullYear(), 2026);
  assert.equal(scheduledAt.getMonth(), 7);
  assert.equal(scheduledAt.getDate(), 17);
  assert.equal(scheduledAt.getHours(), 8);
  assert.equal(scheduledAt.getMinutes(), 0);
});
