import "dotenv/config";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import { config } from "./config.js";
import { connectMongo, disconnectMongo } from "./mongo.js";
import { ensureSeeded } from "./seed.js";
import admin from "./routes/admin.js";
import auth from "./routes/auth.js";
import health from "./routes/health.js";
import leaderboard from "./routes/leaderboard.js";
import search from "./routes/search.js";
import student from "./routes/student.js";
import teacher from "./routes/teacher.js";
const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  next();
});
const WINDOW_MS = 6e4;
const MAX_WRITES_PER_WINDOW = 90;
const buckets = /* @__PURE__ */ new Map();
app.use((_req, res, next) => {
  res.setHeader("X-Request-Id", randomUUID());
  next();
});
app.use("/api", (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const now = Date.now();
  const key = `${req.ip ?? req.socket.remoteAddress ?? "local"}:${req.method}`;
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    res.setHeader("X-RateLimit-Limit", String(MAX_WRITES_PER_WINDOW));
    res.setHeader("X-RateLimit-Remaining", String(MAX_WRITES_PER_WINDOW - 1));
    return next();
  }
  bucket.count += 1;
  if (buckets.size > 5e3) {
    for (const [entryKey, entry] of buckets) {
      if (entry.resetAt <= now) buckets.delete(entryKey);
    }
  }
  if (bucket.count > MAX_WRITES_PER_WINDOW) {
    res.setHeader("Retry-After", String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1e3))));
    res.status(429).json({ error: "Too many requests. Please slow down and try again shortly." });
    return;
  }
  res.setHeader("X-RateLimit-Limit", String(MAX_WRITES_PER_WINDOW));
  res.setHeader("X-RateLimit-Remaining", String(Math.max(0, MAX_WRITES_PER_WINDOW - bucket.count)));
  next();
});
app.use("/api/health", health);
app.use("/api/auth", auth);
app.use("/api/search", search);
app.use("/api/leaderboard", leaderboard);
app.use("/api/admin", admin);
app.use("/api/student", student);
app.use("/api/teacher", teacher);
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});
const distDir = path.resolve(process.cwd(), "..", "frontend", "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: false, maxAge: "1h" }));
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    res.sendFile(path.join(distDir, "index.html"));
  });
}
app.use((error, _req, res, _next) => {
  console.error("[ams] unhandled API error:", error);
  if (res.headersSent) return;
  res.status(500).json({ error: "Internal server error" });
});
async function start() {
  await connectMongo();
  if (config.seedOnEmpty) {
    await ensureSeeded();
  }
  const server = app.listen(config.port, () => {
    console.log(`[ams] API ready on http://localhost:${config.port}`);
  });
  const shutdown = async (signal) => {
    console.log(`[ams] ${signal} received \u2014 shutting down ...`);
    server.close();
    await disconnectMongo().catch((error) => console.error("[ams] Mongo disconnect failed:", error));
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}
start().catch((error) => {
  console.error("[ams] Could not start the API:", error);
  console.error(
    "[ams] Is MongoDB running? Start the bundled one with `npm run dev:mongo` or set MONGODB_URI."
  );
  process.exitCode = 1;
});
