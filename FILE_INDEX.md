# File index

Everything lives under two workspaces. Paths are relative to the repository root.

## Root

| Path                 | Purpose                                                        |
| -------------------- | -------------------------------------------------------------- |
| `package.json`       | Workspaces, `dev` / `build` / `start` / `typecheck` scripts     |
| `package-lock.json`  | Single lockfile covering both workspaces                        |
| `README.md`          | Setup, scripts, accounts, layout                                |
| `ARCHITECTURE.md`    | How the frontend and backend are put together                   |
| `QUICKSTART.md`      | Product walkthrough per role                                    |
| `SYSTEM_SUMMARY.md`  | Feature inventory and API reference                             |
| `FILE_INDEX.md`      | This map                                                        |
| `.gitignore`         | Ignores `node_modules`, `frontend/dist`, logs, temp data files  |

## frontend/

| Path                     | Purpose                                                     |
| ------------------------ | ----------------------------------------------------------- |
| `package.json`           | React/Vite dependencies and `dev` / `build` / `typecheck`    |
| `tsconfig.json`          | Strict TS, `jsx: react-jsx`, `@/*` → `frontend/*`           |
| `vite.config.ts`         | React plugin, `@` alias, port 3000, `/api` → `:4000` proxy  |
| `postcss.config.mjs`     | Tailwind v4 PostCSS plugin                                  |
| `index.html`             | Entry document: theme bootstrap, fonts, `#root`             |
| `src/main.tsx`           | `createRoot` + `StrictMode`                                 |
| `src/App.tsx`            | `BrowserRouter`, `Providers`, route table                   |
| `src/index.css`          | Design tokens, dark variant, light-mode overrides, utilities |
| `public/`                | Copied verbatim into `dist/` (icons, manifest)              |

### frontend/src/pages/

| File                   | Screen                                                        |
| ---------------------- | ------------------------------------------------------------- |
| `Login.tsx`            | Credential form, role redirect, theme toggle                  |
| `StudentDashboard.tsx` | Greeting, subject cards with sparklines, heatmap, digest, goals |
| `StudentReport.tsx`    | Printable attendance record with CSV export                   |
| `TeacherDashboard.tsx` | Class analytics, attendance marking, class roster             |
| `AdminConsole.tsx`     | Overview, trends, data integrity, roster, activity tabs       |
| `Analytics.tsx`        | Student explorer (student/teacher), deep-linkable             |
| `Leaderboard.tsx`      | Ranked class leaderboard with filters                         |

### frontend/components/

| File                         | Purpose                                                      |
| ---------------------------- | ------------------------------------------------------------ |
| `app-nav.tsx`                | Sticky role-aware navigation, account menu, mobile panel      |
| `student-nav.tsx` / `teacher-nav.tsx` / `admin-nav.tsx` | Thin wrappers around `app-nav` for each role |
| `command-palette.tsx`        | ⌘K palette: page jumps, console tabs, scoped student search   |
| `theme-toggle.tsx`           | Light/dark switch, persists `mitaoe_theme`                    |
| `providers.tsx`              | `AuthProvider` + configured `sonner` toaster                  |
| `ui-kit.tsx`                 | `Panel`, `StatCard`, `Meter`, `ProgressRing`, `StatusPill`, `TrendChip`, `Segmented`, chart ticks |
| `attendance-heatmap.tsx`     | 12-week heatmap with summary strip, streaks, day dialog       |
| `subject-sparkline.tsx`      | Cumulative per-subject attendance curve for subject cards     |
| `weekly-digest.tsx`          | Current-week bar chart and percentage                         |
| `streak-badge.tsx`           | Present-streak badge                                          |
| `goal-setter.tsx`            | Target attendance slider and projected outcome                |
| `attendance-simulator.tsx`   | “What if I miss N classes” simulator                          |
| `notifications-panel.tsx`    | At-risk subject notifications                                 |
| `admin-students.tsx`         | Branch/roster management, CRUD dialogs, pagination            |
| `admin-activity.tsx`         | Audit trail timeline with filters and paging                  |
| `export-button.tsx`          | CSV export helper                                             |
| `animated-number.tsx`        | Count-up number used in stat cards                            |
| `reveal.tsx`                 | Scroll-reveal animation wrapper                               |
| `ui/`                        | shadcn-style primitives (dialog, select, tooltip, command, …) |

### frontend/lib/

| File               | Purpose                                              |
| ------------------ | ---------------------------------------------------- |
| `auth-context.tsx` | Session context over `localStorage`, login/logout    |
| `utils.ts`         | `cn()` class-name merge helper                       |

## backend/

| Path               | Purpose                                                       |
| ------------------ | ------------------------------------------------------------- |
| `package.json`     | Express runtime, `tsx` scripts, `typecheck`                    |
| `tsconfig.json`    | Node-targeted strict TS, no emit (runs through `tsx`)          |
| `data/db.json`     | The dataset: users, students, teachers, subjects, enrollments, lectures, attendance, audit |
| `src/index.ts`     | Express app: middleware, routers, static SPA fallback, listen   |
| `src/db.ts`        | Model types, load/persist, seed, `saveDB()`                    |
| `src/indexes.ts`   | Revision-aware lookup indexes                                  |
| `src/services.ts`  | Attendance statistics, trends, class analytics, simulation      |
| `src/audit.ts`     | Audit entry creation and paged listing                         |
| `src/routes/helpers.ts` | `q()`, `fail()`, `asyncRoute()`                           |
| `src/routes/health.ts` | `GET /` readiness probe                                    |
| `src/routes/auth.ts`   | `POST /login`                                              |
| `src/routes/search.ts` | Student search + single-student lookup                     |
| `src/routes/leaderboard.ts` | Ranked list with filters                              |
| `src/routes/admin.ts`  | Overview, audit, roster CRUD                               |
| `src/routes/student.ts`| Subject analytics and simulation                           |
| `src/routes/teacher.ts`| Class analytics, lectures, marking, student detail         |
