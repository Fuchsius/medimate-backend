const express = require("express");
const { createMedicine, deleteMedicine, getMedicine, listMedicines, updateMedicine } = require("../controllers/medicineController");
const { createSchedule, getSchedule, listSchedules, updateSchedule } = require("../controllers/scheduleController");

const router = express.Router({ mergeParams: true });

router.get("/", listMedicines);
router.post("/", createMedicine);
router.get("/:medicineId", getMedicine);
router.patch("/:medicineId", updateMedicine);
router.delete("/:medicineId", deleteMedicine);
router.get("/:medicineId/schedules", listSchedules);
router.post("/:medicineId/schedules", createSchedule);
router.get("/:medicineId/schedules/:scheduleId", getSchedule);
router.patch("/:medicineId/schedules/:scheduleId", updateSchedule);

module.exports = router;
