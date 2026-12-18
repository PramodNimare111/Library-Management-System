import express from "express"
import Book from "../models/Book.js"
import User from "../models/User.js"
import BookTransaction from "../models/BookTransaction.js"
import ReserveRequest from "../models/ReserveRequest.js"
import {
    dueDateFor,
    formatDate,
    isFutureDate,
    isPastDate,
    isValidDateString,
    parseDate
} from "../utils/dateHelpers.js"
import {
    findActiveIssued,
    findActiveReserved,
    findOngoingReservationRequest
} from "../utils/loanRules.js"

const router = express.Router()

/* Member sends a reservation request for a single date (no copy held yet) */
router.post("/request", async (req, res) => {
    try {
        const { bookId, userId, reserveDate } = req.body
        if (!bookId || !userId || !reserveDate) {
            return res.status(400).json("Missing required fields")
        }
        if (!isValidDateString(reserveDate)) {
            return res.status(400).json("Invalid reservation date (expected MM/DD/YYYY)")
        }

        /* Store dates in one canonical MM/DD/YYYY format */
        const normalizedDate = formatDate(parseDate(reserveDate))
        if (isPastDate(normalizedDate)) {
            return res.status(400).json("Reservation date cannot be in the past")
        }

        const [book, user] = await Promise.all([
            Book.findById(bookId),
            User.findById(userId)
        ])
        if (!book) {
            return res.status(404).json("Book not found")
        }
        if (!user) {
            return res.status(404).json("User not found")
        }
        if ((user.fineDue || 0) > 0) {
            return res.status(403).json(
                `You have an unpaid fine of Rs.${user.fineDue}. Pay it from your profile before reserving books.`
            )
        }
        /* One reserved book per member: pending/approved requests and active
           reservations both count */
        const [activeReserved, ongoingRequest] = await Promise.all([
            findActiveReserved(user._id),
            findOngoingReservationRequest(user._id)
        ])
        if (activeReserved) {
            return res.status(400).json(
                `You already have "${activeReserved.bookName}" reserved. A member can reserve only one book at a time.`
            )
        }
        if (ongoingRequest) {
            return res.status(400).json(
                `You already have a ${ongoingRequest.status.toLowerCase()} reservation request for "${ongoingRequest.bookName}". A member can reserve only one book at a time.`
            )
        }
        if (book.bookCountAvailable <= 0) {
            return res.status(400).json("No copies available right now")
        }

        const request = await new ReserveRequest({
            bookId: book._id,
            userId: user._id,
            bookName: book.bookName,
            borrowerName: user.userFullName,
            reserveDate: normalizedDate
        }).save()

        res.status(200).json(request)
    }
    catch (err) {
        console.log(err)
        res.status(500).json("Unable to create reservation request")
    }
})

/*
 * All requests enriched with live book availability, conflict info and
 * the borrower's points / fine status - used by the admin dashboard.
 */
router.get("/all", async (req, res) => {
    try {
        const requests = await ReserveRequest.find({}).sort({ createdAt: -1 }).lean()

        const bookIds = [...new Set(requests.map((request) => String(request.bookId)))]
        const userIds = [...new Set(requests.map((request) => String(request.userId)))]

        const [books, users, activeTransactions] = await Promise.all([
            Book.find({ _id: { $in: bookIds } }).select("bookCountAvailable").lean(),
            User.find({ _id: { $in: userIds } }).select("points fineDue").lean(),
            BookTransaction.find({
                borrowerId: { $in: userIds.map((id) => String(id)) },
                transactionStatus: "Active"
            }).select("borrowerId transactionType").lean()
        ])

        const bookMap = new Map(books.map((book) => [String(book._id), book]))
        const userMap = new Map(users.map((user) => [String(user._id), user]))

        /* Active Issued / Reserved counts per borrower for the loan limit checks */
        const activeByUser = new Map()
        activeTransactions.forEach((transaction) => {
            const key = String(transaction.borrowerId)
            const counts = activeByUser.get(key) || { issued: 0, reserved: 0 }
            if (transaction.transactionType === "Issued") counts.issued += 1
            if (transaction.transactionType === "Reserved") counts.reserved += 1
            activeByUser.set(key, counts)
        })

        /* Position of each pending request for a book (oldest first = priority) */
        const pendingPositions = new Map()
        const pendingCounts = new Map()
        requests
            .filter((request) => request.status === "Pending")
            .sort((a, b) =>
                new Date(a.createdAt) - new Date(b.createdAt) ||
                String(a._id).localeCompare(String(b._id))
            )
            .forEach((request) => {
                const key = String(request.bookId)
                const position = (pendingCounts.get(key) || 0) + 1
                pendingCounts.set(key, position)
                pendingPositions.set(String(request._id), position)
            })

        const enriched = requests.map((request) => {
            const book = bookMap.get(String(request.bookId))
            const borrower = userMap.get(String(request.userId))
            const active = activeByUser.get(String(request.userId)) || { issued: 0, reserved: 0 }
            const available = book ? book.bookCountAvailable : 0
            const position = pendingPositions.get(String(request._id)) || null

            return {
                ...request,
                /* Backward compatibility for requests saved before the
                   single-date reservation format */
                reserveDate: request.reserveDate || request.fromDate || "",
                bookCountAvailable: available,
                pendingForBook: pendingCounts.get(String(request.bookId)) || 0,
                pendingPosition: position,
                /* More pending requests than copies: requests after the
                   available copies are on the waitlist and cannot be approved
                   until a copy frees up */
                isOverbooked: request.status === "Pending" && position !== null && position > available,
                borrowerPoints: borrower?.points ?? 0,
                borrowerFineDue: borrower?.fineDue ?? 0,
                borrowerActiveIssued: active.issued,
                borrowerActiveReserved: active.reserved,
                borrowerHasIssued: active.issued > 0,
                borrowerHasReserved: active.reserved > 0
            }
        })

        res.status(200).json(enriched)
    }
    catch (err) {
        console.log(err)
        return res.status(500).json(err)
    }
})

/* Requests of a single member */
router.get("/user/:userId", async (req, res) => {
    try {
        const requests = await ReserveRequest.find({ userId: req.params.userId }).sort({ createdAt: -1 })
        res.status(200).json(requests)
    }
    catch (err) {
        return res.status(500).json(err)
    }
})

/* Admin approves - a copy is held and a Reserved transaction is created */
router.put("/:id/approve", async (req, res) => {
    try {
        if (req.body.isAdmin !== true) {
            return res.status(403).json("Only Admin can approve a reservation")
        }

        const request = await ReserveRequest.findById(req.params.id)
        if (!request) {
            return res.status(404).json("Request not found")
        }
        if (request.status !== "Pending") {
            return res.status(400).json(`Request is already ${request.status}`)
        }
        const reserveDate = request.reserveDate || request.fromDate
        if (!reserveDate || !isValidDateString(reserveDate)) {
            return res.status(400).json("Invalid reservation date on this request")
        }
        if (isPastDate(reserveDate)) {
            return res.status(400).json("The reservation date has already passed - please reject this request")
        }

        const borrower = await User.findById(request.userId)
        if (!borrower) {
            return res.status(404).json("Borrower not found")
        }
        if ((borrower.fineDue || 0) > 0) {
            return res.status(403).json(
                `Borrower has an unpaid fine of Rs.${borrower.fineDue} and cannot be issued or reserve books`
            )
        }

        /* A member can have only one reserved book at a time */
        const activeReserved = await findActiveReserved(borrower._id)
        if (activeReserved) {
            return res.status(400).json(
                `Borrower already has a reserved book "${activeReserved.bookName}". A member can reserve only one book at a time.`
            )
        }

        /* Atomically hold one copy */
        const book = await Book.findOneAndUpdate(
            { _id: request.bookId, bookCountAvailable: { $gt: 0 } },
            { $inc: { bookCountAvailable: -1 } },
            { new: true }
        )
        if (!book) {
            return res.status(400).json("No copies available to approve this request")
        }

        let transaction
        try {
            transaction = await new BookTransaction({
                bookId: book._id.toString(),
                borrowerId: request.userId.toString(),
                bookName: book.bookName,
                borrowerName: request.borrowerName,
                transactionType: "Reserved",
                fromDate: reserveDate,
                toDate: dueDateFor(reserveDate)
            }).save()

            await Book.findByIdAndUpdate(book._id, {
                $push: { transactions: transaction._id }
            })
            await User.findByIdAndUpdate(request.userId, {
                $push: { activeTransactions: transaction._id }
            })
        }
        catch (err) {
            /* Roll back the held copy if linking the transaction fails */
            await Book.findByIdAndUpdate(book._id, {
                $inc: { bookCountAvailable: 1 }
            })
            throw err
        }

        request.status = "Approved"
        request.reserveDate = reserveDate
        request.transactionId = transaction._id
        await request.save()

        res.status(200).json({
            message: "Reservation approved",
            request,
            transaction
        })
    }
    catch (err) {
        console.log(err)
        res.status(500).json("Unable to approve the request")
    }
})

/*
 * Admin issues the reserved book to the member.
 * The copy is already held by the approved reservation; issuing converts the
 * Reserved transaction into an Issued one starting today (due in 10 days).
 */
router.put("/:id/issue", async (req, res) => {
    try {
        if (req.body.isAdmin !== true) {
            return res.status(403).json("Only Admin can issue a reserved book")
        }

        const request = await ReserveRequest.findById(req.params.id)
        if (!request) {
            return res.status(404).json("Request not found")
        }
        if (request.status === "Pending") {
            return res.status(400).json("Approve the reservation request before issuing the book")
        }
        if (request.status !== "Approved") {
            return res.status(400).json(`Request is already ${request.status}`)
        }

        const reserveDate = request.reserveDate || request.fromDate
        if (!reserveDate || !isValidDateString(reserveDate)) {
            return res.status(400).json("Invalid reservation date on this request")
        }
        if (isPastDate(reserveDate)) {
            return res.status(400).json("The reservation date has passed and the request has expired")
        }
        if (isFutureDate(reserveDate)) {
            return res.status(400).json(`This reservation can only be issued on ${reserveDate}`)
        }

        const borrower = await User.findById(request.userId)
        if (!borrower) {
            return res.status(404).json("Borrower not found")
        }
        if ((borrower.fineDue || 0) > 0) {
            return res.status(403).json(
                `Borrower has an unpaid fine of Rs.${borrower.fineDue}. Clear the fine before issuing books.`
            )
        }

        /* Only one issued book per member at a time */
        const activeIssued = await findActiveIssued(borrower._id)
        if (activeIssued) {
            return res.status(400).json(
                `Borrower already has an issued book "${activeIssued.bookName}" (due ${activeIssued.toDate}). A member can have only one issued book at a time.`
            )
        }

        let transaction = null
        if (request.transactionId) {
            transaction = await BookTransaction.findById(request.transactionId)
        }
        if (!transaction) {
            transaction = await BookTransaction.findOne({
                bookId: request.bookId.toString(),
                borrowerId: request.userId.toString(),
                transactionType: "Reserved",
                transactionStatus: "Active"
            })
        }
        if (!transaction) {
            return res.status(400).json("No reserved copy found for this request")
        }

        const today = formatDate(new Date())
        const issuedTransaction = await BookTransaction.findOneAndUpdate(
            {
                _id: transaction._id,
                transactionType: "Reserved",
                transactionStatus: "Active"
            },
            {
                $set: {
                    transactionType: "Issued",
                    fromDate: today,
                    toDate: dueDateFor(today)
                }
            },
            { new: true }
        )
        if (!issuedTransaction) {
            return res.status(400).json("This reservation is no longer active and cannot be issued")
        }

        request.status = "Fulfilled"
        if (!request.transactionId) {
            request.transactionId = issuedTransaction._id
        }
        await request.save()

        res.status(200).json({
            message: `"${issuedTransaction.bookName}" issued to ${request.borrowerName}. Due on ${issuedTransaction.toDate}.`,
            request,
            transaction: issuedTransaction
        })
    }
    catch (err) {
        console.log(err)
        res.status(500).json("Unable to issue the reserved book")
    }
})

/* Admin rejects */
router.put("/:id/reject", async (req, res) => {
    try {
        if (req.body.isAdmin !== true) {
            return res.status(403).json("Only Admin can reject a reservation")
        }

        const request = await ReserveRequest.findById(req.params.id)
        if (!request) {
            return res.status(404).json("Request not found")
        }
        if (request.status !== "Pending") {
            return res.status(400).json(`Request is already ${request.status}`)
        }

        request.status = "Rejected"
        request.adminMessage = req.body.adminMessage || ""
        await request.save()

        res.status(200).json({
            message: "Reservation rejected",
            request
        })
    }
    catch (err) {
        console.log(err)
        res.status(500).json("Unable to reject the request")
    }
})

export default router
