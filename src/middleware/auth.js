const { getAuth } = require("firebase-admin/auth");
const jwt = require("jsonwebtoken");
const { getFirebaseApp } = require("../config/firebase");
const { authJwtSecret, requireAuth } = require("../config/env");

async function verifyAccessToken(token) {
  if (authJwtSecret) {
    try {
      const payload = jwt.verify(token, authJwtSecret);
      if (typeof payload.uid === "string" && payload.uid) {
        return { uid: payload.uid, email: payload.email };
      }
    } catch {
      
    }
  }

  return getAuth(getFirebaseApp()).verifyIdToken(token);
}

async function authenticate(request, response, next) {
  if (!requireAuth) return next();

  const [scheme, token] = (request.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ error: "A Firebase ID token is required." });
  }

  try {
    request.auth = await verifyAccessToken(token);
    return next();
  } catch {
    return response.status(401).json({ error: "The Firebase ID token is invalid or expired." });
  }
}

function requireUserOwnership(request, response, next) {
  if (!requireAuth) return next();

  const userId = request.params.userId || request.body.userId;
  if (!userId || request.auth.uid !== userId) {
    return response.status(403).json({ error: "You may access only your own medical data." });
  }
  return next();
}

module.exports = { authenticate, requireUserOwnership, verifyAccessToken };
