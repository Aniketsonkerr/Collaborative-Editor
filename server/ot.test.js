const test = require("node:test");
const assert = require("node:assert");
const { apply, transform } = require("./ot");

const rand = (n) => Math.floor(Math.random() * n);

function randomOp(text, char) {
  if (text.length && Math.random() < 0.5)
    return { type: "delete", pos: rand(text.length) };
  return { type: "insert", pos: rand(text.length + 1), char };
}

test("insert and delete at different places", () => {
  const mine = { type: "insert", pos: 0, char: "X" };
  const theirs = { type: "delete", pos: 4 };
  assert.strictEqual(transform(theirs, mine, false).pos, 5);
});

test("both users end with the same text (10000 random cases)", () => {
  for (let i = 0; i < 10000; i++) {
    const text = "hello".slice(0, rand(6));
    const a = randomOp(text, "A");
    const b = randomOp(text, "B");
    const viaA = apply(apply(text, a), transform(b, a, false));
    const viaB = apply(apply(text, b), transform(a, b, true));
    assert.strictEqual(viaA, viaB, JSON.stringify({ text, a, b }));
  }
});
