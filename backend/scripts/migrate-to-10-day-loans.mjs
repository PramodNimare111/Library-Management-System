/*
 * One-time migration for data created before the 10 day loan / single
 * reservation date rules:
 *   - reservation requests: copy `fromDate` -> `reserveDate`, link the
 *     matching Reserved transaction, drop the old `fromDate`/`toDate`
 *   - active Issued/Reserved transactions: recompute `toDate` as
 *     `fromDate` + 10 days
 *
 * Usage (from backend/):
 *   node scripts/migrate-to-10-day-loans.mjs
 */
import dotenv from "dotenv";
import mongoose from "mongoose";
import { dueDateFor, isValidDateString } from "../utils/dateHelpers.js";

dotenv.config();

const MONGO_URL = process.env.MONGO_URL || "mongodb://localhost:27017/library";

const main = async () => {
  await mongoose.connect(MONGO_URL, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });
  const db = mongoose.connection.db;
  console.log("Connected to", db.databaseName);

  const requestsCol = db.collection("reserverequests");
  const transactionsCol = db.collection("booktransactions");

  let fixedRequests = 0;
  let linkedTransactions = 0;

  const requests = await requestsCol.find({}).toArray();
  for (const request of requests) {
    const reserveDate = request.reserveDate || request.fromDate;
    const set = {};
    const unset = {};

    if (!request.reserveDate && reserveDate) {
      set.reserveDate = reserveDate;
    }
    if (request.fromDate !== undefined) unset.fromDate = "";
    if (request.toDate !== undefined) unset.toDate = "";

    if (request.status === "Approved" && !request.transactionId) {
      const transaction = await transactionsCol.findOne({
        bookId: request.bookId.toString(),
        borrowerId: request.userId.toString(),
        transactionType: "Reserved",
        transactionStatus: "Active",
      });
      if (transaction) {
        set.transactionId = transaction._id;
        linkedTransactions++;
      }
    }

    if (Object.keys(set).length || Object.keys(unset).length) {
      const update = {};
      if (Object.keys(set).length) update.$set = set;
      if (Object.keys(unset).length) update.$unset = unset;
      await requestsCol.updateOne({ _id: request._id }, update);
      fixedRequests++;
      console.log(
        `request ${request.bookName} (${request.borrowerName}) -> reserveDate ${set.reserveDate || request.reserveDate}`
      );
    }
  }

  let fixedTransactions = 0;
  const activeTransactions = await transactionsCol
    .find({ transactionStatus: "Active" })
    .toArray();
  for (const transaction of activeTransactions) {
    if (!transaction.fromDate || !isValidDateString(transaction.fromDate)) {
      continue;
    }
    const newToDate = dueDateFor(transaction.fromDate);
    if (transaction.toDate !== newToDate) {
      await transactionsCol.updateOne(
        { _id: transaction._id },
        { $set: { toDate: newToDate } }
      );
      console.log(
        `transaction ${transaction.bookName} (${transaction.borrowerName}): ${transaction.toDate} -> ${newToDate}`
      );
      fixedTransactions++;
    }
  }

  console.log(
    `\nDone. requests updated: ${fixedRequests}, linked to transactions: ${linkedTransactions}, active transaction due dates updated: ${fixedTransactions}`
  );
  await mongoose.disconnect();
  process.exit(0);
};

main().catch((err) => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});
