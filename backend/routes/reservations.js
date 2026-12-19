import express from "express";
import Book from "../models/Book.js";
import User from "../models/User.js";
import BookTransaction from "../models/BookTransaction.js";
import ReserveRequest from "../models/ReserveRequest.js";
import { isSelfOrAdmin, requireAdmin, requireAuth } from "../utils/auth.js";
import { syncBookStatus } from "../utils/bookStatus.js";
import {
  dueDateFor,
  isFutureDate,
  isPastDate,
  isValidDateString,
  normalizeDateString,
  todayApiDate,
} from "../utils/dateHelpers.js";
import { withUserLock } from "../utils/lock.js";
import {
  findActiveIssued,
  findActiveReserved,
  findOngoingReservationRequest,
} from "../utils/loanRules.js";
import {
  cleanString,
  isValidObjectId,
  sendError,
} from "../utils/validate.js";

const router = express.Router();

/* Member sends a reservation request for a single date. No copy is held yet,
 * and requests are queued even when all copies are currently out (waitlist). */
router.post("/request", requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    let { userId } = body;
    const { bookId, reserveDate } = body;

    if (!bookId || !reserveDate) {
      return sendError(res, 400, "Missing required fields");
    }
    if (!isValidObjectId(String(bookId))) {
      return sendError(res, 400, "Invalid book id");
    }
    if (userId === undefined || userId === null || userId === "") {
      userId = String(req.user._id);
    } else if (!isValidObjectId(String(userId))) {
      return sendError(res, 400, "Invalid member id");
    }
    if (!req.user.isAdmin && String(userId) !== String(req.user._id)) {
      return sendError(res, 403, "You can request a book only for yourself");
    }
    if (!isValidDateString(reserveDate)) {
      return sendError(res, 400, "Invalid reservation date (expected DD/MM/YYYY)");
    }

    const normalizedDate = normalizeDateString(reserveDate);
    if (isPastDate(normalizedDate)) {
      return sendError(res, 400, "Reservation date cannot be in the past");
    }

    const outcome = await withUserLock(userId, async () => {
      const [book, user] = await Promise.all([
        Book.findById(bookId),
        User.findById(userId),
      ]);
      if (!book) return { status: 404, body: "Book not found" };
      if (!user) return { status: 404, body: "User not found" };
      if ((user.fineDue || 0) > 0) {
        return {
          status: 403,
          body: `You have an unpaid fine of Rs.${user.fineDue}. Pay it from your profile before reserving books.`,
        };
      }

      /* One reserved book per member: pending/approved requests and active
         reservations both count */
      const [activeReserved, ongoingRequest] = await Promise.all([
        findActiveReserved(user._id),
        findOngoingReservationRequest(user._id),
      ]);
      if (activeReserved) {
        return {
          status: 400,
          body: `You already have "${activeReserved.bookName}" reserved. A member can reserve only one book at a time.`,
        };
      }
      if (ongoingRequest) {
        return {
          status: 400,
          body: `You already have a ${ongoingRequest.status.toLowerCase()} reservation request for "${ongoingRequest.bookName}". A member can reserve only one book at a time.`,
        };
      }

      const request = await new ReserveRequest({
        bookId: book._id,
        userId: user._id,
        bookName: book.bookName,
        borrowerName: user.userFullName,
        reserveDate: normalizedDate,
      }).save();

      return { status: 200, body: request };
    });

    return res.status(outcome.status).json(outcome.body);
  } catch (err) {
    console.log(err);
    return sendError(res, 500, "Unable to create reservation request");
  }
});

/*
 * All requests enriched with live book availability, conflict info and
 * the borrower's points / fine status - admin dashboard only.
 */
router.get("/all", requireAdmin, async (req, res) => {
  try {
    const requests = await ReserveRequest.find({}).sort({ createdAt: -1 }).lean();

    const bookIds = [...new Set(requests.map((request) => String(request.bookId)))];
    const userIds = [...new Set(requests.map((request) => String(request.userId)))];

    const [books, users, activeTransactions] = await Promise.all([
      Book.find({ _id: { $in: bookIds } }).select("bookCountAvailable").lean(),
      User.find({ _id: { $in: userIds } }).select("points fineDue").lean(),
      BookTransaction.find({
        borrowerId: { $in: userIds.map((id) => String(id)) },
        transactionStatus: "Active",
      })
        .select("borrowerId transactionType")
        .lean(),
    ]);

    const bookMap = new Map(books.map((book) => [String(book._id), book]));
    const userMap = new Map(users.map((user) => [String(user._id), user]));

    const activeByUser = new Map();
    activeTransactions.forEach((transaction) => {
      const key = String(transaction.borrowerId);
      const counts = activeByUser.get(key) || { issued: 0, reserved: 0 };
      if (transaction.transactionType === "Issued") counts.issued += 1;
      if (transaction.transactionType === "Reserved") counts.reserved += 1;
      activeByUser.set(key, counts);
    });

    /* Position of each pending request for a book (oldest first = priority) */
    const pendingPositions = new Map();
    const pendingCounts = new Map();
    requests
      .filter((request) => request.status === "Pending")
      .sort(
        (a, b) =>
          new Date(a.createdAt) - new Date(b.createdAt) ||
          String(a._id).localeCompare(String(b._id))
      )
      .forEach((request) => {
        const key = String(request.bookId);
        const position = (pendingCounts.get(key) || 0) + 1;
        pendingCounts.set(key, position);
        pendingPositions.set(String(request._id), position);
      });

    const enriched = requests.map((request) => {
      const book = bookMap.get(String(request.bookId));
      const borrower = userMap.get(String(request.userId));
      const active = activeByUser.get(String(request.userId)) || {
        issued: 0,
        reserved: 0,
      };
      const available = book ? book.bookCountAvailable : 0;
      const position = pendingPositions.get(String(request._id)) || null;

      return {
        ...request,
        /* Backward compatibility for requests saved before the single-date
           reservation format */
        reserveDate: request.reserveDate || request.fromDate || "",
        bookCountAvailable: available,
        pendingForBook: pendingCounts.get(String(request.bookId)) || 0,
        pendingPosition: position,
        /* More pending requests than copies: later requests are on the
           waitlist and cannot be approved until a copy frees up */
        isOverbooked:
          request.status === "Pending" &&
          position !== null &&
          position > available,
        borrowerPoints: borrower?.points ?? 0,
        borrowerFineDue: borrower?.fineDue ?? 0,
        borrowerActiveIssued: active.issued,
        borrowerActiveReserved: active.reserved,
        borrowerHasIssued: active.issued > 0,
        borrowerHasReserved: active.reserved > 0,
      };
    });

    return res.status(200).json(enriched);
  } catch (err) {
    console.log(err);
    return sendError(res, 500, "Unable to load reservation requests");
  }
});

/* Public, PII-free list of copies currently on hold (home page) */
router.get("/active", async (req, res) => {
  try {
    const reserved = await BookTransaction.find({
      transactionType: "Reserved",
      transactionStatus: "Active",
    })
      .sort({ fromDate: 1, _id: 1 })
      .limit(6)
      .select("bookName fromDate toDate")
      .lean();

    const active = reserved
      .filter((item) => item.fromDate && !isPastDate(item.fromDate))
      .map((item) => ({
        _id: item._id,
        bookName: item.bookName,
        fromDate: item.fromDate,
        toDate: item.toDate,
      }));

    return res.status(200).json(active);
  } catch (err) {
    return sendError(res, 500, "Unable to load active reservations");
  }
});

/* Requests of a single member (self or admin) */
router.get("/user/:userId", requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.userId)) {
      return sendError(res, 400, "Invalid member id");
    }
    if (!isSelfOrAdmin(req, req.params.userId)) {
      return sendError(res, 403, "You can view only your own reservations");
    }
    const requests = await ReserveRequest.find({
      userId: req.params.userId,
    }).sort({ createdAt: -1 });
    return res.status(200).json(requests);
  } catch (err) {
    return sendError(res, 500, "Unable to load reservation requests");
  }
});

/* Admin approves - a copy is held and a Reserved transaction is created */
router.put("/:id/approve", requireAdmin, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid request id");
    }
    const initial = await ReserveRequest.findById(req.params.id);
    if (!initial) return sendError(res, 404, "Request not found");

    const outcome = await withUserLock(initial.userId, async () => {
      const request = await ReserveRequest.findById(req.params.id);
      if (!request) return { status: 404, body: "Request not found" };
      if (request.status !== "Pending") {
        return { status: 400, body: `Request is already ${request.status}` };
      }

      const reserveDate = request.reserveDate || request.fromDate;
      if (!reserveDate || !isValidDateString(reserveDate)) {
        return { status: 400, body: "Invalid reservation date on this request" };
      }
      if (isPastDate(reserveDate)) {
        return {
          status: 400,
          body: "The reservation date has already passed - please reject this request",
        };
      }

      const borrower = await User.findById(request.userId);
      if (!borrower) return { status: 404, body: "Borrower not found" };
      if ((borrower.fineDue || 0) > 0) {
        return {
          status: 403,
          body: `Borrower has an unpaid fine of Rs.${borrower.fineDue} and cannot be issued or reserve books`,
        };
      }

      const activeReserved = await findActiveReserved(borrower._id);
      if (activeReserved) {
        return {
          status: 400,
          body: `Borrower already has a reserved book "${activeReserved.bookName}". A member can reserve only one book at a time.`,
        };
      }

      const bookInfo = await Book.findById(request.bookId).select(
        "bookCountAvailable"
      );
      if (!bookInfo) return { status: 404, body: "Book not found" };
      if (bookInfo.bookCountAvailable <= 0) {
        return { status: 400, body: "No copies available to approve this request" };
      }

      /* Waitlist priority: an earlier pending request for the same book can
         only be skipped if there are more free copies than earlier requests */
      const requestCreatedAt =
        request.createdAt || request._id.getTimestamp();
      const earlierPending = await ReserveRequest.countDocuments({
        bookId: request.bookId,
        status: "Pending",
        _id: { $ne: request._id },
        $or: [
          { createdAt: { $lt: requestCreatedAt } },
          { createdAt: requestCreatedAt, _id: { $lt: request._id } },
        ],
      });
      if (earlierPending >= bookInfo.bookCountAvailable) {
        return {
          status: 400,
          body: "This request is on the waitlist - approve earlier requests first or wait for a copy to become available",
        };
      }

      /* Atomically hold one copy */
      const book = await Book.findOneAndUpdate(
        { _id: request.bookId, bookCountAvailable: { $gt: 0 } },
        { $inc: { bookCountAvailable: -1 } },
        { new: true }
      );
      if (!book) {
        return { status: 400, body: "No copies available to approve this request" };
      }
      await syncBookStatus(book._id);

      let transaction;
      try {
        transaction = await new BookTransaction({
          bookId: book._id.toString(),
          borrowerId: request.userId.toString(),
          bookName: book.bookName,
          borrowerName: request.borrowerName,
          transactionType: "Reserved",
          fromDate: normalizeDateString(reserveDate),
          toDate: dueDateFor(reserveDate),
        }).save();

        await Promise.all([
          Book.findByIdAndUpdate(book._id, {
            $push: { transactions: transaction._id },
          }),
          User.findByIdAndUpdate(request.userId, {
            $push: { activeTransactions: transaction._id },
          }),
        ]);
      } catch (err) {
        /* Roll back the held copy if linking the transaction fails */
        await Book.findByIdAndUpdate(book._id, {
          $inc: { bookCountAvailable: 1 },
        });
        await syncBookStatus(book._id);
        throw err;
      }

      request.status = "Approved";
      request.reserveDate = normalizeDateString(reserveDate);
      request.transactionId = transaction._id;
      await request.save();

      return {
        status: 200,
        body: {
          message: "Reservation approved",
          request,
          transaction,
        },
      };
    });

    return res.status(outcome.status).json(outcome.body);
  } catch (err) {
    console.log(err);
    if (err?.code === 11000) {
      return sendError(res, 400, "Borrower already has a reserved book");
    }
    return sendError(res, 500, "Unable to approve the request");
  }
});

/*
 * Admin issues the reserved book to the member.
 * The copy is already held; issuing converts the Reserved transaction into
 * an Issued one starting today (due in 10 days).
 */
router.put("/:id/issue", requireAdmin, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid request id");
    }
    const initial = await ReserveRequest.findById(req.params.id);
    if (!initial) return sendError(res, 404, "Request not found");

    const outcome = await withUserLock(initial.userId, async () => {
      const request = await ReserveRequest.findById(req.params.id);
      if (!request) return { status: 404, body: "Request not found" };
      if (request.status === "Pending") {
        return {
          status: 400,
          body: "Approve the reservation request before issuing the book",
        };
      }
      if (request.status !== "Approved") {
        return { status: 400, body: `Request is already ${request.status}` };
      }

      const reserveDate = request.reserveDate || request.fromDate;
      if (!reserveDate || !isValidDateString(reserveDate)) {
        return { status: 400, body: "Invalid reservation date on this request" };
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

      const borrower = await User.findById(request.userId);
      if (!borrower) return { status: 404, body: "Borrower not found" };
      if ((borrower.fineDue || 0) > 0) {
        return {
          status: 403,
          body: `Borrower has an unpaid fine of Rs.${borrower.fineDue}. Clear the fine before issuing books.`,
        };
      }

      const activeIssued = await findActiveIssued(borrower._id);
      if (activeIssued) {
        return {
          status: 400,
          body: `Borrower already has an issued book "${activeIssued.bookName}" (due ${activeIssued.toDate}). A member can have only one issued book at a time.`,
        };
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
        });
      }
      if (!transaction) {
        return { status: 400, body: "No reserved copy found for this request" };
      }

      const today = todayApiDate();
      const issuedTransaction = await BookTransaction.findOneAndUpdate(
        {
          _id: transaction._id,
          transactionType: "Reserved",
          transactionStatus: "Active",
        },
        {
          $set: {
            transactionType: "Issued",
            fromDate: today,
            toDate: dueDateFor(today),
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

      request.status = "Fulfilled";
      if (!request.transactionId) {
        request.transactionId = issuedTransaction._id;
      }
      await request.save();

      return {
        status: 200,
        body: {
          message: `"${issuedTransaction.bookName}" issued to ${request.borrowerName}. Due on ${issuedTransaction.toDate}.`,
          request,
          transaction: issuedTransaction,
        },
      };
    });

    return res.status(outcome.status).json(outcome.body);
  } catch (err) {
    console.log(err);
    return sendError(res, 500, "Unable to issue the reserved book");
  }
});

/* Admin rejects */
router.put("/:id/reject", requireAdmin, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid request id");
    }
    const initial = await ReserveRequest.findById(req.params.id);
    if (!initial) return sendError(res, 404, "Request not found");

    const outcome = await withUserLock(initial.userId, async () => {
      const request = await ReserveRequest.findById(req.params.id);
      if (!request) return { status: 404, body: "Request not found" };
      if (request.status !== "Pending") {
        return { status: 400, body: `Request is already ${request.status}` };
      }

      request.status = "Rejected";
      request.adminMessage = cleanString(req.body?.adminMessage);
      await request.save();

      return {
        status: 200,
        body: { message: "Reservation rejected", request },
      };
    });

    return res.status(outcome.status).json(outcome.body);
  } catch (err) {
    console.log(err);
    return sendError(res, 500, "Unable to reject the request");
  }
});

/* Member (or admin) cancels a pending or approved reservation */
router.put("/:id/cancel", requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid request id");
    }
    const initial = await ReserveRequest.findById(req.params.id);
    if (!initial) return sendError(res, 404, "Request not found");
    if (!isSelfOrAdmin(req, initial.userId)) {
      return sendError(res, 403, "You can cancel only your own reservation");
    }

    const outcome = await withUserLock(initial.userId, async () => {
      const request = await ReserveRequest.findById(req.params.id);
      if (!request) return { status: 404, body: "Request not found" };
      if (!["Pending", "Approved"].includes(request.status)) {
        return { status: 400, body: `Request is already ${request.status}` };
      }

      if (request.status === "Pending") {
        request.status = "Cancelled";
        request.adminMessage = "Reservation cancelled by the member";
        await request.save();
        return {
          status: 200,
          body: { message: "Reservation cancelled", request },
        };
      }

      /* Approved: locate the held Reserved transaction and release its copy */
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
        });
      }
      if (!transaction) {
        return {
          status: 400,
          body: "No held copy was found for this reservation",
        };
      }
      if (
        transaction.transactionType !== "Reserved" ||
        transaction.transactionStatus !== "Active"
      ) {
        return {
          status: 400,
          body:
            transaction.transactionType === "Issued"
              ? "This reservation has already been issued and cannot be cancelled"
              : `This reservation is ${transaction.transactionStatus.toLowerCase()} and cannot be cancelled`,
        };
      }

      const cancelled = await BookTransaction.findOneAndUpdate(
        {
          _id: transaction._id,
          transactionType: "Reserved",
          transactionStatus: "Active",
        },
        { $set: { transactionStatus: "Cancelled" } },
        { new: true }
      );
      if (!cancelled) {
        return {
          status: 400,
          body: "This reservation is no longer active and cannot be cancelled",
        };
      }

      await Book.findByIdAndUpdate(request.bookId, {
        $inc: { bookCountAvailable: 1 },
      });
      await syncBookStatus(request.bookId);
      await User.findByIdAndUpdate(request.userId, {
        $pull: { activeTransactions: cancelled._id },
        $push: { prevTransactions: cancelled._id },
      });

      request.status = "Cancelled";
      request.adminMessage = "Reservation cancelled";
      await request.save();

      return {
        status: 200,
        body: { message: "Reservation cancelled", request },
      };
    });

    return res.status(outcome.status).json(outcome.body);
  } catch (err) {
    console.log(err);
    return sendError(res, 500, "Unable to cancel the reservation");
  }
});

export default router;
