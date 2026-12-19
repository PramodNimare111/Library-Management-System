import React, { useEffect, useState } from "react";
import axios from "axios";
import "./ReservedBooks.css";
import BookmarkBorderIcon from "@material-ui/icons/BookmarkBorder";
import AccessTimeIcon from "@material-ui/icons/AccessTime";

function ReservedBooks() {
  const API_URL = process.env.REACT_APP_API_URL;
  const [reservations, setReservations] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const loadReservations = async () => {
      try {
        const response = await axios.get(
          API_URL + "api/reservations/active"
        );
        if (!cancelled) {
          setReservations(Array.isArray(response.data) ? response.data : []);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setReservations([]);
          setError("Live holds could not be loaded right now.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadReservations();
    return () => {
      cancelled = true;
    };
  }, [API_URL]);

  return (
    <section className="reservedbooks-container">
      <div className="section-shell">
        <div className="reservedbooks-panel">
          <div className="reservedbooks-head">
            <div>
              <p className="reservedbooks-kicker">
                <span className="reservedbooks-live"></span>
                Live from the desk
              </p>
              <h2 className="reservedbooks-title">Books on hold right now</h2>
              <p className="reservedbooks-sub">
                Reserved copies waiting for their readers. If a hold is not collected
                by its reservation date, the copy is automatically released.
              </p>
            </div>
            <span className="reservedbooks-icon" aria-hidden="true">
              <BookmarkBorderIcon />
            </span>
          </div>

          {loading ? (
            <div className="reservedbooks-empty" role="status">
              <BookmarkBorderIcon />
              <p>Checking the hold shelf…</p>
            </div>
          ) : error ? (
            <div className="reservedbooks-empty" role="alert">
              <BookmarkBorderIcon />
              <p>{error}</p>
              <span>Please check back in a moment.</span>
            </div>
          ) : reservations.length === 0 ? (
            <div className="reservedbooks-empty">
              <BookmarkBorderIcon />
              <p>No books are on hold right now.</p>
              <span>Reserve a title from the catalogue and it will appear here.</span>
            </div>
          ) : (
            <div className="reservedbooks-grid">
              {reservations.map((reservation) => (
                <div className="reservedbooks-card" key={reservation._id}>
                  <div className="reservedbooks-person">
                    <span className="reservedbooks-avatar" aria-hidden="true">
                      <BookmarkBorderIcon />
                    </span>
                    <div className="reservedbooks-person-text">
                      <strong>Held for a reader</strong>
                      <span>Reserved copy</span>
                    </div>
                  </div>
                  <p className="reservedbooks-book">{reservation.bookName}</p>
                  <div className="reservedbooks-dates">
                    <span>
                      <AccessTimeIcon />
                      Reserve: {reservation.fromDate || "—"}
                    </span>
                    <span className="reservedbooks-due">
                      Due: {reservation.toDate || "—"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default ReservedBooks;
