import mongoose from "mongoose";

const MIGRATION_ID = "date-format-dd-mm-yyyy-v1";
const FORMAT_VERSION = 1;

const LEGACY_DATE_FIELDS = {
  booktransactions: ["fromDate", "toDate", "returnDate"],
  reserverequests: ["reserveDate", "fromDate"],
  users: ["dob"],
};

/*
 * Converts an old MM/DD/YYYY date string into the new DD/MM/YYYY format.
 * Returns null when the value is not a valid MM/DD/YYYY date.
 */
export const convertLegacyDate = (value) => {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, monthPart, dayPart, yearPart] = match;
  const month = Number(monthPart);
  const day = Number(dayPart);
  const year = Number(yearPart);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${yearPart}`;
};

/* Stamp already-converted docs so a lost marker can never swap them again */
const stampExistingDocuments = async (db) => {
  let stamped = 0;
  for (const collectionName of Object.keys(LEGACY_DATE_FIELDS)) {
    const collection = db.collection(collectionName);
    const result = await collection.updateMany(
      { dateFormatVersion: { $exists: false } },
      { $set: { dateFormatVersion: FORMAT_VERSION } }
    );
    stamped += result.modifiedCount || 0;
  }
  return stamped;
};

/*
 * One-time migration from the old MM/DD/YYYY storage format to DD/MM/YYYY.
 * A marker document in the `migrations` collection ensures it only runs once,
 * and every converted document is stamped with `dateFormatVersion` so a crash
 * before the marker is written (or a missing marker) cannot double-convert
 * dates that were already migrated.
 */
export const migrateLegacyDates = async () => {
  const db = mongoose.connection.db;
  const migrations = db.collection("migrations");
  const alreadyDone = await migrations.findOne({ _id: MIGRATION_ID });

  if (alreadyDone) {
    /* Backfill document stamps for databases migrated before stamping existed */
    const stamped = await stampExistingDocuments(db);
    return { alreadyMigrated: true, updated: 0, stamped };
  }

  let updated = 0;
  for (const [collectionName, fields] of Object.entries(LEGACY_DATE_FIELDS)) {
    const collection = db.collection(collectionName);
    const documents = await collection.find({}).toArray();
    const operations = [];

    for (const document of documents) {
      if (Number(document.dateFormatVersion) >= FORMAT_VERSION) continue;

      const set = { dateFormatVersion: FORMAT_VERSION };
      const unset = {};

      for (const field of fields) {
        if (document[field] == null) continue;
        const converted = convertLegacyDate(document[field]);
        if (converted && converted !== document[field]) {
          set[field] = converted;
        }
      }

      /* Older reservation requests stored the date in `fromDate` */
      if (collectionName === "reserverequests") {
        delete set.reserveDate;
        delete set.fromDate;
        if (document.reserveDate != null) {
          const converted = convertLegacyDate(document.reserveDate);
          if (converted && converted !== document.reserveDate) {
            set.reserveDate = converted;
          }
        } else if (document.fromDate != null) {
          set.reserveDate =
            convertLegacyDate(document.fromDate) || document.fromDate;
        }
        if (document.fromDate !== undefined) {
          unset.fromDate = "";
        }
      }

      const update = { $set: set };
      if (Object.keys(unset).length > 0) update.$unset = unset;

      operations.push({
        updateOne: {
          filter: { _id: document._id, dateFormatVersion: { $exists: false } },
          update,
        },
      });
    }

    if (operations.length > 0) {
      const result = await collection.bulkWrite(operations);
      updated += result.modifiedCount || 0;
    }
  }

  await migrations.insertOne({
    _id: MIGRATION_ID,
    appliedAt: new Date(),
    updated,
  });

  return { alreadyMigrated: false, updated, stamped: 0 };
};
