# Quickstart

## 1. Run it

```bash
npm install
npm run dev
```

Three processes start: a managed **mongod** on `127.0.0.1:27017` (data in `.mongo-data/`), the API
on **http://localhost:4000** and the app on **http://localhost:3000**. Open the app URL — it proxies
`/api` to the API, so there is nothing else to configure.

The first run downloads the MongoDB 7.0 binary (about 590 MB) into `node_modules/.cache`; later runs
start in a second or two. If you already run MongoDB yourself, or use Atlas, set `MONGODB_URI` in a
`.env` file (see `.env.example`) and skip the managed process entirely.

If port 3000, 4000 or 27017 is busy, stop the other process. `PORT=5000 npm run dev:api` changes the
API port, but the Vite proxy in `frontend/vite.config.js` must be updated to match.

## 2. Sign in

| Role    | Email                         | Password     | Lands on              |
| ------- | ----------------------------- | ------------ | --------------------- |
| Student | `aarav.sharma0@mitaoe.edu.in` | `student123` | `/dashboard/student`  |
| Teacher | `deshmukh@mitaoe.edu.in`      | `teacher123` | `/dashboard/teacher`  |
| Admin   | `admin@mitaoe.edu.in`         | `admin123`   | `/dashboard/admin`    |

The session is kept in `localStorage`; use the account menu → **Sign out** to clear it.

## 3. Tour by role

**Student** — the dashboard opens with overall attendance and one card per subject. Hover a card's
curve to read the trend, then scroll to the heatmap: the summary strip shows classes, attended,
rate and best streak; today is outlined; hover or click any day for the per-lecture detail. The
right rail holds the weekly digest and the goal setter. Below, “You vs. the class” compares per
subject. Use **Report** for a printable record (CSV export included).

**Teacher** — pick a subject, read the class analytics and roster, then **Mark attendance** for a
lecture. Use **New lecture** to schedule the next one. **Student explorer** opens any student in
your sections, and the leaderboard is limited to your students. Each of the 180 subject sections has
its own faculty member, so `deshmukh@mitaoe.edu.in` teaches one class (CE · FY · Div A).

**Admin** — the console has five views: Overview, Trends, Data, Branches & students, and Activity.
Branches lets you filter by branch, search, page through 20 students at a time, and create, edit or
delete a student. Activity is the audit trail: every sign-in, roster change, attendance marking and
scheduled lecture, filterable and searchable.

## 4. Keyboard and theme

- **⌘K / Ctrl+K** opens the command palette from any dashboard: jump to a page, jump to an admin
  tab, or search for a student and open their profile directly.
- The sun/moon button in the nav (or the account menu's **Appearance** row) switches light/dark; the
  choice is stored and applied before first paint.

## 5. Everyday commands

```bash
npm run dev            # mongod + API + UI
npm run dev:mongo      # only the local mongod
npm run dev:web        # only the UI
npm run dev:api        # only the API
npm run seed           # seed MongoDB
npm run build          # build frontend/dist
npm start              # production: API + built UI on :4000
```

## 6. Where things live

- Screens: `frontend/src/pages/`
- Shared UI: `frontend/components/` (with the primitive kit in `components/ui/`)
- Styles and tokens: `frontend/src/index.css`
- Routes and API handlers: `backend/src/routes/`
- Mongoose schemas and indexes: `backend/src/models.js`
- Dataset generator: `backend/src/seedData.js` (writes via `backend/src/seed.js`)
- Domain maths: `backend/src/services.js`
- Local database files: `.mongo-data/` (gitignored)

## 7. Resetting the data

```bash
npm run seed -- --fresh     # clears collections and reseeds (servers can stay up)
```

or stop the servers and delete `.mongo-data/` — the API seeds an empty database automatically on
boot. Either way the full dataset comes back deterministically (1,045 users, 864 students, 180
teachers, 180 subject sections, 4,320 enrollments, 5,400 lectures, 129,600 attendance rows).
Reseeding also discards the audit trail and any roster edits you made.

## 8. Troubleshooting

| Symptom | Fix |
| ------- | --- |
| `EADDRINUSE` on 3000, 4000 or 27017 | Stop the process holding the port (`netstat -ano`, then `taskkill //PID <pid> //T //F` on Windows). |
| `[ams] Waiting for MongoDB …` then exit | Start the database: `npm run dev:mongo`, or set `MONGODB_URI` in `.env`. |
| `DBPathInUse` from the mongod process | Another mongod still holds `.mongo-data/`; stop it, or delete the folder to start clean. |
| Dashboard is empty after sign-in | Check the API is running and `/api/health` answers 200; its `database` block shows the connection state. |
| Stale data after a reseed or manual edit | The API reads MongoDB per request, so a refresh is enough — no restart needed. |
| Rate-limit responses (`429`) | Writes are capped at 90 per minute per client; wait for `Retry-After`. |
