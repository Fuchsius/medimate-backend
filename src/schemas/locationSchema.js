const crypto = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");
const { isPlainObject, isValidDocumentId, validateDecimal } = require("../utils/validation");

function createLocationPayload(body) {
  if (!isPlainObject(body)) return null;
  const locationId = body.locationId === undefined ? crypto.randomUUID() : String(body.locationId).trim();
  const latitude = validateDecimal(body.latitude, { min: -90, max: 90 });
  const longitude = validateDecimal(body.longitude, { min: -180, max: 180 });

  if (!isValidDocumentId(locationId) || latitude === null || longitude === null) return null;

  return {
    locationId,
    location: {
      latitude,
      longitude,
      createdAt: FieldValue.serverTimestamp(),
    },
  };
}

module.exports = { createLocationPayload };
