import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import bookRoutes from "./routes/books.js";
import transactionRoutes from "./routes/transactions.js";
import categoryRoutes from "./routes/categories.js";
import reservationRoutes from "./routes/reservations.js";
import { expireDueReservations } from "./utils/reservationExpiry.js";

const app = express();

/* Middlewares */
app.use(express.json());
app.use(cors());

/* Release copies of reservations not collected by their reservation date */
app.use("/api", async (req, res, next) => {
    try {
        await expireDueReservations();
    } catch (err) {
        console.log("Reservation expiry check failed:", err.message);
    }
    next();
});

/* API Routes */
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/books", bookRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/reservations", reservationRoutes);

app.get("/", (req, res) => res.status(200).send("Welcome to LibraryApp"));

export default app;
