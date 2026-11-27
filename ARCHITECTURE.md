# Architecture

The system is a two-package monorepo: a static React single-page app and a long-running Express
API that owns all data. Nothing is server-rendered.

```
Browser ──▶ frontend (Vite, static bundle)
               │  fetch('/api/…')
               ▼
        Vite dev proxy ──▶ Express API (:4000) ──▶ in-memory maps
                                              └─▶ backend/data/db.json
```

## Frontend

**Stack** — React 19, React Router 7, TypeScript, Tailwind v4 (PostCSS), Recharts, Radix UI
primitives, `sonner` for toasts.

**Entry** — `frontend/index.html` sets up the theme (a tiny inline script reads
`localStorage.mitaoe_theme` before first paint), loads the Geist font pair from Google Fonts and
mounts `#root`. `src/main.tsx` renders `<App />` inside `StrictMode`.

**Routing** — `src/App.tsx` declares every route inside a `BrowserRouter`:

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
`mitaoe_roleData`) from `lib/auth-context.tsx` and calls `navigate('/')` on mismatch.

**Styling** — one stylesheet, `src/index.css`: design tokens in `:root`, a `dark` custom variant
bound to the `.dark` class, and a large `html.light` block that remaps the dark-first palette for
light mode. Floating surfaces (dialogs, menus, popovers, tooltips) use `.popover-surface` so they
stay opaque over the glass cards.

**Reusable pieces** — `components/ui-kit.tsx` holds `Panel`, `StatCard`, `Meter`, `ProgressRing`,
`StatusPill`, `TrendChip`, `SectionHeader`, `EmptyState`, `Segmented` and the chart axis ticks.
`components/ui/` is the shadcn-style primitive kit.

## Backend

**Stack** — Express 4, TypeScript executed by `tsx` (no build step), Node's `fs` and `crypto`.

**Entry** — `backend/src/index.ts`:

1. `express.json()` body parsing and security headers (`nosniff`, `DENY` framing, referrer policy,
   permissions policy, COOP).
2. `X-Request-Id` on every response.
3. Rate limiting for API writes only: 90 requests per rolling minute per `ip:method`, answered with
   `429` and `Retry-After` when exceeded; headers `X-RateLimit-*` on every write.
4. Routers, then a JSON `404` for unknown `/api/*` paths.
5. In production the built `frontend/dist` is served statically with an SPA fallback, so one
   process serves the whole product.
6. A central error handler logs and returns `500 { error: 'Internal server error' }`; every async
   route is wrapped by `asyncRoute()` so rejected promises reach it.

**Routers** (`backend/src/routes/`) are grouped by audience rather than one file per endpoint:

| Mount             | File          | Endpoints                                                                 |
| ----------------- | ------------- | ------------------------------------------------------------------------- |
| `/api/health`     | `health.ts`   | `GET /` — status, uptime, counts, persistence state                       |
| `/api/auth`       | `auth.ts`     | `POST /login`                                                              |
| `/api/search`     | `search.ts`   | `GET /students?query=&teacherId=` · `GET /students?studentId=`             |
| `/api/leaderboard`| `leaderboard.ts` | `GET /?branch=&year=&division=&subjectId=&teacherId=`                   |
| `/api/admin`      | `admin.ts`    | `GET /overview` · `GET /audit` · `GET|POST|PATCH|DELETE /students`         |
| `/api/student`    | `student.ts`  | `GET /analytics?studentId=` · `POST /simulate`                            |
| `/api/teacher`    | `teacher.ts`  | `GET /class-analytics` · `GET /lecture-attendance` · `GET|POST /lectures` · `POST /mark-attendance` · `GET /student-attendance` |

`routes/helpers.ts` provides `q()` (string-only query parsing), `fail()` (JSON error with status)
and `asyncRoute()`.

## Data layer

`backend/src/db.ts` holds the model (`User`, `Student`, `Teacher`, `Subject`, `Enrollment`,
`Lecture`, `Attendance`, `AuditEntry`) and a singleton of `Map`s on `globalThis`, so a dev-server
reload never duplicates state.

- **Loading** — on boot the file at `backend/data/db.json` is parsed and dates revived; if it is
  missing or missing required collections, the deterministic seed runs instead.
- **Persistence** — every mutation calls `saveDB()`, which debounces a 250 ms atomic write
  (temp file + rename) so bursts of writes cost one disk hit.
- **Isolation** — the API reads whole collections into memory; there is no per-request query
  language to assemble, so handlers stay simple and typed.

`backend/src/indexes.ts` derives lookup maps (`enrollmentsByStudent`, `enrollmentsBySubject`,
`lectureSubject`, …) once per database `revision` and rebuilds when a mutation bumps it — that keeps
analytics O(n) instead of repeatedly scanning the attendance map.

`backend/src/services.ts` contains the domain maths: per-subject attendance statistics, classes
needed to reach 75%, trend estimation, class averages, missing-class simulation, and search.

`backend/src/audit.ts` resolves an actor (user, teacher or student id) and appends a capped,
newest-500 trail entry for sign-ins, failed sign-ins, roster changes, attendance marking and lecture
creation.

## Request lifecycle example

`POST /api/teacher/mark-attendance` with `{ lectureId, attendanceData, teacherId }`:

1. Rate-limit middleware counts the write.
2. `teacher.ts` validates the body and resolves the lecture (404 if unknown).
3. Enrollment indexes decide which student ids may be marked; unknown ids are counted as skipped.
4. Attendance rows are upserted as `attendance-<studentId>-<lectureId>` (idempotent by construction).
5. `saveDB()` persists, `recordAudit()` appends the trail entry, and the response reports
   `markedCount` / `skippedCount`.

## Build and deployment

- Development: `npm run dev` starts `tsx watch` on :4000 and Vite on :3000, which proxies `/api`.
- Production: `npm run build` typechecks and emits `frontend/dist`; `npm start` runs the API, which
  serves that directory plus the SPA fallback on :4000. Set `PORT` to change the port.
- The dataset lives on disk under `backend/data/`, so it must be a writable, persistent volume.

## Known limitations

- Authentication is demo-grade: the password is stored in plain text and compared directly, and the
  client stores the session in `localStorage`. APIs trust the ids sent by the client.
- Because the frontend is client-rendered, first paint waits for the JS bundle (a single ~1 MB
  chunk, no code splitting yet).
- The audit trail keeps the newest 500 entries in the same JSON file as the dataset.
