import express from "express";
import Book from "../models/Book.js";
import BookCategory from "../models/BookCategory.js";
import { requireAdmin } from "../utils/auth.js";
import { cleanString, duplicateMessage, sendError } from "../utils/validate.js";

const router = express.Router();

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* Public categories list with computed book memberships */
router.get("/allcategories", async (req, res) => {
  try {
    const [categories, counts] = await Promise.all([
      BookCategory.find({}).lean(),
      Book.aggregate([
        { $unwind: "$categories" },
        { $group: { _id: "$categories", books: { $addToSet: "$_id" } } },
      ]),
    ]);
    const byCategory = new Map(
      counts.map((entry) => [String(entry._id), entry.books])
    );
    return res.status(200).json(
      categories.map((category) => ({
        ...category,
        books: byCategory.get(String(category._id)) || [],
      }))
    );
  } catch (err) {
    return sendError(res, 500, "Unable to load categories");
  }
});

router.post("/addcategory", requireAdmin, async (req, res) => {
  try {
    const categoryName = cleanString(req.body?.categoryName);
    if (!categoryName) return sendError(res, 400, "Category name is required");
    if (categoryName.length > 80) {
      return sendError(res, 400, "Category name is too long");
    }

    const existing = await BookCategory.findOne({
      categoryName: { $regex: `^${escapeRegex(categoryName)}$`, $options: "i" },
    });
    if (existing) return sendError(res, 409, "Category already exists");

    const category = await new BookCategory({ categoryName }).save();
    return res.status(200).json(category);
  } catch (err) {
    const duplicate = duplicateMessage(err);
    if (duplicate) return sendError(res, 409, duplicate);
    if (err?.name === "ValidationError") {
      const first = Object.values(err.errors || {})[0];
      return sendError(res, 400, first?.message || "Invalid category");
    }
    return sendError(res, 500, "Unable to add category");
  }
});

export default router;
