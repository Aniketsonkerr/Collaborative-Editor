// Same logic as server/ot.js. Keep the two in step.
// Adjust `a` so it can be applied after `b`. Both were made on the same text.
// aFirst breaks the tie when both insert at the same position.
function transform(a, b, aFirst) {
  if (!a || !b) return a;

  if (b.type === "insert") {
    const stays =
      a.pos < b.pos ||
      (a.pos === b.pos && a.type === "insert" && aFirst);
    return stays ? a : { ...a, pos: a.pos + 1 };
  }

  // b is a delete
  if (a.pos === b.pos && a.type === "delete") return null; // already deleted
  return a.pos <= b.pos ? a : { ...a, pos: a.pos - 1 };
}

// Transform two lists of operations made on the same text, so each can be
// applied after the other. `theirs` wins ties: the server got it first.
function transformBoth(mine, theirs) {
  const a = [...mine];
  const b = theirs.map((op) => {
    for (let i = 0; i < a.length; i++) {
      const next = transform(a[i], op, false);
      op = transform(op, a[i], true);
      a[i] = next;
    }
    return op;
  });
  return [a, b];
}

export { transform, transformBoth };
