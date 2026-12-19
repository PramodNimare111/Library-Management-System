import React, { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { AuthContext } from "../Context/AuthContext";
import { bookCover } from "../utils/bookImage";
import { addDaysApiDate, formatDdMmYyyy, parseApiDate } from "../utils/dateUtils";
import "./BookDetails.css";
import ArrowBackIcon from "@material-ui/icons/ArrowBack";
import AccessTimeIcon from "@material-ui/icons/AccessTime";
import CheckCircleOutlineIcon from "@material-ui/icons/CheckCircleOutline";
import ErrorOutlineIcon from "@material-ui/icons/ErrorOutline";
import BookmarkBorderIcon from "@material-ui/icons/BookmarkBorder";

const STATUS_TEXT = {
  Pending: "Waiting for the admin to approve your request.",
  Approved:
    "Collect the book on your reservation date. If it is not collected by then, the copy is returned to the library for others.",
  Rejected: "This request was rejected by the admin.",
  Expired: "This reservation expired because the book was not collected.",
  Cancelled: "You cancelled this reservation request.",
  Fulfilled: "This reservation was collected and the book was issued to you.",
};

const errorText = (err, fallback) => {
  const data = err?.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  return fallback;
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
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadBook = async () => {
      setLoading(true);
      setError("");
      try {
        const [bookRes, catRes] = await Promise.all([
          axios.get(API_URL + "api/books/getbook/" + id),
          axios.get(API_URL + "api/categories/allcategories"),
        ]);
        if (!cancelled) {
          setBook(bookRes.data);
          setCategories(Array.isArray(catRes.data) ? catRes.data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setBook(null);
          setError(
            errorText(
              err,
              "This book could not be loaded. It may have been removed from the catalogue."
            )
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadBook();
    return () => {
      cancelled = true;
    };
  }, [API_URL, id, reloadKey]);

  const loadMyData = useCallback(async () => {
    if (!user || user.isAdmin) return;
    try {
      const [requestRes, userRes] = await Promise.all([
        axios.get(API_URL + "api/reservations/user/" + user._id),
        axios.get(API_URL + "api/users/getuser/" + user._id),
      ]);
      setMyRequests(Array.isArray(requestRes.data) ? requestRes.data : []);
      setMemberDetails(userRes.data);
    } catch (err) {
      // Profile/reservation hints are supplementary; the book stays readable.
    }
  }, [API_URL, user]);

  useEffect(() => {
    loadMyData();
  }, [loadMyData, id]);

  const categoryNames = useMemo(() => {
    if (!book || !Array.isArray(book.categories)) return [];
    return book.categories
      .map((categoryId) => {
        const category = categories.find((item) => item._id === categoryId);
        return category ? category.categoryName : "";
      })
      .filter(Boolean);
  }, [book, categories]);

  const refreshAfterAction = async () => {
    await Promise.all([loadMyData(), loadBookOnly()]);
  };

  const loadBookOnly = useCallback(async () => {
    try {
      const response = await axios.get(API_URL + "api/books/getbook/" + id);
      setBook(response.data);
    } catch (err) {
      // Keep the already displayed book if refreshing availability fails.
    }
  }, [API_URL, id]);

  const requestReservation = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    if (!reserveDate) {
      setFeedback({
        type: "error",
        text: "Please choose a reservation date (DD/MM/YYYY).",
      });
      return;
    }
    setSubmitting(true);
    try {
      const response = await axios.post(
        API_URL + "api/reservations/request",
        {
          bookId: id,
          reserveDate: reserveDate,
        }
      );
      setMyRequests((previous) => [response.data, ...previous]);
      setFeedback({
        type: "success",
        text: available
          ? "Request sent! Waiting for the admin to approve it."
          : "Added to the waitlist! The admin will approve requests in order when a copy frees up.",
      });
      setReserveDate("");
      await refreshAfterAction();
    } catch (err) {
      setFeedback({
        type: "error",
        text: errorText(err, "Unable to send the request."),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const cancelRequest = async (request) => {
    if (
      !window.confirm(
        `Cancel your reservation request for "${book?.bookName || request.bookName}"?`
      )
    ) {
      return;
    }
    setCancelling(true);
    setFeedback({ type: "", text: "" });
    try {
      const response = await axios.put(
        API_URL + `api/reservations/${request._id}/cancel`,
        {}
      );
      setFeedback({
        type: "success",
        text: response.data?.message || "Reservation request cancelled.",
      });
      await refreshAfterAction();
    } catch (err) {
      setFeedback({
        type: "error",
        text: errorText(err, "Unable to cancel the reservation request."),
      });
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="bookdetails-page">
        <div className="bookdetails-shell">
          <div className="bookdetails-state-card">
            <div className="bookdetails-loader"></div>
            <p className="bookdetails-loading">Opening the book…</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="bookdetails-page">
        <div className="bookdetails-shell">
          <div className="bookdetails-state-card">
            <BookmarkBorderIcon />
            <p className="bookdetails-error" role="alert">
              {error || "Book not found"}
            </p>
            <div className="bookdetails-state-actions">
              <button
                type="button"
                className="bookdetails-retry"
                onClick={() => setReloadKey((key) => key + 1)}
              >
                Try again
              </button>
              <Link className="bookdetails-back" to="/books">
                <ArrowBackIcon /> Back to books
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const requestsForBook = myRequests
    .filter((request) => request.bookId === id)
    .sort(
      (a, b) =>
        new Date(b.createdAt || 0) - new Date(a.createdAt || 0) ||
        String(b._id).localeCompare(String(a._id))
    );
  const myRequest = requestsForBook[0] || null;

  const available = (book.bookCountAvailable || 0) > 0;
  const fineDue = memberDetails?.fineDue || 0;
  const hasUnpaidFine = fineDue > 0;
  const isPending = myRequest?.status === "Pending";
  const isApproved = myRequest?.status === "Approved";
  const canCancel = isPending || isApproved;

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
    (activeReservedTransaction &&
      String(activeReservedTransaction.bookId) === String(id));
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

  const showReservationForm =
    !hasReservationForThisBook && !reservationElsewhere && !hasUnpaidFine;

  return (
    <div className="bookdetails-page">
      <div className="bookdetails-shell">
        <Link className="bookdetails-back" to="/books">
          <ArrowBackIcon /> Back to the shelves
        </Link>

        <div className="bookdetails-card">
          <div className="bookdetails-cover-wrap">
            <div className="bookdetails-cover-frame">
              <img
                className="bookdetails-cover"
                src={bookCover(book)}
                alt={book.bookName}
              />
            </div>
            <span
              className={
                available
                  ? "bookdetails-cover-badge available"
                  : "bookdetails-cover-badge out"
              }
            >
              {available ? (
                <CheckCircleOutlineIcon />
              ) : (
                <ErrorOutlineIcon />
              )}
              {available ? "On the shelf" : "Currently out"}
            </span>
            <div className="bookdetails-loan-chip">
              <AccessTimeIcon /> 10-day loan
            </div>
          </div>

          <div className="bookdetails-info">
            {categoryNames.length > 0 && (
              <div className="bookdetails-tags">
                {categoryNames.map((name) => (
                  <span key={name}>{name}</span>
                ))}
              </div>
            )}

            <h1 className="bookdetails-title">{book.bookName}</h1>
            {book.alternateTitle && (
              <p className="bookdetails-alt">{book.alternateTitle}</p>
            )}
            <p className="bookdetails-author">by {book.author}</p>

            <div className="bookdetails-meta">
              <div className="bookdetails-meta-item">
                <span>Publisher</span>
                <strong>{book.publisher || "—"}</strong>
              </div>
              <div className="bookdetails-meta-item">
                <span>Language</span>
                <strong>{book.language || "—"}</strong>
              </div>
              <div className="bookdetails-meta-item">
                <span>Categories</span>
                <strong>{categoryNames.join(", ") || "—"}</strong>
              </div>
              <div className="bookdetails-meta-item">
                <span>Status</span>
                <strong>{book.bookStatus || "Available"}</strong>
              </div>
              <div className="bookdetails-meta-item wide">
                <span>Loan period</span>
                <strong>10 days from the reservation date</strong>
              </div>
            </div>

            <div className="bookdetails-availability-row">
              <p
                className={
                  available ? "bookdetails-available" : "bookdetails-out"
                }
              >
                {available
                  ? `${book.bookCountAvailable} ${
                      book.bookCountAvailable === 1 ? "copy" : "copies"
                    } available right now`
                  : "Currently out of stock — reserve your spot in the waitlist"}
              </p>
            </div>

            <div className="bookdetails-reserve">
              <div className="bookdetails-reserve-head">
                <h3>Reserve this book</h3>
                <span className="bookdetails-reserve-tag">Pickup on your date</span>
              </div>

              {!user && (
                <p className="bookdetails-signin-note">
                  <Link to="/signin">Sign in</Link> as a member to reserve this
                  book.
                </p>
              )}

              {user && user.isAdmin && (
                <p className="bookdetails-signin-note">
                  You are signed in as an admin — approve or reject reservation
                  requests from the dashboard.
                </p>
              )}

              {user && !user.isAdmin && (
                <>
                  {memberDetails && (
                    <div className="bookdetails-stats">
                      <span className="bookdetails-points">
                        Penalty points <b>{memberDetails.points ?? 0}</b>
                      </span>
                      <span
                        className={
                          hasUnpaidFine
                            ? "bookdetails-fine has-fine"
                            : "bookdetails-fine"
                        }
                      >
                        Fine due <b>Rs.{fineDue}</b>
                      </span>
                    </div>
                  )}

                  {hasUnpaidFine && (
                    <p className="bookdetails-warning">
                      <ErrorOutlineIcon />
                      <span>
                        You have an unpaid fine of <b>Rs.{fineDue}</b>. Pay it
                        from your profile before reserving or issuing books.
                        Overdue books cost 10 penalty points per day; at -100
                        points a Rs.500 fine is charged.
                      </span>
                    </p>
                  )}

                  {myRequest && (
                    <p
                      className={`bookdetails-requeststatus ${String(
                        myRequest.status || ""
                      ).toLowerCase()}`}
                    >
                      Your request: <b>{myRequest.status}</b>
                      {myRequest.reserveDate
                        ? ` for ${myRequest.reserveDate}`
                        : ""}
                      {myRequest.adminMessage &&
                      ["Rejected", "Expired", "Cancelled"].includes(
                        myRequest.status
                      )
                        ? ` — ${myRequest.adminMessage}`
                        : ""}
                      <span className="bookdetails-statustext">
                        {STATUS_TEXT[myRequest.status] || ""}
                      </span>
                    </p>
                  )}

                  {canCancel && (
                    <div className="bookdetails-request-actions">
                      <button
                        type="button"
                        className="bookdetails-cancel"
                        disabled={cancelling}
                        onClick={() => cancelRequest(myRequest)}
                      >
                        {cancelling
                          ? "Cancelling…"
                          : isApproved
                            ? "Cancel reservation"
                            : "Cancel request"}
                      </button>
                      {isApproved && (
                        <span className="bookdetails-cancel-note">
                          Cancelling releases the held copy for other readers.
                        </span>
                      )}
                    </div>
                  )}

                  {!myRequest &&
                    activeReservedTransaction &&
                    String(activeReservedTransaction.bookId) === String(id) && (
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
                      <BookmarkBorderIcon />
                      <span>
                        You already have an ongoing reservation for{" "}
                        <b>{reservationElsewhere.bookName}</b>
                        {reservationElsewhere.date
                          ? ` (${reservationElsewhere.date})`
                          : ""}
                        {` [${reservationElsewhere.status}]`}. A member can
                        reserve only one book at a time.
                      </span>
                    </p>
                  )}

                  {showReservationForm && !available && (
                    <p className="bookdetails-notice">
                      <BookmarkBorderIcon />
                      <span>
                        All copies are currently out. Send a request to join the
                        waitlist — requests are approved in order as soon as a
                        copy is returned.
                      </span>
                    </p>
                  )}

                  {showReservationForm && (
                    <form
                      className="bookdetails-form"
                      onSubmit={requestReservation}
                      noValidate
                    >
                      <label htmlFor="reservation-date">
                        {available
                          ? "Reservation Date (pickup date)"
                          : "Preferred Pickup Date"}
                        <DatePicker
                          id="reservation-date"
                          className="bookdetails-datepicker"
                          placeholderText="DD/MM/YYYY"
                          selected={parseApiDate(reserveDate)}
                          onChange={(date) =>
                            setReserveDate(date ? formatDdMmYyyy(date) : "")
                          }
                          minDate={new Date()}
                          dateFormat="dd/MM/yyyy"
                        />
                      </label>
                      <button type="submit" disabled={submitting}>
                        {submitting
                          ? "Sending..."
                          : available
                            ? "Send reservation request"
                            : "Join the waitlist"}
                      </button>
                    </form>
                  )}

                  {showReservationForm && reserveDate && (
                    <p className="bookdetails-duedate">
                      If issued on {reserveDate}, the book is due on{" "}
                      <b>{addDaysApiDate(reserveDate, 10)}</b> (10 days).
                    </p>
                  )}

                  {feedback.text && (
                    <p
                      className={`bookdetails-message ${feedback.type}`}
                      role={feedback.type === "error" ? "alert" : "status"}
                    >
                      {feedback.text}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default BookDetails;
