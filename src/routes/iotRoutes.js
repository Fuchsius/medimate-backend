const express = require("express");
const { getActiveReminder, heartbeat, postLocation, postReminderTaken } = require("../controllers/iotController");
const { requireIotUser } = require("../middleware/iotUser");

const router = express.Router();

router.use(requireIotUser);
router.post("/location", postLocation);
router.post("/reminders/active", getActiveReminder);
router.post("/reminders/taken", postReminderTaken);
router.post("/heartbeat", heartbeat);

module.exports = router;
