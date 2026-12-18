import React, { useEffect, useState } from 'react'
import "../AdminDashboard.css"
import axios from "axios"

function Reservations() {

    const API_URL = process.env.REACT_APP_API_URL
    const [requests, setRequests] = useState([])
    const [isLoading, setIsLoading] = useState(false)
    const [message, setMessage] = useState("")

    const loadRequests = async () => {
        try {
            const response = await axios.get(API_URL + "api/reservations/all")
            setRequests(response.data)
        }
        catch (err) {
            console.log(err)
        }
    }

    useEffect(() => {
        loadRequests()
    }, [API_URL])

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

    return (
        <div>
            <p className="dashboard-option-title">Reservation Requests</p>
            <div className="dashboard-title-line"></div>
            {message && <p className="reservation-message">{message}</p>}
            <table className="admindashboard-table">
                <tbody>
                    <tr>
                        <th>S.No</th>
                        <th>Member</th>
                        <th>Book</th>
                        <th>From</th>
                        <th>To</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                    {requests.length === 0 && (
                        <tr>
                            <td colSpan="7">No reservation requests yet.</td>
                        </tr>
                    )}
                    {requests.map((request, index) => {
                        return (
                            <tr key={request._id}>
                                <td>{index + 1}</td>
                                <td>{request.borrowerName}</td>
                                <td>{request.bookName}</td>
                                <td>{request.fromDate}</td>
                                <td>{request.toDate}</td>
                                <td>
                                    <span className={`reservation-status ${request.status.toLowerCase()}`}>
                                        {request.status}
                                    </span>
                                </td>
                                <td>
                                    {
                                        request.status === "Pending"
                                            ? <>
                                                <button className="reservation-approve" disabled={isLoading} onClick={() => act(request, "approve")}>Approve</button>
                                                <button className="reservation-reject" disabled={isLoading} onClick={() => act(request, "reject")}>Reject</button>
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
