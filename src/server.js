const http = require("node:http");
const { Server } = require("socket.io");
const app = require("./app");
const { corsOrigin, port, projectId, requireAuth } = require("./config/env");
const { verifyAccessToken } = require("./middleware/auth");
const { isValidDocumentId } = require("./utils/validation");
const { initialiseRealtime, userRoom } = require("./realtime");

function startServer() {
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: corsOrigin === "*" ? true : corsOrigin.split(",").map((item) => item.trim()),
      methods: ["GET", "POST", "PATCH", "DELETE"],
    },
  });

  io.use(async (socket, next) => {
    try {
      const requestedUserId = socket.handshake.auth?.userId || socket.handshake.query.userId;
      if (!isValidDocumentId(requestedUserId)) {
        return next(new Error("A valid userId is required for realtime updates."));
      }

      if (requireAuth) {
        const token = socket.handshake.auth?.token;
        if (typeof token !== "string" || !token) {
          return next(new Error("An authentication token is required for realtime updates."));
        }
        const decodedToken = await verifyAccessToken(token);
        if (decodedToken.uid !== requestedUserId) {
          return next(new Error("You may subscribe only to your own data."));
        }
      }

      socket.data.userId = requestedUserId;
      return next();
    } catch {
      return next(new Error("Realtime authentication failed."));
    }
  });

  io.on("connection", (socket) => {
    const { userId } = socket.data;
    socket.join(userRoom(userId));
    socket.emit("realtime:ready", { userId });
  });

  initialiseRealtime(io);
  return server.listen(port, () => {
    console.log(`API listening on http://localhost:${port} (Firebase project: ${projectId})`);
  });
}

module.exports = { startServer };
