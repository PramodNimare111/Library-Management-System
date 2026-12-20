import React, { useCallback, useEffect, useState } from "react";
import "../AdminDashboard.css";
import axios from "axios";
import DashboardSelect from "./DashboardSelect";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import {
  addDaysApiDate,
  formatDdMmYyyy,
  formatIsoDate,
  formatPenaltyPoints,
  parseApiDate,
  todayApiDate,
} from "../../../../utils/dateUtils";

const errorText = (err, fallback) => {
  const data = err?.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  return fallback;
};

const startOfToday = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

/* An approved reservation can be turned into an issue on its reservation date */
const reservationIssueState = (reservedTransaction) => {
  if (!reservedTransaction) {
    return { canIssue: false, reason: "" };
  }
  const reserveDay = parseApiDate(reservedTransaction.fromDate);
  const today = startOfToday();
  if (!reserveDay) {
    return { canIssue: false, reason: "Invalid reservation date" };
  }
  if (reserveDay > today) {
    return {
      canIssue: false,
      reason: `This reservation can only be issued on ${reservedTransaction.fromDate}`,
    };
  }
  if (reserveDay < today) {
    return {
      canIssue: false,
      reason: "The reservation date has passed and the reservation has expired",
    };
  }
  return { canIssue: true, reason: "" };
};

function AddTransaction() {
  const API_URL = process.env.REACT_APP_API_URL;
  const [isLoading, setIsLoading] = useState(false);
  const [convertingReservation, setConvertingReservation] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [convertedReservation, setConvertedReservation] = useState(null);

  const [borrowerId, setBorrowerId] = useState("");
  const [borrowerDetails, setBorrowerDetails] = useState(null);
  const [bookId, setBookId] = useState("");
  const [bookDetails, setBookDetails] = useState(null);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [allMembers, setAllMembers] = useState([]);
  const [allBooks, setAllBooks] = useState([]);

  const [fromDate, setFromDate] = useState(null);
  const [fromDateString, setFromDateString] = useState(null);
  const [transactionType, setTransactionType] = useState("");

  const transactionTypes = [
    { value: "Reserved", text: "Reserve" },
    { value: "Issued", text: "Issue" },
  ];

  const loadRecentTransactions = useCallback(async () => {
    try {
      const response = await axios.get(
        API_URL + "api/transactions/all-transactions"
      );
      setRecentTransactions((response.data || []).slice(0, 5));
    } catch (err) {
      setMessage({
        type: "error",
        text: "Recent transactions could not be loaded right now.",
      });
    }
  }, [API_URL]);

  const loadBorrowerDetails = useCallback(
    async (id) => {
      if (!id) {
        setBorrowerDetails(null);
        return;
      }
      try {
        const response = await axios.get(
          API_URL + "api/users/getuser/" + id
        );
        setBorrowerDetails(response.data);
      } catch (err) {
        setBorrowerDetails(null);
        setMessage({
          type: "error",
          text: errorText(err, "Unable to load the borrower details."),
        });
      }
    },
    [API_URL]
  );

  /* Adding a Transaction */
  const addTransaction = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });
    if (
      bookId === "" ||
      borrowerId === "" ||
      transactionType === "" ||
      (transactionType === "Reserved" && !fromDateString)
    ) {
      setMessage({
        type: "error",
        text: "Please fill every required field before submitting.",
      });
      return;
    }

    setIsLoading(true);
    try {
      const borrower_details = await axios.get(
        API_URL + "api/users/getuser/" + borrowerId
      );
      const book_details = await axios.get(
        API_URL + "api/books/getbook/" + bookId
      );
      const borrowerData = borrower_details.data;
      const bookData = book_details.data;

      if ((borrowerData.fineDue || 0) > 0) {
        setMessage({
          type: "error",
          text: `Borrower has an unpaid fine of Rs.${borrowerData.fineDue}. Clear the fine before issuing or reserving books.`,
        });
        return;
      }

      const active = borrowerData.activeTransactions || [];
      const activeIssued = active.find(
        (data) =>
          data.transactionType === "Issued" &&
          data.transactionStatus === "Active"
      );
      const activeReserved = active.find(
        (data) =>
          data.transactionType === "Reserved" &&
          data.transactionStatus === "Active"
      );

      if (transactionType === "Reserved" && activeReserved) {
        setMessage({
          type: "error",
          text: `Borrower already has a reserved book "${activeReserved.bookName}". A member can reserve only one book at a time.`,
        });
        return;
      }
      if (transactionType === "Issued" && activeIssued) {
        setMessage({
          type: "error",
          text: `Borrower already has an issued book "${activeIssued.bookName}". A member can have only one issued book at a time.`,
        });
        return;
      }

      /* Issuing the member's already-reserved book converts that
         reservation instead of taking another copy */
      const converting =
        transactionType === "Issued" &&
        activeReserved &&
        String(activeReserved.bookId) === String(bookId);

      if (!converting && !(bookData.bookCountAvailable > 0)) {
        setMessage({ type: "error", text: "The book is not available." });
        return;
      }

      const transactionData = {
        bookId,
        borrowerId,
        transactionType,
        ...(transactionType === "Reserved" ? { fromDate: fromDateString } : {}),
      };

      const response = await axios.post(
        API_URL + "api/transactions/add-transaction",
        transactionData
      );
      setRecentTransactions((prev) =>
        [response.data, ...prev].slice(0, 5)
      );
      setBorrowerId("");
      setBorrowerDetails(null);
      setBookId("");
      setBookDetails(null);
      setTransactionType("");
      setFromDate(null);
      setFromDateString(null);
      setConvertedReservation(null);
      setMessage({
        type: "success",
        text: response.data?.convertedFromReservation
          ? "Reserved book converted and issued successfully."
          : `${
              transactionType === "Reserved" ? "Reservation" : "Issue"
            } recorded successfully.`,
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: errorText(err, "Unable to add the transaction."),
      });
    } finally {
      setIsLoading(false);
    }
  };

  /* Convert the member's ongoing reservation to an issued book */
  const convertReservation = async () => {
    if (!borrowerReserved || !borrowerDetails) return;
    if (convertBlockMessage) {
      setMessage({ type: "error", text: convertBlockMessage });
      return;
    }
    const reserved = borrowerReserved;
    const borrowerName = borrowerDetails.userFullName;
    if (
      !window.confirm(
        `Issue "${reserved.bookName}" reserved by ${borrowerName}? The reservation will be converted into an issued book due in 10 days.`
      )
    ) {
      return;
    }
    setConvertingReservation(true);
    setMessage({ type: "", text: "" });
    try {
      await axios.put(
        API_URL + "api/transactions/update-transaction/" + reserved._id,
        { transactionType: "Issued" }
      );
      const dueDate = addDaysApiDate(todayApiDate(), 10);
      setConvertedReservation({
        bookId: String(reserved.bookId),
        bookName: reserved.bookName,
        borrowerName,
        dueDate,
      });
      /* Show the completed conversion in the form instead of leaving the
         Book / Transaction fields blank */
      setBookId(String(reserved.bookId));
      setTransactionType("Issued");
      await loadBorrowerDetails(borrowerId);
      await loadRecentTransactions();
    } catch (err) {
      setMessage({
        type: "error",
        text: errorText(err, "Unable to issue the reserved book."),
      });
    } finally {
      setConvertingReservation(false);
    }
  };

  /* Fetch Transactions */
  useEffect(() => {
    loadRecentTransactions();
  }, [loadRecentTransactions]);

  /* Fetching borrower details */
  useEffect(() => {
    loadBorrowerDetails(borrowerId);
  }, [borrowerId, loadBorrowerDetails]);

  /* Fetching members */
  useEffect(() => {
    let cancelled = false;
    const getMembers = async () => {
      try {
        const response = await axios.get(API_URL + "api/users/allmembers");
        if (!cancelled) {
          setAllMembers(
            (response.data || []).map((member) => ({
              value: `${member?._id}`,
              text: `${
                member?.userType === "Student"
                  ? `${member?.userFullName}[${member?.admissionId}]`
                  : `${member?.userFullName}[${member?.employeeId}]`
              }`,
            }))
          );
        }
      } catch (err) {
        if (!cancelled) {
          setMessage({
            type: "error",
            text: "Members could not be loaded right now.",
          });
        }
      }
    };
    getMembers();
    return () => {
      cancelled = true;
    };
  }, [API_URL]);

  /* Fetching books */
  useEffect(() => {
    let cancelled = false;
    const getallBooks = async () => {
      try {
        const response = await axios.get(API_URL + "api/books/allbooks");
        if (!cancelled) {
          setAllBooks(
            (response.data || []).map((book) => ({
              value: `${book._id}`,
              text: `${book.bookName}`,
            }))
          );
        }
      } catch (err) {
        if (!cancelled) {
          setMessage({
            type: "error",
            text: "Books could not be loaded right now.",
          });
        }
      }
    };
    getallBooks();
    return () => {
      cancelled = true;
    };
  }, [API_URL]);

  /* Fetching selected book details (available copies) */
  useEffect(() => {
    let cancelled = false;
    const getBookDetails = async () => {
      if (bookId === "") {
        setBookDetails(null);
        return;
      }
      try {
        const response = await axios.get(
          API_URL + "api/books/getbook/" + bookId
        );
        if (!cancelled) setBookDetails(response.data);
      } catch (err) {
        if (!cancelled) setBookDetails(null);
      }
    };
    getBookDetails();
    return () => {
      cancelled = true;
    };
  }, [API_URL, bookId]);

  const reservedCopies = bookDetails?.activeReservedCount || 0;

  const activeTransactions = borrowerDetails?.activeTransactions || [];
  const borrowerIssued = activeTransactions.find(
    (data) =>
      data.transactionType === "Issued" && data.transactionStatus === "Active"
  );
  const borrowerReserved = activeTransactions.find(
    (data) =>
      data.transactionType === "Reserved" && data.transactionStatus === "Active"
  );
  const fineDue = borrowerDetails?.fineDue || 0;
  const borrowerHasFine = fineDue > 0;
  const reservedIssueState = reservationIssueState(borrowerReserved);

  let convertBlockMessage = "";
  if (borrowerReserved) {
    if (borrowerHasFine) {
      convertBlockMessage = `Borrower has an unpaid fine of Rs.${fineDue}`;
    } else if (borrowerIssued) {
      convertBlockMessage = `Borrower already has an issued book "${borrowerIssued.bookName}" - return it before issuing another`;
    } else if (!reservedIssueState.canIssue) {
      convertBlockMessage = reservedIssueState.reason;
    }
  }

  const selectedBookIsReserved =
    transactionType === "Issued" &&
    bookId !== "" &&
    borrowerReserved &&
    String(borrowerReserved.bookId) === String(bookId);

  let submitBlockReason = "";
  if (borrowerHasFine) {
    submitBlockReason = `Borrower has an unpaid fine of Rs.${fineDue}`;
  } else if (transactionType === "Reserved" && borrowerReserved) {
    submitBlockReason = `Borrower already has a reserved book "${borrowerReserved.bookName}" - a member can reserve only one book at a time`;
  } else if (transactionType === "Issued" && borrowerIssued) {
    submitBlockReason = `Borrower already has an issued book "${borrowerIssued.bookName}" - a member can have only one issued book at a time`;
  } else if (selectedBookIsReserved && !reservedIssueState.canIssue) {
    submitBlockReason = reservedIssueState.reason;
  } else if (
    transactionType === "Reserved" &&
    bookDetails &&
    bookId !== "" &&
    !(bookDetails.bookCountAvailable > 0)
  ) {
    submitBlockReason =
      "No copies available right now - use the member reservation request waitlist instead";
  } else if (
    transactionType === "Issued" &&
    bookDetails &&
    bookId !== "" &&
    !(bookDetails.bookCountAvailable > 0) &&
    !selectedBookIsReserved
  ) {
    submitBlockReason = "The book is not available";
  }

  const showBorrowerTables = borrowerId !== "" && borrowerDetails;

  const selectBorrower = (value) => {
    setBorrowerId(value);
    setConvertedReservation(null);
  };

  const selectBook = (value) => {
    setBookId(value);
    setConvertedReservation(null);
  };

  return (
    <div>
      <p className="dashboard-option-title">Add a Transaction</p>
      <div className="dashboard-title-line"></div>
      <form className="transaction-form" onSubmit={addTransaction} noValidate>
        <label className="transaction-form-label" htmlFor="borrowerId">
          Borrower<span className="required-field">*</span>
        </label>
        <div className="semanticdropdown">
          <DashboardSelect
            id="borrowerId"
            placeholder="Select member"
            search
            value={borrowerId}
            options={allMembers}
            onChange={selectBorrower}
            ariaLabel="Select borrower"
          />
        </div>
        <table
          className="admindashboard-table shortinfo-table"
          style={showBorrowerTables ? {} : { display: "none" }}
        >
          <tbody>
            <tr>
              <th>Name</th>
              <th>Issued</th>
              <th>Reserved</th>
              <th>Penalty Points</th>
              <th>Fine Due</th>
            </tr>
            <tr>
              <td>{borrowerDetails?.userFullName}</td>
              <td>
                {
                  activeTransactions.filter(
                    (data) =>
                      data.transactionType === "Issued" &&
                      data.transactionStatus === "Active"
                  ).length
                }
              </td>
              <td>
                {
                  activeTransactions.filter(
                    (data) =>
                      data.transactionType === "Reserved" &&
                      data.transactionStatus === "Active"
                  ).length
                }
              </td>
              <td>{borrowerDetails?.points ?? 0}</td>
              <td
                style={
                  borrowerHasFine
                    ? { color: "rgb(234, 68, 74)", fontWeight: "700" }
                    : {}
                }
              >
                {borrowerHasFine ? `Rs.${fineDue}` : "0"}
              </td>
            </tr>
          </tbody>
        </table>
        {borrowerHasFine && (
          <p className="fine-warning-text" style={{ margin: "10px 0" }}>
            {borrowerDetails.userFullName} has an unpaid fine of Rs.{fineDue}.
            Books cannot be issued or reserved for this member until the fine is
            paid.
          </p>
        )}
        {borrowerReserved && (
          <div className="ongoing-reservation-box">
            <p>
              <b>Ongoing reservation:</b> {borrowerReserved.bookName} &nbsp;|&nbsp;
              Reserve Date: <b>{borrowerReserved.fromDate}</b> &nbsp;|&nbsp; Due
              after issue: <b>{borrowerReserved.toDate}</b>
            </p>
            <p className="ongoing-reservation-note">
              This member already holds a reservation for this book. Issue it
              from here to convert the reservation into an issued book (no
              extra copy is used).
            </p>
            {convertBlockMessage && (
              <p className="ongoing-reservation-blocked">{convertBlockMessage}</p>
            )}
            <button
              type="button"
              className="reservation-issue"
              disabled={
                isLoading || convertingReservation || convertBlockMessage !== ""
              }
              title={convertBlockMessage || "Issue the reserved book to this member"}
              onClick={convertReservation}
            >
              {convertingReservation
                ? "Issuing..."
                : "Issue Reserved Book"}
            </button>
          </div>
        )}
        <table
          className="admindashboard-table shortinfo-table"
          style={showBorrowerTables ? {} : { display: "none" }}
        >
          <tbody>
            <tr>
              <th>Book-Name</th>
              <th>Transaction</th>
              <th>
                From Date
                <br />
                <span style={{ fontSize: "10px" }}>[DD/MM/YYYY]</span>
              </th>
              <th>
                Due Date
                <br />
                <span style={{ fontSize: "10px" }}>[+10 days]</span>
              </th>
              <th>Penalty Points</th>
            </tr>
            {activeTransactions
              .filter((data) => data.transactionStatus === "Active")
              .map((data, index) => (
                <tr key={data._id || index}>
                  <td>{data.bookName}</td>
                  <td>{data.transactionType}</td>
                  <td>{data.fromDate}</td>
                  <td>{data.toDate}</td>
                  <td>{formatPenaltyPoints(data.toDate)}</td>
                </tr>
              ))}
          </tbody>
        </table>

        <label className="transaction-form-label" htmlFor="bookName">
          Book Name<span className="required-field">*</span>
        </label>
        <div className="semanticdropdown">
          <DashboardSelect
            id="bookName"
            placeholder="Select a book"
            search
            options={allBooks}
            value={bookId}
            onChange={selectBook}
            ariaLabel="Select a book"
          />
        </div>
        <table
          className="admindashboard-table shortinfo-table"
          style={bookId !== "" && bookDetails ? {} : { display: "none" }}
        >
          <tbody>
            <tr>
              <th>Available Copies</th>
              <th>Reserved</th>
            </tr>
            <tr>
              <td
                style={{
                  fontWeight: "700",
                  color:
                    bookDetails?.bookCountAvailable > 0
                      ? "green"
                      : "rgb(234, 68, 74)",
                }}
              >
                {bookDetails?.bookCountAvailable ?? "—"}
              </td>
              <td>{bookDetails ? reservedCopies : "—"}</td>
            </tr>
          </tbody>
        </table>
        {selectedBookIsReserved && (
          <p className="conversion-note">
            <b>{borrowerDetails?.userFullName}</b> already reserved this book.
            Submitting an Issue will convert that reservation into an issued
            book (no extra copy needed).
          </p>
        )}

        <label className="transaction-form-label" htmlFor="transactionType">
          Transaction Type<span className="required-field">*</span>
        </label>
        <div className="semanticdropdown">
          <DashboardSelect
            id="transactionType"
            placeholder="Select transaction"
            options={transactionTypes}
            value={transactionType}
            onChange={setTransactionType}
            ariaLabel="Select transaction type"
          />
        </div>

        {transactionType === "Reserved" && (
          <>
            <label className="transaction-form-label" htmlFor="from-date">
              Reservation Date<span className="required-field">*</span>
            </label>
            <DatePicker
              id="from-date"
              className="date-picker"
              placeholderText="DD/MM/YYYY"
              selected={fromDate}
              onChange={(date) => {
                setFromDate(date);
                setFromDateString(formatDdMmYyyy(date));
              }}
              minDate={new Date()}
              dateFormat="dd/MM/yyyy"
            />
            {fromDate && (
              <p className="transaction-due-note">
                Book will be due on <b>{addDaysApiDate(fromDateString, 10)}</b>{" "}
                (10 day loan period).
              </p>
            )}
          </>
        )}
        {transactionType === "Issued" && (
          <p className="transaction-due-note">
            Issue date: <b>{todayApiDate()}</b> (today) — book will be due on{" "}
            <b>{addDaysApiDate(todayApiDate(), 10)}</b> (10 day loan period).
          </p>
        )}

        {submitBlockReason && !convertedReservation && (
          <p className="fine-warning-text" style={{ margin: "10px 0" }}>
            {submitBlockReason}
          </p>
        )}

        {convertedReservation && (
          <p className="conversion-note conversion-complete-note" role="status">
            <b>Reservation converted:</b> "{convertedReservation.bookName}" was
            issued to <b>{convertedReservation.borrowerName}</b>. Due on{" "}
            <b>{convertedReservation.dueDate}</b>. No further transaction is
            needed for this member - select another borrower to continue.
          </p>
        )}

        {message.text && (
          <p
            className={`dashboard-feedback ${message.type}`}
            role={message.type === "error" ? "alert" : "status"}
          >
            {message.text}
          </p>
        )}

        <input
          className="transaction-form-submit"
          type="submit"
          value={isLoading ? "SUBMITTING…" : "SUBMIT"}
          disabled={
            isLoading ||
            convertingReservation ||
            Boolean(convertedReservation) ||
            submitBlockReason !== ""
          }
          title={submitBlockReason}
        />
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
          {recentTransactions.length === 0 ? (
            <tr>
              <td className="empty-table-cell" colSpan={4}>
                No transactions recorded yet.
              </td>
            </tr>
          ) : (
            recentTransactions.map((transaction, index) => (
              <tr key={transaction._id || index}>
                <td>{index + 1}</td>
                <td>{transaction.bookName}</td>
                <td>{transaction.borrowerName}</td>
                <td>{formatIsoDate(transaction.updatedAt)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default AddTransaction;
