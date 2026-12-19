import express from "express";
import bcrypt from "bcrypt";
import User from "../models/User.js";
import { requireAdmin, signToken } from "../utils/auth.js";
import {
  calculateAgeFromDob,
  isFutureDate,
  isValidDateString,
  normalizeDateString,
} from "../utils/dateHelpers.js";
import {
  cleanString,
  duplicateMessage,
  isValidEmail,
  isValidMobile,
  publicUser,
  sendError,
  toNumber,
} from "../utils/validate.js";
import {
  recordFailedSignin,
  resetSigninFailures,
  signinRateLimiter,
} from "../utils/security.js";

const router = express.Router();

const VALID_TYPES = ["Student", "Staff"];
const VALID_GENDERS = ["Male", "Female", "Other"];

const createUserHandler = ({ allowAdmin: allowAdminAccount }) => async (req, res) => {
  try {
    const body = req.body || {};
    const userType = cleanString(body.userType);
    const userFullName = cleanString(body.userFullName);
    const email = cleanString(body.email).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const mobileRaw = cleanString(body.mobileNumber ?? body.mobile);
    const ageRaw = body.age;
    const gender = cleanString(body.gender);
    const dobRaw = body.dob;
    const address = cleanString(body.address);

    if (!VALID_TYPES.includes(userType)) {
      return sendError(res, 400, "User type must be Student or Staff");
    }
    if (!userFullName) return sendError(res, 400, "Full name is required");
    if (!email) return sendError(res, 400, "Email is required");
    if (!isValidEmail(email)) return sendError(res, 400, "Invalid email address");
    if (!password) return sendError(res, 400, "Password is required");
    if (password.length < 6) {
      return sendError(res, 400, "Password must be at least 6 characters");
    }
    if (password.length > 128) {
      return sendError(res, 400, "Password is too long");
    }
    if (!isValidMobile(mobileRaw)) {
      return sendError(res, 400, "Mobile number must be 10 digits");
    }

    const idField = userType === "Student" ? "admissionId" : "employeeId";
    const identifier = cleanString(body[idField]);
    if (!identifier) {
      return sendError(
        res,
        400,
        userType === "Student" ? "Admission ID is required" : "Employee ID is required"
      );
    }
    if (identifier.length < 3 || identifier.length > 15) {
      return sendError(
        res,
        400,
        `${userType === "Student" ? "Admission" : "Employee"} ID must be 3-15 characters`
      );
    }

    if (gender && !VALID_GENDERS.includes(gender)) {
      return sendError(res, 400, "Gender must be Male, Female or Other");
    }

    let dob;
    if (dobRaw !== undefined && dobRaw !== null && dobRaw !== "") {
      if (!isValidDateString(dobRaw)) {
        return sendError(res, 400, "Date of birth must be in DD/MM/YYYY format");
      }
      if (isFutureDate(dobRaw)) {
        return sendError(res, 400, "Date of birth cannot be in the future");
      }
      dob = normalizeDateString(dobRaw);
    }

    let age;
    if (dob) {
      /* Date of birth is the source of truth; never trust a client-sent age */
      const derivedAge = calculateAgeFromDob(dob);
      if (derivedAge === null || derivedAge < 1 || derivedAge > 120) {
        return sendError(
          res,
          400,
          "Date of birth must correspond to an age between 1 and 120 years"
        );
      }
      age = derivedAge;
    } else if (ageRaw !== undefined && ageRaw !== null && ageRaw !== "") {
      age = toNumber(ageRaw);
      if (!Number.isInteger(age) || age < 1 || age > 120) {
        return sendError(res, 400, "Age must be a whole number between 1 and 120");
      }
    }

    /* Explicit friendly duplicate checks (also enforced by unique indexes) */
    const existing = await User.findOne({
      $or: [{ email }, { [idField]: identifier }],
    }).select("email admissionId employeeId");
    if (existing) {
      if (existing.email === email) {
        return sendError(res, 409, "Email is already registered");
      }
      return sendError(
        res,
        409,
        `${idField === "admissionId" ? "Admission" : "Employee"} ID is already registered`
      );
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPass = await bcrypt.hash(password, salt);

    const newUser = {
      userType,
      userFullName,
      [idField]: identifier,
      age,
      gender: gender || undefined,
      dob,
      address,
      mobileNumber: Number(mobileRaw),
      email,
      password: hashedPass,
      /* Public signup can never choose the admin role */
      isAdmin: allowAdminAccount === true && req.user?.isAdmin === true,
    };

    const user = await new User(newUser).save();
    /* Public registration keeps the historical 200 response; admin-created
       members also return the safe user object. */
    return res.status(200).json(publicUser(user));
  } catch (err) {
    const duplicate = duplicateMessage(err);
    if (duplicate) return sendError(res, 409, duplicate);
    if (err?.name === "ValidationError") {
      const first = Object.values(err.errors || {})[0];
      return sendError(res, 400, first?.message || "Invalid member details");
    }
    console.log(err);
    return sendError(res, 500, "Unable to register user");
  }
};

/* Public member registration - isAdmin from the request body is ignored */
router.post("/register", createUserHandler({ allowAdmin: false }));

/* Additional admin accounts: existing admin only */
router.post("/register-admin", requireAdmin, createUserHandler({ allowAdmin: true }));

/* User Login */
router.post("/signin", signinRateLimiter, async (req, res) => {
  try {
    const { admissionId, employeeId, password } = req.body || {};
    const trimmedAdmission = cleanString(admissionId);
    const trimmedEmployee = cleanString(employeeId);
    if ((!trimmedAdmission && !trimmedEmployee) || typeof password !== "string" || !password) {
      return res
        .status(400)
        .json("Admission/Employee ID and password are required");
    }

    const user = trimmedAdmission
      ? await User.findOne({ admissionId: trimmedAdmission })
      : await User.findOne({ employeeId: trimmedEmployee });

    if (!user) {
      recordFailedSignin(req);
      return res.status(404).json("User not found");
    }

    const validPass = await bcrypt.compare(password, user.password);
    if (!validPass) {
      recordFailedSignin(req);
      return res.status(400).json("Wrong Password");
    }

    resetSigninFailures(req);
    const safeUser = publicUser(user);
    return res.status(200).json({
      ...safeUser,
      token: signToken(user),
    });
  } catch (err) {
    console.log(err);
    return res.status(500).json("Unable to sign in");
  }
});

export default router;
