import mongoose from "mongoose";
import { config } from "./config.js";
async function connectMongo(attempts = 30, delayMs = 1e3) {
  if (mongoose.connection.readyState === 1) return mongoose;
  mongoose.set("strictQuery", true);
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 2e3 });
      console.log(`[ams] MongoDB connected (db: ${mongoose.connection.name})`);
      return mongoose;
    } catch (error) {
      const last = attempt === attempts;
      if (attempt === 1) {
        console.log(`[ams] Waiting for MongoDB at ${config.mongoUri} ...`);
      }
      if (last) throw error;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw new Error("Could not connect to MongoDB");
}
function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}
async function pingMongo() {
  const db = mongoose.connection.db;
  if (!db) return false;
  try {
    await db.admin().ping();
    return true;
  } catch {
    return false;
  }
}
async function disconnectMongo() {
  if (mongoose.connection.readyState === 0) return;
  await mongoose.disconnect();
  console.log("[ams] MongoDB connection closed");
}
export {
  connectMongo,
  disconnectMongo,
  isMongoConnected,
  pingMongo
};
