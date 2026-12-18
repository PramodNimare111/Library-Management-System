import BookTransaction from "../models/BookTransaction.js"
import ReserveRequest from "../models/ReserveRequest.js"

/*
 * Loan limits: a member can have one active Issued book and one active
 * Reserved book at the same time.
 */

/* The member's active Issued transaction, if any */
export const findActiveIssued = (borrowerId, excludeId = null) => {
    const query = {
        borrowerId: String(borrowerId),
        transactionType: "Issued",
        transactionStatus: "Active",
    }
    if (excludeId) {
        query._id = { $ne: excludeId }
    }
    return BookTransaction.findOne(query)
}

/* The member's active Reserved transaction, if any */
export const findActiveReserved = (borrowerId, excludeId = null) => {
    const query = {
        borrowerId: String(borrowerId),
        transactionType: "Reserved",
        transactionStatus: "Active",
    }
    if (excludeId) {
        query._id = { $ne: excludeId }
    }
    return BookTransaction.findOne(query)
}

/* Pending / approved requests also count as the member's one reservation */
export const findOngoingReservationRequest = (userId, excludeId = null) => {
    const query = {
        userId,
        status: { $in: ["Pending", "Approved"] },
    }
    if (excludeId) {
        query._id = { $ne: excludeId }
    }
    return ReserveRequest.findOne(query)
}
