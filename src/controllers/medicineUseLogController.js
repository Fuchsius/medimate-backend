const { documentBelongsToUser, documentExists } = require("./controllerHelpers");
const { createMedicineUseLogPayload, updateMedicineUseLogPayload } = require("../schemas/medicineUseLogSchema");
const { serialiseDocument, serialiseDocuments } = require("../utils/serialiseFirestore");
const {
  getMedicineReference,
  getMedicineUseLogReference,
  getMedicineUseLogsCollection,
  getScheduleReference,
  getUserReference,
} = require("../utils/references");
const { isValidDocumentId } = require("../utils/validation");
const { emitUserEvent } = require("../realtime");

async function createMedicineUseLog(request, response, next) {
  try {
    const { userId } = request.params;
    if (!isValidDocumentId(userId)) return response.status(400).json({ error: "Invalid user id." });
    if (!(await documentExists(getUserReference(userId)))) return response.status(404).json({ error: "User not found." });

    const payload = createMedicineUseLogPayload(request.body);
    if (!payload) return response.status(400).json({ error: "Provide valid medicine-use log fields." });
    const medicineReference = getMedicineReference(userId, payload.medicineId);
    const medicineSnapshot = await medicineReference.get();
    if (!documentBelongsToUser(medicineSnapshot, userId)) {
      return response.status(404).json({ error: "Referenced medicine not found." });
    }
    if (payload.log.status === "TAKEN" && medicineSnapshot.data().appSchedule?.reminderType === "MEDICAL_BOX") {
      return response.status(403).json({ error: "This reminder must be completed using the medical box." });
    }
    if (payload.scheduleId) {
      const schedule = await getScheduleReference(userId, payload.medicineId, payload.scheduleId).get();
      if (!documentBelongsToUser(schedule, userId, { medicineId: payload.medicineId })) {
        return response.status(404).json({ error: "Referenced medicine schedule not found." });
      }
    }

    const logReference = getMedicineUseLogReference(userId, payload.logId);
    if (await documentExists(logReference)) return response.status(409).json({ error: "Medicine-use log id already exists." });
    await logReference.set({ ...payload.log, userId });
    const medicineUseLog = serialiseDocument(await logReference.get(), "logId");
    emitUserEvent(userId, { entity: "medicineUseLog", action: "created", data: medicineUseLog });
    return response.status(201).json({ medicineUseLog });
  } catch (error) {
    next(error);
  }
}

async function listMedicineUseLogs(request, response, next) {
  try {
    const { userId } = request.params;
    if (!isValidDocumentId(userId)) return response.status(400).json({ error: "Invalid user id." });
    if (!(await documentExists(getUserReference(userId)))) return response.status(404).json({ error: "User not found." });

    const snapshot = await getMedicineUseLogsCollection(userId).get();
    const medicineUseLogs = serialiseDocuments(snapshot, "logId")
      .sort((first, second) => String(second.createdAt || "").localeCompare(String(first.createdAt || "")));
    return response.json({ medicineUseLogs });
  } catch (error) {
    next(error);
  }
}

async function getMedicineUseLog(request, response, next) {
  try {
    const { userId, logId } = request.params;
    if (!isValidDocumentId(userId) || !isValidDocumentId(logId)) return response.status(400).json({ error: "Invalid user or log id." });

    const snapshot = await getMedicineUseLogReference(userId, logId).get();
    if (!documentBelongsToUser(snapshot, userId)) return response.status(404).json({ error: "Medicine-use log not found." });
    return response.json({ medicineUseLog: serialiseDocument(snapshot, "logId") });
  } catch (error) {
    next(error);
  }
}

async function updateMedicineUseLog(request, response, next) {
  try {
    const { userId, logId } = request.params;
    if (!isValidDocumentId(userId) || !isValidDocumentId(logId)) return response.status(400).json({ error: "Invalid user or log id." });
    const update = updateMedicineUseLogPayload(request.body);
    if (!update) return response.status(400).json({ error: "Provide valid editable medicine-use log fields." });

    const logReference = getMedicineUseLogReference(userId, logId);
    const existingLog = await logReference.get();
    if (!documentBelongsToUser(existingLog, userId)) return response.status(404).json({ error: "Medicine-use log not found." });
    if (update.status === "TAKEN") {
      const existingData = existingLog.data();
      const medicine = await getMedicineReference(userId, existingData.medicineId).get();
      if (existingData.reminderType === "MEDICAL_BOX"
        || (documentBelongsToUser(medicine, userId) && medicine.data()?.appSchedule?.reminderType === "MEDICAL_BOX")) {
        return response.status(403).json({ error: "This reminder must be completed using the medical box." });
      }
    }
    await logReference.update(update);
    const medicineUseLog = serialiseDocument(await logReference.get(), "logId");
    emitUserEvent(userId, { entity: "medicineUseLog", action: "updated", data: medicineUseLog });
    return response.json({ medicineUseLog });
  } catch (error) {
    next(error);
  }
}

module.exports = { createMedicineUseLog, getMedicineUseLog, listMedicineUseLogs, updateMedicineUseLog };
