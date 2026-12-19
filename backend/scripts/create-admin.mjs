/*
 * Creates the first admin account (or resets an existing admin password).
 * Run from backend/ with:
 *   node scripts/create-admin.mjs "Admin Name" EMP001 secret123 employee 9876543210 admin@library.com
 * or set ADMIN_NAME, ADMIN_ID, ADMIN_PASSWORD env vars.
 */
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "../models/User.js";

dotenv.config();

const [nameArg, idArg, passwordArg, typeArg, mobileArg, emailArg] =
  process.argv.slice(2);

const userFullName = nameArg || process.env.ADMIN_NAME || "Library Admin";
const id = idArg || process.env.ADMIN_ID || "EMP001";
const password = passwordArg || process.env.ADMIN_PASSWORD;
const isStudent = (typeArg || process.env.ADMIN_TYPE || "employee") === "student";
const mobileNumber = mobileArg || process.env.ADMIN_MOBILE || "9999999999";
const email = emailArg || process.env.ADMIN_EMAIL || "admin@library.com";

if (!password || password.length < 6) {
  console.error("Provide an admin password (at least 6 characters) as the 3rd argument or ADMIN_PASSWORD.");
  process.exit(1);
}

const main = async () => {
  await mongoose.connect(
    process.env.MONGO_URL || "mongodb://localhost:27017/library",
    { useNewUrlParser: true, useUnifiedTopology: true, useCreateIndex: true }
  );

  const query = isStudent ? { admissionId: id } : { employeeId: id };
  const hashedPassword = await bcrypt.hash(password, 10);

  let user = await User.findOne(query);
  if (user) {
    user.password = hashedPassword;
    user.isAdmin = true;
    user.userFullName = userFullName;
    user.email = email;
    user.mobileNumber = Number(mobileNumber);
    await user.save();
    console.log(`Updated admin ${userFullName} (${id})`);
  } else {
    user = await User.create({
      userType: isStudent ? "Student" : "Staff",
      userFullName,
      ...(isStudent ? { admissionId: id } : { employeeId: id }),
      age: 30,
      gender: "Other",
      dob: "01/01/1995",
      address: "Library",
      mobileNumber: Number(mobileNumber),
      email,
      password: hashedPassword,
      isAdmin: true,
    });
    console.log(`Created admin ${userFullName} (${id})`);
  }

  await mongoose.disconnect();
};

main().catch(async (err) => {
  console.error("Unable to create admin:", err.message);
  try {
    await mongoose.disconnect();
  } catch {}
  process.exit(1);
});
