import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";
import { expireDueReservations } from "./utils/reservationExpiry.js";
import { migrateLegacyDates } from "./utils/migrateDates.js";

const port = process.env.PORT || 4000;

/* Mongoose 5 signature: connect(uri, options, callback) */
mongoose
  .connect(process.env.MONGO_URL, {
    useCreateIndex: true,
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(async () => {
    console.log("MONGODB CONNECTED");
    try {
      const migration = await migrateLegacyDates();
      if (!migration.alreadyMigrated) {
        console.log(
          `Dates migrated to DD/MM/YYYY (${migration.updated} record(s) updated)`
        );
      }
    } catch (err) {
      console.error("Date format migration failed:", err.message);
      process.exit(1);
    }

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
