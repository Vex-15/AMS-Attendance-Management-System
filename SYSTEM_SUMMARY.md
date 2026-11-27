# System summary

## Dataset

Seeded into MongoDB (database `mitaoe`) and served straight from the collections:

| Collection       | Rows  |
| ---------------- | ----- |
| Users            | 1,045 (1 admin + 180 teachers + 864 students) |
| Students         | 864 (24 per section) |
| Teachers         | 180 (one per subject section) |
| Subject sections | 180 |
| Enrollments      | 4,320 (5 per student) |
| Lectures         | 5,400 (30 per subject) |
| Attendance       | 129,600 |

Branches: Computer Engineering, Data Science, AI & ML. Years 1-4, divisions A-C.

## Features

### Student

- Dashboard with greeting, overall attendance, and per-subject cards.
- Each subject card shows a progress ring, status pill, trend chip, meter, a cumulative attendance
  sparkline over the last 14 lectures, and class average.
- 12-week attendance heatmap with summary strip (classes, attended, rate, best streak), a
  today outline, per-day tooltips, streaks, and a day dialog listing every lecture.
- Weekly digest bar chart, present-streak badge, goal setter with projected outcome.
- “What if I miss N classes” simulator against a 75% target.
- Notification panel listing at-risk subjects.
- Printable report page with CSV export and print/PDF.
- Student explorer and class leaderboard (scoped to their own section).

### Teacher

- Class analytics per subject: roster table, class average, at-risk counts, daily trend chart.
- Mark attendance for a lecture (present/absent per student), idempotent by lecture + student.
- “New lecture” scheduling (09:00 on the chosen day, sequential lecture number).
- Student explorer scoped to the teacher's own sections, with a per-student subject breakdown.
- Leaderboard scoped to the teacher's students.

### Administrator

- Overview: totals, weekly trend, data density, latest lecture date.
- Trends and data-integrity views.
- Branch and roster management: create, edit (including moving a student between sections, which
  re-enrolls them and drops attendance from the old section), delete (cascading enrollments and
  attendance), paginated 20 per page.
- Activity log: audit timeline with action filters, free-text search and paging.

### Cross-cutting

- Light and dark themes, persisted per browser and applied before first paint.
- ⌘K command palette: navigate pages and admin console tabs, search students (teacher-scoped).
- Floating surfaces are opaque so dropdowns never bleed over cards.
- Toasts, loading skeletons, empty states, reduced-motion and print styles.

## API

All routes return JSON. Access is resolved from ids passed by the client (demo-grade auth).

| Method | Path | Notes |
| ------ | ---- | ----- |
| `GET`  | `/api/health` | Status, uptime, MongoDB connection + ping, per-collection counts, latest lecture |
| `POST` | `/api/auth/login` | `{ email, password }` → `{ user, roleData }` |
| `GET`  | `/api/search/students?query=&teacherId=` | Name/email search, teacher-scoped when `teacherId` |
| `GET`  | `/api/search/students?studentId=` | Single student for deep links |
| `GET`  | `/api/leaderboard?branch=&year=&division=&subjectId=&teacherId=` | Ranked students + class average |
| `GET`  | `/api/admin/overview?adminId=` | Counts, 8-week trend, density |
| `GET`  | `/api/admin/audit?adminId=&limit=&offset=&action=&query=` | Paged audit trail |
| `GET`  | `/api/admin/students?adminId=` | Branch summaries + all students |
| `POST` | `/api/admin/students` | Create (validates section has subjects) |
| `PATCH`| `/api/admin/students` | Update; section change re-enrolls |
| `DELETE` | `/api/admin/students` | Removes enrollments and attendance |
| `GET`  | `/api/student/analytics?studentId=` | Subject analytics, history, class averages |
| `POST` | `/api/student/simulate` | `{ studentId, subjectId, classesToMiss }` |
| `GET`  | `/api/teacher/class-analytics?teacherId=&subjectId=` | One subject, or all of the teacher's |
| `GET`  | `/api/teacher/lecture-attendance?lectureId=` | Roster with current marks |
| `GET`  | `/api/teacher/lectures?subjectId=` | Lectures in date order |
| `POST` | `/api/teacher/lectures` | Schedule the next lecture |
| `POST` | `/api/teacher/mark-attendance` | `{ lectureId, attendanceData[], teacherId }` |
| `GET`  | `/api/teacher/student-attendance?teacherId=&studentId=` | Per-subject lecture detail |

Errors use `{ "error": "message" }` with `400`, `403`, `404`, `409`, `429` or `500`.

Write requests are rate limited to 90 per minute per client and method; responses carry
`X-Request-Id`, `X-RateLimit-Limit` and `X-RateLimit-Remaining`.

## Operational notes

- `npm run dev` starts the managed mongod, the API and the UI together; the API retries the
  connection for 30 s so it does not matter that mongod boots second.
- `npm run seed -- --fresh` rebuilds the dataset in about 18 s (bulk inserts in 4,000-document
  chunks, indexes synced afterwards).
- The API seeds an empty database on boot, so a fresh clone only needs `npm run dev`.
- `npm run build` must pass before deploying; it bundles the frontend with Vite.
- The backend is plain JavaScript ES modules run directly by Node — there is no compile step.
- For production set `MONGODB_URI` to a durable cluster — `.mongo-data/` is a development-only
  directory managed by `backend/src/dev-mongo.js` (MongoDB 7.0 LTS).
- The audit trail is capped at the newest 500 events, enforced on write.
