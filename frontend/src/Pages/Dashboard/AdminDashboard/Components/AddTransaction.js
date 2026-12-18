import React, { useCallback, useContext, useEffect, useState } from 'react'
import "../AdminDashboard.css"
import axios from "axios"
import { AuthContext } from '../../../../Context/AuthContext'
import { Dropdown } from 'semantic-ui-react'
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import moment from "moment"

/* Reservation dates are stored as MM/DD/YYYY */
const parseApiDate = (dateString) => {
    if (!dateString) return null
    const [month, day, year] = String(dateString).split("/").map(Number)
    if (!month || !day || !year) return null
    const date = new Date(year, month - 1, day)
    date.setHours(0, 0, 0, 0)
    return date
}

const startOfToday = () => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return today
}

const todayApiDate = () => moment(new Date()).format("MM/DD/YYYY")

/* An approved reservation can be turned into an issue on its reservation date */
const reservationIssueState = (reservedTransaction) => {
    if (!reservedTransaction) {
        return { canIssue: false, reason: "" }
    }
    const reserveDay = parseApiDate(reservedTransaction.fromDate)
    const today = startOfToday()
    if (!reserveDay) {
        return { canIssue: false, reason: "Invalid reservation date" }
    }
    if (reserveDay > today) {
        return {
            canIssue: false,
            reason: `This reservation can only be issued on ${reservedTransaction.fromDate}`
        }
    }
    if (reserveDay < today) {
        return {
            canIssue: false,
            reason: "The reservation date has passed and the reservation has expired"
        }
    }
    return { canIssue: true, reason: "" }
}

function AddTransaction() {

    const API_URL = process.env.REACT_APP_API_URL
    const [isLoading, setIsLoading] = useState(false)
    const [convertingReservation, setConvertingReservation] = useState(false)
    const { user } = useContext(AuthContext)

    const [borrowerId, setBorrowerId] = useState("")
    const [borrowerDetails, setBorrowerDetails] = useState(null)
    const [bookId, setBookId] = useState("")
    const [bookDetails, setBookDetails] = useState(null)
    const [recentTransactions, setRecentTransactions] = useState([])
    const [allMembers, setAllMembers] = useState([])
    const [allBooks, setAllBooks] = useState([])

    const [fromDate, setFromDate] = useState(null)
    const [fromDateString, setFromDateString] = useState(null)

    const transactionTypes = [
        { value: 'Reserved', text: 'Reserve' },
        { value: 'Issued', text: 'Issue' }
    ]

    const [transactionType, setTransactionType] = useState("")

    const loadRecentTransactions = useCallback(async () => {
        try {
            const response = await axios.get(API_URL + "api/transactions/all-transactions")
            setRecentTransactions(response.data.slice(0, 5))
        }
        catch (err) {
            console.log("Error in fetching transactions")
        }
    }, [API_URL])

    const loadBorrowerDetails = useCallback(async (id) => {
        if (!id) {
            setBorrowerDetails(null)
            return
        }
        try {
            const response = await axios.get(API_URL + "api/users/getuser/" + id)
            setBorrowerDetails(response.data)
        }
        catch (err) {
            console.log("Error in getting borrower details")
        }
    }, [API_URL])

    /* Adding a Transaction */
    const addTransaction = async (e) => {
        e.preventDefault()
        if (
            bookId === "" ||
            borrowerId === "" ||
            transactionType === "" ||
            (transactionType === "Reserved" && fromDate === null)
        ) {
            alert("Fields must not be empty")
            return
        }

        /* Issued books always start today; only reservations pick a date */
        const effectiveFromDate = transactionType === "Issued"
            ? todayApiDate()
            : fromDateString

        setIsLoading(true)
        try {
            const borrower_details = await axios.get(API_URL + "api/users/getuser/" + borrowerId)
            const book_details = await axios.get(API_URL + "api/books/getbook/" + bookId)
            const borrowerData = borrower_details.data
            const bookData = book_details.data

            if ((borrowerData.fineDue || 0) > 0) {
                alert(`Borrower has an unpaid fine of Rs.${borrowerData.fineDue}. Clear the fine before issuing or reserving books.`)
                return
            }

            const active = borrowerData.activeTransactions || []
            const activeIssued = active.find((data) => data.transactionType === "Issued" && data.transactionStatus === "Active")
            const activeReserved = active.find((data) => data.transactionType === "Reserved" && data.transactionStatus === "Active")

            if (transactionType === "Reserved" && activeReserved) {
                alert(`Borrower already has a reserved book "${activeReserved.bookName}". A member can reserve only one book at a time.`)
                return
            }
            if (transactionType === "Issued" && activeIssued) {
                alert(`Borrower already has an issued book "${activeIssued.bookName}". A member can have only one issued book at a time.`)
                return
            }

            /* Issuing the member's already-reserved book converts that
               reservation instead of taking another copy */
            const convertingReservation =
                transactionType === "Issued" &&
                activeReserved &&
                String(activeReserved.bookId) === String(bookId)

            if (!convertingReservation && !(bookData.bookCountAvailable > 0)) {
                alert("The book is not available")
                return
            }

            const transactionData = {
                bookId: bookId,
                borrowerId: borrowerId,
                borrowerName: borrowerData.userFullName,
                bookName: bookData.bookName,
                transactionType: transactionType,
                fromDate: effectiveFromDate,
                isAdmin: user.isAdmin
            }

            const response = await axios.post(API_URL + "api/transactions/add-transaction", transactionData)
            setRecentTransactions((prev) => [response.data, ...prev].slice(0, 5))
            setBorrowerId("")
            setBorrowerDetails(null)
            setBookId("")
            setBookDetails(null)
            setTransactionType("")
            setFromDate(null)
            setFromDateString(null)
            alert(response.data?.convertedFromReservation
                ? "Reserved book converted and issued successfully 🎉"
                : "Transaction was Successfull 🎉")
        }
        catch (err) {
            console.log(err)
            alert(err.response?.data || "Unable to add transaction")
        }
        finally {
            setIsLoading(false)
        }
    }

    /* Convert the member's ongoing reservation to an issued book */
    const convertReservation = async () => {
        if (!borrowerReserved || !borrowerDetails) return
        if (convertBlockMessage) {
            alert(convertBlockMessage)
            return
        }
        if (!window.confirm(`Issue "${borrowerReserved.bookName}" reserved by ${borrowerDetails.userFullName}? The reservation will be converted into an issued book due in 10 days.`)) {
            return
        }
        setConvertingReservation(true)
        try {
            await axios.put(API_URL + "api/transactions/update-transaction/" + borrowerReserved._id, {
                isAdmin: user.isAdmin,
                transactionType: "Issued"
            })
            alert("Reserved book issued successfully 🎉")
            await loadBorrowerDetails(borrowerId)
            await loadRecentTransactions()
            if (String(bookId) === String(borrowerReserved.bookId)) {
                setBookId("")
            }
            if (transactionType === "Issued") {
                setTransactionType("")
            }
        }
        catch (err) {
            console.log(err)
            alert(err.response?.data || "Unable to issue the reserved book")
        }
        finally {
            setConvertingReservation(false)
        }
    }


    /* Fetch Transactions */
    useEffect(() => {
        loadRecentTransactions()
    }, [loadRecentTransactions])


    /* Fetching borrower details */
    useEffect(() => {
        loadBorrowerDetails(borrowerId)
    }, [borrowerId, loadBorrowerDetails])


    /* Fetching members */
    useEffect(() => {
        const getMembers = async () => {
            try {
                const response = await axios.get(API_URL + "api/users/allmembers")
                const all_members = await response.data.map(member => (
                    { value: `${member?._id}`, text: `${member?.userType === "Student" ? `${member?.userFullName}[${member?.admissionId}]` : `${member?.userFullName}[${member?.employeeId}]`}` }
                ))
                setAllMembers(all_members)
            }
            catch (err) {
                console.log(err)
            }
        }
        getMembers()
    }, [API_URL])


    /* Fetching books */
    useEffect(() => {
        const getallBooks = async () => {
            const response = await axios.get(API_URL + "api/books/allbooks")
            const allbooks = await response.data.map(book => (
                { value: `${book._id}`, text: `${book.bookName}` }
            ))
            setAllBooks(allbooks)
        }
        getallBooks()
    }, [API_URL])


    /* Fetching selected book details (available copies) */
    useEffect(() => {
        const getBookDetails = async () => {
            try {
                if (bookId !== "") {
                    const response = await axios.get(API_URL + "api/books/getbook/" + bookId)
                    setBookDetails(response.data)
                }
                else {
                    setBookDetails(null)
                }
            }
            catch (err) {
                console.log("Error in getting book details")
            }
        }
        getBookDetails()
    }, [API_URL, bookId])


    const reservedCopies = bookDetails?.transactions?.filter((data) => {
        return data.transactionType === "Reserved" && data.transactionStatus === "Active"
    }).length || 0

    const activeTransactions = borrowerDetails?.activeTransactions || []
    const borrowerIssued = activeTransactions.find((data) =>
        data.transactionType === "Issued" && data.transactionStatus === "Active"
    )
    const borrowerReserved = activeTransactions.find((data) =>
        data.transactionType === "Reserved" && data.transactionStatus === "Active"
    )
    const fineDue = borrowerDetails?.fineDue || 0
    const borrowerHasFine = fineDue > 0
    const reservedIssueState = reservationIssueState(borrowerReserved)

    let convertBlockMessage = ""
    if (borrowerReserved) {
        if (borrowerHasFine) {
            convertBlockMessage = `Borrower has an unpaid fine of Rs.${fineDue}`
        }
        else if (borrowerIssued) {
            convertBlockMessage = `Borrower already has an issued book "${borrowerIssued.bookName}" - return it before issuing another`
        }
        else if (!reservedIssueState.canIssue) {
            convertBlockMessage = reservedIssueState.reason
        }
    }

    const selectedBookIsReserved =
        transactionType === "Issued" &&
        bookId !== "" &&
        borrowerReserved &&
        String(borrowerReserved.bookId) === String(bookId)

    let submitBlockReason = ""
    if (borrowerHasFine) {
        submitBlockReason = `Borrower has an unpaid fine of Rs.${fineDue}`
    }
    else if (transactionType === "Reserved" && borrowerReserved) {
        submitBlockReason = `Borrower already has a reserved book "${borrowerReserved.bookName}" - a member can reserve only one book at a time`
    }
    else if (transactionType === "Issued" && borrowerIssued) {
        submitBlockReason = `Borrower already has an issued book "${borrowerIssued.bookName}" - a member can have only one issued book at a time`
    }
    else if (selectedBookIsReserved && !reservedIssueState.canIssue) {
        submitBlockReason = reservedIssueState.reason
    }

    return (
        <div>
            <p className="dashboard-option-title">Add a Transaction</p>
            <div className="dashboard-title-line"></div>
            <form className='transaction-form' onSubmit={addTransaction}>
                <label className="transaction-form-label" htmlFor="borrowerId">Borrower<span className="required-field">*</span></label><br />
                <div className='semanticdropdown'>
                    <Dropdown
                        placeholder='Select Member'
                        fluid
                        search
                        selection
                        value={borrowerId}
                        options={allMembers}
                        onChange={(event, data) => setBorrowerId(data.value)}
                    />
                </div>
                <table className="admindashboard-table shortinfo-table" style={borrowerId === "" || !borrowerDetails ? { display: "none" } : {}}>
                    <tbody>
                        <tr>
                            <th>Name</th>
                            <th>Issued</th>
                            <th>Reserved</th>
                            <th>Points</th>
                            <th>Fine Due</th>
                        </tr>
                        <tr>
                            <td>{borrowerDetails?.userFullName}</td>
                            <td>{activeTransactions.filter((data) => {
                                return data.transactionType === "Issued" && data.transactionStatus === "Active"
                            }).length}
                            </td>
                            <td>{activeTransactions.filter((data) => {
                                return data.transactionType === "Reserved" && data.transactionStatus === "Active"
                            }).length}
                            </td>
                            <td>{borrowerDetails?.points ?? 0}</td>
                            <td style={borrowerHasFine ? { color: "rgb(234, 68, 74)", fontWeight: "700" } : {}}>
                                {borrowerHasFine ? `Rs.${fineDue}` : "0"}
                            </td>
                        </tr>
                    </tbody>
                </table>
                {borrowerHasFine && (
                    <p className="fine-warning-text" style={{ margin: "10px 0" }}>
                        {borrowerDetails.userFullName} has an unpaid fine of Rs.{fineDue}.
                        Books cannot be issued or reserved for this member until the fine is paid.
                    </p>
                )}
                {borrowerReserved && (
                    <div className="ongoing-reservation-box">
                        <p>
                            <b>Ongoing reservation:</b> {borrowerReserved.bookName} &nbsp;|&nbsp;
                            Reserve Date: <b>{borrowerReserved.fromDate}</b> &nbsp;|&nbsp;
                            Due after issue: <b>{borrowerReserved.toDate}</b>
                        </p>
                        <p className="ongoing-reservation-note">
                            This member already holds a reservation for this book. Issue it from here to convert the
                            reservation into an issued book (no extra copy is used).
                        </p>
                        {convertBlockMessage && (
                            <p className="ongoing-reservation-blocked">{convertBlockMessage}</p>
                        )}
                        <button
                            type="button"
                            className="reservation-issue"
                            disabled={isLoading || convertingReservation || convertBlockMessage !== ""}
                            title={convertBlockMessage || "Issue the reserved book to this member"}
                            onClick={convertReservation}
                        >
                            {convertingReservation ? "Issuing..." : "Issue Reserved Book"}
                        </button>
                    </div>
                )}
                <table className="admindashboard-table shortinfo-table" style={borrowerId === "" || !borrowerDetails ? { display: "none" } : {}}>
                    <tbody>
                        <tr>
                            <th>Book-Name</th>
                            <th>Transaction</th>
                            <th>From Date<br /><span style={{ fontSize: "10px" }}>[MM/DD/YYYY]</span></th>
                            <th>Due Date<br /><span style={{ fontSize: "10px" }}>[+10 days]</span></th>
                            <th>Fine</th>
                        </tr>
                        {
                            activeTransactions.filter((data) => { return data.transactionStatus === "Active" }).map((data, index) => {
                                return (
                                    <tr key={index}>
                                        <td>{data.bookName}</td>
                                        <td>{data.transactionType}</td>
                                        <td>{data.fromDate}</td>
                                        <td>{data.toDate}</td>
                                        <td>{(Math.floor((Date.parse(moment(new Date()).format("MM/DD/YYYY")) - Date.parse(data.toDate)) / 86400000)) <= 0 ? 0 : (Math.floor((Date.parse(moment(new Date()).format("MM/DD/YYYY")) - Date.parse(data.toDate)) / 86400000)) * 10}</td>
                                    </tr>
                                )
                            })
                        }
                    </tbody>
                </table>

                <label className="transaction-form-label" htmlFor="bookName">Book Name<span className="required-field">*</span></label><br />
                <div className='semanticdropdown'>
                    <Dropdown
                        placeholder='Select a Book'
                        fluid
                        search
                        selection
                        options={allBooks}
                        value={bookId}
                        onChange={(event, data) => setBookId(data.value)}
                    />
                </div>
                <table className="admindashboard-table shortinfo-table" style={bookId === "" || !bookDetails ? { display: "none" } : {}}>
                    <tbody>
                        <tr>
                            <th>Available Copies</th>
                            <th>Reserved</th>
                        </tr>
                        <tr>
                            <td style={{ fontWeight: "700", color: bookDetails?.bookCountAvailable > 0 ? "green" : "rgb(234, 68, 74)" }}>
                                {bookDetails?.bookCountAvailable ?? "—"}
                            </td>
                            <td>{bookDetails ? reservedCopies : "—"}</td>
                        </tr>
                    </tbody>
                </table>
                {selectedBookIsReserved && (
                    <p className="conversion-note">
                        <b>{borrowerDetails?.userFullName}</b> already reserved this book. Submitting an Issue will
                        convert that reservation into an issued book (no extra copy needed).
                    </p>
                )}

                <label className="transaction-form-label" htmlFor="transactionType">Transaction Type<span className="required-field">*</span></label><br />
                <div className='semanticdropdown'>
                    <Dropdown
                        placeholder='Select Transaction'
                        fluid
                        selection
                        value={transactionType}
                        options={transactionTypes}
                        onChange={(event, data) => setTransactionType(data.value)}
                    />
                </div>
                <br />

                {transactionType === "Reserved" && (
                    <>
                        <label className="transaction-form-label" htmlFor="from-date">Reservation Date<span className="required-field">*</span></label><br />
                        <DatePicker
                            className="date-picker"
                            placeholderText="MM/DD/YYYY"
                            selected={fromDate}
                            onChange={(date) => { setFromDate(date); setFromDateString(moment(date).format("MM/DD/YYYY")) }}
                            minDate={new Date()}
                            dateFormat="MM/dd/yyyy"
                        />
                        {fromDate && (
                            <p className="transaction-due-note">
                                Book will be due on <b>{moment(fromDate).add(10, "days").format("MM/DD/YYYY")}</b> (10 day loan period).
                            </p>
                        )}
                    </>
                )}
                {transactionType === "Issued" && (
                    <p className="transaction-due-note">
                        Issue date: <b>{todayApiDate()}</b> (today) — book will be due on{" "}
                        <b>{moment().add(10, "days").format("MM/DD/YYYY")}</b> (10 day loan period).
                    </p>
                )}

                {submitBlockReason && !borrowerHasFine && submitBlockReason !== convertBlockMessage && (
                    <p className="fine-warning-text" style={{ margin: "10px 0" }}>
                        {submitBlockReason}
                    </p>
                )}

                <input
                    className="transaction-form-submit"
                    type="submit"
                    value="SUBMIT"
                    disabled={isLoading || convertingReservation || submitBlockReason !== ""}
                    title={submitBlockReason}
                ></input>
            </form>
            <p className="dashboard-option-title">Recent Transactions</p>
            <div className="dashboard-title-line"></div>
            <table className="admindashboard-table">
                <tbody>
                    <tr>
                        <th>S.No</th>
                        <th>Book Name</th>
                        <th>Borrower Name</th>
                        <th>Date</th>
                    </tr>
                    {
                        recentTransactions.map((transaction, index) => {
                            return (
                                <tr key={index}>
                                    <td>{index + 1}</td>
                                    <td>{transaction.bookName}</td>
                                    <td>{transaction.borrowerName}</td>
                                    <td>{transaction.updatedAt.slice(0, 10)}</td>
                                </tr>
                            )
                        })
                    }
                </tbody>
            </table>
        </div>
    )
}

export default AddTransaction
