const { FieldValue, Timestamp } = require("firebase-admin/firestore");
const { medicalBoxReminderWindowMinutes } = require("../config/env");
const { getDb } = require("../config/firebase");
const {
  getMedicalBoxRemindersCollection,
  getMedicalBoxReminderReference,
  getMedicineReference,
  getMedicineUseLogReference,
  getMedicinesCollection,
} = require("../utils/references");

function dateOnly(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function weekdayName(date) {
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][date.getDay()];
}

function scheduledDateTime(date, time) {
  const match = /^(\d{2}):(\d{2})$/.exec(time || "");
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute, 0, 0);
}

function reminderIdFor(medicineId, scheduledFor, time) {
  return `box_${medicineId}_${dateOnly(scheduledFor).replaceAll("-", "")}_${time.replaceAll(":", "")}`;
}

function reminderIsScheduledToday(schedule, now) {
  if (schedule.status !== "active" || schedule.remindMe !== true || schedule.reminderType !== "MEDICAL_BOX") return false;
  const today = dateOnly(now);
  if (schedule.startDate && schedule.startDate > today) return false;
  if (schedule.endDate && schedule.endDate < today) return false;
  const days = Array.isArray(schedule.specificDays) ? schedule.specificDays : [];
  return days.includes("Daily") || days.includes(weekdayName(now));
}

function timestampMillis(timestamp) {
  if (typeof timestamp?.toMillis === "function") return timestamp.toMillis();
  if (timestamp instanceof Date) return timestamp.getTime();
  return Number.MAX_SAFE_INTEGER;
}

function earliestPendingReminder(reminders, userId) {
  return reminders
    .filter((reminder) => reminder.userId === userId
      && reminder.reminderType === "MEDICAL_BOX"
      && reminder.status === "PENDING")
    .sort((first, second) => {
      const scheduledDifference = timestampMillis(first.scheduledAt) - timestampMillis(second.scheduledAt);
      if (scheduledDifference !== 0) return scheduledDifference;
      return String(first.reminderId || "").localeCompare(String(second.reminderId || ""));
    })[0] || null;
}

function dueReminderCandidates(medicineSnapshot, now) {
  const candidates = [];
  const graceMs = Math.max(1, medicalBoxReminderWindowMinutes) * 60_000;

  for (const medicineDocument of medicineSnapshot.docs) {
    const medicine = medicineDocument.data();
    const schedule = medicine.appSchedule;
    if (!schedule || !reminderIsScheduledToday(schedule, now)) continue;

    for (const time of schedule.scheduledTimes || []) {
      const scheduledFor = scheduledDateTime(now, time);
      if (!scheduledFor) continue;
      const elapsedMs = now.getTime() - scheduledFor.getTime();
      if (elapsedMs < 0 || elapsedMs > graceMs) continue;
      candidates.push({
        reminderId: reminderIdFor(medicineDocument.id, scheduledFor, time),
        medicineId: medicineDocument.id,
        medicationName: medicine.name || "Medication",
        scheduledTime: time,
        scheduledFor,
      });
    }
  }

  return candidates.sort((first, second) => second.scheduledFor - first.scheduledFor);
}

function reminderResponse(data) {
  return {
    active: data.status === "PENDING",
    reminderId: data.reminderId,
    medicineId: data.medicineId,
    medicationName: data.medicationName,
    scheduledTime: data.scheduledTime,
    scheduledAt: data.scheduledAt?.toDate?.().toISOString() || null,
    reminderType: data.reminderType,
    status: data.status,
  };
}

async function findOrCreateActiveReminder(userId, now = new Date()) {
  // A box can restart or reconnect after the new-dose grace window. Return an
  // existing unfinished dose first so it remains an active physical reminder.
  const reminderSnapshot = await getMedicalBoxRemindersCollection(userId).get();
  const pendingReminder = earliestPendingReminder(
    reminderSnapshot.docs.map((document) => document.data()),
    userId,
  );
  if (pendingReminder) return reminderResponse(pendingReminder);

  const medicines = await getMedicinesCollection(userId).get();
  const candidates = dueReminderCandidates(medicines, now);

  for (const candidate of candidates) {
    const reference = getMedicalBoxReminderReference(userId, candidate.reminderId);
    let snapshot = await reference.get();
    if (!snapshot.exists) {
      const reminder = {
        ...candidate,
        userId,
        reminderType: "MEDICAL_BOX",
        status: "PENDING",
        scheduledAt: Timestamp.fromDate(candidate.scheduledFor),
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      try {
        await reference.create(reminder);
        snapshot = await reference.get();
      } catch (error) {
        if (error.code !== 6 && error.code !== "already-exists") throw error;
        snapshot = await reference.get();
      }
    }

    const data = snapshot.data();
    if (data.status === "PENDING") return reminderResponse(data);
  }

  return { active: false };
}

function requestError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function markReminderTaken(userId, reminderId) {
  const reminderReference = getMedicalBoxReminderReference(userId, reminderId);
  const logReference = getMedicineUseLogReference(userId, reminderId);
  const outcome = await getDb().runTransaction(async (transaction) => {
    const reminderSnapshot = await transaction.get(reminderReference);
    if (!reminderSnapshot.exists) throw requestError("Reminder not found.", 404);

    const reminder = reminderSnapshot.data();
    if (reminder.userId !== userId) {
      throw requestError("Reminder not found.", 404);
    }
    if (reminder.reminderType !== "MEDICAL_BOX") {
      throw requestError("This reminder is not controlled by a medical box.", 400);
    }
    if (reminder.status === "TAKEN") return { reminder, alreadyTaken: true };
    if (reminder.status !== "PENDING") {
      throw requestError("Only a pending medical-box reminder can be completed.", 409);
    }

    const medicineReference = getMedicineReference(userId, reminder.medicineId);
    const medicineSnapshot = await transaction.get(medicineReference);
    if (!medicineSnapshot.exists || medicineSnapshot.data().userId !== userId) {
      throw requestError("The medication for this reminder no longer exists.", 404);
    }

    const takenAt = Timestamp.now();
    const completedReminder = {
      ...reminder,
      status: "TAKEN",
      takenAt,
    };
    transaction.update(reminderReference, {
      status: "TAKEN",
      takenAt,
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.set(logReference, {
      userId,
      medicineId: reminder.medicineId,
      scheduleId: null,
      scheduledTime: reminder.scheduledAt,
      takenTime: takenAt,
      status: "TAKEN",
      note: "Confirmed by medical box LDR sensor.",
      displayDate: dateOnly(reminder.scheduledAt.toDate()),
      displayTime: reminder.scheduledTime,
      medicineName: reminder.medicationName,
      reminderType: "MEDICAL_BOX",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { reminder: completedReminder, alreadyTaken: false };
  });

  return {
    reminderId,
    status: "TAKEN",
    takenAt: outcome.reminder.takenAt.toDate().toISOString(),
    alreadyTaken: outcome.alreadyTaken,
    medicineId: outcome.reminder.medicineId,
  };
}

module.exports = {
  earliestPendingReminder,
  findOrCreateActiveReminder,
  markReminderTaken,
  reminderIsScheduledToday,
  reminderIdFor,
  scheduledDateTime,
};
