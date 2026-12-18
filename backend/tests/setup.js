import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

let mongo;

export const connect = async () => {
  mongo = await MongoMemoryServer.create({
    /* Mongoose 5 uses an older MongoDB driver, so pin a compatible server */
    binary: { version: "4.4.29" },
  });
  await mongoose.connect(mongo.getUri(), {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    useCreateIndex: true,
  });
};

export const clearDatabase = async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
};

export const closeDatabase = async () => {
  /* Only drop if the connection actually opened (guards failed startup) */
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
  if (mongo) {
    await mongo.stop();
  }
};
