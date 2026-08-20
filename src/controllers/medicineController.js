const { documentBelongsToUser, documentExists } = require("./controllerHelpers");
const { createMedicinePayload, updateMedicinePayload } = require("../schemas/medicineSchema");
const { serialiseDocument, serialiseDocuments } = require("../utils/serialiseFirestore");
const {
  getMedicineReference,
  getMedicinesCollection,
  getUserReference,
} = require("../utils/references");
const { isValidDocumentId } = require("../utils/validation");
const { emitUserEvent } = require("../realtime");

async function createMedicine(request, response, next) {
  try {
    const { userId } = request.params;
    if (!isValidDocumentId(userId)) return response.status(400).json({ error: "Invalid user id." });
    if (!(await documentExists(getUserReference(userId)))) return response.status(404).json({ error: "User not found." });

    const payload = createMedicinePayload(request.body);
    if (!payload) return response.status(400).json({ error: "Provide valid medicine fields." });
    const medicineReference = getMedicineReference(userId, payload.medicineId);
    if (await documentExists(medicineReference)) return response.status(409).json({ error: "Medicine id already exists." });

    await medicineReference.set({ ...payload.medicine, userId });
    const medicine = serialiseDocument(await medicineReference.get(), "medicineId");
    emitUserEvent(userId, { entity: "medicine", action: "created", data: medicine });
    return response.status(201).json({ medicine });
  } catch (error) {
    next(error);
  }
}

async function listMedicines(request, response, next) {
  try {
    const { userId } = request.params;
    if (!isValidDocumentId(userId)) return response.status(400).json({ error: "Invalid user id." });
    if (!(await documentExists(getUserReference(userId)))) return response.status(404).json({ error: "User not found." });

    const snapshot = await getMedicinesCollection(userId).get();
    const medicines = serialiseDocuments(snapshot, "medicineId")
      .sort((first, second) => String(second.updatedAt || "").localeCompare(String(first.updatedAt || "")));
    return response.json({ medicines });
  } catch (error) {
    next(error);
  }
}

async function getMedicine(request, response, next) {
  try {
    const { userId, medicineId } = request.params;
    if (!isValidDocumentId(userId) || !isValidDocumentId(medicineId)) return response.status(400).json({ error: "Invalid user or medicine id." });

    const snapshot = await getMedicineReference(userId, medicineId).get();
    if (!documentBelongsToUser(snapshot, userId)) return response.status(404).json({ error: "Medicine not found." });
    return response.json({ medicine: serialiseDocument(snapshot, "medicineId") });
  } catch (error) {
    next(error);
  }
}

async function updateMedicine(request, response, next) {
  try {
    const { userId, medicineId } = request.params;
    if (!isValidDocumentId(userId) || !isValidDocumentId(medicineId)) return response.status(400).json({ error: "Invalid user or medicine id." });
    const update = updateMedicinePayload(request.body);
    if (!update) return response.status(400).json({ error: "Provide valid editable medicine fields." });

    const medicineReference = getMedicineReference(userId, medicineId);
    if (!documentBelongsToUser(await medicineReference.get(), userId)) return response.status(404).json({ error: "Medicine not found." });
    await medicineReference.update(update);
    const medicine = serialiseDocument(await medicineReference.get(), "medicineId");
    emitUserEvent(userId, { entity: "medicine", action: "updated", data: medicine });
    return response.json({ medicine });
  } catch (error) {
    next(error);
  }
}

async function deleteMedicine(request, response, next) {
  try {
    const { userId, medicineId } = request.params;
    if (!isValidDocumentId(userId) || !isValidDocumentId(medicineId)) {
      return response.status(400).json({ error: "Invalid user or medicine id." });
    }

    const medicineReference = getMedicineReference(userId, medicineId);
    if (!documentBelongsToUser(await medicineReference.get(), userId)) {
      return response.status(404).json({ error: "Medicine not found." });
    }
    await medicineReference.delete();
    emitUserEvent(userId, { entity: "medicine", action: "deleted", data: { medicineId } });
    return response.status(204).send();
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createMedicine,
  deleteMedicine,
  getMedicine,
  listMedicines,
  updateMedicine,
};
