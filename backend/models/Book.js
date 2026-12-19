import mongoose from "mongoose";

const BookSchema = new mongoose.Schema(
  {
    bookName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    alternateTitle: {
      type: String,
      default: "",
      trim: true,
      maxlength: 200,
    },
    author: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    language: {
      type: String,
      default: "",
      trim: true,
      maxlength: 60,
    },
    publisher: {
      type: String,
      default: "",
      trim: true,
      maxlength: 150,
    },
    bookCountAvailable: {
      type: Number,
      required: true,
      min: 0,
      max: 100000,
      validate: {
        validator: (value) => Number.isInteger(value),
        message: "Number of copies must be a whole number",
      },
    },
    bookStatus: {
      type: String,
      enum: ["Available", "Out of Stock", "Unavailable"],
      default: "Available",
    },
    image: {
      type: String,
      default: "",
      trim: true,
    },
    categories: [
      {
        type: mongoose.Types.ObjectId,
        ref: "BookCategory",
      },
    ],
    transactions: [
      {
        type: mongoose.Types.ObjectId,
        ref: "BookTransaction",
      },
    ],
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("Book", BookSchema);
