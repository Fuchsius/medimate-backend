const express = require("express");
const { createLocation, listLocations } = require("../controllers/locationController");

const router = express.Router({ mergeParams: true });

router.get("/", listLocations);
router.post("/", createLocation);

module.exports = router;
