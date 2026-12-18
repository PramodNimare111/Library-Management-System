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

function BookDetails() {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const API_URL = process.env.REACT_APP_API_URL;

  const [book, setBook] = useState(null);
  const [categories, setCategories] = useState([]);
  const [myRequest, setMyRequest] = useState(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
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
    loadBook();
  }, [API_URL, id]);

  useEffect(() => {
    const loadMyRequest = async () => {
      if (!user || user.isAdmin) return;
      try {
        const response = await axios.get(
          API_URL + "api/reservations/user/" + user._id
        );
        const forThisBook = response.data.find(
          (request) => request.bookId === id
        );
        setMyRequest(forThisBook || null);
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
    if (toDate && fromDate && toDate < fromDate) {
      setMessage("The return date must be after the from date.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await axios.post(
        API_URL + "api/reservations/request",
        {
          bookId: id,
          userId: user._id,
          fromDate: toApiDate(fromDate),
          toDate: toApiDate(toDate),
        }
      );
      setMyRequest(response.data);
      setMessage("Request sent! Waiting for the admin to approve it.");
      setFromDate("");
      setToDate("");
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

  const available = book.bookCountAvailable > 0;
  const isPending = myRequest && myRequest.status === "Pending";
  const isApproved = myRequest && myRequest.status === "Approved";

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
                {myRequest && (
                  <p
                    className={`bookdetails-requeststatus ${myRequest.status.toLowerCase()}`}
                  >
                    Your request: <b>{myRequest.status}</b>
                    {myRequest.status === "Rejected" &&
                    myRequest.adminMessage
                      ? ` — ${myRequest.adminMessage}`
                      : ""}
                  </p>
                )}

                {!isPending && !isApproved && available && (
                  <form
                    className="bookdetails-form"
                    onSubmit={requestReservation}
                  >
                    <label>
                      From
                      <input
                        type="date"
                        value={fromDate}
                        onChange={(e) => setFromDate(e.target.value)}
                        required
                      />
                    </label>
                    <label>
                      To
                      <input
                        type="date"
                        value={toDate}
                        onChange={(e) => setToDate(e.target.value)}
                        required
                      />
                    </label>
                    <button type="submit" disabled={submitting}>
                      {submitting ? "Sending..." : "Send reservation request"}
                    </button>
                  </form>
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
