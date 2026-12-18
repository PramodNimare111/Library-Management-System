import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import "./PopularBooks.css";
import { bookCover } from "../utils/bookImage";

function PopularBooks() {
  const API_URL = process.env.REACT_APP_API_URL;
  const [books, setBooks] = useState([]);

  useEffect(() => {
    const loadBooks = async () => {
      try {
        const response = await axios.get(API_URL + "api/books/allbooks");
        const sorted = [...response.data].sort(
          (a, b) =>
            (b.transactions?.length || 0) - (a.transactions?.length || 0)
        );
        setBooks(sorted.slice(0, 10));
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
    <div className="popularbook-images" key={suffix}>
      {books.map((book) => (
        <Link
          className="popular-book-link"
          key={suffix + book._id}
          to={`/book/${book._id}`}
          title={book.bookName}
        >
          <img
            className="popular-book"
            src={bookCover(book)}
            alt={book.bookName}
          />
          <span className="popular-book-name">{book.bookName}</span>
        </Link>
      ))}
    </div>
  );

  return (
    <div className="popularbooks-container">
      <h className="popularbooks-title">Popular Books</h>
      <div className="popularbooks">
        {strip("a")}
        {strip("b")}
      </div>
    </div>
  );
}

export default PopularBooks;
