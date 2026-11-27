# MITAOE — Attendance & Academic Intelligence

A role-based attendance platform for MIT Academy of Engineering: students track their own
attendance, faculty mark lectures and read class analytics, and administrators manage the roster
with a full audit trail.

- **Frontend** — React 19 + Vite + JavaScript (JSX) + Tailwind v4, client-side routing with React Router.
- **Backend** — Express + JavaScript with **MongoDB** (Mongoose) storage.
- **Monorepo** — npm workspaces (`frontend`, `backend`) driven from one root command.

## Requirements

- Node.js 20 or newer (developed on Node 24)
- npm 10 or newer
- MongoDB 7.x — **not needed for local development**: `npm run dev` starts a managed local `mongod`
  (the binary is fetched once by `mongodb-memory-server`) with its data in `.mongo-data/`.
  Point `MONGODB_URI` at Atlas or another cluster to use that instead.

## Quick start

```bash
npm install     # installs both workspaces
npm run dev     # mongod :27017, API :4000, app :3000
```

Open http://localhost:3000. Vite proxies `/api/*` to the Express server, so the browser only ever
talks to one origin in development. The database seeds itself on first boot (864 students, 180
teachers, 129,600 attendance rows).

### Seeded accounts

| Role    | Email                         | Password     |
| ------- | ----------------------------- | ------------ |
| Student | `aarav.sharma0@mitaoe.edu.in` | `student123` |
| Teacher | `deshmukh@mitaoe.edu.in`      | `teacher123` |
| Admin   | `admin@mitaoe.edu.in`         | `admin123`   |

## Scripts

| Command                  | What it does                                                              |
| ------------------------ | ------------------------------------------------------------------------- |
| `npm run dev`            | Managed local mongod + API (`node --watch`) + Vite UI.                     |
| `npm run dev:mongo`      | Only the local mongod (port 27017, data in `.mongo-data/`).                |
| `npm run dev:api`        | Only the Express API (port 4000).                                          |
| `npm run dev:web`        | Only the Vite dev server (port 3000, proxies `/api`).                      |
| `npm run seed`           | Seeds MongoDB (add `-- --fresh` to wipe the collections first).            |
| `npm run build`          | Typechecks the frontend and builds `frontend/dist`.                        |
| `npm start`              | Production: Express serves the API **and** `frontend/dist` on 4000.        |

Environment variables are documented in `.env.example`: `MONGODB_URI`, `PORT`, `MONGO_PORT`,
`MONGO_DB_PATH`, `SEED_ON_EMPTY`.

## Project layout

```
frontend/            React application
  index.html         Vite entry: theme bootstrap, fonts, #root
  vite.config.js     '@' -> frontend/, dev server + /api proxy
  src/               main.jsx, App.jsx (routes), index.css, pages/
  components/        application components + shadcn-style ui/ kit
  public/            static assets

backend/             Express API
  src/index.js       startup, middleware, routers, static SPA fallback
  src/config.js      port, MongoDB URI, local mongod settings
  src/mongo.js       connection with retries, ping, graceful disconnect
  src/models.js      Mongoose schemas, indexes, collection models
  src/seedData.js    deterministic dataset generator
  src/seed.js        bulk inserts + auto-seed for an empty database
  src/seed-cli.js    `npm run seed`
  src/dev-mongo.js   managed local mongod for development
  src/routes/        auth, search, leaderboard, admin, student, teacher, health
  src/services.js    analytics, trends, simulation (aggregation pipelines)
  src/audit.js       MongoDB-backed audit trail
```

## Database

- **Collections** — `users`, `students`, `teachers`, `subjects`, `enrollments`, `lectures`,
  `attendance`, `audit`. Documents keep the stable string ids the UI already uses
  (`student-0`, `subject-12`, `user-teacher-3`), so the API shapes did not change.
- **Denormalization** — every attendance row stores `subjectId` and the lecture `date`, so class
  averages, weekly trends and leaderboards are single aggregation passes instead of joins.
- **Indexes** — unique `users.email`, `students.userId`, `teachers.userId`,
  `enrollments(studentId, subjectId)`, `attendance(studentId, lectureId)`; lookup indexes on
  `lectures(subjectId, date)`, `attendance(subjectId, studentId)`, `attendance(date)` and
  `audit(at)`.
- **Dataset** — 3 branches × 4 years × 3 divisions = 36 sections, 24 students each (864), 180
  subject sections with a dedicated teacher each, 5 enrollments per student (4,320), 30 weekday
  lectures per subject (5,400) and one attendance row per enrolled student per lecture (129,600).
- **Reset** — `npm run seed -- --fresh`, or stop the servers and delete `.mongo-data/`. The seed is
  deterministic, so the demo figures come back identical.

`backend/data/db.json` is the previous JSON snapshot; the server no longer reads it.

## How data flows

1. The browser authenticates against `POST /api/auth/login`, which looks the account up in MongoDB,
   and stores the returned user in `localStorage` (`mitaoe_user`, `mitaoe_roleData`).
2. Client screens call `/api/...` with that id in the query string (for example `?studentId=...`),
   and the API resolves the role before answering.
3. Mutations (mark attendance, roster changes, new lectures) write to MongoDB through Mongoose and
   append an entry to the audit collection.

See `ARCHITECTURE.md` for the deeper picture, `FILE_INDEX.md` for a file map, `QUICKSTART.md` for
a walkthrough of the product, and `SYSTEM_SUMMARY.md` for the feature inventory.
