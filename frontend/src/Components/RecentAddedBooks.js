import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import "./RecentAddedBooks.css";
import { bookCover } from "../utils/bookImage";
import ArrowForwardIcon from "@material-ui/icons/ArrowForward";

function RecentAddedBooks() {
  const API_URL = process.env.REACT_APP_API_URL;
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState("loading");

  const loadBooks = useCallback(async () => {
    setStatus("loading");
    try {
      const response = await axios.get(API_URL + "api/books/allbooks");
      setBooks((response.data || []).slice(0, 10));
      setStatus("ready");
    } catch (err) {
      setBooks([]);
      setStatus("error");
    }
  }, [API_URL]);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  if (status === "ready" && books.length === 0) {
    return null;
  }

  return (
    <section className="recentaddedbooks-container">
      <div className="section-shell">
        <div className="section-head recent-head">
          <div>
            <p className="section-kicker">Fresh on the shelves</p>
            <h2 className="section-heading recentbooks-title">
              New on the <em>shelf</em>
            </h2>
          </div>
          <Link to="/books" className="section-link recent-viewall">
            Browse the catalogue
            <ArrowForwardIcon />
          </Link>
        </div>

        {status === "loading" && (
          <p className="home-data-status" role="status">Fetching the newest arrivals…</p>
        )}
        {status === "error" && (
          <div className="home-data-status" role="alert">
            <p>New arrivals could not be loaded right now.</p>
            <button type="button" className="home-data-retry" onClick={loadBooks}>
              Try again
            </button>
          </div>
        )}

        {status === "ready" && books.length > 0 && (
          <>
            <div className="recent-shelf-scroll">
              <div className="recent-shelf">
                {books.map((book) => (
                  <Link
                    className="recent-book-link"
                    key={book._id}
                    to={`/book/${book._id}`}
                    title={book.bookName}
                  >
                    <div className="recent-book-cover">
                      <img
                        className="recent-book"
                        src={bookCover(book)}
                        alt={book.bookName}
                      />
                      <span className="recent-book-tag">New</span>
                      <span className="recent-book-hover">View details</span>
                    </div>
                    <span className="recent-book-label">
                      <strong>{book.bookName}</strong>
                      <small>
                        {book.author ? `by ${book.author}` : "Library collection"}
                      </small>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
            <p className="recent-shelf-hint">
              Slide along the shelf to browse more arrivals
            </p>
          </>
        )}
      </div>
    </section>
  );
}

export default RecentAddedBooks;
