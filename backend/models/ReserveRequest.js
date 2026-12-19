import mongoose from "mongoose";
import { isValidDateString } from "../utils/dateHelpers.js";

const ReserveRequestSchema = new mongoose.Schema(
  {
    bookId: {
      type: mongoose.Types.ObjectId,
      ref: "Book",
      required: true,
    },
    userId: {
      type: mongoose.Types.ObjectId,
      ref: "User",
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
    /* Single date on which the member wants to collect the book */
    reserveDate: {
      type: String,
      required: true,
      validate: {
        validator: isValidDateString,
        message: "Reservation date must be in DD/MM/YYYY format",
      },
    },
    status: {
      type: String,
      enum: [
        "Pending",
        "Approved",
        "Rejected",
        "Expired",
        "Fulfilled",
        "Cancelled",
      ],
      default: "Pending",
    },
    adminMessage: {
      type: String,
      default: "",
    },
    /* The Reserved transaction created when the admin approves */
    transactionId: {
      type: mongoose.Types.ObjectId,
      ref: "BookTransaction",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

ReserveRequestSchema.index({ bookId: 1, status: 1, createdAt: 1 });
ReserveRequestSchema.index({ userId: 1, status: 1 });

export default mongoose.model("ReserveRequest", ReserveRequestSchema);
