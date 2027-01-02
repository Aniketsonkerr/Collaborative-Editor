const { apply, transformBoth } = require("./ot");

const createDocument = () => ({ text: "", history: [] });

// `rev` is how many updates the sender had seen when it made `ops`.
function receive(doc, rev, ops) {
  const missed = doc.history.slice(rev).flat();
  const [adjusted] = transformBoth(ops, missed);
  const result = adjusted.filter(Boolean);
  doc.text = result.reduce(apply, doc.text);
  doc.history.push(result);
  return result;
}

module.exports = { createDocument, receive };
