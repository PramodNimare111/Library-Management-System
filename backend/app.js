import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import bookRoutes from "./routes/books.js";
import transactionRoutes from "./routes/transactions.js";
import categoryRoutes from "./routes/categories.js";
import reservationRoutes from "./routes/reservations.js";
import { attachUser } from "./utils/auth.js";
import { expireDueReservationsThrottled } from "./utils/reservationExpiry.js";
import { corsOrigin, securityHeaders } from "./utils/security.js";

const app = express();

/* Serve behind Render/Vercel proxies so req.ip and CORS behave correctly */
app.set("trust proxy", 1);

/* Middlewares */
app.disable("x-powered-by");
app.use(securityHeaders);
app.use(
  cors({
    origin: corsOrigin,
    credentials: false,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  })
);
app.use(express.json({ limit: "1mb" }));

/* Identify the signed-in user (if any) from the Bearer token */
app.use("/api", attachUser);

/* Release copies of reservations not collected by their reservation date */
app.use("/api", async (req, res, next) => {
  try {
    await expireDueReservationsThrottled();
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

/* Unknown API routes return JSON instead of the HTML error page */
app.use("/api", (req, res) => res.status(404).json("Not found"));

/* Handle malformed JSON and unexpected route errors */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json("Invalid JSON body");
  }
  if (err?.type === "entity.too.large") {
    return res.status(413).json("Request body is too large");
  }
  console.log(err);
  return res.status(500).json("Something went wrong");
});

export default app;
