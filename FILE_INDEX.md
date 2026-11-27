# File index

Everything lives under two workspaces. Paths are relative to the repository root.

## Root

| Path                 | Purpose                                                        |
| -------------------- | -------------------------------------------------------------- |
| `package.json`       | Workspaces, `dev` (mongod + API + UI) / `seed` / `build` / `start` |
| `package-lock.json`  | Single lockfile covering both workspaces                        |
| `README.md`          | Setup, scripts, accounts, layout                                |
| `ARCHITECTURE.md`    | How the frontend and backend are put together                   |
| `QUICKSTART.md`      | Product walkthrough per role                                    |
| `SYSTEM_SUMMARY.md`  | Feature inventory and API reference                             |
| `FILE_INDEX.md`      | This map                                                        |
| `.env.example`       | `MONGODB_URI`, `PORT`, `MONGO_PORT`, `MONGO_DB_PATH`, `SEED_ON_EMPTY` |
| `.gitignore`         | Ignores `node_modules`, `frontend/dist`, `.mongo-data/`, `.env`, logs |

## frontend/

| Path                     | Purpose                                                     |
| ------------------------ | ----------------------------------------------------------- |
| `package.json`           | React/Vite dependencies and `dev` / `build`                 |
| `vite.config.js`         | React plugin, `@` alias, port 3000, `/api` → `:4000` proxy  |
| `postcss.config.mjs`     | Tailwind v4 PostCSS plugin                                  |
| `index.html`             | Entry document: theme bootstrap, fonts, `#root`             |
| `src/main.jsx`           | `createRoot` + `StrictMode`                                 |
| `src/App.jsx`            | `BrowserRouter`, `Providers`, route table                   |
| `src/index.css`          | Design tokens, dark variant, light-mode overrides, utilities |
| `public/`                | Copied verbatim into `dist/` (icons, manifest)              |

### frontend/src/pages/

| File                   | Screen                                                        |
| ---------------------- | ------------------------------------------------------------- |
| `Login.jsx`            | Credential form, role redirect, theme toggle                  |
| `StudentDashboard.jsx` | Greeting, subject cards with sparklines, heatmap, digest, goals |
| `StudentReport.jsx`    | Printable attendance record with CSV export                   |
| `TeacherDashboard.jsx` | Class analytics, attendance marking, class roster             |
| `AdminConsole.jsx`     | Overview, trends, data integrity, roster, activity tabs       |
| `Analytics.jsx`        | Student explorer (student/teacher), deep-linkable             |
| `Leaderboard.jsx`      | Ranked class leaderboard with filters                         |

### frontend/components/

| File                         | Purpose                                                      |
| ---------------------------- | ------------------------------------------------------------ |
| `app-nav.jsx`                | Sticky role-aware navigation, account menu, mobile panel      |
| `student-nav.jsx` / `teacher-nav.jsx` / `admin-nav.jsx` | Thin wrappers around `app-nav` for each role |
| `command-palette.jsx`        | ⌘K palette: page jumps, console tabs, scoped student search   |
| `theme-toggle.jsx`           | Light/dark switch, persists `mitaoe_theme`                    |
| `providers.jsx`              | `AuthProvider` + configured `sonner` toaster                  |
| `ui-kit.jsx`                 | `Panel`, `StatCard`, `Meter`, `ProgressRing`, `StatusPill`, `TrendChip`, `Segmented`, chart ticks |
| `attendance-heatmap.jsx`     | 12-week heatmap with summary strip, streaks, day dialog       |
| `subject-sparkline.jsx`      | Cumulative per-subject attendance curve for subject cards     |
| `weekly-digest.jsx`          | Current-week bar chart and percentage                         |
| `streak-badge.jsx`           | Present-streak badge                                          |
| `goal-setter.jsx`            | Target attendance slider and projected outcome                |
| `attendance-simulator.jsx`   | “What if I miss N classes” simulator                          |
| `notifications-panel.jsx`    | At-risk subject notifications                                 |
| `admin-students.jsx`         | Branch/roster management, CRUD dialogs, pagination            |
| `admin-activity.jsx`         | Audit trail timeline with filters and paging                  |
| `export-button.jsx`          | CSV export helper                                             |
| `animated-number.jsx`        | Count-up number used in stat cards                            |
| `reveal.jsx`                 | Scroll-reveal animation wrapper                               |
| `ui/`                        | shadcn-style primitives (dialog, select, tooltip, command, …) |

### frontend/lib/

| File               | Purpose                                              |
| ------------------ | ---------------------------------------------------- |
| `auth-context.jsx` | Session context over `localStorage`, login/logout    |
| `utils.js`         | `cn()` class-name merge helper                       |

## backend/

| Path               | Purpose                                                       |
| ------------------ | ------------------------------------------------------------- |
| `package.json`     | Express/Mongoose runtime, `dev` / `mongo` / `seed` / `start` scripts |
| `src/index.js`     | Startup: Mongo connect, auto-seed, middleware, routers, static SPA fallback |
| `src/config.js`    | Port, `MONGODB_URI`, local mongod port/dbPath, seed settings    |
| `src/mongo.js`     | Connection with retries, ping, graceful disconnect              |
| `src/models.js`    | Mongoose schemas, indexes and collection models                 |
| `src/seedData.js`  | Deterministic dataset generator (864 students, 180 teachers)     |
| `src/seed.js`      | Bulk inserts, index sync, `ensureSeeded()`                       |
| `src/seed-cli.js`  | `npm run seed [-- --fresh]`                                      |
| `src/dev-mongo.js` | Managed local mongod on :27017 with dbPath `.mongo-data/`        |
| `src/services.js`  | Attendance statistics, trends, class analytics, simulation      |
| `src/audit.js`     | Audit entry creation and paged listing                         |
| `data/db.json`     | Legacy JSON snapshot from the previous store (no longer read)   |
| `src/routes/helpers.js` | `q()`, `fail()`, `asyncRoute()`                           |
| `src/routes/health.js` | `GET /` readiness probe                                    |
| `src/routes/auth.js`   | `POST /login`                                              |
| `src/routes/search.js` | Student search + single-student lookup                     |
| `src/routes/leaderboard.js` | Ranked list with filters                              |
| `src/routes/admin.js`  | Overview, audit, roster CRUD                               |
| `src/routes/student.js`| Subject analytics and simulation                           |
| `src/routes/teacher.js`| Class analytics, lectures, marking, student detail         |
