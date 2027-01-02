import { useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import { io } from "socket.io-client";
import "./cursors.css";
import { OTClient } from "./otClient.js";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";
const params = new URLSearchParams(window.location.search);
const roomId = params.get("doc") || "demo";
const userName = params.get("name") || `Guest-${Math.floor(1000 + Math.random() * 9000)}`;

function App() {
  const [connected, setConnected] = useState(false);
  const [users, setUsers] = useState([]);
  const [language, setLanguage] = useState("javascript");
  const socketRef = useRef(null);
  const isRemote = useRef(false);

  useEffect(() => () => socketRef.current?.disconnect(), []);

  function handleMount(editor) {
    const model = editor.getModel();
    model.setEOL(0); // use \n on every operating system
    const socket = io(SERVER_URL);
    socketRef.current = socket;
    const cursors = new Map(); // user id -> that user's cursor on screen

    // Sent after any text change from the same keystroke.
    const sendCursor = () =>
      setTimeout(() => socket.emit("cursor", editor.getPosition()), 0);
    editor.onDidChangeCursorPosition(sendCursor);

    const applyRemote = (op) => {
      const from = model.getPositionAt(op.pos);
      const to = model.getPositionAt(op.pos + (op.type === "delete" ? 1 : 0));
      isRemote.current = true;
      model.applyEdits([{
        range: {
          startLineNumber: from.lineNumber, startColumn: from.column,
          endLineNumber: to.lineNumber, endColumn: to.column,
        },
        text: op.char || "",
        forceMoveMarkers: false,
      }]);
      isRemote.current = false;
    };
    const ot = new OTClient((rev, ops) => socket.emit("op", { rev, ops }), applyRemote);

    // Turn what the user typed into one-character operations.
    model.onDidChangeContent((event) => {
      if (isRemote.current) return;
      const ops = [];
      const changes = [...event.changes].sort((x, y) => y.rangeOffset - x.rangeOffset);
      for (const { rangeOffset, rangeLength, text } of changes) {
        for (let i = 0; i < rangeLength; i++) ops.push({ type: "delete", pos: rangeOffset });
        for (let i = 0; i < text.length; i++) {
          ops.push({ type: "insert", pos: rangeOffset + i, char: text[i] });
        }
      }
      ot.local(ops);
    });

    socket.on("connect", () => {
      socket.emit("join", roomId, userName);
    });
    socket.on("disconnect", () => {
      setConnected(false);
      setUsers([]);
    });
    socket.on("users", (list) => {
      setUsers(list);
      for (const [id, cursor] of cursors) {
        if (!list.some((u) => u.id === id)) {
          cursor.clear();
          cursors.delete(id);
        }
      }
      sendCursor(); // so newcomers can see where we are
    });
    socket.on("cursor", ({ id, name, position }) => {
      if (!cursors.has(id)) cursors.set(id, editor.createDecorationsCollection());
      const { lineNumber, column } = position;
      cursors.get(id).set([{
        range: {
          startLineNumber: lineNumber, startColumn: column,
          endLineNumber: lineNumber, endColumn: column,
        },
        options: {
          beforeContentClassName: "remote-cursor",
          hoverMessage: { value: name.replace(/[^\w -]/g, "") },
          stickiness: 1,
        },
      }]);
    });
    socket.on("init", ({ text, rev }) => {
      isRemote.current = true;
      model.setValue(text);
      model.setEOL(0);
      isRemote.current = false;
      ot.reset(rev);
      setConnected(true);
    });
    socket.on("op", (ops) => ot.remote(ops));
    socket.on("ack", () => ot.ack());
  }

  return (
    <main style={{ padding: 24, textAlign: "left" }}>
      <h2>Document: {roomId}</h2>
      <p>{connected ? "Connected" : "Connecting..."}</p>
      <p>Online ({users.length}): {users.map((u) => u.name).join(", ")}</p>
      <select value={language} onChange={(e) => setLanguage(e.target.value)}>
        <option value="javascript">JavaScript</option>
        <option value="python">Python</option>
        <option value="cpp">C++</option>
        <option value="java">Java</option>
        <option value="plaintext">Plain text</option>
      </select>
      <Editor
        height="70vh"
        theme="vs-dark"
        language={language}
        onMount={handleMount}
        options={{ readOnly: !connected, minimap: { enabled: false } }}
      />
    </main>
  );
}

export default App;
