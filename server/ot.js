// An operation changes one character:
//   { type: "insert", pos, char }  or  { type: "delete", pos }
// null means "nothing to do".

function apply(text, op) {
  if (!op) return text;
  const skip = op.type === "delete" ? 1 : 0;
  return text.slice(0, op.pos) + (op.char || "") + text.slice(op.pos + skip);
}

// Adjust `a` so it can be applied after `b`. Both were made on the same text.
// aFirst breaks the tie when both insert at the same position.
function transform(a, b, aFirst) {
  if (!a || !b) return a;

  if (b.type === "insert") {
    const stays =
      a.pos < b.pos || (a.pos === b.pos && a.type === "insert" && aFirst);
    return stays ? a : { ...a, pos: a.pos + 1 };
  }

  // b is a delete
  if (a.pos === b.pos && a.type === "delete") return null; // already deleted
  return a.pos <= b.pos ? a : { ...a, pos: a.pos - 1 };
}

module.exports = { apply, transform };
