import express from "express";
import User from "../models/User.js";
import bcrypt from "bcrypt";

const router = express.Router()

/* Getting user by id */
router.get("/getuser/:id", async (req, res) => {
    try {
        const user = await User.findById(req.params.id).populate("activeTransactions").populate("prevTransactions")
        if (!user) {
            return res.status(404).json("User not found");
        }
        const { password, updatedAt, ...other } = user._doc;
        res.status(200).json(other);
    } 
    catch (err) {
        return res.status(500).json(err);
    }
})

/* Getting all members in the library */
router.get("/allmembers", async (req,res)=>{
    try{
        const users = await User.find({}).select("-password").populate("activeTransactions").populate("prevTransactions").sort({_id:-1})
        res.status(200).json(users)
    }
    catch(err){
        return res.status(500).json(err);
    }
})

/* Update user by id */
router.put("/updateuser/:id", async (req, res) => {
    if (req.body.userId === req.params.id || req.body.isAdmin === true) {
        const updates = {};
        const allowedFields = [
            "userType",
            "userFullName",
            "admissionId",
            "employeeId",
            "age",
            "gender",
            "dob",
            "address",
            "mobileNumber",
            "email",
            "photo",
        ];
        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        });

        /* Only admins can adjust reward points */
        if (req.body.isAdmin === true && req.body.points !== undefined) {
            updates.points = req.body.points;
        }

        if (req.body.password) {
            try {
                const salt = await bcrypt.genSalt(10);
                updates.password = await bcrypt.hash(req.body.password, salt);
            } catch (err) {
                return res.status(500).json(err);
            }
        }
        try {
            await User.findByIdAndUpdate(req.params.id, {
                $set: updates,
            });
            res.status(200).json("Account has been updated");
        } catch (err) {
            return res.status(500).json(err);
        }
    }
    else {
        return res.status(403).json("You can update only your account!");
    }
})

/* Pay the pending fine - by the member themselves or by an admin */
router.put("/pay-fine/:id", async (req, res) => {
    const isSelf = req.body.userId === req.params.id;
    const isAdmin = req.body.isAdmin === true;
    if (!isSelf && !isAdmin) {
        return res.status(403).json("You can pay only your own fine");
    }
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json("User not found");
        }
        const amount = user.fineDue || 0;
        if (amount <= 0) {
            return res.status(400).json("No pending fine to pay");
        }
        user.fineDue = 0;
        user.finePaid = (user.finePaid || 0) + amount;
        await user.save();
        const { password, updatedAt, ...other } = user._doc;
        res.status(200).json({
            message: `Fine of Rs.${amount} paid successfully`,
            user: other
        });
    }
    catch (err) {
        return res.status(500).json(err);
    }
})

/* Adding transaction to active transactions list */
router.put("/:id/move-to-activetransactions" , async (req,res)=>{
    if(req.body.isAdmin === true){
        try{
            const user = await User.findById(req.body.userId);
            if (!user) {
                return res.status(404).json("User not found");
            }
            await user.updateOne({$push:{activeTransactions:req.params.id}})
            res.status(200).json("Added to Active Transaction")
        }
        catch(err){
            res.status(500).json(err)
        }
    }
    else{
        res.status(403).json("Only Admin can add a transaction")
    }
})

/* Adding transaction to previous transactions list and removing from active transactions list */
router.put("/:id/move-to-prevtransactions", async (req,res)=>{
    if(req.body.isAdmin === true){
        try{
            const user = await User.findById(req.body.userId);
            if (!user) {
                return res.status(404).json("User not found");
            }
            await user.updateOne({$pull:{activeTransactions:req.params.id}})
            await user.updateOne({$push:{prevTransactions:req.params.id}})
            res.status(200).json("Added to Prev transaction Transaction")
        }
        catch(err){
            res.status(500).json(err)
        }
    }
    else{
        res.status(403).json("Only Admin can do this")
    }
})

/* Delete user by id */
router.delete("/deleteuser/:id", async (req, res) => {
    if (req.body.userId === req.params.id || req.body.isAdmin === true) {
        try {
            await User.findByIdAndDelete(req.params.id);
            res.status(200).json("Account has been deleted");
        } catch (err) {
            return res.status(500).json(err);
        }
    } else {
        return res.status(403).json("You can delete only your account!");
    }
})

export default router
