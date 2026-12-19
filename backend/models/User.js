import mongoose from "mongoose";
import { isValidDateString } from "../utils/dateHelpers.js";

const UserSchema = new mongoose.Schema(
  {
    userType: {
      type: String,
      required: true,
      enum: ["Student", "Staff"],
    },
    userFullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    admissionId: {
      type: String,
      trim: true,
      minlength: 3,
      maxlength: 15,
    },
    employeeId: {
      type: String,
      trim: true,
      minlength: 3,
      maxlength: 15,
    },
    age: {
      type: Number,
      min: 1,
      max: 120,
    },
    gender: {
      type: String,
      enum: ["Male", "Female", "Other"],
    },
    dob: {
      type: String,
      validate: {
        validator: (value) => !value || isValidDateString(value),
        message: "Date of birth must be in DD/MM/YYYY format",
      },
    },
    address: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
    },
    mobileNumber: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => /^\d{10}$/.test(String(value)),
        message: "Mobile number must be 10 digits",
      },
    },
    photo: {
      type: String,
      default: "",
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 50,
      unique: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email address"],
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
      maxlength: 128,
    },
    points: {
      type: Number,
      default: 0,
      max: 0,
    },
    fineDue: {
      type: Number,
      default: 0,
      min: 0,
    },
    finePaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    activeTransactions: [
      {
        type: mongoose.Types.ObjectId,
        ref: "BookTransaction",
      },
    ],
    prevTransactions: [
      {
        type: mongoose.Types.ObjectId,
        ref: "BookTransaction",
      },
    ],
    isAdmin: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

UserSchema.index({ admissionId: 1 }, { unique: true, sparse: true });
UserSchema.index({ employeeId: 1 }, { unique: true, sparse: true });

export default mongoose.model("User", UserSchema);
