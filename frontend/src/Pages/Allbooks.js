import React, { useEffect, useMemo, useState } from "react";
import { Link, useHistory, useLocation } from "react-router-dom";
import axios from "axios";
import "./Allbooks.css";
import { bookCover } from "../utils/bookImage";
import SearchIcon from "@material-ui/icons/Search";
import ArrowForwardIcon from "@material-ui/icons/ArrowForward";
import MenuBookIcon from "@material-ui/icons/MenuBook";

function Allbooks() {
  const API_URL = process.env.REACT_APP_API_URL;
  const location = useLocation();
  const history = useHistory();
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const loadBooks = async () => {
      setLoading(true);
      setError("");
      try {
        const [booksRes, categoriesRes] = await Promise.all([
          axios.get(API_URL + "api/books/allbooks"),
          axios.get(API_URL + "api/categories/allcategories"),
        ]);
        if (!cancelled) {
          setBooks(Array.isArray(booksRes.data) ? booksRes.data : []);
          setCategories(
            Array.isArray(categoriesRes.data) ? categoriesRes.data : []
          );
        }
      } catch (err) {
        if (!cancelled) {
          const data = err?.response?.data;
          setError(
            typeof data === "string" && data.trim()
              ? data
              : "The catalogue could not be loaded right now. Please try again."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadBooks();
    return () => {
      cancelled = true;
    };
  }, [API_URL, reloadKey]);

  /* Sync the local search box with ?q= passed from the header search */
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setSearch(params.get("q") || "");
  }, [location.search]);

  const categoryName = (categoryId) => {
    const category = categories.find((item) => item._id === categoryId);
    return category ? category.categoryName : "";
  };

  const updateSearch = (value) => {
    setSearch(value);
    const trimmed = value.trim();
    history.replace(trimmed ? `/books?q=${encodeURIComponent(trimmed)}` : "/books");
  };

  const filteredBooks = useMemo(() => {
    const term = search.trim().toLowerCase();
    return books.filter((book) => {
      const matchesCategory =
        activeCategory === "All" ||
        (book.categories || []).some(
          (categoryId) => categoryName(categoryId) === activeCategory
        );
      if (!matchesCategory) return false;
      if (!term) return true;
      const haystack = [
        book.bookName,
        book.alternateTitle,
        book.author,
        book.publisher,
        ...(book.categories || []).map(categoryName),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(term);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [books, categories, search, activeCategory]);

  return (
    <div className="books-page">
      <section className="books-hero">
        <div className="books-hero-glow" aria-hidden="true"></div>
        <div className="section-shell books-hero-inner">
          <p className="books-hero-kicker">
            <MenuBookIcon /> The collection
          </p>
          <h1 className="books-hero-title">
            Every book is a <em>new door.</em>
          </h1>
          <p className="books-hero-sub">
            Search by title, author or subject, check what is on the shelf and reserve
            your next read in a couple of clicks.
          </p>

          <div className="books-search">
            <SearchIcon className="books-search-icon" />
            <input
              type="text"
              value={search}
              placeholder="Search titles, authors, publishers…"
              aria-label="Search books"
              onChange={(e) => updateSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="books-search-clear"
                onClick={() => updateSearch("")}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="section-shell books-body">
        <div className="books-toolbar">
          <div className="books-filters">
            <button
              type="button"
              className={`books-filter ${activeCategory === "All" ? "active" : ""}`}
              onClick={() => setActiveCategory("All")}
            >
              All books
            </button>
            {categories.map((category) => (
              <button
                type="button"
                key={category._id}
                className={`books-filter ${
                  activeCategory === category.categoryName ? "active" : ""
                }`}
                onClick={() => setActiveCategory(category.categoryName)}
              >
                {category.categoryName}
              </button>
            ))}
          </div>
          <p className="books-count">
            <strong>{loading || error ? "—" : filteredBooks.length}</strong>{" "}
            {filteredBooks.length === 1 && !loading && !error ? "title" : "titles"}
            {activeCategory !== "All" ? ` in ${activeCategory}` : ""}
          </p>
        </div>

        <div className="books">
          {loading && <p className="books-empty">Loading the shelves…</p>}
          {!loading && error && (
            <div className="books-empty-wrap" role="alert">
              <MenuBookIcon />
              <p className="books-empty-title">We couldn&apos;t load the books.</p>
              <p className="books-empty-sub">{error}</p>
              <button
                type="button"
                className="books-empty-btn"
                onClick={() => setReloadKey((key) => key + 1)}
              >
                Try again
              </button>
            </div>
          )}
          {!loading && !error && filteredBooks.length === 0 && (
            <div className="books-empty-wrap">
              <MenuBookIcon />
              <p className="books-empty-title">No books match that search.</p>
              <p className="books-empty-sub">
                Try a different title or author, or clear the filters to see everything.
              </p>
              <button
                type="button"
                className="books-empty-btn"
                onClick={() => {
                  setActiveCategory("All");
                  updateSearch("");
                }}
              >
                Show all books
              </button>
            </div>
          )}

          {!loading && !error && filteredBooks.map((book) => {
            const availableCount = book.bookCountAvailable || 0;
            return (
              <Link
                className="book-card"
                key={book._id}
                to={`/book/${book._id}`}
                title={book.bookName}
              >
                <div className="book-card-cover">
                  <img src={bookCover(book)} alt={book.bookName} loading="lazy" />
                  <span
                    className={
                      availableCount > 0
                        ? "bookcard-available"
                        : "bookcard-out"
                    }
                  >
                    <span className="bookcard-dot"></span>
                    {availableCount > 0
                      ? `${availableCount} available`
                      : "Out of stock"}
                  </span>
                </div>

                <div className="book-card-body">
                  <p className="bookcard-title">{book.bookName}</p>
                  <p className="bookcard-author">By {book.author}</p>
                  <div className="bookcard-category">
                    {(book.categories || []).slice(0, 2).map((categoryId) => (
                      <span key={categoryId}>{categoryName(categoryId)}</span>
                    ))}
                  </div>
                </div>

                <span className="book-card-go">
                  <ArrowForwardIcon />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default Allbooks;
