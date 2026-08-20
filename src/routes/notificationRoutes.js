const express = require("express");
const { createNotification, listNotifications, updateNotification } = require("../controllers/notificationController");

const router = express.Router({ mergeParams: true });

router.get("/", listNotifications);
router.post("/", createNotification);
router.patch("/:notificationId", updateNotification);

module.exports = router;
