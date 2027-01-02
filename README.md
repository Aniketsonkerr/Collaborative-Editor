# Collaborative Code Editor

A real-time code editor where several people can work on the same document. Concurrent edits are merged using operational transformation (OT).

## Features

- Rooms: share a document by its link
- Monaco editor with syntax highlighting (JavaScript, Python, C++, Java)
- Live cursors and a list of who is online
- Conflict handling with a hand-written OT implementation
- Documents saved in MongoDB

## Tech stack

React, Vite, Monaco Editor, Node.js, Express, Socket.io, MongoDB

## Run locally

Needs Node.js 22.12 or newer. MongoDB is optional; without it, documents are kept in memory.

**Server**

```bash
cd server
npm ci
node index.js
```

To use MongoDB, create `server/.env` containing `MONGODB_URI=<your connection string>`, then run `node --env-file=.env index.js`.

**Client** (in a second terminal)

```bash
cd client
npm ci
npm run dev
```

Open `http://localhost:5173/?doc=demo&name=Aniket` in two windows, with a different `name` in each.

## Environment variables

| Variable | Used by | Default |
|---|---|---|
| `PORT` | server | `3001` |
| `CLIENT_URL` | server | `http://localhost:5173` |
| `MONGODB_URI` | server | none (memory only) |
| `VITE_SERVER_URL` | client | `http://localhost:3001` |

## How the OT works

Each change is sent as one-character insert and delete operations, not as the whole document.

1. The server keeps the text and a history of applied updates.
2. A client sends its operations with the number of updates it had seen.
3. The server transforms them against the updates the client missed, applies them and broadcasts the result.
4. Each client keeps only one batch in flight, and transforms incoming operations against its unconfirmed ones.

For example, in `hello`, one user inserts `X` at position 0 while another deletes the `o` at position 4. The delete is shifted to position 5, so both end with `Xhell`.

## Tests

```bash
cd server
node --test ot.test.js sync.test.js
```

The tests cover 10,000 random pairs of operations and 500 randomised sessions with three clients.

## Limitations

- No login: anyone who knows a document name can edit it
- Edits not yet confirmed by the server are lost if the connection drops
- Update history is held in memory and grows until the server restarts
- The language menu changes highlighting only for the user who selects it
