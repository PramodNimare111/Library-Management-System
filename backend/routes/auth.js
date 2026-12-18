import express from "express";
import User from "../models/User.js";
import bcrypt from "bcrypt";

const router = express.Router();

/* User Registration */
router.post("/register", async (req, res) => {
  try {
    if (!req.body.password || !req.body.email || !req.body.userFullName) {
      return res.status(400).json("Missing required fields");
    }

    /* Salting and Hashing the Password */
    const salt = await bcrypt.genSalt(10);
    const hashedPass = await bcrypt.hash(req.body.password, salt);

    /* Create a new user */
    const newuser = await new User({
      userType: req.body.userType,
      userFullName: req.body.userFullName,
      admissionId: req.body.admissionId,
      employeeId: req.body.employeeId,
      age: req.body.age,
      dob: req.body.dob,
      gender: req.body.gender,
      address: req.body.address,
      mobileNumber: req.body.mobileNumber,
      email: req.body.email,
      password: hashedPass,
      isAdmin: req.body.isAdmin === true,
    });

    /* Save User and Return */
    const user = await newuser.save();
    const { password, ...other } = user._doc;
    res.status(200).json(other);
  } catch (err) {
    console.log(err);
    res.status(500).json("Unable to register user");
  }
});

/* User Login */
router.post("/signin", async (req, res) => {
  try {
    const { admissionId, employeeId, password } = req.body;
    if ((!admissionId && !employeeId) || !password) {
      return res
        .status(400)
        .json("Admission/Employee ID and password are required");
    }

    const user = admissionId
      ? await User.findOne({ admissionId })
      : await User.findOne({ employeeId });

    if (!user) {
      return res.status(404).json("User not found");
    }

    const validPass = await bcrypt.compare(password, user.password);
    if (!validPass) {
      return res.status(400).json("Wrong Password");
    }

    const { password: hashedPassword, ...other } = user._doc;
    res.status(200).json(other);
  } catch (err) {
    console.log(err);
    res.status(500).json("Unable to sign in");
  }
});

export default router;
