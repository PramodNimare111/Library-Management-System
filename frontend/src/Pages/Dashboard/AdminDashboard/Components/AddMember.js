import React, { useEffect, useState } from "react";
import "../AdminDashboard.css";
import axios from "axios";
import DashboardSelect from "./DashboardSelect";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import {
  calculateAgeFromDob,
  formatDdMmYyyy,
} from "../../../../utils/dateUtils";

const errorText = (err, fallback) => {
  const data = err?.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  return fallback;
};

const EMPTY_FORM = {
  userFullName: "",
  admissionId: "",
  employeeId: "",
  address: "",
  email: "",
  password: "",
  mobileNumber: "",
  userType: "",
  gender: "",
  age: "",
  dob: null,
  dobString: "",
};

function AddMember() {
  const API_URL = process.env.REACT_APP_API_URL;
  const [isLoading, setIsLoading] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [recentAddedMembers, setRecentAddedMembers] = useState([]);
  const [message, setMessage] = useState({ type: "", text: "" });

  const genderTypes = [
    { value: "Male", text: "Male" },
    { value: "Female", text: "Female" },
    { value: "Other", text: "Other" },
  ];

  const userTypes = [
    { value: "Staff", text: "Staff" },
    { value: "Student", text: "Student" },
  ];

  const updateField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  // Add a Member
  const addMember = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    const idValue =
      form.userType === "Student" ? form.admissionId : form.employeeId;
    if (
      !form.userType ||
      !form.userFullName.trim() ||
      !form.gender ||
      !form.address.trim() ||
      !form.mobileNumber.trim() ||
      !form.email.trim() ||
      form.password.length < 6 ||
      !idValue.trim()
    ) {
      setMessage({
        type: "error",
        text: "Please fill every required field (password needs at least 6 characters).",
      });
      return;
    }
    if (!form.dobString) {
      setMessage({ type: "error", text: "Please select a date of birth." });
      return;
    }
    if (!form.age || Number(form.age) < 1 || Number(form.age) > 120) {
      setMessage({
        type: "error",
        text: "Date of birth must give an age between 1 and 120 years.",
      });
      return;
    }

    setIsLoading(true);
    const userData = {
      userType: form.userType,
      userFullName: form.userFullName.trim(),
      admissionId: form.admissionId.trim(),
      employeeId: form.employeeId.trim(),
      age: form.age,
      dob: form.dobString,
      gender: form.gender,
      address: form.address.trim(),
      mobileNumber: form.mobileNumber.trim(),
      email: form.email.trim(),
      password: form.password,
    };
    try {
      const response = await axios.post(
        API_URL + "api/auth/register",
        userData
      );
      setRecentAddedMembers((previous) =>
        [response.data, ...previous].slice(0, 5)
      );
      setForm(EMPTY_FORM);
      setMessage({
        type: "success",
        text: `Member ${response.data?.userFullName || "account"} added successfully.`,
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: errorText(err, "Unable to add the member. Please try again."),
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch Members
  useEffect(() => {
    let cancelled = false;
    const getMembers = async () => {
      try {
        const response = await axios.get(API_URL + "api/users/allmembers");
        if (!cancelled) {
          setRecentAddedMembers((response.data || []).slice(0, 5));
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

  return (
    <div>
      <p className="dashboard-option-title">Add a Member</p>
      <div className="dashboard-title-line"></div>
      <form className="addmember-form" onSubmit={addMember} noValidate>
        <label className="addmember-form-label" htmlFor="userType">
          User Type<span className="required-field">*</span>
        </label>
        <div className="semanticdropdown">
          <DashboardSelect
            id="userType"
            placeholder="Select user type"
            options={userTypes}
            value={form.userType}
            onChange={(value) => updateField("userType", value)}
            ariaLabel="User Type"
          />
        </div>

        <label className="addmember-form-label" htmlFor="userFullName">
          Full Name<span className="required-field">*</span>
        </label>
        <input
          className="addmember-form-input"
          id="userFullName"
          type="text"
          name="userFullName"
          value={form.userFullName}
          required
          onChange={(e) => updateField("userFullName", e.target.value)}
        />

        <label
          className="addmember-form-label"
          htmlFor={form.userType === "Student" ? "admissionId" : "employeeId"}
        >
          {form.userType === "Student" ? "Admission ID" : "Employee ID"}
          <span className="required-field">*</span>
        </label>
        <input
          className="addmember-form-input"
          id={form.userType === "Student" ? "admissionId" : "employeeId"}
          type="text"
          value={
            form.userType === "Student" ? form.admissionId : form.employeeId
          }
          required
          onChange={(e) =>
            updateField(
              form.userType === "Student" ? "admissionId" : "employeeId",
              e.target.value
            )
          }
        />

        <label className="addmember-form-label" htmlFor="mobileNumber">
          Mobile Number<span className="required-field">*</span>
        </label>
        <input
          className="addmember-form-input"
          id="mobileNumber"
          type="tel"
          inputMode="numeric"
          pattern="[0-9]{10}"
          title="Enter a 10-digit mobile number"
          value={form.mobileNumber}
          required
          onChange={(e) => updateField("mobileNumber", e.target.value)}
        />

        <label className="addmember-form-label" htmlFor="gender">
          Gender<span className="required-field">*</span>
        </label>
        <div className="semanticdropdown">
          <DashboardSelect
            id="gender"
            placeholder="Select gender"
            options={genderTypes}
            value={form.gender}
            onChange={(value) => updateField("gender", value)}
            ariaLabel="Gender"
          />
        </div>

        <label className="addmember-form-label" htmlFor="dob">
          Date of Birth<span className="required-field">*</span>
        </label>
        <DatePicker
          id="dob"
          className="date-picker"
          placeholderText="DD/MM/YYYY"
          selected={form.dob}
          maxDate={new Date()}
          onChange={(date) => {
            const dobString = formatDdMmYyyy(date);
            const calculatedAge = date ? calculateAgeFromDob(date) : null;
            setForm((previous) => ({
              ...previous,
              dob: date,
              dobString,
              age:
                calculatedAge === null || calculatedAge === undefined
                  ? ""
                  : String(calculatedAge),
            }));
          }}
          dateFormat="dd/MM/yyyy"
        />

        <label className="addmember-form-label" htmlFor="age">
          Age<span className="required-field">*</span>
        </label>
        <input
          className="addmember-form-input"
          id="age"
          type="number"
          min="1"
          max="120"
          value={form.age}
          placeholder="Auto-calculated from date of birth"
          readOnly
          aria-readonly="true"
          required
        />
        <p className="addmember-age-hint">
          Calculated automatically from the selected date of birth.
        </p>

        <label className="addmember-form-label" htmlFor="address">
          Address<span className="required-field">*</span>
        </label>
        <input
          className="addmember-form-input address-field"
          id="address"
          value={form.address}
          type="text"
          required
          onChange={(e) => updateField("address", e.target.value)}
        />

        <label className="addmember-form-label" htmlFor="email">
          Email<span className="required-field">*</span>
        </label>
        <input
          className="addmember-form-input"
          id="email"
          type="email"
          value={form.email}
          required
          onChange={(e) => updateField("email", e.target.value)}
        />

        <label className="addmember-form-label" htmlFor="password">
          Password<span className="required-field">*</span>
        </label>
        <input
          className="addmember-form-input"
          id="password"
          type="password"
          minLength="6"
          value={form.password}
          required
          onChange={(e) => updateField("password", e.target.value)}
        />

        {message.text && (
          <p
            className={`dashboard-feedback ${message.type}`}
            role={message.type === "error" ? "alert" : "status"}
          >
            {message.text}
          </p>
        )}

        <input
          className="addmember-submit"
          type="submit"
          value={isLoading ? "SAVING…" : "SUBMIT"}
          disabled={isLoading}
        />
      </form>

      <p className="dashboard-option-title">Recently Added Members</p>
      <div className="dashboard-title-line"></div>
      <table className="admindashboard-table">
        <thead>
          <tr>
            <th>S.No</th>
            <th>Member Type</th>
            <th>Member ID</th>
            <th>Member Name</th>
          </tr>
        </thead>
        <tbody>
          {recentAddedMembers.length === 0 ? (
            <tr>
              <td className="empty-table-cell" colSpan={4}>
                No members added yet.
              </td>
            </tr>
          ) : (
            recentAddedMembers.map((member, index) => (
              <tr key={member._id || index}>
                <td>{index + 1}</td>
                <td>{member.userType}</td>
                <td>
                  {member.userType === "Student"
                    ? member.admissionId
                    : member.employeeId}
                </td>
                <td>{member.userFullName}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default AddMember;
