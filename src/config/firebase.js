const fs = require("node:fs");
const path = require("node:path");
const { applicationDefault, cert, getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { projectId } = require("./env");

function getFirebaseCredential() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      return cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
    } catch {
      throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON must contain valid service-account JSON.");
    }
  }

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return applicationDefault();
  }

  
  
  
  const localKeyPath = path.resolve(__dirname, "../../private-key.json");
  if (fs.existsSync(localKeyPath)) {
    return cert(JSON.parse(fs.readFileSync(localKeyPath, "utf8")));
  }

  
  return applicationDefault();
}

function getFirebaseApp() {
  return getApps()[0] || initializeApp({
    credential: getFirebaseCredential(),
    projectId,
  });
}

function getDb() {
  return getFirestore(getFirebaseApp());
}

module.exports = { getDb, getFirebaseApp };
