const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { createUserPayload } = require("../schemas/userSchema");
const { authJwtSecret } = require("../config/env");
const { getDb } = require("../config/firebase");
const { getUserReference, getUsersCollection } = require("../utils/references");
const { serialiseDocument } = require("../utils/serialiseFirestore");
const { publicUser } = require("../utils/publicUser");

const passwordPattern = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

function validPassword(value) {
  return typeof value === "string" && passwordPattern.test(value);
}

function createSessionToken(user) {
  if (!authJwtSecret) {
    throw new Error("AUTH_JWT_SECRET must be configured before password authentication can be used.");
  }

  return jwt.sign(
    { uid: user.userId, email: user.email },
    authJwtSecret,
    { expiresIn: "8h", issuer: "medimate-api", audience: "medimate-client" },
  );
}

function invalidCredentials(response) {
  return response.status(401).json({ error: "Invalid email or password." });
}

async function register(request, response, next) {
  try {
    const password = request.body?.password;
    const payload = createUserPayload({
      ...request.body,
      
      
      userId: crypto.randomUUID(),
    });

    if (!payload || !validPassword(password)) {
      return response.status(400).json({
        error: "Provide valid profile details and a password with at least 8 characters, including a letter and a number.",
      });
    }

    const userReference = getUserReference(payload.userId);
    const passwordHash = await bcrypt.hash(password, 12);
    let emailAlreadyRegistered = false;

    await getDb().runTransaction(async (transaction) => {
      const existingProfiles = await transaction.get(
        getUsersCollection().where("email", "==", payload.user.email).limit(1),
      );
      if (!existingProfiles.empty) {
        emailAlreadyRegistered = true;
        return;
      }

      transaction.create(userReference, {
        ...payload.user,
        passwordHash,
      });
    });

    if (emailAlreadyRegistered) {
      return response.status(409).json({ error: "An account with this email already exists." });
    }

    const user = publicUser(serialiseDocument(await userReference.get(), "userId"));
    return response.status(201).json({ user, token: createSessionToken(user) });
  } catch (error) {
    next(error);
  }
}

async function login(request, response, next) {
  try {
    const email = String(request.body?.email || "").trim().toLowerCase();
    const password = request.body?.password;
    if (!email || typeof password !== "string") return invalidCredentials(response);

    const userSnapshot = await getUsersCollection()
      .where("email", "==", email)
      .limit(1)
      .get();
    if (userSnapshot.empty) return invalidCredentials(response);

    const profileSnapshot = userSnapshot.docs[0];
    const passwordHash = profileSnapshot.data()?.passwordHash;
    const matches = typeof passwordHash === "string" && await bcrypt.compare(password, passwordHash);
    if (!matches) return invalidCredentials(response);

    const user = publicUser(serialiseDocument(profileSnapshot, "userId"));
    return response.json({ user, token: createSessionToken(user) });
  } catch (error) {
    next(error);
  }
}

module.exports = { login, register };
