# Quickstart

## 1. Run it

```bash
npm install
npm run dev
```

Two processes start: the API on **http://localhost:4000** and the app on **http://localhost:3000**.
Open the app URL — it proxies `/api` to the API, so there is nothing else to configure.

If port 3000 or 4000 is busy, stop the other process. `PORT=5000 npm run dev:api` changes the API
port, but the Vite proxy in `frontend/vite.config.ts` must be updated to match.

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
your sections, and the leaderboard is limited to your students.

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
npm run dev            # both processes
npm run dev:web        # only the UI
npm run dev:api        # only the API
npm run typecheck      # tsc in frontend and backend
npm run build          # typecheck + build frontend/dist
npm start              # production: API + built UI on :4000
```

## 6. Where things live

- Screens: `frontend/src/pages/`
- Shared UI: `frontend/components/` (with the primitive kit in `components/ui/`)
- Styles and tokens: `frontend/src/index.css`
- Routes and API handlers: `backend/src/routes/`
- Domain maths: `backend/src/services.ts`
- Persisted data: `backend/data/db.json`

## 7. Resetting the data

Stop the servers, delete `backend/data/db.json`, and start again — the seed regenerates the full
dataset (432 students, 180 sections, ~5.4k lectures, ~64.8k attendance rows) deterministically.
Deleting the file also discards the audit trail and any roster edits you made.

## 8. Troubleshooting

| Symptom | Fix |
| ------- | --- |
| `EADDRINUSE` on 3000 or 4000 | Stop the process holding the port (`netstat -ano`, then `taskkill //PID <pid> //T //F` on Windows). |
| Dashboard is empty after sign-in | Check the API is running and `/api/health` answers 200. |
| Stale data after hand-editing `db.json` | The API holds data in memory; restart `npm run dev:api` to reload. |
| Rate-limit responses (`429`) | Writes are capped at 90 per minute per client; wait for `Retry-After`. |
