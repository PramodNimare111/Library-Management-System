import React, { useCallback, useEffect, useState } from 'react'
import "../AdminDashboard.css"
import axios from "axios"

function Reservations() {

    const API_URL = process.env.REACT_APP_API_URL
    const [requests, setRequests] = useState([])
    const [isLoading, setIsLoading] = useState(false)
    const [message, setMessage] = useState("")

    const loadRequests = useCallback(async () => {
        try {
            const response = await axios.get(API_URL + "api/reservations/all")
            setRequests(response.data)
        }
        catch (err) {
            console.log(err)
        }
    }, [API_URL])

    useEffect(() => {
        loadRequests()
    }, [loadRequests])

    const act = async (request, action) => {
        setIsLoading(true)
        setMessage("")
        try {
            await axios.put(API_URL + `api/reservations/${request._id}/${action}`, {
                isAdmin: true
            })
            setMessage(`Request ${action === "approve" ? "approved" : "rejected"} for "${request.bookName}"`)
            await loadRequests()
        }
        catch (err) {
            const reason = err.response?.data
            setMessage(typeof reason === "string" ? reason : "Unable to update the request")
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
        if (request.bookCountAvailable <= 0) {
            return "No copies available"
        }
        if (request.isOverbooked) {
            return "Overbooked - waitlist (not enough copies)"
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
                An approved reservation holds one copy. If the member does not collect (issue) the book on the
                reservation date, the reservation expires automatically and the copy becomes available to others.
                Books are issued for 10 days from the reservation date.
            </p>

            {message && <p className="reservation-message">{message}</p>}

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
                        return (
                            <tr key={request._id} className={request.isOverbooked ? "reservation-row-conflict" : ""}>
                                <td>{index + 1}</td>
                                <td>
                                    {request.borrowerName}
                                    {request.borrowerFineDue > 0 && (
                                        <span className="reservation-fine-badge">Fine Rs.{request.borrowerFineDue} unpaid</span>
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
                                        request.status === "Pending"
                                            ? <>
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
