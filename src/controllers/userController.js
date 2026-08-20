const { createUserPayload, updateUserPayload } = require("../schemas/userSchema");
const { serialiseDocument } = require("../utils/serialiseFirestore");
const { getUserReference, getUsersCollection } = require("../utils/references");
const { isValidDocumentId } = require("../utils/validation");
const { requireAuth } = require("../config/env");
const { emitUserEvent } = require("../realtime");
const { publicUser } = require("../utils/publicUser");

async function createUser(request, response, next) {
  try {
    const payload = createUserPayload(request.body);
    if (!payload) return response.status(400).json({ error: "Provide valid user profile fields." });

    const users = getUsersCollection();
    const [existingUser, existingEmail, existingPhone] = await Promise.all([
      users.doc(payload.userId).get(),
      users.where("email", "==", payload.user.email).limit(1).get(),
      payload.user.phoneNumber
        ? users.where("phoneNumber", "==", payload.user.phoneNumber).limit(1).get()
        : Promise.resolve(null),
    ]);
    if (existingUser.exists || !existingEmail.empty || (existingPhone && !existingPhone.empty)) {
      return response.status(409).json({ error: "A user with that userId, email, or phone number already exists." });
    }

    const userReference = users.doc(payload.userId);
    await userReference.set(payload.user);
    const user = publicUser(serialiseDocument(await userReference.get(), "userId"));
    emitUserEvent(payload.userId, { entity: "user", action: "created", data: user });
    return response.status(201).json({ user });
  } catch (error) {
    next(error);
  }
}

async function getUser(request, response, next) {
  try {
    const { userId } = request.params;
    if (!isValidDocumentId(userId)) return response.status(400).json({ error: "Invalid user id." });

    const snapshot = await getUserReference(userId).get();
    if (!snapshot.exists) return response.status(404).json({ error: "User not found." });
    return response.json({ user: publicUser(serialiseDocument(snapshot, "userId")) });
  } catch (error) {
    next(error);
  }
}

async function updateUser(request, response, next) {
  try {
    const { userId } = request.params;
    if (!isValidDocumentId(userId)) return response.status(400).json({ error: "Invalid user id." });
    const update = updateUserPayload(request.body);
    if (!update) return response.status(400).json({ error: "Provide valid editable user fields." });

    const userReference = getUserReference(userId);
    if (!(await userReference.get()).exists) return response.status(404).json({ error: "User not found." });
    if (update.phoneNumber) {
      const samePhone = await getUsersCollection().where("phoneNumber", "==", update.phoneNumber).limit(1).get();
      if (!samePhone.empty && samePhone.docs[0].id !== userId) {
        return response.status(409).json({ error: "A user with that phone number already exists." });
      }
    }
    await userReference.update(update);
    const user = publicUser(serialiseDocument(await userReference.get(), "userId"));
    emitUserEvent(userId, { entity: "user", action: "updated", data: user });
    return response.json({ user });
  } catch (error) {
    next(error);
  }
}

async function findUserByEmail(request, response, next) {
  try {
    const email = String(request.query.email || "").trim().toLowerCase();
    if (!email) return response.status(400).json({ error: "An email query parameter is required." });
    if (requireAuth && request.auth.email?.toLowerCase() !== email) {
      return response.status(403).json({ error: "You may access only your own profile." });
    }

    const snapshot = await getUsersCollection().where("email", "==", email).limit(1).get();
    if (snapshot.empty) return response.status(404).json({ error: "User not found." });
    return response.json({ user: publicUser(serialiseDocument(snapshot.docs[0], "userId")) });
  } catch (error) {
    next(error);
  }
}

module.exports = { createUser, findUserByEmail, getUser, updateUser };
