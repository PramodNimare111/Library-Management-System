import React, { useCallback, useEffect, useState } from 'react'
import "../AdminDashboard.css"
import axios from "axios"
import { isFutureApiDate } from "../../../../utils/dateUtils"

function Reservations() {

    const API_URL = process.env.REACT_APP_API_URL
    const [requests, setRequests] = useState([])
    const [isLoading, setIsLoading] = useState(false)
    const [message, setMessage] = useState({ text: "", type: "" })

    const loadRequests = useCallback(async () => {
        try {
            const response = await axios.get(API_URL + "api/reservations/all")
            setRequests(Array.isArray(response.data) ? response.data : [])
        }
        catch (err) {
            setMessage({
                text: "Reservation requests could not be loaded right now.",
                type: "error"
            })
        }
    }, [API_URL])

    useEffect(() => {
        loadRequests()
    }, [loadRequests])

    const act = async (request, action) => {
        if (
            action === "reject" &&
            !window.confirm(`Reject the reservation request for "${request.bookName}"?`)
        ) {
            return
        }
        setIsLoading(true)
        setMessage({ text: "", type: "" })
        try {
            await axios.put(API_URL + `api/reservations/${request._id}/${action}`, {})
            setMessage({
                text: `Request ${action === "approve" ? "approved" : "rejected"} for "${request.bookName}".`,
                type: "success"
            })
            await loadRequests()
        }
        catch (err) {
            const reason = err.response?.data
            setMessage({
                text: typeof reason === "string" ? reason : "Unable to update the request.",
                type: "error"
            })
        }
        setIsLoading(false)
    }

    const issueBook = async (request) => {
        if (
            !window.confirm(
                `Issue "${request.bookName}" to ${request.borrowerName}? The reservation will become a 10-day loan starting today.`
            )
        ) {
            return
        }
        setIsLoading(true)
        setMessage({ text: "", type: "" })
        try {
            const response = await axios.put(API_URL + `api/reservations/${request._id}/issue`, {})
            setMessage({
                text: response.data?.message || `"${request.bookName}" issued successfully.`,
                type: "success"
            })
            await loadRequests()
        }
        catch (err) {
            const reason = err.response?.data
            setMessage({
                text: typeof reason === "string" ? reason : "Unable to issue the reserved book.",
                type: "error"
            })
        }
        setIsLoading(false)
    }

    /* Books where pending requests outnumber the copies on the shelf */
    const conflicts = (() => {
        const map = {}
        requests.forEach((request) => {
            if (request.status === "Pending" && request.pendingForBook > request.bookCountAvailable) {
                map[request.bookId] = {
                    bookId: request.bookId,
                    bookName: request.bookName,
                    pending: request.pendingForBook,
                    available: request.bookCountAvailable
                }
            }
        })
        return Object.values(map)
    })()

    const approveBlockReason = (request) => {
        if (request.borrowerFineDue > 0) {
            return `Borrower has an unpaid fine of Rs.${request.borrowerFineDue}`
        }
        if (request.borrowerHasReserved) {
            return "Borrower already has a reserved book - only one reservation per member"
        }
        if (request.bookCountAvailable <= 0) {
            return "No copies available"
        }
        if (request.isOverbooked) {
            return "Overbooked - waitlist (not enough copies)"
        }
        return ""
    }

    const issueBlockReason = (request) => {
        if (request.borrowerFineDue > 0) {
            return `Borrower has an unpaid fine of Rs.${request.borrowerFineDue}`
        }
        if (request.borrowerHasIssued) {
            return "Borrower already has an issued book - return it before issuing another"
        }
        if (isFutureApiDate(request.reserveDate)) {
            return `This reservation can only be issued on ${request.reserveDate}`
        }
        return ""
    }

    return (
        <div>
            <div className="reservations-header">
                <p className="dashboard-option-title">Reservation Requests</p>
                <button className="reservation-refresh" onClick={loadRequests} disabled={isLoading}>Refresh</button>
            </div>
            <div className="dashboard-title-line"></div>

            {conflicts.length > 0 && (
                <div className="reservation-conflict-box">
                    <p><b>⚠ Overbooking conflict</b> — more pending requests than available copies:</p>
                    <ul>
                        {conflicts.map((conflict) => (
                            <li key={conflict.bookId}>
                                <b>{conflict.bookName}</b>: {conflict.pending} pending request(s) but only {conflict.available} copy/copies available
                            </li>
                        ))}
                    </ul>
                    <p className="reservation-conflict-tip">
                        Solution: approve requests in order (oldest first) until the copies run out, and reject the rest.
                        Rows marked <b>Overbooked</b> are on the waitlist and cannot be approved until a copy frees up
                        (e.g. a reservation is rejected/expires or a book is returned).
                    </p>
                </div>
            )}

            <p className="reservation-note">
                <b>Flow:</b> Approve a pending request (holds one copy) → on the reservation date click <b>Issue Book</b>
                to hand the book to the member (due 10 days later). If the book is not issued on the reservation date,
                the reservation expires automatically and the copy becomes available to others.
                A member can have only one reserved and one issued book at a time.
            </p>

            {message.text && (
                <p
                    className={`reservation-message ${message.type === "error" ? "error" : ""}`}
                    role={message.type === "error" ? "alert" : "status"}
                >
                    {message.text}
                </p>
            )}

            <table className="admindashboard-table">
                <tbody>
                    <tr>
                        <th>S.No</th>
                        <th>Member</th>
                        <th>Book</th>
                        <th>Reserve Date</th>
                        <th>Copies Available</th>
                        <th>Pending</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                    {requests.length === 0 && (
                        <tr>
                            <td colSpan="8">No reservation requests yet.</td>
                        </tr>
                    )}
                    {requests.map((request, index) => {
                        const blockReason = request.status === "Pending" ? approveBlockReason(request) : ""
                        const issueReason = request.status === "Approved" ? issueBlockReason(request) : ""
                        return (
                            <tr key={request._id} className={request.isOverbooked ? "reservation-row-conflict" : ""}>
                                <td>{index + 1}</td>
                                <td>
                                    {request.borrowerName}
                                    {request.borrowerFineDue > 0 && (
                                        <span className="reservation-fine-badge">Fine Rs.{request.borrowerFineDue} unpaid</span>
                                    )}
                                    {request.status === "Pending" && request.borrowerHasReserved && (
                                        <span className="reservation-active-badge">Already has a reserved book</span>
                                    )}
                                    {request.status === "Approved" && request.borrowerHasIssued && (
                                        <span className="reservation-active-badge">Already has an issued book</span>
                                    )}
                                </td>
                                <td>{request.bookName}</td>
                                <td>{request.reserveDate}</td>
                                <td>
                                    <span className={request.bookCountAvailable <= 0 ? "reservation-avail none" : "reservation-avail"}>
                                        {request.bookCountAvailable} {request.bookCountAvailable === 1 ? "copy" : "copies"}
                                    </span>
                                </td>
                                <td>
                                    {request.pendingForBook}
                                    {request.status === "Pending" && request.pendingPosition && (
                                        <span className="reservation-position"> (#{request.pendingPosition} in queue)</span>
                                    )}
                                </td>
                                <td>
                                    <span className={`reservation-status ${request.status.toLowerCase()}`}>
                                        {request.status}
                                    </span>
                                    {request.isOverbooked && (
                                        <span className="reservation-conflict-badge">Overbooked</span>
                                    )}
                                    {request.adminMessage && request.status !== "Pending" && (
                                        <span className="reservation-adminmsg">{request.adminMessage}</span>
                                    )}
                                </td>
                                <td>
                                    {
                                        request.status === "Pending" ? <>
                                            <button
                                                className="reservation-approve"
                                                disabled={isLoading || blockReason !== ""}
                                                title={blockReason}
                                                onClick={() => act(request, "approve")}
                                            >
                                                Approve
                                            </button>
                                            <button
                                                className="reservation-reject"
                                                disabled={isLoading}
                                                onClick={() => act(request, "reject")}
                                            >
                                                Reject
                                            </button>
                                        </>
                                            : request.status === "Approved" ? (
                                                <button
                                                    className="reservation-issue"
                                                    disabled={isLoading || issueReason !== ""}
                                                    title={issueReason || "Issue the reserved book to this member"}
                                                    onClick={() => issueBook(request)}
                                                >
                                                    Issue Book
                                                </button>
                                            )
                                                : "—"
                                    }
                                </td>
                            </tr>
                        )
                    })}
                </tbody>
            </table>
        </div>
    )
}

export default Reservations
