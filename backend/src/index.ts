import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

import { getDB } from './db';
import health from './routes/health';
import auth from './routes/auth';
import search from './routes/search';
import leaderboard from './routes/leaderboard';
import admin from './routes/admin';
import student from './routes/student';
import teacher from './routes/teacher';

const requestedPort = Number.parseInt(process.env.PORT ?? '', 10);
const PORT = Number.isFinite(requestedPort) && requestedPort > 0 ? requestedPort : 4000;

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

// ── Security headers ───────────────────────────────────────────────────────
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  next();
});

// ── Request ids + write rate limiting ──────────────────────────────────────
const WINDOW_MS = 60_000;
const MAX_WRITES_PER_WINDOW = 90;
const buckets = new Map<string, { count: number; resetAt: number }>();

app.use((_req, res, next) => {
  res.setHeader('X-Request-Id', randomUUID());
  next();
});

app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  const now = Date.now();
  const key = `${req.ip ?? req.socket.remoteAddress ?? 'local'}:${req.method}`;
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    res.setHeader('X-RateLimit-Limit', String(MAX_WRITES_PER_WINDOW));
    res.setHeader('X-RateLimit-Remaining', String(MAX_WRITES_PER_WINDOW - 1));
    return next();
  }

  bucket.count += 1;

  if (buckets.size > 5_000) {
    for (const [entryKey, entry] of buckets) {
      if (entry.resetAt <= now) buckets.delete(entryKey);
    }
  }

  if (bucket.count > MAX_WRITES_PER_WINDOW) {
    res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
    res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
    return;
  }

  res.setHeader('X-RateLimit-Limit', String(MAX_WRITES_PER_WINDOW));
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, MAX_WRITES_PER_WINDOW - bucket.count)));
  next();
});

// ── API ────────────────────────────────────────────────────────────────────
app.use('/api/health', health);
app.use('/api/auth', auth);
app.use('/api/search', search);
app.use('/api/leaderboard', leaderboard);
app.use('/api/admin', admin);
app.use('/api/student', student);
app.use('/api/teacher', teacher);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ── Built SPA (frontend/dist), so `npm start` serves the whole app ────────
const distDir = path.resolve(process.cwd(), '..', 'frontend', 'dist');

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[ams] unhandled API error:', error);
  if (res.headersSent) return;
  res.status(500).json({ error: 'Internal server error' });
});

// Load the persisted dataset up front so the first request is warm.
getDB();

app.listen(PORT, () => {
  console.log(`[ams] API ready on http://localhost:${PORT}`);
});
