import React, { useEffect, useState } from "react";
import axios from "axios";
import "./ReservedBooks.css";

function ReservedBooks() {
  const API_URL = process.env.REACT_APP_API_URL;
  const [reservations, setReservations] = useState([]);

  useEffect(() => {
    const loadReservations = async () => {
      try {
        const response = await axios.get(
          API_URL + "api/transactions/all-transactions"
        );
        const reserved = response.data
          .filter(
            (transaction) =>
              transaction.transactionType === "Reserved" &&
              transaction.transactionStatus !== "Completed"
          )
          .slice(0, 6);
        setReservations(reserved);
      } catch (err) {
        console.log(err);
      }
    };
    loadReservations();
  }, [API_URL]);

  return (
    <div className="reservedbooks-container">
      <h className="reservedbooks-title">Books On Hold</h>
      <table className="reservedbooks-table">
        <tbody>
          <tr>
            <th>Name</th>
            <th>Book</th>
            <th>Date</th>
          </tr>
          {reservations.length === 0 && (
            <tr>
              <td colSpan="3">No books are on hold right now.</td>
            </tr>
          )}
          {reservations.map((reservation) => (
            <tr key={reservation._id}>
              <td>{reservation.borrowerName}</td>
              <td>{reservation.bookName}</td>
              <td>{reservation.toDate}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ReservedBooks;
