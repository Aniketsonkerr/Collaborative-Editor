const { MongoClient } = require("mongodb");

let collection; // stays undefined when no database is configured
const timers = new Map();

async function connect(uri) {
  if (!uri) return console.log("No MONGODB_URI: documents are kept in memory only");
  const client = new MongoClient(uri);
  await client.connect();
  collection = client.db("editor").collection("documents");
  console.log("Connected to MongoDB");
}

async function load(id) {
  const saved = await collection?.findOne({ _id: id });
  return saved?.text ?? "";
}

// Save one second after the first unsaved change, not on every keystroke.
function save(id, doc) {
  if (!collection || timers.has(id)) return;
  timers.set(id, setTimeout(async () => {
    timers.delete(id);
    try {
      await collection.updateOne({ _id: id }, { $set: { text: doc.text } }, { upsert: true });
    } catch (error) {
      console.error("Save failed:", error.message);
    }
  }, 1000));
}

module.exports = { connect, load, save };
