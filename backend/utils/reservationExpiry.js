import Book from "../models/Book.js"
import User from "../models/User.js"
import BookTransaction from "../models/BookTransaction.js"
import ReserveRequest from "../models/ReserveRequest.js"
import { isPastDate, isValidDateString } from "./dateHelpers.js"

/*
 * Releases copies held by approved reservations that were not collected
 * (issued) on the reservation date.
 *
 * An approved reservation holds one copy and creates an Active "Reserved"
 * transaction. Once the reservation date has passed:
 *   - if the transaction is still Reserved/Active, it is marked Expired,
 *     the copy is returned to the shelf and moved to the member's history
 *   - if it was already converted to an Issued transaction, it is left alone
 *   - the request itself is marked Expired
 *
 * Safe to call on every request: operations are conditional so a copy can
 * only be restored once.
 */
export const expireDueReservations = async (now = new Date()) => {
    const requests = await ReserveRequest.find({ status: "Approved" })
    let expiredCount = 0

    for (const request of requests) {
        /* Older records used `fromDate` as the reservation date */
        const reserveDate = request.reserveDate || request.fromDate
        if (!reserveDate || !isValidDateString(reserveDate)) {
            continue
        }

        /* The member can still collect the book during the reservation date */
        if (!isPastDate(reserveDate, now)) {
            continue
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
                fromDate: reserveDate
            })
        }

        /* Book was collected -> the reservation was fulfilled */
        if (transaction && transaction.transactionType === "Issued") {
            request.status = "Fulfilled"
            await request.save()
            continue
        }

        if (transaction && transaction.transactionStatus === "Active") {
            /* Only one caller can flip Active -> Expired */
            const expiredTransaction = await BookTransaction.findOneAndUpdate(
                {
                    _id: transaction._id,
                    transactionType: "Reserved",
                    transactionStatus: "Active"
                },
                { $set: { transactionStatus: "Expired" } },
                { new: true }
            )

            if (expiredTransaction) {
                await Book.findByIdAndUpdate(request.bookId, {
                    $inc: { bookCountAvailable: 1 }
                })
                await User.findByIdAndUpdate(request.userId, {
                    $pull: { activeTransactions: expiredTransaction._id },
                    $push: { prevTransactions: expiredTransaction._id }
                })
                expiredCount++
            }
        }

        request.status = "Expired"
        if (!request.reserveDate) {
            request.reserveDate = reserveDate
        }
        if (!request.adminMessage) {
            request.adminMessage = "Not collected on the reservation date"
        }
        await request.save()
    }

    return expiredCount
}
