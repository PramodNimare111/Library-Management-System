import React, { useContext, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import { AuthContext } from "../Context/AuthContext";
import { bookCover } from "../utils/bookImage";
import "./BookDetails.css";

/* The API stores dates as MM/DD/YYYY, <input type="date"> gives YYYY-MM-DD */
const toApiDate = (isoDate) => {
  if (!isoDate) return "";
  const [year, month, day] = isoDate.split("-");
  return `${month}/${day}/${year}`;
};

const todayIso = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};

/* Books are issued for a fixed 10 days from the reservation date */
const DUE_DATE_PREVIEW = (isoDate) => {
  if (!isoDate) return "";
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + 10);
  return `${String(date.getMonth() + 1).padStart(2, "0")}/${String(
    date.getDate()
  ).padStart(2, "0")}/${date.getFullYear()}`;
};

const STATUS_TEXT = {
  Pending: "Waiting for the admin to approve your request.",
  Approved:
    "Collect the book on your reservation date. If it is not collected by then, the copy is returned to the library for others.",
  Rejected: "This request was rejected by the admin.",
  Expired: "This reservation expired because the book was not collected.",
  Fulfilled: "This reservation was collected and the book was issued to you.",
};

function BookDetails() {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const API_URL = process.env.REACT_APP_API_URL;

  const [book, setBook] = useState(null);
  const [categories, setCategories] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [memberDetails, setMemberDetails] = useState(null);
  const [reserveDate, setReserveDate] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadBook = async () => {
    try {
      const [bookRes, catRes] = await Promise.all([
        axios.get(API_URL + "api/books/getbook/" + id),
        axios.get(API_URL + "api/categories/allcategories"),
      ]);
      setBook(bookRes.data);
      setCategories(catRes.data);
    } catch (err) {
      setError("Book not found");
    }
  };

  useEffect(() => {
    loadBook();
  }, [API_URL, id]);

  useEffect(() => {
    const loadMyRequest = async () => {
      if (!user || user.isAdmin) return;
      try {
        const [requestRes, userRes] = await Promise.all([
          axios.get(API_URL + "api/reservations/user/" + user._id),
          axios.get(API_URL + "api/users/getuser/" + user._id),
        ]);
        setMyRequests(requestRes.data);
        setMemberDetails(userRes.data);
      } catch (err) {
        console.log(err);
      }
    };
    loadMyRequest();
  }, [API_URL, user, id]);

  const categoryNames = useMemo(() => {
    if (!book) return [];
    return (book.categories || [])
      .map((categoryId) => {
        const category = categories.find((item) => item._id === categoryId);
        return category ? category.categoryName : "";
      })
      .filter(Boolean);
  }, [book, categories]);

  const requestReservation = async (e) => {
    e.preventDefault();
    setMessage("");
    if (!reserveDate) {
      setMessage("Please choose a reservation date.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await axios.post(
        API_URL + "api/reservations/request",
        {
          bookId: id,
          userId: user._id,
          reserveDate: toApiDate(reserveDate),
        }
      );
      setMyRequests((prev) => [response.data, ...prev]);
      setMessage("Request sent! Waiting for the admin to approve it.");
      setReserveDate("");
    } catch (err) {
      const reason = err.response?.data;
      setMessage(
        typeof reason === "string" ? reason : "Unable to send the request"
      );
    }
    setSubmitting(false);
  };

  if (error) {
    return (
      <div className="bookdetails-page">
        <p className="bookdetails-error">{error}</p>
        <Link className="bookdetails-back" to="/books">
          ← Back to books
        </Link>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="bookdetails-page">
        <p className="bookdetails-loading">Loading...</p>
      </div>
    );
  }

  const myRequest =
    myRequests.find((request) => request.bookId === id) || null;

  const available = book.bookCountAvailable > 0;
  const fineDue = memberDetails?.fineDue || 0;
  const hasUnpaidFine = fineDue > 0;
  const isPending = myRequest && myRequest.status === "Pending";
  const isApproved = myRequest && myRequest.status === "Approved";

  const activeTransactions = memberDetails?.activeTransactions || [];
  const activeReservedTransaction = activeTransactions.find(
    (transaction) =>
      transaction.transactionType === "Reserved" &&
      transaction.transactionStatus === "Active"
  );
  const activeRequest = myRequests.find(
    (request) => request.status === "Pending" || request.status === "Approved"
  );

  /* One reserved book per member (pending/approved request or active reservation) */
  const hasReservationForThisBook =
    isPending ||
    isApproved ||
    (activeReservedTransaction && activeReservedTransaction.bookId === id);
  const reservationElsewhere = hasReservationForThisBook
    ? null
    : activeReservedTransaction
      ? {
          bookName: activeReservedTransaction.bookName,
          date: activeReservedTransaction.fromDate,
          status: "Reserved",
        }
      : activeRequest
        ? {
            bookName: activeRequest.bookName,
            date: activeRequest.reserveDate,
            status: activeRequest.status,
          }
        : null;

  return (
    <div className="bookdetails-page">
      <Link className="bookdetails-back" to="/books">
        ← Back to books
      </Link>

      <div className="bookdetails-card">
        <img
          className="bookdetails-cover"
          src={bookCover(book)}
          alt={book.bookName}
        />

        <div className="bookdetails-info">
          <h1 className="bookdetails-title">{book.bookName}</h1>
          {book.alternateTitle && (
            <p className="bookdetails-alt">{book.alternateTitle}</p>
          )}
          <p className="bookdetails-author">by {book.author}</p>

          <div className="bookdetails-meta">
            <p><b>Publisher:</b> {book.publisher || "—"}</p>
            <p><b>Language:</b> {book.language || "—"}</p>
            <p><b>Categories:</b> {categoryNames.join(", ") || "—"}</p>
            <p><b>Status:</b> {book.bookStatus || "Available"}</p>
            <p><b>Loan period:</b> 10 days from the reservation date</p>
          </div>

          <p
            className={
              available ? "bookdetails-available" : "bookdetails-out"
            }
          >
            {available
              ? `${book.bookCountAvailable} ${
                  book.bookCountAvailable === 1 ? "copy" : "copies"
                } available`
              : "Currently out of stock"}
          </p>

          <div className="bookdetails-reserve">
            <h3>Reserve this book</h3>

            {!user && (
              <p>
                <Link to="/signin">Sign in</Link> as a member to reserve this
                book.
              </p>
            )}

            {user && user.isAdmin && (
              <p>
                You are an admin — approve or reject requests from the
                dashboard.
              </p>
            )}

            {user && !user.isAdmin && (
              <>
                {memberDetails && (
                  <p className="bookdetails-points">
                    Your points: <b>{memberDetails.points ?? 0}</b>
                  </p>
                )}

                {hasUnpaidFine && (
                  <p className="bookdetails-warning">
                    You have an unpaid fine of <b>Rs.{fineDue}</b>. Pay it
                    from your profile before reserving or issuing books.
                  </p>
                )}

                {myRequest && (
                  <p
                    className={`bookdetails-requeststatus ${myRequest.status.toLowerCase()}`}
                  >
                    Your request: <b>{myRequest.status}</b>
                    {myRequest.reserveDate
                      ? ` for ${myRequest.reserveDate}`
                      : ""}
                    {myRequest.status === "Rejected" &&
                    myRequest.adminMessage
                      ? ` — ${myRequest.adminMessage}`
                      : ""}
                    {myRequest.status === "Expired" &&
                    myRequest.adminMessage
                      ? ` — ${myRequest.adminMessage}`
                      : ""}
                    <span className="bookdetails-statustext">
                      {STATUS_TEXT[myRequest.status] || ""}
                    </span>
                  </p>
                )}

                {!myRequest &&
                  activeReservedTransaction &&
                  activeReservedTransaction.bookId === id && (
                    <p className="bookdetails-requeststatus approved">
                      Your reservation: <b>Reserved</b> for{" "}
                      {activeReservedTransaction.fromDate}
                      <span className="bookdetails-statustext">
                        Collect the book on your reservation date. If it is
                        not collected by then, the copy is returned to the
                        library for others.
                      </span>
                    </p>
                  )}

                {reservationElsewhere && (
                  <p className="bookdetails-notice">
                    You already have an ongoing reservation for{" "}
                    <b>{reservationElsewhere.bookName}</b>
                    {reservationElsewhere.date
                      ? ` (${reservationElsewhere.date})`
                      : ""}
                    . A member can reserve only one book at a time.
                  </p>
                )}

                {!hasReservationForThisBook &&
                  !reservationElsewhere &&
                  available &&
                  !hasUnpaidFine && (
                  <form
                    className="bookdetails-form"
                    onSubmit={requestReservation}
                  >
                    <label>
                      Reservation Date (pickup date)
                      <input
                        type="date"
                        value={reserveDate}
                        min={todayIso()}
                        onChange={(e) => setReserveDate(e.target.value)}
                        required
                      />
                    </label>
                    <button type="submit" disabled={submitting}>
                      {submitting ? "Sending..." : "Send reservation request"}
                    </button>
                  </form>
                )}

                {reserveDate && (
                  <p className="bookdetails-duedate">
                    If issued on {toApiDate(reserveDate)}, the book is due on{" "}
                    <b>{DUE_DATE_PREVIEW(reserveDate)}</b> (10 days).
                  </p>
                )}

                {message && (
                  <p className="bookdetails-message">{message}</p>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default BookDetails;
