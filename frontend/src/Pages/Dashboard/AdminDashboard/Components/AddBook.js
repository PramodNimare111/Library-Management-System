import React, { useEffect, useState } from "react";
import "../AdminDashboard.css";
import axios from "axios";
import DashboardSelect from "./DashboardSelect";
import { formatIsoDate } from "../../../../utils/dateUtils";

const errorText = (err, fallback) => {
  const data = err?.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  return fallback;
};

function AddBook() {
  const API_URL = process.env.REACT_APP_API_URL;
  const [isLoading, setIsLoading] = useState(false);

  const [bookName, setBookName] = useState("");
  const [alternateTitle, setAlternateTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [bookCountAvailable, setBookCountAvailable] = useState("");
  const [language, setLanguage] = useState("");
  const [publisher, setPublisher] = useState("");
  const [image, setImage] = useState("");
  const [allCategories, setAllCategories] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [recentAddedBooks, setRecentAddedBooks] = useState([]);
  const [message, setMessage] = useState({ type: "", text: "" });

  /* Fetch all the Categories */
  useEffect(() => {
    let cancelled = false;
    const getAllCategories = async () => {
      try {
        const response = await axios.get(
          API_URL + "api/categories/allcategories"
        );
        if (!cancelled) {
          setAllCategories(
            (response.data || []).map((category) => ({
              value: `${category._id}`,
              text: `${category.categoryName}`,
            }))
          );
        }
      } catch (err) {
        if (!cancelled) {
          setMessage({
            type: "error",
            text: "Categories could not be loaded. Please refresh the page.",
          });
        }
      }
    };
    getAllCategories();
    return () => {
      cancelled = true;
    };
  }, [API_URL]);

  /* Adding book function */
  const addBook = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });
    setIsLoading(true);
    const BookData = {
      bookName,
      alternateTitle,
      author,
      bookCountAvailable,
      language,
      publisher,
      image,
      categories: selectedCategories,
    };
    try {
      const response = await axios.post(API_URL + "api/books/addbook", BookData);
      setRecentAddedBooks((previous) => [response.data, ...previous].slice(0, 5));
      setBookName("");
      setAlternateTitle("");
      setAuthor("");
      setBookCountAvailable("");
      setLanguage("");
      setPublisher("");
      setImage("");
      setSelectedCategories([]);
      setMessage({ type: "success", text: "Book added successfully." });
    } catch (err) {
      setMessage({
        type: "error",
        text: errorText(err, "Unable to add the book. Is the backend running?"),
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const getallBooks = async () => {
      try {
        const response = await axios.get(API_URL + "api/books/allbooks");
        if (!cancelled) setRecentAddedBooks((response.data || []).slice(0, 5));
      } catch (err) {
        if (!cancelled) {
          setMessage({
            type: "error",
            text: "Recent books could not be loaded.",
          });
        }
      }
    };
    getallBooks();
    return () => {
      cancelled = true;
    };
  }, [API_URL]);

  return (
    <div>
      <p className="dashboard-option-title">Add a Book</p>
      <div className="dashboard-title-line"></div>
      <form className="addbook-form" onSubmit={addBook} noValidate>
        <label className="addbook-form-label" htmlFor="bookName">
          Book Name<span className="required-field">*</span>
        </label>
        <input
          className="addbook-form-input"
          id="bookName"
          type="text"
          name="bookName"
          value={bookName}
          onChange={(e) => setBookName(e.target.value)}
          required
        />

        <label className="addbook-form-label" htmlFor="alternateTitle">
          Alternate Title
        </label>
        <input
          className="addbook-form-input"
          id="alternateTitle"
          type="text"
          name="alternateTitle"
          value={alternateTitle}
          onChange={(e) => setAlternateTitle(e.target.value)}
        />

        <label className="addbook-form-label" htmlFor="author">
          Author Name<span className="required-field">*</span>
        </label>
        <input
          className="addbook-form-input"
          id="author"
          type="text"
          name="author"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          required
        />

        <label className="addbook-form-label" htmlFor="language">
          Language
        </label>
        <input
          className="addbook-form-input"
          id="language"
          type="text"
          name="language"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
        />

        <label className="addbook-form-label" htmlFor="publisher">
          Publisher
        </label>
        <input
          className="addbook-form-input"
          id="publisher"
          type="text"
          name="publisher"
          value={publisher}
          onChange={(e) => setPublisher(e.target.value)}
        />

        <label className="addbook-form-label" htmlFor="image">
          Cover Image URL
        </label>
        <input
          className="addbook-form-input"
          id="image"
          type="url"
          name="image"
          placeholder="https://example.com/cover.jpg"
          value={image}
          onChange={(e) => setImage(e.target.value)}
        />

        <label className="addbook-form-label" htmlFor="copies">
          No. of Copies Available<span className="required-field">*</span>
        </label>
        <input
          className="addbook-form-input"
          id="copies"
          type="number"
          min="0"
          step="1"
          name="copies"
          value={bookCountAvailable}
          onChange={(e) => setBookCountAvailable(e.target.value)}
          required
        />

        <label className="addbook-form-label" htmlFor="categories">
          Categories<span className="required-field">*</span>
        </label>
        <div className="semanticdropdown">
          <DashboardSelect
            id="categories"
            placeholder="Select categories"
            search
            multiple
            options={allCategories}
            value={selectedCategories}
            onChange={setSelectedCategories}
            ariaLabel="Categories"
          />
        </div>

        {message.text && (
          <p
            className={`dashboard-feedback ${message.type}`}
            role={message.type === "error" ? "alert" : "status"}
          >
            {message.text}
          </p>
        )}

        <input
          className="addbook-submit"
          type="submit"
          value={isLoading ? "SAVING…" : "SUBMIT"}
          disabled={isLoading}
        />
      </form>
      <div>
        <p className="dashboard-option-title">Recently Added Books</p>
        <div className="dashboard-title-line"></div>
        <table className="admindashboard-table">
          <thead>
            <tr>
              <th>S.No</th>
              <th>Book Name</th>
              <th>Added Date</th>
            </tr>
          </thead>
          <tbody>
            {recentAddedBooks.length === 0 ? (
              <tr>
                <td className="empty-table-cell" colSpan={3}>
                  No books added yet.
                </td>
              </tr>
            ) : (
              recentAddedBooks.map((book, index) => (
                <tr key={book._id || index}>
                  <td>{index + 1}</td>
                  <td>{book.bookName}</td>
                  <td>{formatIsoDate(book.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default AddBook;
