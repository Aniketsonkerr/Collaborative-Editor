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

io.on("connection", (socket) => {
  socket.on("join", (roomId) => {
    socket.join(roomId);
    socket.data.roomId = roomId;
    socket.emit("document", documents.get(roomId) || "");
  });

  socket.on("change", (text) => {
    const { roomId } = socket.data;
    if (!roomId || typeof text !== "string") return;
    documents.set(roomId, text);
    socket.to(roomId).emit("document", text);
  });
});

server.listen(PORT, () =>
  console.log(`Server running on http://localhost:${PORT}`),
);
