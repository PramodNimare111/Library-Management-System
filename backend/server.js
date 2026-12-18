import dotenv from "dotenv";
import mongoose from "mongoose";
import app from "./app.js";
import { expireDueReservations } from "./utils/reservationExpiry.js";

dotenv.config();

const port = process.env.PORT || 4000;

/* Mongoose 5 signature: connect(uri, options, callback) */
mongoose
  .connect(process.env.MONGO_URL, {
    useCreateIndex: true,
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => {
    console.log("MONGODB CONNECTED");
    app.listen(port, () => console.log(`Server is running in PORT ${port}`));

    /* Periodically release reservations that were not collected in time */
    setInterval(() => {
      expireDueReservations().catch((err) =>
        console.log("Reservation expiry check failed:", err.message)
      );
    }, 60 * 1000).unref();
  })
  .catch((err) => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });
