import React, { useContext, useEffect, useState } from "react";
import "../AdminDashboard.css";
import "../../MemberDashboard/MemberDashboard.css";
import axios from "axios";
import { AuthContext } from "../../../../Context/AuthContext";

function AdminProfile() {
  const API_URL = process.env.REACT_APP_API_URL;
  const { user } = useContext(AuthContext);
  const [adminDetails, setAdminDetails] = useState(null);
  const [error, setError] = useState("");

  /* Fetch the logged in admin's details */
  useEffect(() => {
    let cancelled = false;
    const getAdminDetails = async () => {
      if (!user?._id) return;
      try {
        const response = await axios.get(
          API_URL + "api/users/getuser/" + user._id
        );
        if (!cancelled) {
          setAdminDetails(response.data);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError("Your profile could not be loaded right now.");
        }
      }
    };
    getAdminDetails();
    return () => {
      cancelled = true;
    };
  }, [API_URL, user]);

  return (
    <div className="member-profile-content" id="profile@admin">
      {error && (
        <p className="dashboard-feedback error" role="alert">
          {error}
        </p>
      )}
      <div className="user-details-topbar">
        <img
          className="user-profileimage"
          src={`${process.env.PUBLIC_URL || ""}/assets/images/Profile.png`}
          alt=""
        />
        <div className="user-info">
          <p className="user-name">
            {adminDetails?.userFullName || user?.userFullName || "Administrator"}
          </p>
          <p className="user-id">
            {adminDetails?.userType === "Student"
              ? adminDetails?.admissionId
              : adminDetails?.employeeId}
          </p>
          <p className="user-email">{adminDetails?.email}</p>
          <p className="user-phone">{adminDetails?.mobileNumber}</p>
        </div>
      </div>
      <div className="user-details-specific">
        <div className="specific-left">
          <div className="specific-left-top">
            <p className="specific-left-topic">
              <span>
                <b>Age</b>
              </span>
              <span>{adminDetails?.age ?? "—"}</span>
            </p>
            <p className="specific-left-topic">
              <span>
                <b>Gender</b>
              </span>
              <span>{adminDetails?.gender ?? "—"}</span>
            </p>
          </div>
          <div className="specific-left-bottom">
            <p className="specific-left-topic">
              <span>
                <b>DOB</b>
              </span>
              <span>{adminDetails?.dob ?? "—"}</span>
            </p>
            <p className="specific-left-topic">
              <span>
                <b>Address</b>
              </span>
              <span>{adminDetails?.address ?? "—"}</span>
            </p>
          </div>
        </div>
        <div className="specific-right">
          <div className="specific-right-top">
            <p className="specific-right-topic">
              <b>Role</b>
            </p>
            <p className="member-stat-value member-stat-text">
              {adminDetails?.isAdmin ? "Administrator" : "Member"}
            </p>
          </div>
          <div className="dashboard-title-line"></div>
          <div className="specific-right-bottom">
            <p className="specific-right-topic">
              <b>User Type</b>
            </p>
            <p className="member-stat-value member-stat-text">
              {adminDetails?.userType ?? "—"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminProfile;
