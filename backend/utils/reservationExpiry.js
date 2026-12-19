import Book from "../models/Book.js";
import User from "../models/User.js";
import BookTransaction from "../models/BookTransaction.js";
import ReserveRequest from "../models/ReserveRequest.js";
import { isPastDate, isValidDateString } from "./dateHelpers.js";
import { syncBookStatus } from "./bookStatus.js";

/*
 * Releases copies held by approved reservations that were not collected
 * (issued) on the reservation date, expires pending requests whose date has
 * passed, and releases direct admin-created Reserved transactions that are
 * past their reservation date.
 *
 * Safe to call repeatedly: every state change is conditional so a copy can
 * only be restored once.
 */
export const expireDueReservations = async (now = new Date()) => {
  let expiredCount = 0;

  const requests = await ReserveRequest.find({
    status: { $in: ["Pending", "Approved"] },
  });

  for (const request of requests) {
    const reserveDate = request.reserveDate;
    if (!reserveDate || !isValidDateString(reserveDate)) continue;
    /* The member can still collect the book during the reservation date */
    if (!isPastDate(reserveDate, now)) continue;

    if (request.status === "Pending") {
      const updated = await ReserveRequest.findOneAndUpdate(
        { _id: request._id, status: "Pending" },
        {
          $set: {
            status: "Expired",
            adminMessage:
              request.adminMessage ||
              "Reservation date passed before the request was approved",
          },
        },
        { new: true }
      );
      if (updated) expiredCount++;
      continue;
    }

    let transaction = null;
    if (request.transactionId) {
      transaction = await BookTransaction.findById(request.transactionId);
    }
    if (!transaction) {
      transaction = await BookTransaction.findOne({
        bookId: request.bookId.toString(),
        borrowerId: request.userId.toString(),
        transactionType: "Reserved",
        transactionStatus: "Active",
        fromDate: reserveDate,
      });
    }

    /* Book was collected -> the reservation was fulfilled */
    if (transaction && transaction.transactionType === "Issued") {
      await ReserveRequest.updateOne(
        { _id: request._id, status: "Approved" },
        { $set: { status: "Fulfilled" } }
      );
      continue;
    }

    if (transaction && transaction.transactionStatus === "Active") {
      const expiredTransaction = await BookTransaction.findOneAndUpdate(
        {
          _id: transaction._id,
          transactionType: "Reserved",
          transactionStatus: "Active",
        },
        { $set: { transactionStatus: "Expired" } },
        { new: true }
      );

      if (expiredTransaction) {
        await Book.findByIdAndUpdate(request.bookId, {
          $inc: { bookCountAvailable: 1 },
        });
        await syncBookStatus(request.bookId);
        await User.findByIdAndUpdate(request.userId, {
          $pull: { activeTransactions: expiredTransaction._id },
          $push: { prevTransactions: expiredTransaction._id },
        });
        expiredCount++;
      }
    }

    const updatedRequest = await ReserveRequest.findOneAndUpdate(
      { _id: request._id, status: "Approved" },
      {
        $set: {
          status: "Expired",
          adminMessage:
            request.adminMessage || "Not collected on the reservation date",
        },
      },
      { new: true }
    );
    if (updatedRequest) expiredCount++;
  }

  /* Direct Reserved transactions (created from Add Transaction) without a
     linked ReserveRequest must expire too. */
  const directReserved = await BookTransaction.find({
    transactionType: "Reserved",
    transactionStatus: "Active",
  }).select("_id bookId borrowerId fromDate");

  for (const transaction of directReserved) {
    if (!transaction.fromDate || !isValidDateString(transaction.fromDate)) {
      continue;
    }
    if (!isPastDate(transaction.fromDate, now)) continue;

    const expiredTransaction = await BookTransaction.findOneAndUpdate(
      {
        _id: transaction._id,
        transactionType: "Reserved",
        transactionStatus: "Active",
      },
      { $set: { transactionStatus: "Expired" } },
      { new: true }
    );
    if (!expiredTransaction) continue;

    await Book.findByIdAndUpdate(transaction.bookId, {
      $inc: { bookCountAvailable: 1 },
    });
    await syncBookStatus(transaction.bookId);
    await User.findByIdAndUpdate(transaction.borrowerId, {
      $pull: { activeTransactions: expiredTransaction._id },
      $push: { prevTransactions: expiredTransaction._id },
    });
    await ReserveRequest.updateMany(
      {
        transactionId: expiredTransaction._id,
        status: { $in: ["Pending", "Approved"] },
      },
      {
        $set: {
          status: "Expired",
          adminMessage: "Not collected on the reservation date",
        },
      }
    );
    expiredCount++;
  }

  return expiredCount;
};

let lastRunAt = 0;
let inFlight = null;

/* Throttle the request middleware in production; tests run it immediately */
export const expireDueReservationsThrottled = async (
  now = new Date(),
  intervalMs = process.env.NODE_ENV === "test" ? 0 : 5000
) => {
  if (inFlight) return inFlight;
  const timestamp = Date.now();
  if (intervalMs > 0 && timestamp - lastRunAt < intervalMs) return 0;
  lastRunAt = timestamp;
  inFlight = expireDueReservations(now)
    .catch((err) => {
      lastRunAt = 0;
      throw err;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
};
