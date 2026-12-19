import express from "express";
import bcrypt from "bcrypt";
import User from "../models/User.js";
import Book from "../models/Book.js";
import BookTransaction from "../models/BookTransaction.js";
import ReserveRequest from "../models/ReserveRequest.js";
import { isSelfOrAdmin, requireAdmin, requireAuth } from "../utils/auth.js";
import { isFutureDate, isValidDateString, normalizeDateString } from "../utils/dateHelpers.js";
import {
  cleanString,
  duplicateMessage,
  isValidEmail,
  isValidMobile,
  isValidObjectId,
  publicUser,
  sendError,
  toNumber,
} from "../utils/validate.js";

const router = express.Router();

const VALID_TYPES = ["Student", "Staff"];
const VALID_GENDERS = ["Male", "Female", "Other"];

/* Getting user by id (self or admin only) */
router.get("/getuser/:id", requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid member id");
    }
    if (!isSelfOrAdmin(req, req.params.id)) {
      return sendError(res, 403, "You can view only your own profile");
    }
    const user = await User.findById(req.params.id)
      .populate("activeTransactions")
      .populate("prevTransactions");
    if (!user) {
      return sendError(res, 404, "User not found");
    }
    return res.status(200).json(publicUser(user));
  } catch (err) {
    return sendError(res, 500, "Unable to load the member profile");
  }
});

/* Getting all members in the library (admin only) */
router.get("/allmembers", requireAdmin, async (req, res) => {
  try {
    const users = await User.find({})
      .select("-password")
      .populate("activeTransactions")
      .populate("prevTransactions")
      .sort({ _id: -1 });
    return res.status(200).json(users);
  } catch (err) {
    return sendError(res, 500, "Unable to load members");
  }
});

/* Update user by id (self or admin) */
router.put("/updateuser/:id", requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid member id");
    }
    if (!isSelfOrAdmin(req, req.params.id)) {
      return sendError(res, 403, "You can update only your own account");
    }

    const body = req.body || {};
    const updates = {};
    const stringFields = ["userFullName", "address", "photo"];
    stringFields.forEach((field) => {
      if (body[field] !== undefined) {
        updates[field] = cleanString(body[field]);
      }
    });
    if (updates.userFullName === "") {
      return sendError(res, 400, "Full name cannot be empty");
    }

    if (body.userType !== undefined) {
      const userType = cleanString(body.userType);
      if (!VALID_TYPES.includes(userType)) {
        return sendError(res, 400, "User type must be Student or Staff");
      }
      updates.userType = userType;
    }

    if (body.gender !== undefined) {
      const gender = cleanString(body.gender);
      if (gender && !VALID_GENDERS.includes(gender)) {
        return sendError(res, 400, "Gender must be Male, Female or Other");
      }
      if (gender) updates.gender = gender;
    }

    if (body.age !== undefined && body.age !== "") {
      const age = toNumber(body.age);
      if (!Number.isInteger(age) || age < 1 || age > 120) {
        return sendError(res, 400, "Age must be a whole number between 1 and 120");
      }
      updates.age = age;
    }

    if (body.mobileNumber !== undefined && body.mobileNumber !== "") {
      if (!isValidMobile(body.mobileNumber)) {
        return sendError(res, 400, "Mobile number must be 10 digits");
      }
      updates.mobileNumber = Number(cleanString(body.mobileNumber));
    }

    if (body.email !== undefined) {
      const email = cleanString(body.email).toLowerCase();
      if (!isValidEmail(email)) {
        return sendError(res, 400, "Invalid email address");
      }
      updates.email = email;
    }

    if (body.dob !== undefined && body.dob !== "") {
      if (!isValidDateString(body.dob)) {
        return sendError(res, 400, "Date of birth must be in DD/MM/YYYY format");
      }
      if (isFutureDate(body.dob)) {
        return sendError(res, 400, "Date of birth cannot be in the future");
      }
      updates.dob = normalizeDateString(body.dob);
    }

    for (const field of ["admissionId", "employeeId"]) {
      if (body[field] !== undefined) {
        const value = cleanString(body[field]);
        if (value) {
          if (value.length < 3 || value.length > 15) {
            return sendError(res, 400, "IDs must be 3-15 characters");
          }
          updates[field] = value;
        }
      }
    }

    /* Only admins can adjust penalty points, and they can never be positive */
    if (req.user.isAdmin && body.points !== undefined) {
      const points = toNumber(body.points);
      if (!Number.isFinite(points) || points > 0) {
        return sendError(res, 400, "Points must be zero or a negative number");
      }
      updates.points = Math.round(points);
    }

    if (body.password) {
      if (typeof body.password !== "string" || body.password.length < 6) {
        return sendError(res, 400, "Password must be at least 6 characters");
      }
      const salt = await bcrypt.genSalt(10);
      updates.password = await bcrypt.hash(body.password, salt);
    }

    if (Object.keys(updates).length === 0) {
      return sendError(res, 400, "No valid fields to update");
    }

    /* Friendly duplicate check before saving */
    const or = [];
    if (updates.email) or.push({ email: updates.email });
    if (updates.admissionId) or.push({ admissionId: updates.admissionId });
    if (updates.employeeId) or.push({ employeeId: updates.employeeId });
    if (or.length > 0) {
      const duplicate = await User.findOne({
        _id: { $ne: req.params.id },
        $or: or,
      }).select("email admissionId employeeId");
      if (duplicate) {
        if (updates.email && duplicate.email === updates.email) {
          return sendError(res, 409, "Email is already registered");
        }
        return sendError(res, 409, "That ID is already registered");
      }
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!user) return sendError(res, 404, "User not found");
    return res.status(200).json({
      message: "Account has been updated",
      user: publicUser(user),
    });
  } catch (err) {
    const duplicate = duplicateMessage(err);
    if (duplicate) return sendError(res, 409, duplicate);
    if (err?.name === "ValidationError") {
      const first = Object.values(err.errors || {})[0];
      return sendError(res, 400, first?.message || "Invalid member details");
    }
    return sendError(res, 500, "Unable to update the account");
  }
});

/* Pay the pending fine - by the member themselves or by an admin */
router.put("/pay-fine/:id", requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid member id");
    }
    if (!isSelfOrAdmin(req, req.params.id)) {
      return sendError(res, 403, "You can pay only your own fine");
    }
    const user = await User.findById(req.params.id);
    if (!user) return sendError(res, 404, "User not found");
    const amount = user.fineDue || 0;
    if (amount <= 0) {
      return sendError(res, 400, "No pending fine to pay");
    }

    const updated = await User.findByIdAndUpdate(
      user._id,
      {
        $set: { fineDue: 0 },
        $inc: { finePaid: amount },
      },
      { new: true }
    );

    return res.status(200).json({
      message: `Fine of Rs.${amount} paid successfully`,
      user: publicUser(updated),
    });
  } catch (err) {
    return sendError(res, 500, "Unable to pay the fine");
  }
});

/* Delete user by id (self or admin) with integrity cleanup */
router.delete("/deleteuser/:id", requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid member id");
    }
    if (!isSelfOrAdmin(req, req.params.id)) {
      return sendError(res, 403, "You can delete only your own account");
    }
    const user = await User.findById(req.params.id);
    if (!user) return sendError(res, 404, "User not found");

    const activeCount = await BookTransaction.countDocuments({
      borrowerId: String(user._id),
      transactionStatus: "Active",
    });
    if (activeCount > 0) {
      return sendError(
        res,
        400,
        "Cannot delete a member with active issued or reserved books. Return or cancel them first."
      );
    }

    const transactions = await BookTransaction.find({
      borrowerId: String(user._id),
    }).select("_id");
    const transactionIds = transactions.map((transaction) => transaction._id);

    if (transactionIds.length > 0) {
      await BookTransaction.deleteMany({ _id: { $in: transactionIds } });
      await Book.updateMany(
        { transactions: { $in: transactionIds } },
        { $pull: { transactions: { $in: transactionIds } } }
      );
    }
    await ReserveRequest.deleteMany({ userId: user._id });
    await User.findByIdAndDelete(user._id);

    return res.status(200).json("Account has been deleted");
  } catch (err) {
    return sendError(res, 500, "Unable to delete the account");
  }
});

export default router;
