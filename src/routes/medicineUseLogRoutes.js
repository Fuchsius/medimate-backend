const express = require("express");
const {
  createMedicineUseLog,
  getMedicineUseLog,
  listMedicineUseLogs,
  updateMedicineUseLog,
} = require("../controllers/medicineUseLogController");

const router = express.Router({ mergeParams: true });

router.get("/", listMedicineUseLogs);
router.post("/", createMedicineUseLog);
router.get("/:logId", getMedicineUseLog);
router.patch("/:logId", updateMedicineUseLog);

module.exports = router;
