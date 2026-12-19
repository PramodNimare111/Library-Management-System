import express from "express";
import Book from "../models/Book.js";
import BookTransaction from "../models/BookTransaction.js";
import User from "../models/User.js";
import ReserveRequest from "../models/ReserveRequest.js";
import { requireAdmin } from "../utils/auth.js";
import { syncBookStatus } from "../utils/bookStatus.js";
import {
  daysOverdue,
  dueDateFor,
  isFutureDate,
  isPastDate,
  isValidDateString,
  normalizeDateString,
  todayApiDate,
} from "../utils/dateHelpers.js";
import { withLock, withUserLock } from "../utils/lock.js";
import {
  findActiveIssued,
  findActiveReserved,
  findOngoingReservationRequest,
} from "../utils/loanRules.js";
import { applyReturnOutcome } from "../utils/points.js";
import { isValidObjectId, sendError } from "../utils/validate.js";

const router = express.Router();

const VALID_TRANSACTION_TYPES = ["Issued", "Reserved"];
const VALID_TRANSACTION_STATUSES = ["Active", "Completed", "Expired", "Cancelled"];

const validateReservationDate = (dateString) => {
  if (!isValidDateString(dateString)) {
    return { error: "Invalid date (expected DD/MM/YYYY)" };
  }
  const normalized = normalizeDateString(dateString);
  if (isPastDate(normalized)) {
    return { error: "Reservation date cannot be in the past" };
  }
  return { date: normalized };
};

/* Release a held copy and keep the derived status and user lists in sync */
const restoreCopy = async (transaction, { completed = false } = {}) => {
  await Book.findByIdAndUpdate(transaction.bookId, {
    $inc: { bookCountAvailable: 1 },
  });
  await syncBookStatus(transaction.bookId);

  if (completed) {
    await User.findByIdAndUpdate(transaction.borrowerId, {
      $pull: { activeTransactions: transaction._id },
      $push: { prevTransactions: transaction._id },
    });
  }
};

router.post("/add-transaction", requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const { bookId, borrowerId, transactionType, fromDate } = body;

    if (!bookId || !borrowerId || !transactionType) {
      return sendError(res, 400, "Missing required fields");
    }
    if (!isValidObjectId(String(bookId)) || !isValidObjectId(String(borrowerId))) {
      return sendError(res, 400, "Invalid book or borrower id");
    }
    if (!VALID_TRANSACTION_TYPES.includes(transactionType)) {
      return sendError(res, 400, "Invalid transaction type");
    }
    if (transactionType === "Reserved" && !fromDate) {
      return sendError(res, 400, "Missing required fields");
    }

    let reservedDate = null;
    if (transactionType === "Reserved") {
      const parsed = validateReservationDate(fromDate);
      if (parsed.error) return sendError(res, 400, parsed.error);
      reservedDate = parsed.date;
    }

    const initialBorrower = await User.findById(borrowerId);
    if (!initialBorrower) {
      return sendError(res, 404, "Borrower not found");
    }

    const result = await withUserLock(borrowerId, async () => {
      const borrower = await User.findById(borrowerId);
      if (!borrower) {
        return { status: 404, body: "Borrower not found" };
      }
      if ((borrower.fineDue || 0) > 0) {
        return {
          status: 403,
          body: `Borrower has an unpaid fine of Rs.${borrower.fineDue}. Clear the fine before issuing or reserving books.`,
        };
      }

      /* One active Reserved book per member (plus one Issued allowed) */
      if (transactionType === "Reserved") {
        const [activeReserved, ongoingRequest] = await Promise.all([
          findActiveReserved(borrower._id),
          findOngoingReservationRequest(borrower._id),
        ]);
        if (activeReserved) {
          return {
            status: 400,
            body: `Borrower already has a reserved book "${activeReserved.bookName}". A member can reserve only one book at a time.`,
          };
        }
        if (ongoingRequest) {
          return {
            status: 400,
            body: `Borrower already has a ${ongoingRequest.status.toLowerCase()} reservation request for "${ongoingRequest.bookName}". A member can reserve only one book at a time.`,
          };
        }
      }

      const today = todayApiDate();
      let reservedToConvert = null;

      if (transactionType === "Issued") {
        const activeIssued = await findActiveIssued(borrower._id);
        if (activeIssued) {
          return {
            status: 400,
            body: `Borrower already has an issued book "${activeIssued.bookName}" (due ${activeIssued.toDate}). A member can have only one issued book at a time.`,
          };
        }

        const activeReserved = await findActiveReserved(borrower._id);
        if (activeReserved && String(activeReserved.bookId) === String(bookId)) {
          const linkedRequest =
            (await ReserveRequest.findOne({
              transactionId: activeReserved._id,
              status: "Approved",
            })) ||
            (await ReserveRequest.findOne({
              bookId: activeReserved.bookId,
              userId: borrower._id,
              status: "Approved",
            }));

          if (linkedRequest) {
            const reserveDate =
              linkedRequest.reserveDate || linkedRequest.fromDate;
            if (!reserveDate || !isValidDateString(reserveDate)) {
              return { status: 400, body: "Invalid reservation date on this reservation" };
            }
            if (isPastDate(reserveDate)) {
              return {
                status: 400,
                body: "The reservation date has passed and the request has expired",
              };
            }
            if (isFutureDate(reserveDate)) {
              return {
                status: 400,
                body: `This reservation can only be issued on ${reserveDate}`,
              };
            }
          }
          reservedToConvert = { transaction: activeReserved, linkedRequest };
        }
      }

      /* Issuing a reserved book converts the existing Reserved transaction
         instead of taking another copy. */
      if (reservedToConvert) {
        const issueDate = today;
        const toDate = dueDateFor(issueDate);
        const issuedTransaction = await BookTransaction.findOneAndUpdate(
          {
            _id: reservedToConvert.transaction._id,
            transactionType: "Reserved",
            transactionStatus: "Active",
          },
          {
            $set: {
              transactionType: "Issued",
              fromDate: issueDate,
              toDate,
            },
          },
          { new: true }
        );
        if (!issuedTransaction) {
          return {
            status: 400,
            body: "This reservation is no longer active and cannot be issued",
          };
        }

        if (reservedToConvert.linkedRequest) {
          await ReserveRequest.updateOne(
            { _id: reservedToConvert.linkedRequest._id, status: "Approved" },
            { $set: { status: "Fulfilled", transactionId: issuedTransaction._id } }
          );
        }

        return {
          status: 200,
          body: {
            ...issuedTransaction.toObject(),
            convertedFromReservation: true,
          },
        };
      }

      const issueDate = transactionType === "Reserved" ? reservedDate : today;
      const toDate = dueDateFor(issueDate);

      /* Atomically check availability and decrement the copy count */
      const book = await Book.findOneAndUpdate(
        { _id: bookId, bookCountAvailable: { $gt: 0 } },
        { $inc: { bookCountAvailable: -1 } },
        { new: true }
      );
      if (!book) {
        const existingBook = await Book.findById(bookId).select("_id");
        if (!existingBook) {
          return { status: 404, body: "Book not found" };
        }
        return { status: 400, body: "The book is not available" };
      }
      await syncBookStatus(book._id);

      let transaction;
      try {
        transaction = await new BookTransaction({
          bookId: book._id,
          borrowerId: borrower._id,
          bookName: book.bookName,
          borrowerName: borrower.userFullName,
          transactionType,
          fromDate: issueDate,
          toDate,
        }).save();

        await Promise.all([
          Book.findByIdAndUpdate(book._id, {
            $push: { transactions: transaction._id },
          }),
          User.findByIdAndUpdate(borrower._id, {
            $push: { activeTransactions: transaction._id },
          }),
        ]);
      } catch (err) {
        /* Roll back the copy count if linking the transaction fails */
        await Book.findByIdAndUpdate(book._id, {
          $inc: { bookCountAvailable: 1 },
        });
        await syncBookStatus(book._id);
        throw err;
      }

      return { status: 200, body: transaction };
    });

    return res.status(result.status).json(result.body);
  } catch (err) {
    console.log(err);
    if (err?.code === 11000) {
      return sendError(
        res,
        400,
        "Borrower already has an active book of this type"
      );
    }
    return sendError(res, 500, "Unable to add the transaction");
  }
});

router.get("/all-transactions", requireAdmin, async (req, res) => {
  try {
    const transactions = await BookTransaction.find({}).sort({ _id: -1 });
    return res.status(200).json(transactions);
  } catch (err) {
    return sendError(res, 500, "Unable to load transactions");
  }
});

router.put("/update-transaction/:id", requireAdmin, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid transaction id");
    }

    const result = await withLock(`txn:${req.params.id}`, async () => {
      const transaction = await BookTransaction.findById(req.params.id);
      if (!transaction) {
        return { status: 404, body: "Transaction not found" };
      }

      return withUserLock(transaction.borrowerId, async () => {
        /* Re-read under the borrower lock */
        const current = await BookTransaction.findById(req.params.id);
        if (!current) {
          return { status: 404, body: "Transaction not found" };
        }

        const body = req.body || {};
        const allowedFields = [
          "transactionType",
          "returnDate",
          "transactionStatus",
        ];
        const updates = {};
        allowedFields.forEach((field) => {
          if (body[field] !== undefined) updates[field] = body[field];
        });

        if (updates.transactionType !== undefined) {
          if (!VALID_TRANSACTION_TYPES.includes(updates.transactionType)) {
            return { status: 400, body: "Invalid transaction type" };
          }
        }
        if (updates.transactionStatus !== undefined) {
          if (!VALID_TRANSACTION_STATUSES.includes(updates.transactionStatus)) {
            return { status: 400, body: "Invalid transaction status" };
          }
        }
        for (const dateField of ["fromDate", "toDate", "returnDate"]) {
          if (updates[dateField] !== undefined && updates[dateField] !== "") {
            if (!isValidDateString(updates[dateField])) {
              return {
                status: 400,
                body: `${dateField} must be in DD/MM/YYYY format`,
              };
            }
            updates[dateField] = normalizeDateString(updates[dateField]);
          } else if (updates[dateField] === "") {
            delete updates[dateField];
          }
        }
        if (Object.keys(updates).length === 0) {
          return { status: 400, body: "No valid fields to update" };
        }

        const wantsToIssueReserved =
          current.transactionType === "Reserved" &&
          updates.transactionType === "Issued";

        if (wantsToIssueReserved) {
          if (current.transactionStatus !== "Active") {
            return { status: 400, body: "Only active reservations can be issued" };
          }
          const linkedRequest = await ReserveRequest.findOne({
            transactionId: current._id,
          });
          if (linkedRequest) {
            if (linkedRequest.status !== "Approved") {
              return {
                status: 400,
                body: `Reservation is ${linkedRequest.status} and cannot be issued`,
              };
            }
            const reserveDate =
              linkedRequest.reserveDate || linkedRequest.fromDate;
            if (reserveDate && isValidDateString(reserveDate)) {
              if (isPastDate(reserveDate)) {
                return {
                  status: 400,
                  body: "The reservation date has passed and the request has expired",
                };
              }
              if (isFutureDate(reserveDate)) {
                return {
                  status: 400,
                  body: `This reservation can only be issued on ${reserveDate}`,
                };
              }
            }
          }
        }

        const isConvertingToIssue =
          current.transactionType === "Reserved" &&
          current.transactionStatus === "Active" &&
          updates.transactionType === "Issued";

        if (isConvertingToIssue) {
          const borrower = await User.findById(current.borrowerId);
          if (!borrower) {
            return { status: 404, body: "Borrower not found" };
          }
          if ((borrower.fineDue || 0) > 0) {
            return {
              status: 403,
              body: `Borrower has an unpaid fine of Rs.${borrower.fineDue}. Clear the fine before issuing books.`,
            };
          }
          const existingIssued = await findActiveIssued(
            borrower._id,
            current._id
          );
          if (existingIssued) {
            return {
              status: 400,
              body: `Borrower already has an issued book "${existingIssued.bookName}" (due ${existingIssued.toDate}). A member can have only one issued book at a time.`,
            };
          }
          const today = todayApiDate();
          updates.fromDate = today;
          updates.toDate = dueDateFor(today);
        }

        const isCompleting =
          updates.transactionStatus === "Completed" &&
          current.transactionStatus !== "Completed";

        if (isCompleting) {
          if (current.transactionStatus !== "Active") {
            return {
              status: 400,
              body: `Only active transactions can be completed (this one is ${current.transactionStatus})`,
            };
          }
          updates.returnDate = updates.returnDate || todayApiDate();
        }

        const saved = await BookTransaction.findOneAndUpdate(
          { _id: current._id, transactionStatus: current.transactionStatus },
          { $set: updates },
          { new: true, runValidators: true }
        );
        if (!saved) {
          return { status: 400, body: "Transaction changed, please refresh and try again" };
        }

        if (isCompleting) {
          const borrower = await User.findById(current.borrowerId);
          if (borrower) {
            if (current.transactionType === "Issued") {
              const overdueDays = current.toDate
                ? Math.max(0, daysOverdue(current.toDate))
                : 0;
              const outcome = applyReturnOutcome({
                currentPoints: borrower.points,
                currentFineDue: borrower.fineDue,
                overdueDays,
              });
              await User.findByIdAndUpdate(borrower._id, {
                $set: {
                  points: outcome.newPoints,
                  fineDue: outcome.newFineDue,
                },
                $pull: { activeTransactions: current._id },
                $push: { prevTransactions: current._id },
              });
            } else {
              await User.findByIdAndUpdate(borrower._id, {
                $pull: { activeTransactions: current._id },
                $push: { prevTransactions: current._id },
              });
            }
            await restoreCopy(current, { completed: false });
          } else {
            await restoreCopy(current, { completed: false });
          }
        }

        if (isConvertingToIssue) {
          await ReserveRequest.updateMany(
            { transactionId: current._id },
            { $set: { status: "Fulfilled" } }
          );
        }

        return { status: 200, body: "Transaction details updated successfully" };
      });
    });

    return res.status(result.status).json(result.body);
  } catch (err) {
    console.log(err);
    if (err?.name === "ValidationError") {
      const first = Object.values(err.errors || {})[0];
      return sendError(res, 400, first?.message || "Invalid transaction details");
    }
    return sendError(res, 500, "Unable to update the transaction");
  }
});

router.delete("/remove-transaction/:id", requireAdmin, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid transaction id");
    }

    const outcome = await withLock(`txn:${req.params.id}`, async () => {
      const transaction = await BookTransaction.findById(req.params.id);
      if (!transaction) return { status: 404, body: "Transaction not found" };

      await BookTransaction.deleteOne({ _id: transaction._id });
      await Book.findByIdAndUpdate(transaction.bookId, {
        $pull: { transactions: transaction._id },
      });
      await User.updateMany(
        {},
        {
          $pull: {
            activeTransactions: transaction._id,
            prevTransactions: transaction._id,
          },
        }
      );

      /* A deleted active transaction must not keep a copy locked forever */
      if (transaction.transactionStatus === "Active") {
        await Book.findByIdAndUpdate(transaction.bookId, {
          $inc: { bookCountAvailable: 1 },
        });
        await syncBookStatus(transaction.bookId);
      }

      await ReserveRequest.updateMany(
        { transactionId: transaction._id },
        {
          $set: {
            transactionId: null,
            ...(transaction.transactionStatus === "Active" &&
            transaction.transactionType === "Reserved"
              ? { status: "Cancelled", adminMessage: "Reservation was removed by an admin" }
              : {}),
          },
        }
      );

      return { status: 200, body: "Transaction deleted successfully" };
    });

    return res.status(outcome.status).json(outcome.body);
  } catch (err) {
    return sendError(res, 500, "Unable to delete the transaction");
  }
});

export default router;
