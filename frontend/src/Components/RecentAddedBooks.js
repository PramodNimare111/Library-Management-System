import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import "./RecentAddedBooks.css";
import { bookCover } from "../utils/bookImage";

function RecentAddedBooks() {
  const API_URL = process.env.REACT_APP_API_URL;
  const [books, setBooks] = useState([]);

  useEffect(() => {
    const loadBooks = async () => {
      try {
        const response = await axios.get(API_URL + "api/books/allbooks");
        setBooks(response.data.slice(0, 10));
      } catch (err) {
        console.log(err);
      }
    };
    loadBooks();
  }, [API_URL]);

  if (books.length === 0) {
    return null;
  }

  const strip = (suffix) => (
    <div className="images" key={suffix}>
      {books.map((book) => (
        <Link
          className="recent-book-link"
          key={suffix + book._id}
          to={`/book/${book._id}`}
          title={book.bookName}
        >
          <img
            className="recent-book"
            src={bookCover(book)}
            alt={book.bookName}
          />
          <span className="recent-book-name">{book.bookName}</span>
        </Link>
      ))}
    </div>
  );

  return (
    <div className="recentaddedbooks-container">
      <h className="recentbooks-title">Recent Uploads</h>
      <div className="recentbooks">
        {strip("a")}
        {strip("b")}
      </div>
    </div>
  );
}

export default RecentAddedBooks;
