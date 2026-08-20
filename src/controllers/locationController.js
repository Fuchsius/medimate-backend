const { documentExists } = require("./controllerHelpers");
const { createLocationPayload } = require("../schemas/locationSchema");
const { serialiseDocument, serialiseDocuments } = require("../utils/serialiseFirestore");
const { getLocationReference, getLocationsCollection, getUserReference } = require("../utils/references");
const { isValidDocumentId } = require("../utils/validation");

async function createLocation(request, response, next) {
  try {
    const { userId } = request.params;
    if (!isValidDocumentId(userId)) return response.status(400).json({ error: "Invalid user id." });
    if (!(await documentExists(getUserReference(userId)))) return response.status(404).json({ error: "User not found." });

    const payload = createLocationPayload(request.body);
    if (!payload) return response.status(400).json({ error: "Provide a valid latitude and longitude." });
    const locationReference = getLocationReference(userId, payload.locationId);
    if (await documentExists(locationReference)) return response.status(409).json({ error: "Location id already exists." });
    await locationReference.set({ ...payload.location, userId });
    return response.status(201).json({ location: serialiseDocument(await locationReference.get(), "locationId") });
  } catch (error) {
    next(error);
  }
}

async function listLocations(request, response, next) {
  try {
    const { userId } = request.params;
    if (!isValidDocumentId(userId)) return response.status(400).json({ error: "Invalid user id." });
    if (!(await documentExists(getUserReference(userId)))) return response.status(404).json({ error: "User not found." });

    const snapshot = await getLocationsCollection(userId).get();
    const locations = serialiseDocuments(snapshot, "locationId")
      .sort((first, second) => String(second.createdAt || "").localeCompare(String(first.createdAt || "")))
      .slice(0, 100);
    return response.json({ locations });
  } catch (error) {
    next(error);
  }
}

module.exports = { createLocation, listLocations };
