const crypto = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");
const { isPlainObject, isValidDocumentId, validateString } = require("../utils/validation");

function createAiChatRequestPayload(body) {
  if (!isPlainObject(body)) return null;
  const chatId = body.chatId === undefined ? crypto.randomUUID() : String(body.chatId).trim();
  const conversationId = body.conversationId === undefined
    ? chatId
    : String(body.conversationId).trim();
  const userMessage = validateString(body.userMessage, { min: 1, max: 10_000 });

  if (!isValidDocumentId(chatId) || !isValidDocumentId(conversationId) || !userMessage) return null;

  return {
    chatId,
    chat: {
      userMessage,
      conversationId,
      aiResponse: null,
      status: "pending",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
  };
}

function createAiChatCompletionPayload(aiResponse) {
  const response = validateString(aiResponse, { min: 1, max: 20_000 });
  if (!response) return null;
  return {
    aiResponse: response,
    status: "completed",
    repliedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };
}

function createAiChatFailurePayload() {
  return {
    status: "failed",
    failedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };
}

module.exports = {
  createAiChatCompletionPayload,
  createAiChatFailurePayload,
  createAiChatRequestPayload,
};
