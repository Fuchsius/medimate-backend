const { documentBelongsToUser, documentExists } = require("./controllerHelpers");
const { createSchedulePayload, updateSchedulePayload } = require("../schemas/scheduleSchema");
const { serialiseDocument, serialiseDocuments } = require("../utils/serialiseFirestore");
const { getMedicineReference, getScheduleReference, getSchedulesCollection } = require("../utils/references");
const { isValidDocumentId } = require("../utils/validation");

function hasValidRouteIds(userId, medicineId, scheduleId) {
  return isValidDocumentId(userId) && isValidDocumentId(medicineId) && (scheduleId === undefined || isValidDocumentId(scheduleId));
}

async function createSchedule(request, response, next) {
  try {
    const { userId, medicineId } = request.params;
    if (!hasValidRouteIds(userId, medicineId)) return response.status(400).json({ error: "Invalid user or medicine id." });
    if (!documentBelongsToUser(await getMedicineReference(userId, medicineId).get(), userId)) {
      return response.status(404).json({ error: "Medicine not found." });
    }

    const payload = createSchedulePayload(request.body);
    if (!payload) return response.status(400).json({ error: "Provide a valid medicine schedule." });
    const scheduleReference = getScheduleReference(userId, medicineId, payload.scheduleId);
    if (await documentExists(scheduleReference)) return response.status(409).json({ error: "Schedule id already exists." });

    await scheduleReference.set({ ...payload.schedule, userId, medicineId });
    return response.status(201).json({ schedule: serialiseDocument(await scheduleReference.get(), "scheduleId") });
  } catch (error) {
    next(error);
  }
}

async function listSchedules(request, response, next) {
  try {
    const { userId, medicineId } = request.params;
    if (!hasValidRouteIds(userId, medicineId)) return response.status(400).json({ error: "Invalid user or medicine id." });
    if (!documentBelongsToUser(await getMedicineReference(userId, medicineId).get(), userId)) {
      return response.status(404).json({ error: "Medicine not found." });
    }

    const snapshot = await getSchedulesCollection(userId, medicineId).get();
    const schedules = serialiseDocuments(snapshot, "scheduleId")
      .filter((schedule) => schedule.medicineId === medicineId)
      .slice(0, 100);
    return response.json({ schedules });
  } catch (error) {
    next(error);
  }
}

async function getSchedule(request, response, next) {
  try {
    const { userId, medicineId, scheduleId } = request.params;
    if (!hasValidRouteIds(userId, medicineId, scheduleId)) return response.status(400).json({ error: "Invalid route id." });

    const snapshot = await getScheduleReference(userId, medicineId, scheduleId).get();
    if (!documentBelongsToUser(snapshot, userId, { medicineId })) {
      return response.status(404).json({ error: "Schedule not found." });
    }
    return response.json({ schedule: serialiseDocument(snapshot, "scheduleId") });
  } catch (error) {
    next(error);
  }
}

async function updateSchedule(request, response, next) {
  try {
    const { userId, medicineId, scheduleId } = request.params;
    if (!hasValidRouteIds(userId, medicineId, scheduleId)) return response.status(400).json({ error: "Invalid route id." });
    const update = updateSchedulePayload(request.body);
    if (!update) return response.status(400).json({ error: "Provide valid editable schedule fields." });

    const scheduleReference = getScheduleReference(userId, medicineId, scheduleId);
    if (!documentBelongsToUser(await scheduleReference.get(), userId, { medicineId })) {
      return response.status(404).json({ error: "Schedule not found." });
    }
    await scheduleReference.update(update);
    return response.json({ schedule: serialiseDocument(await scheduleReference.get(), "scheduleId") });
  } catch (error) {
    next(error);
  }
}

module.exports = { createSchedule, getSchedule, listSchedules, updateSchedule };
