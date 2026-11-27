import path from "node:path";
function readInt(value, fallback) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
function readBoolean(value, fallback) {
  if (value === void 0 || value === "") return fallback;
  return !["false", "0", "no", "off"].includes(value.trim().toLowerCase());
}
const workspaceRoot = path.resolve(process.cwd(), "..");
const config = {
  port: readInt(process.env.PORT, 4e3),
  /** Set MONGODB_URI for Atlas or any external cluster. */
  mongoUri: process.env.MONGODB_URI?.trim() || "mongodb://127.0.0.1:27017/mitaoe",
  /** Port used by the bundled local mongod (development only). */
  mongoPort: readInt(process.env.MONGO_PORT, 27017),
  /** Persistent dbPath for the local mongod, kept outside source control. */
  mongoDbPath: process.env.MONGO_DB_PATH ? path.resolve(process.cwd(), process.env.MONGO_DB_PATH) : path.join(workspaceRoot, ".mongo-data"),
  /** Seeding an empty database on boot keeps `npm run dev` one command. */
  seedOnEmpty: readBoolean(process.env.SEED_ON_EMPTY, true),
  isProduction: process.env.NODE_ENV === "production"
};
export {
  config
};
