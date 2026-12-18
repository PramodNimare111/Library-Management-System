import express from "express"
import Book from "../models/Book.js"
import BookTransaction from "../models/BookTransaction.js"
import User from "../models/User.js"
import ReserveRequest from "../models/ReserveRequest.js"
import {
    daysOverdue,
    dueDateFor,
    formatDate,
    isFutureDate,
    isPastDate,
    isValidDateString,
    parseDate
} from "../utils/dateHelpers.js"
import { applyReturnOutcome } from "../utils/points.js"
import {
    findActiveIssued,
    findActiveReserved,
    findOngoingReservationRequest
} from "../utils/loanRules.js"

const router = express.Router()

router.post("/add-transaction", async (req, res) => {
    try {
        if (req.body.isAdmin !== true) {
            return res.status(403).json("You are not allowed to add a Transaction")
        }

        const { bookId, borrowerId, transactionType, fromDate } = req.body
        if (!bookId || !borrowerId || !transactionType) {
            return res.status(400).json("Missing required fields")
        }
        if (!["Issued", "Reserved"].includes(transactionType)) {
            return res.status(400).json("Invalid transaction type")
        }
        if (transactionType === "Reserved" && !fromDate) {
            return res.status(400).json("Missing required fields")
        }
        if (transactionType === "Reserved" && !isValidDateString(fromDate)) {
            return res.status(400).json("Invalid date (expected MM/DD/YYYY)")
        }

        /* An issued book always starts today - any client supplied date is
           ignored. Reservations keep the chosen reservation date. */
        const issueDate = transactionType === "Issued"
            ? formatDate(new Date())
            : formatDate(parseDate(fromDate))
        const toDate = dueDateFor(issueDate)

        const borrower = await User.findById(borrowerId)
        if (!borrower) {
            return res.status(404).json("Borrower not found")
        }
        if ((borrower.fineDue || 0) > 0) {
            return res.status(403).json(
                `Borrower has an unpaid fine of Rs.${borrower.fineDue}. Clear the fine before issuing or reserving books.`
            )
        }

        /* One active Reserved book per member. A member can still issue a
           (different) book while holding a reservation. */
        if (transactionType === "Reserved") {
            const [activeReserved, ongoingRequest] = await Promise.all([
                findActiveReserved(borrower._id),
                findOngoingReservationRequest(borrower._id)
            ])
            if (activeReserved) {
                return res.status(400).json(
                    `Borrower already has a reserved book "${activeReserved.bookName}". A member can reserve only one book at a time.`
                )
            }
            if (ongoingRequest) {
                return res.status(400).json(
                    `Borrower already has a ${ongoingRequest.status.toLowerCase()} reservation request for "${ongoingRequest.bookName}". A member can reserve only one book at a time.`
                )
            }
        }

        /* Issuing a reserved book from here converts the member's existing
           Reserved transaction instead of taking another copy. */
        let reservedToConvert = null
        if (transactionType === "Issued") {
            const activeIssued = await findActiveIssued(borrower._id)
            if (activeIssued) {
                return res.status(400).json(
                    `Borrower already has an issued book "${activeIssued.bookName}" (due ${activeIssued.toDate}). A member can have only one issued book at a time.`
                )
            }

            const activeReserved = await findActiveReserved(borrower._id)
            if (activeReserved && String(activeReserved.bookId) === String(bookId)) {
                const linkedRequest =
                    (await ReserveRequest.findOne({
                        transactionId: activeReserved._id,
                        status: "Approved"
                    })) ||
                    (await ReserveRequest.findOne({
                        bookId: activeReserved.bookId,
                        userId: borrower._id,
                        status: "Approved"
                    }))

                if (linkedRequest) {
                    const reserveDate = linkedRequest.reserveDate || linkedRequest.fromDate
                    if (!reserveDate || !isValidDateString(reserveDate)) {
                        return res.status(400).json("Invalid reservation date on this reservation")
                    }
                    if (isPastDate(reserveDate)) {
                        return res.status(400).json("The reservation date has passed and the request has expired")
                    }
                    if (isFutureDate(reserveDate)) {
                        return res.status(400).json(`This reservation can only be issued on ${reserveDate}`)
                    }
                }
                reservedToConvert = { transaction: activeReserved, linkedRequest }
            }
        }

        if (reservedToConvert) {
            const issuedTransaction = await BookTransaction.findOneAndUpdate(
                {
                    _id: reservedToConvert.transaction._id,
                    transactionType: "Reserved",
                    transactionStatus: "Active"
                },
                {
                    $set: {
                        transactionType: "Issued",
                        fromDate: issueDate,
                        toDate
                    }
                },
                { new: true }
            )
            if (!issuedTransaction) {
                return res.status(400).json("This reservation is no longer active and cannot be issued")
            }

            if (reservedToConvert.linkedRequest) {
                reservedToConvert.linkedRequest.status = "Fulfilled"
                reservedToConvert.linkedRequest.transactionId = issuedTransaction._id
                await reservedToConvert.linkedRequest.save()
            }

            return res.status(200).json({
                ...issuedTransaction.toObject(),
                convertedFromReservation: true
            })
        }

        /* Atomically check availability and decrement the copy count */
        const book = await Book.findOneAndUpdate(
            { _id: bookId, bookCountAvailable: { $gt: 0 } },
            { $inc: { bookCountAvailable: -1 } },
            { new: true }
        )
        if (!book) {
            const existingBook = await Book.findById(bookId)
            if (!existingBook) {
                return res.status(404).json("Book not found")
            }
            return res.status(400).json("The book is not available")
        }

        let transaction
        try {
            transaction = await new BookTransaction({
                bookId: book._id,
                borrowerId: borrower._id,
                bookName: book.bookName,
                borrowerName: borrower.userFullName,
                transactionType,
                fromDate: issueDate,
                toDate
            }).save()

            await Book.findByIdAndUpdate(book._id, {
                $push: { transactions: transaction._id }
            })
            await User.findByIdAndUpdate(borrower._id, {
                $push: { activeTransactions: transaction._id }
            })
        }
        catch (err) {
            /* Roll back the copy count if linking the transaction fails */
            await Book.findByIdAndUpdate(book._id, {
                $inc: { bookCountAvailable: 1 }
            })
            throw err
        }

        res.status(200).json(transaction)
    }
    catch (err) {
        console.log(err)
        res.status(500).json(err)
    }
})

router.get("/all-transactions", async (req, res) => {
    try {
        const transactions = await BookTransaction.find({}).sort({ _id: -1 })
        res.status(200).json(transactions)
    }
    catch (err) {
        return res.status(500).json(err)
    }
})

router.put("/update-transaction/:id", async (req, res) => {
    try {
        if (req.body.isAdmin !== true) {
            return res.status(403).json("Only Admin can update a Transaction")
        }

        const transaction = await BookTransaction.findById(req.params.id)
        if (!transaction) {
            return res.status(404).json("Transaction not found")
        }

        const allowedFields = [
            "bookId",
            "borrowerId",
            "bookName",
            "borrowerName",
            "transactionType",
            "fromDate",
            "toDate",
            "returnDate",
            "transactionStatus",
        ]
        const updates = {}
        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field]
            }
        })

        /* Issuing a reserved book is only possible on the reservation date
           (for reservations made through the reservation request flow) */
        const wantsToIssueReserved =
            transaction.transactionType === "Reserved" &&
            updates.transactionType === "Issued"

        if (wantsToIssueReserved) {
            if (transaction.transactionStatus !== "Active") {
                return res.status(400).json("Only active reservations can be issued")
            }
            const linkedRequest = await ReserveRequest.findOne({
                transactionId: transaction._id
            })
            if (linkedRequest) {
                if (linkedRequest.status !== "Approved") {
                    return res.status(400).json(`Reservation is ${linkedRequest.status} and cannot be issued`)
                }
                const reserveDate = linkedRequest.reserveDate || linkedRequest.fromDate
                if (reserveDate && isValidDateString(reserveDate)) {
                    if (isPastDate(reserveDate)) {
                        return res.status(400).json("The reservation date has passed and the request has expired")
                    }
                    if (isFutureDate(reserveDate)) {
                        return res.status(400).json(`This reservation can only be issued on ${reserveDate}`)
                    }
                }
            }
        }

        /* Converting a reservation into an issued book: the loan starts today
           and is due after the fixed 10 day period */
        const isConvertingToIssue =
            transaction.transactionType === "Reserved" &&
            transaction.transactionStatus === "Active" &&
            updates.transactionType === "Issued"

        if (isConvertingToIssue) {
            const borrower = await User.findById(transaction.borrowerId)
            if (!borrower) {
                return res.status(404).json("Borrower not found")
            }
            if ((borrower.fineDue || 0) > 0) {
                return res.status(403).json(
                    `Borrower has an unpaid fine of Rs.${borrower.fineDue}. Clear the fine before issuing books.`
                )
            }
            const existingIssued = await findActiveIssued(borrower._id, transaction._id)
            if (existingIssued) {
                return res.status(400).json(
                    `Borrower already has an issued book "${existingIssued.bookName}" (due ${existingIssued.toDate}). A member can have only one issued book at a time.`
                )
            }
            const today = formatDate(new Date())
            updates.fromDate = today
            updates.toDate = dueDateFor(today)
        }

        const isCompleting =
            updates.transactionStatus === "Completed" &&
            transaction.transactionStatus !== "Completed"

        if (isCompleting) {
            updates.returnDate = updates.returnDate || formatDate(new Date())

            const borrower = await User.findById(transaction.borrowerId)
            if (borrower) {
                if (transaction.transactionType === "Issued") {
                    const overdueDays = transaction.toDate
                        ? Math.max(0, daysOverdue(transaction.toDate))
                        : 0
                    const outcome = applyReturnOutcome({
                        currentPoints: borrower.points,
                        currentFineDue: borrower.fineDue,
                        overdueDays
                    })
                    await User.findByIdAndUpdate(borrower._id, {
                        $set: {
                            points: outcome.newPoints,
                            fineDue: outcome.newFineDue
                        },
                        $pull: { activeTransactions: transaction._id },
                        $push: { prevTransactions: transaction._id }
                    })
                }
                else {
                    /* A reserved copy that was never issued is just released */
                    await User.findByIdAndUpdate(borrower._id, {
                        $pull: { activeTransactions: transaction._id },
                        $push: { prevTransactions: transaction._id }
                    })
                }
            }

            await Book.findByIdAndUpdate(transaction.bookId, {
                $inc: { bookCountAvailable: 1 }
            })
        }

        await BookTransaction.findByIdAndUpdate(transaction._id, {
            $set: updates,
        })

        if (isConvertingToIssue) {
            await ReserveRequest.updateMany(
                { transactionId: transaction._id },
                { $set: { status: "Fulfilled" } }
            )
        }

        res.status(200).json("Transaction details updated successfully")
    }
    catch (err) {
        console.log(err)
        res.status(500).json(err)
    }
})

router.delete("/remove-transaction/:id", async (req, res) => {
    if (req.body.isAdmin !== true) {
        return res.status(403).json("You dont have permission to delete a transaction!")
    }
    try {
        const transaction = await BookTransaction.findByIdAndDelete(req.params.id)
        if (!transaction) {
            return res.status(404).json("Transaction not found")
        }
        await Book.findByIdAndUpdate(transaction.bookId, {
            $pull: { transactions: transaction._id }
        })
        await User.updateMany(
            {},
            { $pull: { activeTransactions: transaction._id, prevTransactions: transaction._id } }
        )
        res.status(200).json("Transaction deleted successfully")
    } catch (err) {
        return res.status(500).json(err)
    }
})

export default router
