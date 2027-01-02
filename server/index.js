const http = require("http");
const express = require("express");
const { Server } = require("socket.io");
const { createDocument, receive } = require("./document");
const storage = require("./storage");

const PORT = process.env.PORT || 3001;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: CLIENT_URL } });
const documents = new Map(); // room id -> { text, history }

const validOp = (op) =>
  op && Number.isInteger(op.pos) && op.pos >= 0 &&
  (op.type === "delete" ||
    (op.type === "insert" && typeof op.char === "string" && op.char.length === 1));

app.get("/health", (req, res) => res.json({ ok: true }));

// Send everyone in a room the list of people in it.
function sendUsers(roomId) {
  const ids = io.sockets.adapter.rooms.get(roomId) || new Set();
  const users = [...ids].map((id) => ({ id, name: io.sockets.sockets.get(id).data.name }));
  io.to(roomId).emit("users", users);
}

io.on("connection", (socket) => {
  socket.on("join", async (roomId, name) => {
    if (typeof roomId !== "string") return;
    if (!documents.has(roomId)) {
      let text;
      try {
        text = await storage.load(roomId);
      } catch (error) {
        console.error("Load failed:", error.message);
        return socket.disconnect();
      }
      // Another user may have loaded it while we were waiting.
      if (!documents.has(roomId)) documents.set(roomId, { ...createDocument(), text });
    }
    if (!socket.connected) return;

    socket.join(roomId);
    socket.data.roomId = roomId;
    socket.data.name = String(name || "Guest").slice(0, 30);
    const doc = documents.get(roomId);
    socket.emit("init", { text: doc.text, rev: doc.history.length });
    sendUsers(roomId);
  });

  socket.on("op", (message) => {
    const { roomId } = socket.data;
    const doc = documents.get(roomId);
    const { rev, ops } = message || {};
    if (!doc || !Number.isInteger(rev) || rev < 0 || rev > doc.history.length) return;
    if (!Array.isArray(ops) || !ops.every(validOp)) return;
    const result = receive(doc, rev, ops);
    storage.save(roomId, doc);
    socket.emit("ack");
    socket.to(roomId).emit("op", result);
  });

  socket.on("cursor", (position) => {
    const { roomId, name } = socket.data;
    if (!roomId) return;
    socket.to(roomId).emit("cursor", { id: socket.id, name, position });
  });

  socket.on("disconnect", () => {
    if (socket.data.roomId) sendUsers(socket.data.roomId);
  });
});

storage
  .connect(process.env.MONGODB_URI)
  .then(() =>
    server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`))
  )
  .catch((error) => {
    console.error("Could not connect to MongoDB:", error.message);
    process.exit(1);
  });
