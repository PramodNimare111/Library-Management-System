/*
 * Fills in the missing `image` field of books in the configured database
 * using cover art found on Open Library (https://openlibrary.org).
 *
 * Usage (from backend/):
 *   node scripts/fill-book-covers.mjs
 *   node scripts/fill-book-covers.mjs --overwrite
 */
import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config();

const MONGO_URL = process.env.MONGO_URL || "mongodb://localhost:27017/library";
const overwrite = process.argv.includes("--overwrite");

const searchCover = async (title, author) => {
  const queries = [];
  if (author) {
    queries.push(
      `https://openlibrary.org/search.json?title=${encodeURIComponent(title)}&author=${encodeURIComponent(author)}&limit=5&fields=key,title,author_name,cover_i`
    );
  }
  queries.push(
    `https://openlibrary.org/search.json?title=${encodeURIComponent(title)}&limit=5&fields=key,title,author_name,cover_i`
  );

  for (const url of queries) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "LibraryApp/1.0" } });
      if (!res.ok) continue;
      const data = await res.json();
      const docs = data.docs || [];
      const withCover = docs.filter((doc) => doc.cover_i);
      if (withCover.length === 0) continue;

      const wanted = title.trim().toLowerCase();
      const exact = withCover.find((doc) =>
        (doc.title || "").trim().toLowerCase() === wanted
      );
      const pick = exact || withCover[0];
      return `https://covers.openlibrary.org/b/id/${pick.cover_i}-L.jpg`;
    } catch (err) {
      console.log("  search failed:", err.message);
    }
  }
  return "";
};

const main = async () => {
  await mongoose.connect(MONGO_URL, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });
  const books = mongoose.connection.db.collection("books");
  const all = await books.find({}).toArray();
  console.log(`Found ${all.length} books in ${mongoose.connection.db.databaseName}`);

  let updated = 0;
  let skipped = 0;
  let missing = 0;

  for (const book of all) {
    if (book.image && !overwrite) {
      console.log(`skip  ${book.bookName} (already has image)`);
      skipped++;
      continue;
    }

    const cover = await searchCover(book.bookName, book.author);
    if (!cover) {
      console.log(`none  ${book.bookName} — no cover found on Open Library`);
      missing++;
      continue;
    }

    await books.updateOne({ _id: book._id }, { $set: { image: cover } });
    console.log(`set   ${book.bookName} -> ${cover}`);
    updated++;
  }

  console.log(`\nDone. updated: ${updated}, skipped: ${skipped}, not found: ${missing}`);
  await mongoose.disconnect();
  process.exit(0);
};

main().catch((err) => {
  console.error("Failed:", err.message);
  process.exit(1);
});
