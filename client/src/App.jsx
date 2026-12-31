import { useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import { io } from "socket.io-client";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";
const params = new URLSearchParams(window.location.search);
const roomId = params.get("doc") || "demo";
const userName =
  params.get("name") || `Guest-${Math.floor(1000 + Math.random() * 9000)}`;

// Replace only the part that changed, so the local cursor doesn't jump.
function applyRemoteText(model, next) {
  const current = model.getValue();
  let start = 0;
  while (start < current.length && current[start] === next[start]) start++;
  let end = 0;
  while (
    end < current.length - start &&
    end < next.length - start &&
    current[current.length - 1 - end] === next[next.length - 1 - end]
  )
    end++;

  const from = model.getPositionAt(start);
  const to = model.getPositionAt(current.length - end);
  model.applyEdits([
    {
      range: {
        startLineNumber: from.lineNumber,
        startColumn: from.column,
        endLineNumber: to.lineNumber,
        endColumn: to.column,
      },
      text: next.slice(start, next.length - end),
    },
  ]);
}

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

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("join", roomId, userName);
    });
    socket.on("disconnect", () => {
      setConnected(false);
      setUsers([]);
    });
    socket.on("users", setUsers);
    socket.on("document", (text) => {
      isRemote.current = true;
      applyRemoteText(model, text);
      isRemote.current = false;
    });
  }

  function handleChange(value) {
    if (!isRemote.current) socketRef.current?.emit("change", value);
  }

  return (
    <main style={{ padding: 24, textAlign: "left" }}>
      <h2>Document: {roomId}</h2>
      <p>{connected ? "Connected" : "Connecting..."}</p>
      <p>
        Online ({users.length}): {users.map((u) => u.name).join(", ")}
      </p>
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
        onChange={handleChange}
        options={{ readOnly: !connected, minimap: { enabled: false } }}
      />
    </main>
  );
}

export default App;
