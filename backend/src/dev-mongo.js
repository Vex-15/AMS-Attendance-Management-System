import fs from "node:fs";
import path from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";
import { config } from "./config.js";
async function main() {
  fs.mkdirSync(config.mongoDbPath, { recursive: true });
  const server = await MongoMemoryServer.create({
    // MongoDB 8.2 crashes while replaying the WiredTiger journal on Windows
    // after an unclean stop, which corrupts the dev database. 7.0 LTS recovers
    // normally, so it is pinned by default (override with MONGO_VERSION).
    binary: { version: process.env.MONGO_VERSION?.trim() || "7.0.14" },
    instance: {
      port: config.mongoPort,
      dbPath: config.mongoDbPath,
      storageEngine: "wiredTiger",
      // WiredTiger warms up slowly on Windows; give mongod a full minute.
      launchTimeout: 6e4
    }
  });
  console.log(`[mongo] mongod listening on ${server.getUri()} (dbPath: ${config.mongoDbPath})`);
  console.log("[mongo] Press Ctrl+C to stop.");
  let stopping = false;
  const shutdown = async (signal) => {
    if (stopping) return;
    stopping = true;
    console.log(`
[mongo] ${signal} received \u2014 stopping mongod ...`);
    await server.stop({ doCleanup: false, force: false }).catch((error) => {
      console.error("[mongo] Failed to stop cleanly:", error);
    });
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  setInterval(() => void 0, 1 << 30);
}
main().catch((error) => {
  console.error("[mongo] Could not start mongod:", error);
  console.error(`[mongo] dbPath used: ${path.resolve(config.mongoDbPath)}`);
  process.exitCode = 1;
});
