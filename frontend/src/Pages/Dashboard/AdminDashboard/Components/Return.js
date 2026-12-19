import React, { useEffect, useState } from "react";
import "../AdminDashboard.css";
import axios from "axios";
import DashboardSelect from "./DashboardSelect";
import "../../MemberDashboard/MemberDashboard.css";
import {
  formatPenaltyPoints,
  parseApiDate,
} from "../../../../utils/dateUtils";

const errorText = (err, fallback) => {
  const data = err?.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  return fallback;
};

function Return() {
  const API_URL = process.env.REACT_APP_API_URL;

  const [allTransactions, setAllTransactions] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [allMembersOptions, setAllMembersOptions] = useState([]);
  const [borrowerId, setBorrowerId] = useState("");
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });

  // Fetching all Members
  useEffect(() => {
    let cancelled = false;
    const getMembers = async () => {
      try {
        const response = await axios.get(API_URL + "api/users/allmembers");
        if (!cancelled) {
          setAllMembersOptions(
            (response.data || []).map((member) => ({
              value: `${member?._id}`,
              text: `${
                member?.userType === "Student"
                  ? `${member?.userFullName}[${member?.admissionId}]`
                  : `${member?.userFullName}[${member?.employeeId}]`
              }`,
            }))
          );
        }
      } catch (err) {
        if (!cancelled) {
          setMessage({
            type: "error",
            text: "Members could not be loaded right now.",
          });
        }
      }
    };
    getMembers();
    return () => {
      cancelled = true;
    };
  }, [API_URL]);

  /* Getting all active transactions */
  useEffect(() => {
    let cancelled = false;
    const getAllTransactions = async () => {
      try {
        const response = await axios.get(
          API_URL + "api/transactions/all-transactions"
        );
        if (!cancelled) {
          const sorted = [...(response.data || [])]
            .sort(
              (a, b) =>
                (parseApiDate(a.toDate)?.getTime() || 0) -
                (parseApiDate(b.toDate)?.getTime() || 0)
            )
            .filter((data) => data.transactionStatus === "Active");
          setAllTransactions(sorted);
        }
      } catch (err) {
        if (!cancelled) {
          setMessage({
            type: "error",
            text: "Transactions could not be loaded right now.",
          });
        }
      }
    };
    getAllTransactions();
    return () => {
      cancelled = true;
    };
  }, [API_URL, refreshKey]);

  const returnBook = async (transaction) => {
    if (
      !window.confirm(
        `Mark "${transaction.bookName}" as returned by ${transaction.borrowerName}?`
      )
    ) {
      return;
    }
    setBusyId(transaction._id);
    setMessage({ type: "", text: "" });
    try {
      /* The backend marks the transaction Completed, sets the return date,
         adjusts points, moves it to history and restores the copy count */
      await axios.put(
        API_URL + "api/transactions/update-transaction/" + transaction._id,
        { transactionStatus: "Completed" }
      );
      setMessage({
        type: "success",
        text: `"${transaction.bookName}" returned to the library successfully.`,
      });
      setRefreshKey((key) => key + 1);
    } catch (err) {
      setMessage({
        type: "error",
        text: errorText(err, "Unable to return the book."),
      });
    } finally {
      setBusyId("");
    }
  };

  const convertToIssue = async (transaction) => {
    if (
      !window.confirm(
        `Issue "${transaction.bookName}" to ${transaction.borrowerName}? The reservation will become a 10-day loan starting today.`
      )
    ) {
      return;
    }
    setBusyId(transaction._id);
    setMessage({ type: "", text: "" });
    try {
      await axios.put(
        API_URL + "api/transactions/update-transaction/" + transaction._id,
        { transactionType: "Issued" }
      );
      setMessage({
        type: "success",
        text: `"${transaction.bookName}" issued successfully. Due in 10 days.`,
      });
      setRefreshKey((key) => key + 1);
    } catch (err) {
      setMessage({
        type: "error",
        text: errorText(err, "Unable to issue the book."),
      });
    } finally {
      setBusyId("");
    }
  };

  const filteredIssued = allTransactions.filter(
    (data) =>
      data.transactionType === "Issued" &&
      (!borrowerId || data.borrowerId === borrowerId)
  );
  const filteredReserved = allTransactions.filter(
    (data) =>
      data.transactionType === "Reserved" &&
      (!borrowerId || data.borrowerId === borrowerId)
  );

  return (
    <div>
      <div className="semanticdropdown returnbook-dropdown">
        <DashboardSelect
          id="return-member"
          placeholder="Select member (all members)"
          search
          value={borrowerId}
          options={allMembersOptions}
          onChange={setBorrowerId}
          ariaLabel="Filter transactions by member"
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

      <p className="dashboard-option-title">Issued</p>
      <table className="admindashboard-table">
        <thead>
          <tr>
            <th>Book Name</th>
            <th>Borrower Name</th>
            <th>From Date</th>
            <th>To Date</th>
            <th>Penalty Points</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {filteredIssued.length > 0 ? (
            filteredIssued.map((data) => (
              <tr key={data._id}>
                <td>{data.bookName}</td>
                <td>{data.borrowerName}</td>
                <td>{data.fromDate}</td>
                <td>{data.toDate}</td>
                <td>{formatPenaltyPoints(data.toDate)}</td>
                <td>
                  <button
                    type="button"
                    className="table-action-btn return-btn"
                    disabled={busyId === data._id}
                    onClick={() => returnBook(data)}
                  >
                    {busyId === data._id ? "Returning…" : "Return"}
                  </button>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td className="empty-table-cell" colSpan={6}>
                No active issued books
                {borrowerId ? " for this member" : " right now"}.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <p className="dashboard-option-title">Reserved</p>
      <table className="admindashboard-table">
        <thead>
          <tr>
            <th>Book Name</th>
            <th>Borrower Name</th>
            <th>Reserve Date</th>
            <th>
              Due Date
              <br />
              <span style={{ fontSize: "10px" }}>[+10 days]</span>
            </th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {filteredReserved.length > 0 ? (
            filteredReserved.map((data) => (
              <tr key={data._id}>
                <td>{data.bookName}</td>
                <td>{data.borrowerName}</td>
                <td>{data.fromDate}</td>
                <td>{data.toDate}</td>
                <td>
                  <button
                    type="button"
                    className="table-action-btn issue-btn"
                    disabled={busyId === data._id}
                    onClick={() => convertToIssue(data)}
                  >
                    {busyId === data._id ? "Issuing…" : "Issue Book"}
                  </button>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td className="empty-table-cell" colSpan={5}>
                No active reservations
                {borrowerId ? " for this member" : " right now"}.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default Return;
