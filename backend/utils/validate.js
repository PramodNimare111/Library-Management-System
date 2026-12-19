import mongoose from "mongoose";

export const isValidObjectId = (value) =>
  typeof value === "string" && mongoose.Types.ObjectId.isValid(value);

export const cleanString = (value) => {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "";
};

export const isValidEmail = (value) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());

export const isValidMobile = (value) =>
  /^\d{10}$/.test(String(value ?? "").trim());

export const toNumber = (value) => {
  if (value === "" || value === null || value === undefined) return NaN;
  return Number(value);
};

export const sendError = (res, status, message) =>
  res.status(status).json(message);

/* Friendly error message for MongoDB unique-index violations */
export const duplicateMessage = (err, fallback = "Record already exists") => {
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    if (!field) return fallback;
    const labels = {
      email: "Email is already registered",
      admissionId: "Admission ID is already registered",
      employeeId: "Employee ID is already registered",
      categoryName: "Category already exists",
    };
    return labels[field] || `${field} is already in use`;
  }
  return null;
};

export const publicUser = (user) => {
  if (!user) return null;
  const source = typeof user.toObject === "function" ? user.toObject() : { ...user };
  delete source.password;
  delete source.updatedAt;
  return source;
};
