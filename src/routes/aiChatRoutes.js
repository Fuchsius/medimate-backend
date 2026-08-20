const express = require("express");
const { deleteAiChats, listAiChats, respondToAiChat } = require("../controllers/aiChatController");

const router = express.Router({ mergeParams: true });

router.get("/", listAiChats);
router.post("/", respondToAiChat);
router.post("/respond", respondToAiChat);
router.delete("/", deleteAiChats);

module.exports = router;
