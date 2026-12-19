import User from "../models/User.js";
import { signToken } from "../utils/auth.js";

let adminSeq = 0;

/* Creates an admin account and returns a signed Bearer token for it */
export const createAdmin = async (overrides = {}) => {
  adminSeq++;
  const admin = await User.create({
    userType: "Staff",
    userFullName: `Test Admin ${adminSeq}`,
    employeeId: `EMP9${String(adminSeq).padStart(3, "0")}`,
    age: 30,
    gender: "Other",
    dob: "01/01/1990",
    address: "Library",
    mobileNumber: 8888888800 + adminSeq,
    email: `admin${adminSeq}@test.com`,
    password: "password123",
    isAdmin: true,
    ...overrides,
  });
  return { admin, token: signToken(admin) };
};

export const tokenFor = (user) => signToken(user);
export const authHeader = (token) => ({ Authorization: `Bearer ${token}` });
