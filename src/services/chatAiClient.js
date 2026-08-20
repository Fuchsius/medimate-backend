const { chatAiTimeoutMs, chatAiUrl } = require("../config/env");

class ChatAiError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = "ChatAiError";
    this.statusCode = statusCode;
  }
}

function endpoint(path) {
  return `${chatAiUrl}${path}`;
}

async function requestChatAi(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), chatAiTimeoutMs);

  try {
    const response = await fetch(endpoint(path), {
      ...options,
      signal: controller.signal,
    });
    const contentType = response.headers.get("content-type") || "";
    const body = contentType.includes("application/json")
      ? await response.json()
      : null;

    if (!response.ok) {
      const message = body?.detail || body?.error || "ChatAI rejected the request.";
      throw new ChatAiError(String(message), response.status === 503 ? 503 : 502);
    }
    if (body === null || typeof body !== "object") {
      throw new ChatAiError("ChatAI returned an invalid response.", 502);
    }
    return body;
  } catch (error) {
    if (error instanceof ChatAiError) throw error;
    if (error?.name === "AbortError") {
      throw new ChatAiError("ChatAI took too long to respond.", 504);
    }
    throw new ChatAiError("ChatAI is unavailable. Start the ChatAI service and try again.", 503);
  } finally {
    clearTimeout(timeout);
  }
}

async function getChatAiReply(message) {
  const body = await requestChatAi("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
  const reply = typeof body.reply === "string" ? body.reply.trim() : "";
  if (!reply) throw new ChatAiError("ChatAI returned an empty reply.", 502);
  return reply;
}

async function getChatAiHealth() {
  try {
    const body = await requestChatAi("/health");
    return {
      reachable: true,
      ready: body.models_ready === true,
      status: typeof body.status === "string" ? body.status : "unknown",
    };
  } catch (error) {
    return {
      reachable: false,
      ready: false,
      status: error instanceof ChatAiError ? error.message : "unavailable",
    };
  }
}

module.exports = { ChatAiError, getChatAiHealth, getChatAiReply };
