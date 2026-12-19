/*
 * Copies the local `library` database (localhost:27017) to the Atlas cluster
 * configured in backend/.env as MONGO_URL.
 *
 * Includes reservation requests and the migrations marker so Atlas keeps the
 * same reservations and never re-runs the legacy date conversion.
 *
 * Usage (from backend/):
 *   node scripts/migrate-to-atlas.mjs
 *   node scripts/migrate-to-atlas.mjs --overwrite
 */
import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config();

const SOURCE_URI = "mongodb://localhost:27017/library";
const TARGET_URI = process.env.MONGO_URL;
const COLLECTIONS = [
  "bookcategories",
  "books",
  "booktransactions",
  "reserverequests",
  "users",
  "migrations",
];
const overwrite = process.argv.includes("--overwrite");

const connect = (uri) =>
  new Promise((resolve, reject) => {
    const conn = mongoose.createConnection(uri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      useCreateIndex: true,
      serverSelectionTimeoutMS: 15000,
    });
    conn.then(() => resolve(conn)).catch(reject);
  });

const main = async () => {
  if (!TARGET_URI || /localhost|127\.0\.0\.1/.test(TARGET_URI)) {
    console.error("MONGO_URL in backend/.env is not an Atlas connection string yet.");
    console.error("Update it first, then run this script again.");
    process.exit(1);
  }

  const source = await connect(SOURCE_URI);
  console.log("Connected to local source:", source.db.databaseName);

  const target = await connect(TARGET_URI);
  console.log("Connected to Atlas target:", target.db.databaseName);
  if (target.db.databaseName === "test") {
    console.warn("WARNING: your Atlas URL has no database name (defaults to 'test').");
    console.warn("Add /library before the ? in MONGO_URL for the expected database.");
  }

  for (const name of COLLECTIONS) {
    const docs = await source.db.collection(name).find({}).toArray();
    const col = target.db.collection(name);
    const existing = await col.countDocuments();

    if (existing > 0 && !overwrite) {
      console.log(`skip  ${name}: target already has ${existing} docs (use --overwrite to replace)`);
      continue;
    }
    if (existing > 0) {
      await col.deleteMany({});
    }
    if (docs.length > 0) {
      await col.insertMany(docs);
    }
    console.log(`copied ${name}: ${docs.length} docs`);
  }

  await source.close();
  await target.close();
  console.log("\nMigration complete.");
  process.exit(0);
};

main().catch((err) => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});
