require("dotenv").config();

module.exports = {
  port: Number(process.env.PORT || 3000),
  projectId: process.env.FIREBASE_PROJECT_ID || "imasha-project",
  requireAuth: process.env.REQUIRE_AUTH === "true",
  authJwtSecret: process.env.AUTH_JWT_SECRET ||
    (process.env.NODE_ENV === "production" ? "" : "local-development-secret-change-before-deployment"),
  chatAiUrl: (process.env.CHAT_AI_URL || "http://127.0.0.1:8000").replace(/\/+$/, ""),
  chatAiTimeoutMs: Number(process.env.CHAT_AI_TIMEOUT_MS || 15_000),
  medicalBoxReminderWindowMinutes: Number(process.env.MEDICAL_BOX_REMINDER_WINDOW_MINUTES || 30),
  corsOrigin: process.env.CORS_ORIGIN || "*",
};
