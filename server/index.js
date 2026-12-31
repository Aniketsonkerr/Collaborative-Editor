const http = require("http");
const express = require("express");
const { Server } = require("socket.io");

const PORT = process.env.PORT || 3001;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: CLIENT_URL } });
const documents = new Map(); // room id -> text (lost on restart)

app.get("/health", (req, res) => res.json({ ok: true }));

// Send everyone in a room the list of people in it.
function sendUsers(roomId) {
  const ids = io.sockets.adapter.rooms.get(roomId) || new Set();
  const users = [...ids].map((id) => ({
    id,
    name: io.sockets.sockets.get(id).data.name,
  }));
  io.to(roomId).emit("users", users);
}

io.on("connection", (socket) => {
  socket.on("join", (roomId, name) => {
    socket.join(roomId);
    socket.data.roomId = roomId;
    socket.data.name = String(name || "Guest").slice(0, 30);
    socket.emit("document", documents.get(roomId) || "");
    sendUsers(roomId);
  });

  socket.on("change", (text) => {
    const { roomId } = socket.data;
    if (!roomId || typeof text !== "string") return;
    documents.set(roomId, text);
    socket.to(roomId).emit("document", text);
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

server.listen(PORT, () =>
  console.log(`Server running on http://localhost:${PORT}`),
);
