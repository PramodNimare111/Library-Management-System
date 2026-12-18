import express from "express"
import Book from "../models/Book.js"
import User from "../models/User.js"
import BookTransaction from "../models/BookTransaction.js"
import ReserveRequest from "../models/ReserveRequest.js"

const router = express.Router()

/* Member sends a reservation request (no copy is held yet) */
router.post("/request", async (req, res) => {
    try {
        const { bookId, userId, fromDate, toDate } = req.body
        if (!bookId || !userId || !fromDate || !toDate) {
            return res.status(400).json("Missing required fields")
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
        if (book.bookCountAvailable <= 0) {
            return res.status(400).json("No copies available right now")
        }

        /* One pending request per member per book */
        const existing = await ReserveRequest.findOne({
            bookId: book._id,
            userId: user._id,
            status: "Pending"
        })
        if (existing) {
            return res.status(400).json("You already have a pending request for this book")
        }

        const request = await new ReserveRequest({
            bookId: book._id,
            userId: user._id,
            bookName: book.bookName,
            borrowerName: user.userFullName,
            fromDate,
            toDate
        }).save()

        res.status(200).json(request)
    }
    catch (err) {
        console.log(err)
        res.status(500).json("Unable to create reservation request")
    }
})

/* All requests - used by the admin dashboard */
router.get("/all", async (req, res) => {
    try {
        const requests = await ReserveRequest.find({}).sort({ createdAt: -1 })
        res.status(200).json(requests)
    }
    catch (err) {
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
                fromDate: request.fromDate,
                toDate: request.toDate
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
