import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import "./PopularBooks.css";
import { bookCover } from "../utils/bookImage";
import ArrowForwardIcon from "@material-ui/icons/ArrowForward";

function PopularBooks() {
  const API_URL = process.env.REACT_APP_API_URL;
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState("loading");

  const loadBooks = useCallback(async () => {
    setStatus("loading");
    try {
      const response = await axios.get(API_URL + "api/books/allbooks");
      const sorted = [...(response.data || [])].sort(
        (a, b) =>
          (b.borrowCount || 0) - (a.borrowCount || 0) ||
          (b.transactions?.length || 0) - (a.transactions?.length || 0)
      );
      setBooks(sorted.slice(0, 8));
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
    <section className="popularbooks-container">
      <div className="section-shell">
        <div className="section-head">
          <div>
            <p className="section-kicker">Loved by readers</p>
            <h2 className="section-heading popularbooks-title">
              Most <em>borrowed</em>
            </h2>
          </div>
          <Link to="/books" className="section-link">
            Find your next read
            <ArrowForwardIcon />
          </Link>
        </div>

        {status === "loading" && (
          <p className="home-data-status" role="status">Loading popular titles…</p>
        )}
        {status === "error" && (
          <div className="home-data-status" role="alert">
            <p>Popular titles could not be loaded right now.</p>
            <button type="button" className="home-data-retry" onClick={loadBooks}>
              Try again
            </button>
          </div>
        )}

        {status === "ready" && books.length > 0 && (
          <div className="popularbooks">
            {books.map((book, index) => {
              const loans = book.borrowCount || 0;
              return (
                <Link
                  className="popular-book-link"
                  key={book._id}
                  to={`/book/${book._id}`}
                  title={book.bookName}
                >
                  <span className={`popular-book-rank rank-${index + 1}`}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="popular-book-cover">
                    <img
                      className="popular-book"
                      src={bookCover(book)}
                      alt={book.bookName}
                    />
                  </div>
                  <div className="popular-book-info">
                    <span className="popular-book-name">{book.bookName}</span>
                    <span className="popular-book-author">
                      {book.author ? `by ${book.author}` : "Library collection"}
                    </span>
                    <span className="popular-book-meta">
                      {loans > 0
                        ? `${loans} ${loans === 1 ? "borrow" : "borrows"} and counting`
                        : "Newly added to the shelf"}
                    </span>
                  </div>
                  <span className="popular-book-go">
                    <ArrowForwardIcon />
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default PopularBooks;
