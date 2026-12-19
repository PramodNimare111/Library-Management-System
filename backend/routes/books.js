import express from "express";
import Book from "../models/Book.js";
import BookCategory from "../models/BookCategory.js";
import BookTransaction from "../models/BookTransaction.js";
import ReserveRequest from "../models/ReserveRequest.js";
import User from "../models/User.js";
import { requireAdmin } from "../utils/auth.js";
import {
  deriveBookStatus,
  syncBookStatus,
  withDerivedStatus,
} from "../utils/bookStatus.js";
import {
  cleanString,
  isValidObjectId,
  sendError,
  toNumber,
} from "../utils/validate.js";

const router = express.Router();

const summarizeBook = (book) => {
  const source = typeof book.toObject === "function" ? book.toObject() : { ...book };
  const transactions = source.transactions || [];
  const transactionList = transactions.map((transaction) =>
    typeof transaction === "object" && transaction !== null && transaction._id
      ? transaction
      : { _id: transaction, transactionType: null, transactionStatus: null }
  );
  const borrowCount = transactionList.filter(
    (transaction) => transaction.transactionType === "Issued"
  ).length;
  const activeReservedCount = transactionList.filter(
    (transaction) =>
      transaction.transactionType === "Reserved" &&
      transaction.transactionStatus === "Active"
  ).length;
  const activeIssuedCount = transactionList.filter(
    (transaction) =>
      transaction.transactionType === "Issued" &&
      transaction.transactionStatus === "Active"
  ).length;
  const { transactions: _ignored, ...rest } = source;
  return {
    ...rest,
    borrowCount,
    activeReservedCount,
    activeIssuedCount,
    bookStatus: deriveBookStatus(rest.bookCountAvailable),
  };
};

/* Get all books in the db — public, no borrower data or transaction dump */
router.get("/allbooks", async (req, res) => {
  try {
    const books = await Book.find({})
      .populate({ path: "transactions", select: "transactionType transactionStatus" })
      .sort({ _id: -1 });
    return res.status(200).json(books.map(summarizeBook));
  } catch (err) {
    return sendError(res, 500, "Unable to load books");
  }
});

/* Public aggregate library stats for the home page (no personal data) */
router.get("/stats", async (req, res) => {
  try {
    /* Requests linked to a Reserved transaction must not be counted twice */
    const linkedTransactionIds = await ReserveRequest.distinct(
      "transactionId",
      { transactionId: { $ne: null } }
    );

    const [
      totalBooks,
      copiesAgg,
      totalMembers,
      reserveRequests,
      directReserved,
      activeReservations,
    ] = await Promise.all([
      Book.countDocuments(),
      Book.aggregate([
        { $group: { _id: null, totalCopies: { $sum: "$bookCountAvailable" } } },
      ]),
      User.countDocuments({ isAdmin: { $ne: true } }),
      ReserveRequest.countDocuments(),
      BookTransaction.countDocuments({
        transactionType: "Reserved",
        _id: { $nin: linkedTransactionIds },
      }),
      BookTransaction.countDocuments({
        transactionType: "Reserved",
        transactionStatus: "Active",
      }),
    ]);

    return res.status(200).json({
      totalBooks,
      totalCopies: copiesAgg[0]?.totalCopies || 0,
      totalMembers,
      totalReservations: reserveRequests + directReserved,
      activeReservations,
    });
  } catch (err) {
    return sendError(res, 500, "Unable to load library stats");
  }
});

/* Get Book by book Id — public summary with live counts */
router.get("/getbook/:id", async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid book id");
    }
    const book = await Book.findById(req.params.id).populate({
      path: "transactions",
      select: "transactionType transactionStatus",
    });
    if (!book) return sendError(res, 404, "Book not found");
    return res.status(200).json(summarizeBook(book));
  } catch (err) {
    return sendError(res, 500, "Unable to load the book");
  }
});

/* Get books by category name */
router.get("/", async (req, res) => {
  try {
    const category = cleanString(req.query.category);
    if (!category) return sendError(res, 400, "Category is required");
    const found = await BookCategory.findOne({ categoryName: category }).populate({
      path: "books",
      populate: {
        path: "transactions",
        select: "transactionType transactionStatus",
      },
    });
    if (!found) return sendError(res, 404, "Category not found");
    const plain = found.toObject();
    return res.status(200).json({
      ...plain,
      books: (plain.books || []).map(summarizeBook),
    });
  } catch (err) {
    return sendError(res, 500, "Unable to load category books");
  }
});

const validateBookPayload = (body, { partial = false } = {}) => {
  const updates = {};

  for (const field of ["bookName", "alternateTitle", "author", "language", "publisher", "image"]) {
    if (body[field] !== undefined) {
      updates[field] = cleanString(body[field]);
    }
  }

  if (!partial || body.bookName !== undefined) {
    if (!updates.bookName) return { error: "Book name is required" };
  }
  if (!partial || body.author !== undefined) {
    if (!updates.author) return { error: "Author name is required" };
  }

  if (!partial || body.bookCountAvailable !== undefined) {
    const copies = toNumber(body.bookCountAvailable);
    if (!Number.isInteger(copies) || copies < 0 || copies > 100000) {
      return { error: "Number of copies must be a whole number of zero or more" };
    }
    updates.bookCountAvailable = copies;
  }

  if (partial && body.categories !== undefined) {
    if (!Array.isArray(body.categories)) {
      return { error: "Categories must be a list" };
    }
    if (!body.categories.every(isValidObjectId)) {
      return { error: "Invalid category selected" };
    }
    updates.categories = body.categories;
  } else if (!partial) {
    const categories = body.categories === undefined ? [] : body.categories;
    if (!Array.isArray(categories)) {
      return { error: "Categories must be a list" };
    }
    if (!categories.every(isValidObjectId)) {
      return { error: "Invalid category selected" };
    }
    updates.categories = categories;
  }

  return { updates };
};

/* Adding a book (admin only) */
router.post("/addbook", requireAdmin, async (req, res) => {
  try {
    const { updates, error } = validateBookPayload(req.body || {});
    if (error) return sendError(res, 400, error);

    const categories = [...new Set(updates.categories.map(String))];
    if (categories.length !== updates.categories.length) {
      return sendError(res, 400, "Duplicate category selected");
    }
    if (categories.length > 0) {
      const existingCategories = await BookCategory.countDocuments({
        _id: { $in: categories },
      });
      if (existingCategories !== categories.length) {
        return sendError(res, 400, "One or more categories were not found");
      }
    }

    const book = await new Book({
      bookName: updates.bookName,
      alternateTitle: updates.alternateTitle || "",
      author: updates.author,
      bookCountAvailable: updates.bookCountAvailable,
      language: updates.language || "",
      publisher: updates.publisher || "",
      image: updates.image || "",
      categories,
      bookStatus: deriveBookStatus(updates.bookCountAvailable),
    }).save();

    if (categories.length > 0) {
      await BookCategory.updateMany(
        { _id: { $in: categories } },
        { $addToSet: { books: book._id } }
      );
    }
    return res.status(200).json(withDerivedStatus(book));
  } catch (err) {
    if (err?.name === "ValidationError") {
      const first = Object.values(err.errors || {})[0];
      return sendError(res, 400, first?.message || "Invalid book details");
    }
    return sendError(res, 500, "Unable to add the book");
  }
});

/* Updating a book (admin only, whitelisted fields + category sync) */
router.put("/updatebook/:id", requireAdmin, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid book id");
    }
    const book = await Book.findById(req.params.id);
    if (!book) return sendError(res, 404, "Book not found");

    const { updates, error } = validateBookPayload(req.body || {}, { partial: true });
    if (error) return sendError(res, 400, error);
    if (Object.keys(updates).length === 0) {
      return sendError(res, 400, "No valid fields to update");
    }

    let newCategories = null;
    if (updates.categories !== undefined) {
      const unique = [...new Set(updates.categories.map(String))];
      if (unique.length !== updates.categories.length) {
        return sendError(res, 400, "Duplicate category selected");
      }
      if (unique.length > 0) {
        const existingCategories = await BookCategory.countDocuments({
          _id: { $in: unique },
        });
        if (existingCategories !== unique.length) {
          return sendError(res, 400, "One or more categories were not found");
        }
      }
      newCategories = unique;
      updates.categories = unique;
    }

    if (updates.bookCountAvailable !== undefined) {
      updates.bookStatus = deriveBookStatus(updates.bookCountAvailable);
    }

    const updated = await Book.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (newCategories !== null) {
      const oldCategories = (book.categories || []).map(String);
      const removed = oldCategories.filter((id) => !newCategories.includes(id));
      const added = newCategories.filter((id) => !oldCategories.includes(id));
      if (removed.length > 0) {
        await BookCategory.updateMany(
          { _id: { $in: removed } },
          { $pull: { books: book._id } }
        );
      }
      if (added.length > 0) {
        await BookCategory.updateMany(
          { _id: { $in: added } },
          { $addToSet: { books: book._id } }
        );
      }
    }

    if (updates.bookCountAvailable !== undefined) {
      await syncBookStatus(book._id);
    }
    return res.status(200).json({
      message: "Book details updated successfully",
      book: withDerivedStatus(updated),
    });
  } catch (err) {
    if (err?.name === "ValidationError") {
      const first = Object.values(err.errors || {})[0];
      return sendError(res, 400, first?.message || "Invalid book details");
    }
    return sendError(res, 500, "Unable to update the book");
  }
});

/* Remove book (admin only, blocks active loans and cleans references) */
router.delete("/removebook/:id", requireAdmin, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid book id");
    }
    const book = await Book.findById(req.params.id);
    if (!book) return sendError(res, 404, "Book not found");

    const activeTransactions = await BookTransaction.countDocuments({
      bookId: String(book._id),
      transactionStatus: "Active",
    });
    if (activeTransactions > 0) {
      return sendError(
        res,
        400,
        "Cannot delete a book with active loans or reservations. Return or cancel them first."
      );
    }

    const transactions = await BookTransaction.find({
      bookId: String(book._id),
    }).select("_id");
    const transactionIds = transactions.map((transaction) => transaction._id);

    await ReserveRequest.deleteMany({ bookId: book._id });
    if (transactionIds.length > 0) {
      await BookTransaction.deleteMany({ _id: { $in: transactionIds } });
      await User.updateMany(
        {},
        {
          $pull: {
            activeTransactions: { $in: transactionIds },
            prevTransactions: { $in: transactionIds },
          },
        }
      );
    }

    await BookCategory.updateMany(
      { books: book._id },
      { $pull: { books: book._id } }
    );
    await Book.deleteOne({ _id: book._id });
    return res.status(200).json("Book has been deleted");
  } catch (err) {
    return sendError(res, 500, "Unable to delete the book");
  }
});

export default router;
