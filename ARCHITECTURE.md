# Architecture

The system is a two-package monorepo: a static React single-page app and a long-running Express
API that owns all data. Nothing is server-rendered.

```
Browser ──▶ frontend (Vite, static bundle)
               │  fetch('/api/…')
               ▼
        Vite dev proxy ──▶ Express API (:4000) ──▶ Mongoose ──▶ MongoDB (:27017 / MONGODB_URI)
```

## Frontend

**Stack** — React 19, React Router 7, plain JavaScript with JSX, Tailwind v4 (PostCSS), Recharts, Radix UI
primitives, `sonner` for toasts.

**Entry** — `frontend/index.html` sets up the theme (a tiny inline script reads
`localStorage.mitaoe_theme` before first paint), loads the Geist font pair from Google Fonts and
mounts `#root`. `src/main.jsx` renders `<App />` inside `StrictMode`.

**Routing** — `src/App.jsx` declares every route inside a `BrowserRouter`:

| Path                      | Screen            | Guard                                                |
| ------------------------- | ----------------- | ---------------------------------------------------- |
| `/`                       | `Login`           | redirects to the role dashboard when already signed in |
| `/dashboard/student`      | Student dashboard | student only                                         |
| `/dashboard/student/report` | Printable report | student only                                        |
| `/dashboard/teacher`      | Class analytics   | teacher only                                         |
| `/dashboard/admin`        | Admin console     | admin only (`?tab=overview\|trends\|data\|branches\|activity`) |
| `/dashboard/analytics`    | Student explorer  | student or teacher (`?student=<id>` deep links)      |
| `/dashboard/leaderboard`  | Leaderboard       | student or teacher                                   |
| `*`                       | —                 | redirect to `/`                                      |

Every guard runs client-side in a `useEffect` that reads `localStorage` (`mitaoe_user`,
`mitaoe_roleData`) from `lib/auth-context.jsx` and calls `navigate('/')` on mismatch.

**Styling** — one stylesheet, `src/index.css`: design tokens in `:root`, a `dark` custom variant
bound to the `.dark` class, and a large `html.light` block that remaps the dark-first palette for
light mode. Floating surfaces (dialogs, menus, popovers, tooltips) use `.popover-surface` so they
stay opaque over the glass cards.

**Reusable pieces** — `components/ui-kit.jsx` holds `Panel`, `StatCard`, `Meter`, `ProgressRing`,
`StatusPill`, `TrendChip`, `SectionHeader`, `EmptyState`, `Segmented` and the chart axis ticks.
`components/ui/` is the shadcn-style primitive kit.

## Backend

**Stack** — Express 4 on Node.js, plain JavaScript ES modules run directly by `node` (no build step),
Mongoose 9 against MongoDB.

**Entry** — `backend/src/index.js`:

1. Loads `.env` (via `dotenv`) and reads `backend/src/config.js`.
2. Connects to MongoDB with `connectMongo()` (up to 30 one-second retries, so a managed mongod can
   boot after the API), then seeds the dataset if the `users` collection is empty.
3. `express.json()` body parsing and security headers (`nosniff`, `DENY` framing, referrer policy,
   permissions policy, COOP).
4. `X-Request-Id` on every response.
5. Rate limiting for API writes only: 90 requests per rolling minute per `ip:method`, answered with
   `429` and `Retry-After` when exceeded; headers `X-RateLimit-*` on every write.
6. Routers, then a JSON `404` for unknown `/api/*` paths.
7. In production the built `frontend/dist` is served statically with an SPA fallback, so one
   process serves the whole product.
8. A central error handler logs and returns `500 { error: 'Internal server error' }`; every async
   route is wrapped by `asyncRoute()` so rejected promises reach it.
9. `SIGINT`/`SIGTERM` close the HTTP server and disconnect Mongoose cleanly.

**Routers** (`backend/src/routes/`) are grouped by audience rather than one file per endpoint:

| Mount             | File          | Endpoints                                                                 |
| ----------------- | ------------- | ------------------------------------------------------------------------- |
| `/api/health`     | `health.js`   | `GET /` — status, uptime, MongoDB ping, counts, latest lecture             |
| `/api/auth`       | `auth.js`     | `POST /login`                                                              |
| `/api/search`     | `search.js`   | `GET /students?query=&teacherId=` · `GET /students?studentId=`             |
| `/api/leaderboard`| `leaderboard.js` | `GET /?branch=&year=&division=&subjectId=&teacherId=`                   |
| `/api/admin`      | `admin.js`    | `GET /overview` · `GET /audit` · `GET|POST|PATCH|DELETE /students`         |
| `/api/student`    | `student.js`  | `GET /analytics?studentId=` · `POST /simulate`                            |
| `/api/teacher`    | `teacher.js`  | `GET /class-analytics` · `GET /lecture-attendance` · `GET|POST /lectures` · `POST /mark-attendance` · `GET /student-attendance` |

`routes/helpers.js` provides `q()` (string-only query parsing), `fail()` (JSON error with status)
and `asyncRoute()`.

## Data layer

**Connection** — `backend/src/mongo.js` owns `connectMongo()` (retry loop, 2 s server-selection
timeout per attempt), `pingMongo()`, `isMongoConnected()` and `disconnectMongo()`.
`backend/src/config.js` centralizes `PORT`, `MONGODB_URI` (default `mongodb://127.0.0.1:27017/mitaoe`),
the local mongod port/dbPath and `SEED_ON_EMPTY`.

**Models** — `backend/src/models.js` defines one schema per collection. `_id` is a `String` holding
the stable application id, so ids survive reseeds and every API response keeps the values the
frontend already expects. Indexes (unique `users.email`, `students.userId`, `teachers.userId`,
`enrollments(studentId, subjectId)`, `attendance(studentId, lectureId)`; lookup indexes on
`lectures(subjectId, date)`, `attendance(subjectId, studentId)`, `attendance(date)`, `audit(at)`)
are declared on the schemas and synced after seeding.

**Denormalization** — an attendance row stores `subjectId` and the lecture `date` alongside
`studentId`/`lectureId`. That lets the analytics answer “present vs total for this subject”, “class
average” and “weekly trend” with a single `$group` stage instead of joining lectures on every read.

**Seed** — `backend/src/seedData.js` builds the deterministic dataset (24 students per section, one
teacher per subject section, 30 weekdays of lectures ending today, seeded-RNG attendance archetypes
plus deliberate perfect/improving/declining/at-risk students). `backend/src/seed.js` inserts it in
4,000-document chunks, verifies the driver accepted every document, then calls `syncIndexes()`.
`ensureSeeded()` runs it on boot when the database is empty; `seed-cli.js` exposes
`npm run seed -- --fresh`.

**Services** — `backend/src/services.js` holds the domain maths on top of aggregation pipelines:
attendance statistics, classes needed to reach 75%, trend estimation (pure function over the latest
10 lectures plus a per-lecture status map), class averages per subject, missing-class simulation and
search. Bulk helpers (`getStudentAttendanceTotals`, `getSubjectPercentagesByStudent`,
`getClassAverages`) keep admin listings and the leaderboard to one query each.

**Local mongod** — `backend/src/dev-mongo.js` starts a managed `mongod` (MongoDB 7.0 LTS binary
from `mongodb-memory-server`'s cache) on port 27017 with a persistent dbPath at `.mongo-data/`.
7.0 is pinned deliberately: MongoDB 8.2 on Windows crashes while replaying the WiredTiger journal
after an unclean stop, which would discard the dev database.

**Audit** — `backend/src/audit.js` resolves an actor (user, teacher or student id) and inserts a
trail entry for sign-ins, failed sign-ins, roster changes, attendance marking and lecture creation,
trimming the collection to the newest 500.

## Request lifecycle example

`POST /api/teacher/mark-attendance` with `{ lectureId, attendanceData, teacherId }`:

1. Rate-limit middleware counts the write.
2. `teacher.js` validates the body and loads the lecture (404 if unknown).
3. `EnrollmentModel.distinct('studentId', { subjectId })` decides which ids may be marked; unknown
   ids or invalid statuses are counted as skipped.
4. Existing attendance for the lecture is loaded once; new rows are `insertMany`-ed with ids
   `attendance-<studentId>-<lectureId>` and existing ones are updated with one `bulkWrite`, so the
   endpoint is idempotent by lecture + student.
5. `recordAudit()` appends the trail entry and the response reports `markedCount` / `skippedCount`.

## Build and deployment

- Development: `npm run dev` starts the managed mongod, `node --watch-path=src` on :4000 and Vite on :3000,
  which proxies `/api`.
- Production: `npm run build` bundles the frontend into `frontend/dist`; `npm start` runs the API, which
  connects to `MONGODB_URI` and serves that directory plus the SPA fallback on :4000. Set `PORT` to
  change the port.
- The database is external to the process, so deployments need a reachable MongoDB (Atlas or a
  self-hosted cluster) rather than a writable project folder.

## Known limitations

- Authentication is demo-grade: the password is stored in plain text and compared directly, and the
  client stores the session in `localStorage`. APIs trust the ids sent by the client.
- Because the frontend is client-rendered, first paint waits for the JS bundle (a single ~1 MB
  chunk, no code splitting yet).
- The audit trail keeps the newest 500 entries and trims on write.
- The bundled local mongod is a development convenience only; it is not managed, monitored or
  backed up like a production database.
