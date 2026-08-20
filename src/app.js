const express = require("express");
const cors = require("cors");
const { authenticate, requireUserOwnership } = require("./middleware/auth");
const { errorHandler, notFound } = require("./middleware/errorHandler");
const aiChatRoutes = require("./routes/aiChatRoutes");
const healthRoutes = require("./routes/healthRoutes");
const locationRoutes = require("./routes/locationRoutes");
const medicineRoutes = require("./routes/medicineRoutes");
const medicineUseLogRoutes = require("./routes/medicineUseLogRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const userRoutes = require("./routes/userRoutes");
const authRoutes = require("./routes/authRoutes");
const iotRoutes = require("./routes/iotRoutes");
const { corsOrigin } = require("./config/env");

const app = express();

app.use(cors({
  origin: corsOrigin === "*" ? true : corsOrigin.split(",").map((item) => item.trim()),
}));
app.use(express.json({ limit: "32kb" }));
app.use("/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/iot", iotRoutes);
app.use("/api/users", authenticate, userRoutes);
app.use("/api/users/:userId/medicines", authenticate, requireUserOwnership, medicineRoutes);
app.use("/api/users/:userId/use-logs", authenticate, requireUserOwnership, medicineUseLogRoutes);
app.use("/api/users/:userId/notifications", authenticate, requireUserOwnership, notificationRoutes);
app.use("/api/users/:userId/locations", authenticate, requireUserOwnership, locationRoutes);
app.use("/api/users/:userId/ai-chats", authenticate, requireUserOwnership, aiChatRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
