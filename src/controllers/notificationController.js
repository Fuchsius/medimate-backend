const { documentBelongsToUser, documentExists } = require("./controllerHelpers");
const { createNotificationPayload, updateNotificationPayload } = require("../schemas/notificationSchema");
const { serialiseDocument, serialiseDocuments } = require("../utils/serialiseFirestore");
const {
  getMedicineReference,
  getNotificationReference,
  getNotificationsCollection,
  getUserReference,
} = require("../utils/references");
const { isValidDocumentId } = require("../utils/validation");

async function createNotification(request, response, next) {
  try {
    const { userId } = request.params;
    if (!isValidDocumentId(userId)) return response.status(400).json({ error: "Invalid user id." });
    if (!(await documentExists(getUserReference(userId)))) return response.status(404).json({ error: "User not found." });

    const payload = createNotificationPayload(request.body);
    if (!payload) return response.status(400).json({ error: "Provide valid notification fields." });
    if (payload.medicineId) {
      const medicine = await getMedicineReference(userId, payload.medicineId).get();
      if (!documentBelongsToUser(medicine, userId)) {
        return response.status(404).json({ error: "Referenced medicine not found." });
      }
    }

    const notificationReference = getNotificationReference(userId, payload.notificationId);
    if (await documentExists(notificationReference)) return response.status(409).json({ error: "Notification id already exists." });
    await notificationReference.set({ ...payload.notification, userId });
    return response.status(201).json({ notification: serialiseDocument(await notificationReference.get(), "notificationId") });
  } catch (error) {
    next(error);
  }
}

async function listNotifications(request, response, next) {
  try {
    const { userId } = request.params;
    if (!isValidDocumentId(userId)) return response.status(400).json({ error: "Invalid user id." });
    if (!(await documentExists(getUserReference(userId)))) return response.status(404).json({ error: "User not found." });

    const snapshot = await getNotificationsCollection(userId).get();
    const notifications = serialiseDocuments(snapshot, "notificationId")
      .sort((first, second) => String(second.createdAt || "").localeCompare(String(first.createdAt || "")))
      .slice(0, 100);
    return response.json({ notifications });
  } catch (error) {
    next(error);
  }
}

async function updateNotification(request, response, next) {
  try {
    const { userId, notificationId } = request.params;
    if (!isValidDocumentId(userId) || !isValidDocumentId(notificationId)) return response.status(400).json({ error: "Invalid user or notification id." });
    const update = updateNotificationPayload(request.body);
    if (!update) return response.status(400).json({ error: "Provide valid editable notification fields." });

    const notificationReference = getNotificationReference(userId, notificationId);
    if (!documentBelongsToUser(await notificationReference.get(), userId)) {
      return response.status(404).json({ error: "Notification not found." });
    }
    await notificationReference.update(update);
    return response.json({ notification: serialiseDocument(await notificationReference.get(), "notificationId") });
  } catch (error) {
    next(error);
  }
}

module.exports = { createNotification, listNotifications, updateNotification };
