const express = require("express");
const { createUser, findUserByEmail, getUser, updateUser } = require("../controllers/userController");
const { requireUserOwnership } = require("../middleware/auth");

const router = express.Router();

router.get("/", findUserByEmail);
router.post("/", requireUserOwnership, createUser);
router.get("/:userId", requireUserOwnership, getUser);
router.patch("/:userId", requireUserOwnership, updateUser);

module.exports = router;
