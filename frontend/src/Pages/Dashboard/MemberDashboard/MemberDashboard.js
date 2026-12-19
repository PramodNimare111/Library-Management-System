import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import "../AdminDashboard/AdminDashboard.css";
import "./MemberDashboard.css";

import LibraryBooksIcon from "@material-ui/icons/LibraryBooks";
import AccountCircleIcon from "@material-ui/icons/AccountCircle";
import BookIcon from "@material-ui/icons/Book";
import HistoryIcon from "@material-ui/icons/History";
import LocalLibraryIcon from "@material-ui/icons/LocalLibrary";
import PowerSettingsNewIcon from "@material-ui/icons/PowerSettingsNew";
import CloseIcon from "@material-ui/icons/Close";
import DoubleArrowIcon from "@material-ui/icons/DoubleArrow";
import BookmarkBorderIcon from "@material-ui/icons/BookmarkBorder";
import EditIcon from "@material-ui/icons/Edit";
import { AuthContext } from "../../../Context/AuthContext";
import axios from "axios";
import { penaltyForDueDate } from "../../../utils/dateUtils";

const errorText = (err, fallback) => {
  const data = err?.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  return fallback;
};

const TABS = [
  { id: "profile", label: "Profile", icon: AccountCircleIcon },
  { id: "active", label: "Active", icon: LocalLibraryIcon },
  { id: "reserved", label: "Reserved", icon: BookIcon },
  { id: "requests", label: "Requests", icon: BookmarkBorderIcon },
  { id: "history", label: "History", icon: HistoryIcon },
];

const buildProfileForm = (details) => ({
  userFullName: details?.userFullName || "",
  email: details?.email || "",
  mobileNumber: details?.mobileNumber ? String(details.mobileNumber) : "",
  address: details?.address || "",
  age: details?.age ? String(details.age) : "",
  gender: details?.gender || "",
  password: "",
});

const GENDER_OPTIONS = ["Male", "Female", "Other"];

function MemberDashboard() {
  const [active, setActive] = useState("profile");
  const [sidebar, setSidebar] = useState(false);
  const contentRef = useRef(null);

  const API_URL = process.env.REACT_APP_API_URL;
  const { user, logout, dispatch } = useContext(AuthContext);
  const [memberDetails, setMemberDetails] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payingFine, setPayingFine] = useState(false);
  const [cancelingId, setCancelingId] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });
  const [editing, setEditing] = useState(false);
  const [profileForm, setProfileForm] = useState(buildProfileForm(null));
  const [savingProfile, setSavingProfile] = useState(false);

  const loadMemberDetails = useCallback(async () => {
    if (!user?._id) return;
    try {
      const response = await axios.get(
        API_URL + "api/users/getuser/" + user._id
      );
      setMemberDetails(response.data);
    } catch (err) {
      setMessage({
        type: "error",
        text: errorText(err, "Unable to load your profile right now."),
      });
    }
  }, [API_URL, user]);

  const loadRequests = useCallback(async () => {
    if (!user?._id) return;
    try {
      const response = await axios.get(
        API_URL + "api/reservations/user/" + user._id
      );
      setRequests(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setMessage({
        type: "error",
        text: errorText(err, "Unable to load your reservation requests."),
      });
    }
  }, [API_URL, user]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      await Promise.all([loadMemberDetails(), loadRequests()]);
      if (!cancelled) setLoading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [loadMemberDetails, loadRequests]);

  useEffect(() => {
    if (!editing && memberDetails) {
      setProfileForm(buildProfileForm(memberDetails));
    }
  }, [memberDetails, editing]);

  const payFine = async () => {
    if (!memberDetails) return;
    if (!window.confirm(`Pay the pending fine of Rs.${memberDetails.fineDue}?`)) {
      return;
    }
    setPayingFine(true);
    setMessage({ type: "", text: "" });
    try {
      const response = await axios.put(
        API_URL + "api/users/pay-fine/" + user._id,
        {}
      );
      setMessage({
        type: "success",
        text: response.data?.message || "Fine paid successfully.",
      });
      await loadMemberDetails();
    } catch (err) {
      setMessage({
        type: "error",
        text: errorText(err, "Unable to pay the fine."),
      });
    } finally {
      setPayingFine(false);
    }
  };

  const cancelRequest = async (request) => {
    if (
      !window.confirm(
        `Cancel your reservation request for "${request.bookName}"?`
      )
    ) {
      return;
    }
    setCancelingId(request._id);
    setMessage({ type: "", text: "" });
    try {
      const response = await axios.put(
        API_URL + "api/reservations/" + request._id + "/cancel",
        {}
      );
      setMessage({
        type: "success",
        text:
          response.data?.message ||
          `Reservation for "${request.bookName}" cancelled.`,
      });
      await Promise.all([loadMemberDetails(), loadRequests()]);
    } catch (err) {
      setMessage({
        type: "error",
        text: errorText(err, "Unable to cancel the reservation."),
      });
    } finally {
      setCancelingId("");
    }
  };

  const updateProfileField = (field, value) => {
    setProfileForm((previous) => ({ ...previous, [field]: value }));
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });
    if (
      !profileForm.userFullName.trim() ||
      !profileForm.email.trim() ||
      !profileForm.mobileNumber.trim() ||
      !profileForm.address.trim() ||
      !profileForm.age
    ) {
      setMessage({
        type: "error",
        text: "Please fill every profile field before saving.",
      });
      return;
    }
    if (profileForm.password && profileForm.password.length < 6) {
      setMessage({
        type: "error",
        text: "New password must be at least 6 characters.",
      });
      return;
    }
    setSavingProfile(true);
    const payload = {
      userFullName: profileForm.userFullName.trim(),
      email: profileForm.email.trim(),
      mobileNumber: profileForm.mobileNumber.trim(),
      address: profileForm.address.trim(),
      age: profileForm.age,
    };
    if (profileForm.gender) payload.gender = profileForm.gender;
    if (profileForm.password) payload.password = profileForm.password;
    try {
      const response = await axios.put(
        API_URL + "api/users/updateuser/" + user._id,
        payload
      );
      const updatedUser = response.data?.user || {};
      setMemberDetails((previous) => ({
        ...(previous || {}),
        ...updatedUser,
      }));
      if (dispatch) {
        dispatch({
          type: "LOGIN_SUCCESS",
          payload: { ...user, ...updatedUser },
        });
      }
      setEditing(false);
      setMessage({ type: "success", text: "Profile updated successfully." });
    } catch (err) {
      setMessage({
        type: "error",
        text: errorText(err, "Unable to update your profile."),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const issuedTransactions = (memberDetails?.activeTransactions || []).filter(
    (data) => data.transactionType === "Issued"
  );
  const reservedTransactions = (memberDetails?.activeTransactions || []).filter(
    (data) => data.transactionType === "Reserved"
  );
  const historyTransactions = memberDetails?.prevTransactions || [];
  const activeRequests = requests.filter((request) =>
    ["Pending", "Approved"].includes(request.status)
  );

  const selectTab = (tabId) => {
    setActive(tabId);
    setSidebar(false);
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  };

  return (
    <div className="dashboard">
      <div className="dashboard-card">
        <button
          type="button"
          className="sidebar-toggler"
          onClick={() => setSidebar(!sidebar)}
          aria-label={sidebar ? "Close dashboard menu" : "Open dashboard menu"}
          aria-expanded={sidebar}
          aria-controls="member-dashboard-nav"
        >
          {sidebar ? (
            <CloseIcon aria-hidden="true" />
          ) : (
            <DoubleArrowIcon aria-hidden="true" />
          )}
        </button>
        <nav
          id="member-dashboard-nav"
          className={sidebar ? "dashboard-options active" : "dashboard-options"}
          aria-label="Member portal"
        >
          <div className="dashboard-logo">
            <span className="dashboard-logo-mark">
              <LibraryBooksIcon aria-hidden="true" />
            </span>
            <div className="dashboard-logo-text">
              <p className="logo-name">
                Libro<span>.</span>
              </p>
              <span className="logo-caption">Member portal</span>
            </div>
          </div>
          <p className="dashboard-nav-label">My library</p>
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const clicked = active === tab.id;
            return (
              <button
                type="button"
                key={tab.id}
                className={`dashboard-option ${clicked ? "clicked" : ""}`}
                aria-current={clicked ? "page" : undefined}
                onClick={() => selectTab(tab.id)}
              >
                <Icon className="dashboard-option-icon" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
          <button
            type="button"
            className="dashboard-option dashboard-logout"
            onClick={logout}
          >
            <PowerSettingsNewIcon
              className="dashboard-option-icon"
              aria-hidden="true"
            />
            Log out
          </button>
        </nav>

        <div className="dashboard-option-content" ref={contentRef}>
          {message.text && (
            <p
              className={`dashboard-feedback ${message.type}`}
              role={message.type === "error" ? "alert" : "status"}
            >
              {message.text}
            </p>
          )}
          {active === "profile" && (
          <div className="member-profile-content" id="profile@member">
            <div className="user-details-topbar">
              <img
                className="user-profileimage"
                src={`${process.env.PUBLIC_URL || ""}/assets/images/Profile.png`}
                alt=""
              />
              <div className="user-info">
                <p className="user-name">
                  {memberDetails?.userFullName || user?.userFullName || "Reader"}
                </p>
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
                    <span>{loading && !memberDetails ? "…" : memberDetails?.age ?? "—"}</span>
                  </p>
                  <p className="specific-left-topic">
                    <span>
                      <b>Gender</b>
                    </span>
                    <span>
                      {loading && !memberDetails
                        ? "…"
                        : memberDetails?.gender ?? "—"}
                    </span>
                  </p>
                </div>
                <div className="specific-left-bottom">
                  <p className="specific-left-topic">
                    <span>
                      <b>DOB</b>
                    </span>
                    <span>{loading && !memberDetails ? "…" : memberDetails?.dob ?? "—"}</span>
                  </p>
                  <p className="specific-left-topic">
                    <span>
                      <b>Address</b>
                    </span>
                    <span>
                      {loading && !memberDetails
                        ? "…"
                        : memberDetails?.address ?? "—"}
                    </span>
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
                      <p className="fine-due-value">
                        Rs.{memberDetails.fineDue}
                      </p>
                      <button
                        type="button"
                        className="pay-fine-button"
                        disabled={payingFine}
                        onClick={payFine}
                      >
                        {payingFine
                          ? "Processing..."
                          : `Pay Rs.${memberDetails.fineDue}`}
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
                You have an unpaid fine of Rs.{memberDetails.fineDue}. You
                cannot issue or reserve books until this fine is paid. Overdue
                returns cost 10 penalty points per overdue day; at -100 points
                a Rs.500 fine is charged.
              </p>
            )}

            <div className="member-profile-actions">
              {!editing ? (
                <button
                  type="button"
                  className="member-edit-button"
                  onClick={() => {
                    setProfileForm(buildProfileForm(memberDetails));
                    setEditing(true);
                    setMessage({ type: "", text: "" });
                  }}
                  disabled={!memberDetails}
                >
                  <EditIcon aria-hidden="true" /> Edit profile
                </button>
              ) : (
                <form className="member-profile-form" onSubmit={saveProfile}>
                  <p className="member-dashboard-heading">Edit profile</p>
                  <div className="member-profile-grid">
                    <label htmlFor="profile-name">
                      Full Name
                      <input
                        id="profile-name"
                        type="text"
                        value={profileForm.userFullName}
                        required
                        onChange={(e) =>
                          updateProfileField("userFullName", e.target.value)
                        }
                      />
                    </label>
                    <label htmlFor="profile-email">
                      Email
                      <input
                        id="profile-email"
                        type="email"
                        value={profileForm.email}
                        required
                        onChange={(e) =>
                          updateProfileField("email", e.target.value)
                        }
                      />
                    </label>
                    <label htmlFor="profile-mobile">
                      Mobile Number
                      <input
                        id="profile-mobile"
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]{10}"
                        title="Enter a 10-digit mobile number"
                        value={profileForm.mobileNumber}
                        required
                        onChange={(e) =>
                          updateProfileField("mobileNumber", e.target.value)
                        }
                      />
                    </label>
                    <label htmlFor="profile-age">
                      Age
                      <input
                        id="profile-age"
                        type="number"
                        min="1"
                        max="120"
                        value={profileForm.age}
                        required
                        onChange={(e) =>
                          updateProfileField("age", e.target.value)
                        }
                      />
                    </label>
                    <label htmlFor="profile-gender">
                      Gender
                      <select
                        id="profile-gender"
                        value={profileForm.gender}
                        onChange={(e) =>
                          updateProfileField("gender", e.target.value)
                        }
                      >
                        <option value="">Prefer not to say</option>
                        {GENDER_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label htmlFor="profile-address" className="wide">
                      Address
                      <input
                        id="profile-address"
                        type="text"
                        value={profileForm.address}
                        required
                        onChange={(e) =>
                          updateProfileField("address", e.target.value)
                        }
                      />
                    </label>
                    <label htmlFor="profile-password" className="wide">
                      New Password (optional)
                      <input
                        id="profile-password"
                        type="password"
                        minLength="6"
                        autoComplete="new-password"
                        placeholder="Leave blank to keep your current password"
                        value={profileForm.password}
                        onChange={(e) =>
                          updateProfileField("password", e.target.value)
                        }
                      />
                    </label>
                  </div>
                  <div className="member-profile-form-actions">
                    <button
                      type="submit"
                      className="member-save-button"
                      disabled={savingProfile}
                    >
                      {savingProfile ? "Saving…" : "Save changes"}
                    </button>
                    <button
                      type="button"
                      className="member-cancel-button"
                      disabled={savingProfile}
                      onClick={() => {
                        setEditing(false);
                        setProfileForm(buildProfileForm(memberDetails));
                        setMessage({ type: "", text: "" });
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
          )}

          {active === "active" && (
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
                      <td>
                        {penaltyForDueDate(data.toDate) > 0
                          ? `-${penaltyForDueDate(data.toDate)}`
                          : "0"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="empty-table-cell" colSpan={5}>
                      Nothing issued right now. Reserve a title from the
                      catalogue to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          )}

          {active === "reserved" && (
          <div className="member-reservedbooks-content" id="reservedbooks@member">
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
                      No active reservations. Approved reservations appear here
                      on your reserve date.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          )}

          {active === "requests" && (
          <div className="member-history-content" id="requests@member">
            <p className="member-dashboard-heading">Reservation Requests</p>
            <table className="activebooks-table">
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Book-Name</th>
                  <th>Reserve Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {requests.length === 0 ? (
                  <tr>
                    <td className="empty-table-cell" colSpan={5}>
                      No reservation requests yet. Pick a book and choose a
                      pickup date to place one.
                    </td>
                  </tr>
                ) : (
                  requests.map((request, index) => {
                    const canCancel = ["Pending", "Approved"].includes(
                      request.status
                    );
                    return (
                      <tr key={request._id || index}>
                        <td>{index + 1}</td>
                        <td>{request.bookName}</td>
                        <td>{request.reserveDate || request.fromDate}</td>
                        <td>
                          <span className="member-status-badge">
                            {request.status}
                          </span>
                          {request.adminMessage && (
                            <span className="member-request-note">
                              {request.adminMessage}
                            </span>
                          )}
                        </td>
                        <td>
                          {canCancel ? (
                            <button
                              type="button"
                              className="member-cancel-button"
                              disabled={cancelingId === request._id}
                              onClick={() => cancelRequest(request)}
                            >
                              {cancelingId === request._id
                                ? "Cancelling…"
                                : "Cancel"}
                            </button>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            {activeRequests.length > 0 && (
              <p className="member-request-hint">
                Pending requests hold no copy yet. Approved requests hold one
                copy until the reservation date; cancelling releases it for
                other readers.
              </p>
            )}
          </div>
          )}

          {active === "history" && (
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
                      No reading history yet. Returned books will be listed
                      here.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default MemberDashboard;
