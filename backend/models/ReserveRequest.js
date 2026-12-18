import mongoose from "mongoose"

const ReserveRequestSchema = new mongoose.Schema({
    bookId: {
        type: mongoose.Types.ObjectId,
        ref: "Book",
        required: true
    },
    userId: {
        type: mongoose.Types.ObjectId,
        ref: "User",
        required: true
    },
    bookName: {
        type: String,
        required: true
    },
    borrowerName: {
        type: String,
        required: true
    },
    fromDate: {
        type: String,
        required: true
    },
    toDate: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ["Pending", "Approved", "Rejected"],
        default: "Pending"
    },
    adminMessage: {
        type: String,
        default: ""
    }
},
    {
        timestamps: true
    }
)

export default mongoose.model("ReserveRequest", ReserveRequestSchema)
