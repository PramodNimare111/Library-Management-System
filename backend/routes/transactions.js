import express from "express"
import Book from "../models/Book.js"
import BookTransaction from "../models/BookTransaction.js"
import User from "../models/User.js"

const router = express.Router()

/* Dates are stored as MM/DD/YYYY strings */
const parseDate = (dateString) => {
    const [month, day, year] = dateString.split("/").map(Number)
    return new Date(year, month - 1, day)
}

const formatDate = (date) => {
    const month = String(date.getMonth() + 1).padStart(2, "0")
    const day = String(date.getDate()).padStart(2, "0")
    return `${month}/${day}/${date.getFullYear()}`
}

const daysOverdue = (toDateString) => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const dueDate = parseDate(toDateString)
    dueDate.setHours(0, 0, 0, 0)
    return Math.floor((today - dueDate) / 86400000)
}

router.post("/add-transaction", async (req, res) => {
    try {
        if (req.body.isAdmin !== true) {
            return res.status(403).json("You are not allowed to add a Transaction")
        }

        const { bookId, borrowerId, transactionType, fromDate, toDate } = req.body
        if (!bookId || !borrowerId || !transactionType || !fromDate || !toDate) {
            return res.status(400).json("Missing required fields")
        }
        if (!["Issued", "Reserved"].includes(transactionType)) {
            return res.status(400).json("Invalid transaction type")
        }

        const borrower = await User.findById(borrowerId)
        if (!borrower) {
            return res.status(404).json("Borrower not found")
        }

        /* Atomically check availability and decrement the copy count */
        const bookFilter = { _id: bookId }
        if (transactionType === "Issued") {
            bookFilter.bookCountAvailable = { $gt: 0 }
        }
        const book = await Book.findOneAndUpdate(
            bookFilter,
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
                fromDate,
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
                $inc: { bookCountAvailable: 1 },
                $pull: { transactions: transaction?._id }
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

        const isCompleting =
            updates.transactionStatus === "Completed" &&
            transaction.transactionStatus !== "Completed"

        if (isCompleting) {
            updates.returnDate = updates.returnDate || formatDate(new Date())

            const borrower = await User.findById(transaction.borrowerId)
            if (borrower) {
                let pointChange = 0
                if (transaction.transactionType === "Issued") {
                    pointChange = daysOverdue(transaction.toDate) > 0 ? -10 : 10
                }
                await User.findByIdAndUpdate(borrower._id, {
                    $inc: { points: pointChange },
                    $pull: { activeTransactions: transaction._id },
                    $push: { prevTransactions: transaction._id }
                })
            }

            await Book.findByIdAndUpdate(transaction.bookId, {
                $inc: { bookCountAvailable: 1 }
            })
        }

        await BookTransaction.findByIdAndUpdate(transaction._id, {
            $set: updates,
        })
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
