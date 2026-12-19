import React, { useCallback, useEffect, useState } from "react";
import "../AdminDashboard.css";
import axios from "axios";
import DashboardSelect from "./DashboardSelect";
import "../../MemberDashboard/MemberDashboard.css";
import { penaltyForDueDate } from "../../../../utils/dateUtils";
import AccountCircleIcon from "@material-ui/icons/AccountCircle";
import SearchIcon from "@material-ui/icons/Search";

const errorText = (err, fallback) => {
  const data = err?.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  return fallback;
};

function GetMember() {
  const API_URL = process.env.REACT_APP_API_URL;

  const [allMembersOptions, setAllMembersOptions] = useState([]);
  const [memberId, setMemberId] = useState("");
  const [memberDetails, setMemberDetails] = useState(null);
  const [payingFine, setPayingFine] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  // Fetch Members
  useEffect(() => {
    let cancelled = false;
    const getMembers = async () => {
      try {
        const response = await axios.get(API_URL + "api/users/allmembers");
        if (!cancelled) {
          setAllMembersOptions(
            (response.data || []).map((member) => ({
              value: `${member._id}`,
              text: `${
                member.userType === "Student"
                  ? `${member.userFullName}[${member.admissionId}]`
                  : `${member.userFullName}[${member.employeeId}]`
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

  const getMemberDetails = useCallback(async () => {
    if (!memberId) return;
    try {
      const response = await axios.get(
        API_URL + "api/users/getuser/" + memberId
      );
      setMemberDetails(response.data);
    } catch (err) {
      setMemberDetails(null);
      setMessage({
        type: "error",
        text: errorText(err, "Unable to load the member details."),
      });
    }
  }, [API_URL, memberId]);

  useEffect(() => {
    setMessage({ type: "", text: "" });
    getMemberDetails();
  }, [getMemberDetails]);

  const payFine = async () => {
    if (!memberDetails) return;
    if (
      !window.confirm(
        `Mark the fine of Rs.${memberDetails.fineDue} as paid for ${memberDetails.userFullName}?`
      )
    ) {
      return;
    }
    setPayingFine(true);
    setMessage({ type: "", text: "" });
    try {
      const response = await axios.put(
        API_URL + "api/users/pay-fine/" + memberId
      );
      setMessage({
        type: "success",
        text: response.data?.message || "Fine paid successfully.",
      });
      await getMemberDetails();
    } catch (err) {
      setMessage({
        type: "error",
        text: errorText(err, "Unable to pay the fine."),
      });
    } finally {
      setPayingFine(false);
    }
  };

  const issuedTransactions = (memberDetails?.activeTransactions || []).filter(
    (data) => data.transactionType === "Issued"
  );
  const reservedTransactions = (memberDetails?.activeTransactions || []).filter(
    (data) => data.transactionType === "Reserved"
  );
  const historyTransactions = memberDetails?.prevTransactions || [];

  return (
    <div>
      <div className="getmember-header">
        <p className="dashboard-option-title">Member Lookup</p>
        <p className="getmember-subtitle">
          Select a member to view their profile, active loans, reservations, and
          reading history.
        </p>
      </div>
      <div className="semanticdropdown getmember-dropdown">
        <DashboardSelect
          id="member-lookup"
          placeholder="Select member"
          search
          value={memberId}
          options={allMembersOptions}
          onChange={setMemberId}
          ariaLabel="Select member"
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

      {!memberId && (
        <div className="getmember-empty">
          <AccountCircleIcon />
          <p>
            <b>No member selected yet</b>
          </p>
          <p>
            Search by name or ID in the field above to open a member profile.
          </p>
          <span className="getmember-empty-hint">
            <SearchIcon /> Tip: type a name to filter instantly
          </span>
        </div>
      )}

      {memberId && (
        <div>
          <div className="member-profile-content" id="profile@member">
            <div className="user-details-topbar">
              <img
                className="user-profileimage"
                src="./assets/images/Profile.png"
                alt=""
              />
              <div className="user-info">
                <p className="user-name">{memberDetails?.userFullName}</p>
                <p className="user-id">
                  {memberDetails?.userType === "Student"
                    ? memberDetails?.admissionId
                    : memberDetails?.employeeId}
                </p>
                <p className="user-email">{memberDetails?.email}</p>
                <p className="user-phone">{memberDetails?.mobileNumber}</p>
              </div>
            </div>
            <div className="user-details-specific">
              <div className="specific-left">
                <div className="specific-left-top">
                  <p className="specific-left-topic">
                    <span>
                      <b>Age</b>
                    </span>
                    <span>{memberDetails?.age}</span>
                  </p>
                  <p className="specific-left-topic">
                    <span>
                      <b>Gender</b>
                    </span>
                    <span>{memberDetails?.gender}</span>
                  </p>
                </div>
                <div className="specific-left-bottom">
                  <p className="specific-left-topic">
                    <span>
                      <b>DOB</b>
                    </span>
                    <span>{memberDetails?.dob}</span>
                  </p>
                  <p className="specific-left-topic">
                    <span>
                      <b>Address</b>
                    </span>
                    <span>{memberDetails?.address}</span>
                  </p>
                </div>
              </div>
              <div className="specific-right">
                <div className="specific-right-top">
                  <p className="specific-right-topic">
                    <b>Penalty Points</b>
                  </p>
                  <p className="member-stat-value">
                    {memberDetails?.points ?? 0}
                  </p>
                </div>
                <div className="dashboard-title-line"></div>
                <div className="specific-right-fine">
                  <p className="specific-right-topic">
                    <b>Fine Due</b>
                  </p>
                  {(memberDetails?.fineDue || 0) > 0 ? (
                    <div className="fine-due-box">
                      <p className="fine-due-value">Rs.{memberDetails.fineDue}</p>
                      <button
                        className="pay-fine-button"
                        disabled={payingFine}
                        onClick={payFine}
                      >
                        {payingFine ? "Processing..." : "Mark Fine Paid"}
                      </button>
                    </div>
                  ) : (
                    <p className="member-stat-clear">No fine due</p>
                  )}
                </div>
              </div>
            </div>
            {(memberDetails?.fineDue || 0) > 0 && (
              <p className="fine-warning-text" style={{ marginTop: "15px" }}>
                {memberDetails.userFullName} has an unpaid fine of Rs.
                {memberDetails.fineDue} and cannot be issued or reserve books
                until it is paid.
              </p>
            )}
          </div>

          <div className="member-activebooks-content" id="activebooks@member">
            <p className="member-dashboard-heading">Issued</p>
            <table className="activebooks-table">
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Book-Name</th>
                  <th>From Date</th>
                  <th>To Date</th>
                  <th>Penalty Points</th>
                </tr>
              </thead>
              <tbody>
                {issuedTransactions.length > 0 ? (
                  issuedTransactions.map((data, index) => (
                    <tr key={data._id || index}>
                      <td>{index + 1}</td>
                      <td>{data.bookName}</td>
                      <td>{data.fromDate}</td>
                      <td>{data.toDate}</td>
                      <td>-{penaltyForDueDate(data.toDate)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="empty-table-cell" colSpan={5}>
                      No books issued to this member right now.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div
            className="member-reservedbooks-content"
            id="reservedbooks@member"
          >
            <p className="member-dashboard-heading">Reserved</p>
            <table className="activebooks-table">
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Book-Name</th>
                  <th>Reserve Date</th>
                  <th>
                    Due Date
                    <br />
                    <span style={{ fontSize: "10px", fontWeight: "400" }}>
                      [+10 days]
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {reservedTransactions.length > 0 ? (
                  reservedTransactions.map((data, index) => (
                    <tr key={data._id || index}>
                      <td>{index + 1}</td>
                      <td>{data.bookName}</td>
                      <td>{data.fromDate}</td>
                      <td>{data.toDate}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="empty-table-cell" colSpan={4}>
                      No active reservations for this member.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="member-history-content" id="history@member">
            <p className="member-dashboard-heading">History</p>
            <table className="activebooks-table">
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Book-Name</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Return Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {historyTransactions.length > 0 ? (
                  historyTransactions.map((data, index) => (
                    <tr key={data._id || index}>
                      <td>{index + 1}</td>
                      <td>{data.bookName}</td>
                      <td>{data.fromDate}</td>
                      <td>{data.toDate}</td>
                      <td>{data.returnDate || "—"}</td>
                      <td>
                        <span className="member-status-badge">
                          {data.transactionStatus === "Completed"
                            ? "Returned"
                            : data.transactionStatus || "—"}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="empty-table-cell" colSpan={6}>
                      No returned books yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default GetMember;
