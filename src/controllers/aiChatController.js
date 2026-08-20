const { documentExists } = require("./controllerHelpers");
const {
  createAiChatCompletionPayload,
  createAiChatFailurePayload,
  createAiChatRequestPayload,
} = require("../schemas/aiChatSchema");
const { serialiseDocument, serialiseDocuments } = require("../utils/serialiseFirestore");
const { getAiChatReference, getAiChatsCollection, getUserReference } = require("../utils/references");
const { isPlainObject, isValidDocumentId, validateString } = require("../utils/validation");
const { ChatAiError, getChatAiReply } = require("../services/chatAiClient");
const { emitUserEvent } = require("../realtime");

function byNewestCreatedAt(first, second) {
  
  
  
  const firstCreatedAt = typeof first.createdAt === "string" ? first.createdAt : "";
  const secondCreatedAt = typeof second.createdAt === "string" ? second.createdAt : "";
  return secondCreatedAt.localeCompare(firstCreatedAt);
}

async function readAiChat(chatReference) {
  const snapshot = await chatReference.get();
  if (!snapshot.exists) {
    throw new Error("The saved chat message could not be read back from Firestore.");
  }
  return serialiseDocument(snapshot, "chatId");
}

async function markAiChatFailed(chatReference, userId) {
  await chatReference.update(createAiChatFailurePayload());
  const aiChat = await readAiChat(chatReference);
  emitUserEvent(userId, { entity: "aiChat", action: "failed", data: aiChat });
}

async function listAiChats(request, response, next) {
  try {
    const { userId } = request.params;
    if (!isValidDocumentId(userId)) return response.status(400).json({ error: "Invalid user id." });
    if (!(await documentExists(getUserReference(userId)))) return response.status(404).json({ error: "User not found." });

    const snapshot = await getAiChatsCollection(userId).get();
    const aiChats = serialiseDocuments(snapshot, "chatId").sort(byNewestCreatedAt);
    return response.json({ aiChats });
  } catch (error) {
    next(error);
  }
}

async function respondToAiChat(request, response, next) {
  try {
    const { userId } = request.params;
    if (!isValidDocumentId(userId)) return response.status(400).json({ error: "Invalid user id." });
    if (!(await documentExists(getUserReference(userId)))) return response.status(404).json({ error: "User not found." });
    if (!isPlainObject(request.body)) return response.status(400).json({ error: "Provide a valid chat message." });

    const message = validateString(request.body.message, { min: 1, max: 3000 });
    const conversationId = request.body.conversationId === undefined
      ? undefined
      : String(request.body.conversationId).trim();
    if (!message || (conversationId !== undefined && !isValidDocumentId(conversationId))) {
      return response.status(400).json({ error: "Provide a valid chat message and conversation id." });
    }

    const payload = createAiChatRequestPayload({
      userMessage: message,
      ...(conversationId ? { conversationId } : {}),
    });
    if (!payload) return response.status(500).json({ error: "Unable to save the chat message." });

    const chatReference = getAiChatReference(userId, payload.chatId);
    await chatReference.create({ ...payload.chat, userId });
    
    
    
    const savedChat = await readAiChat(chatReference);
    emitUserEvent(userId, { entity: "aiChat", action: "created", data: savedChat });

    let aiResponse;
    try {
      aiResponse = await getChatAiReply(message);
    } catch (error) {
      await markAiChatFailed(chatReference, userId);
      throw error;
    }

    const completion = createAiChatCompletionPayload(aiResponse);
    if (!completion) {
      await markAiChatFailed(chatReference, userId);
      return response.status(502).json({ error: "ChatAI returned an empty reply." });
    }
    await chatReference.update(completion);
    const aiChat = await readAiChat(chatReference);
    emitUserEvent(userId, { entity: "aiChat", action: "completed", data: aiChat });
    return response.status(201).json({ aiChat });
  } catch (error) {
    if (error instanceof ChatAiError) {
      return response.status(error.statusCode).json({ error: error.message });
    }
    next(error);
  }
}

async function deleteAiChats(request, response, next) {
  try {
    const { userId } = request.params;
    if (!isValidDocumentId(userId)) return response.status(400).json({ error: "Invalid user id." });
    if (!(await documentExists(getUserReference(userId)))) return response.status(404).json({ error: "User not found." });

    const chats = getAiChatsCollection(userId);
    let deleted = 0;
    while (true) {
      const snapshot = await chats.limit(500).get();
      if (snapshot.empty) break;
      const batch = chats.firestore.batch();
      snapshot.docs.forEach((document) => batch.delete(document.ref));
      await batch.commit();
      deleted += snapshot.size;
    }
    emitUserEvent(userId, { entity: "aiChat", action: "deleted", data: { deleted } });
    return response.json({ deleted });
  } catch (error) {
    next(error);
  }
}

module.exports = { deleteAiChats, listAiChats, respondToAiChat };
