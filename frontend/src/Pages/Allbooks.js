import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import "./Allbooks.css";
import { bookCover } from "../utils/bookImage";

function Allbooks() {
  const API_URL = process.env.REACT_APP_API_URL;
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    const loadBooks = async () => {
      try {
        const [booksRes, categoriesRes] = await Promise.all([
          axios.get(API_URL + "api/books/allbooks"),
          axios.get(API_URL + "api/categories/allcategories"),
        ]);
        setBooks(booksRes.data);
        setCategories(categoriesRes.data);
      } catch (err) {
        console.log(err);
      }
    };
    loadBooks();
  }, [API_URL]);

  const categoryName = (categoryId) => {
    const category = categories.find((item) => item._id === categoryId);
    return category ? category.categoryName : "";
  };

  return (
    <div className="books-page">
      <div className="books">
        {books.length === 0 && (
          <p className="books-empty">No books have been added yet.</p>
        )}
        {books.map((book) => (
          <Link
            className="book-card"
            key={book._id}
            to={`/book/${book._id}`}
            title={book.bookName}
          >
            <img src={bookCover(book)} alt={book.bookName}></img>
            <p className="bookcard-title">{book.bookName}</p>
            <p className="bookcard-author">By {book.author}</p>
            <p
              className={
                book.bookCountAvailable > 0
                  ? "bookcard-available"
                  : "bookcard-out"
              }
            >
              {book.bookCountAvailable > 0
                ? `${book.bookCountAvailable} available`
                : "Out of stock"}
            </p>
            <div className="bookcard-category">
              {(book.categories || []).map((categoryId) => (
                <p key={categoryId}>{categoryName(categoryId)}</p>
              ))}
            </div>
            <div className="bookcard-emptybox"></div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default Allbooks;
