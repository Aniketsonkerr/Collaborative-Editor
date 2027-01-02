const test = require("node:test");
const assert = require("node:assert");
const { apply } = require("./ot");
const { createDocument, receive } = require("./document");

const rand = (n) => Math.floor(Math.random() * n);

test("3 clients typing at once end with identical text", async () => {
  const { OTClient } = await import("../client/src/otClient.js");

  for (let run = 0; run < 500; run++) {
    const doc = createDocument();
    const users = [0, 1, 2].map(() => {
      const user = { text: "", up: [], down: [] }; // messages still in transit
      user.ot = new OTClient(
        (rev, ops) => user.up.push({ rev, ops }),
        (op) => (user.text = apply(user.text, op))
      );
      return user;
    });

    const deliverUp = (from) => {
      const { rev, ops } = from.up.shift();
      const result = receive(doc, rev, ops);
      for (const u of users) u.down.push(u === from ? null : result);
    };
    const deliverDown = (u) => {
      const message = u.down.shift();
      if (message) u.ot.remote(message);
      else u.ot.ack();
    };
    const type = (u) => {
      const pos = rand(u.text.length + 1);
      const op = pos < u.text.length && Math.random() < 0.4
        ? { type: "delete", pos }
        : { type: "insert", pos, char: "abc"[rand(3)] };
      u.text = apply(u.text, op);
      u.ot.local([op]);
    };

    for (let step = 0; step < 100; step++) {
      const u = users[rand(3)];
      const action = rand(3);
      if (action === 0) type(u);
      else if (action === 1 && u.up.length) deliverUp(u);
      else if (action === 2 && u.down.length) deliverDown(u);
    }
    while (users.some((u) => u.up.length || u.down.length)) {
      for (const u of users) {
        if (u.up.length) deliverUp(u);
        if (u.down.length) deliverDown(u);
      }
    }
    for (const u of users) assert.strictEqual(u.text, doc.text, `run ${run}`);
  }
});
