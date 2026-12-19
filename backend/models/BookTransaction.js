import mongoose from "mongoose";
import { isValidDateString } from "../utils/dateHelpers.js";

const BookTransactionSchema = new mongoose.Schema(
  {
    bookId: {
      type: String,
      required: true,
    },
    borrowerId: {
      type: String,
      required: true,
    },
    bookName: {
      type: String,
      required: true,
    },
    borrowerName: {
      type: String,
      required: true,
    },
    transactionType: {
      type: String,
      required: true,
      enum: ["Issued", "Reserved"],
    },
    fromDate: {
      type: String,
      required: true,
      validate: {
        validator: isValidDateString,
        message: "Date must be in DD/MM/YYYY format",
      },
    },
    toDate: {
      type: String,
      required: true,
      validate: {
        validator: isValidDateString,
        message: "Date must be in DD/MM/YYYY format",
      },
    },
    returnDate: {
      type: String,
      validate: {
        validator: (value) => !value || isValidDateString(value),
        message: "Date must be in DD/MM/YYYY format",
      },
    },
    transactionStatus: {
      type: String,
      enum: ["Active", "Completed", "Expired", "Cancelled"],
      default: "Active",
    },
  },
  {
    timestamps: true,
  }
);

/* Enforce the one-issued / one-reserved rule at database level too */
BookTransactionSchema.index(
  { borrowerId: 1 },
  {
    unique: true,
    name: "one_active_issued_per_borrower",
    partialFilterExpression: {
      transactionType: "Issued",
      transactionStatus: "Active",
    },
  }
);
BookTransactionSchema.index(
  { borrowerId: 1 },
  {
    unique: true,
    name: "one_active_reserved_per_borrower",
    partialFilterExpression: {
      transactionType: "Reserved",
      transactionStatus: "Active",
    },
  }
);

export default mongoose.model("BookTransaction", BookTransactionSchema);
