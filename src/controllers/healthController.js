const { projectId } = require("../config/env");
const { getChatAiHealth } = require("../services/chatAiClient");

async function getHealth(_request, response) {
  const chatAi = await getChatAiHealth();
  response.json({ status: "ok", projectId, chatAi });
}

module.exports = { getHealth };
