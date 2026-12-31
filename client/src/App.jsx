import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";
const roomId = new URLSearchParams(window.location.search).get("doc") || "demo";

function App() {
  const [text, setText] = useState("");
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => {
    const socket = io(SERVER_URL);
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("join", roomId);
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("document", setText);

    return () => socket.disconnect();
  }, []);

  function handleChange(event) {
    setText(event.target.value);
    socketRef.current.emit("change", event.target.value);
  }

  return (
    <main style={{ padding: 24 }}>
      <h2>Document: {roomId}</h2>
      <p>{connected ? "Connected" : "Connecting..."}</p>
      <textarea
        value={text}
        onChange={handleChange}
        disabled={!connected}
        rows={20}
        style={{ width: "100%", fontFamily: "monospace" }}
      />
    </main>
  );
}

export default App;
