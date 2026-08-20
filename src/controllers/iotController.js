const { createLocationPayload } = require("../schemas/locationSchema");
const { findOrCreateActiveReminder, markReminderTaken } = require("../services/medicalBoxReminderService");
const { emitUserEvent } = require("../realtime");
const { getLocationReference } = require("../utils/references");
const { isValidDocumentId } = require("../utils/validation");

function compartmentForReminder(reminder) {
  const timestamp = reminder.scheduledAt;
  const scheduledAt = timestamp?.toDate?.()
    || (timestamp instanceof Date ? timestamp : new Date(timestamp));
  if (Number.isNaN(scheduledAt.getTime())) return null;

  return scheduledAt.getDay() === 0 ? 7 : scheduledAt.getDay();
}

function deviceReminderResponse(reminder) {
  if (!reminder.active) return { active: false };

  return {
    active: true,
    reminderId: reminder.reminderId,
    reminderType: reminder.reminderType,
    status: reminder.status,
    compartment: compartmentForReminder(reminder),
  };
}

async function postLocation(request, response, next) {
  try {
    const payload = createLocationPayload(request.body);
    if (!payload) return response.status(400).json({ error: "Provide a valid latitude and longitude." });
    const { userId } = request.iotUser;
    const locationReference = getLocationReference(userId, payload.locationId);
    await locationReference.create({
      ...payload.location,
      userId,
      source: "MEDICAL_BOX",
    });
    const createdAt = new Date().toISOString();
    const event = {
      locationId: payload.locationId,
      latitude: payload.location.latitude,
      longitude: payload.location.longitude,
      source: "MEDICAL_BOX",
      createdAt,
      updatedAt: createdAt,
    };
    emitUserEvent(userId, { entity: "location", action: "created", data: event });
    return response.status(201).json({ location: event });
  } catch (error) {
    next(error);
  }
}

async function getActiveReminder(request, response, next) {
  try {
    const { userId } = request.iotUser;
    const reminder = await findOrCreateActiveReminder(userId);
    return response.json(deviceReminderResponse(reminder));
  } catch (error) {
    next(error);
  }
}

async function postReminderTaken(request, response, next) {
  try {
    const reminderId = String(request.body?.reminderId || "").trim();
    if (!isValidDocumentId(reminderId)) return response.status(400).json({ error: "A valid reminder id is required." });
    if (request.body?.status !== undefined && request.body.status !== "TAKEN") {
      return response.status(400).json({ error: "The medical box may submit only a TAKEN status." });
    }
    const { userId } = request.iotUser;
    const result = await markReminderTaken(userId, reminderId);
    const event = {
      reminderId: result.reminderId,
      medicineId: result.medicineId,
      status: result.status,
      takenAt: result.takenAt,
    };
    emitUserEvent(userId, { entity: "medicineUseLog", action: "takenByMedicalBox", data: event });
    return response.json({ reminder: event, alreadyTaken: result.alreadyTaken });
  } catch (error) {
    next(error);
  }
}

async function heartbeat(request, response, next) {
  try {
    const { userId, userEmail } = request.iotUser;
    emitUserEvent(userId, { entity: "medicalBox", action: "online", data: { status: "ONLINE" } });
    return response.json({ userEmail, status: "ONLINE" });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  compartmentForReminder,
  deviceReminderResponse,
  getActiveReminder,
  heartbeat,
  postLocation,
  postReminderTaken,
};
