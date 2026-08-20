let io;

function initialiseRealtime(socketServer) {
  io = socketServer;
}

function userRoom(userId) {
  return `user:${userId}`;
}

function emitUserEvent(userId, event) {
  if (!io || !userId) return;
  io.to(userRoom(userId)).emit("data:changed", {
    ...event,
    userId,
    occurredAt: new Date().toISOString(),
  });
}

module.exports = { emitUserEvent, initialiseRealtime, userRoom };
