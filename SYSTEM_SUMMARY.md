# System summary

## Dataset

Seeded into `backend/data/db.json` and served from memory:

| Collection   | Rows  |
| ------------ | ----- |
| Users        | 493   |
| Students     | 432 (12 per section) |
| Teachers     | 60    |
| Subject sections | 180 |
| Enrollments  | 2,160 |
| Lectures     | 5,401 |
| Attendance   | ~64,800 |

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
  re-enrolls them), delete (cascading enrollments and attendance), paginated 20 per page.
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
| `GET`  | `/api/health` | Status, uptime, counts, persistence revision |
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

- `npm run build` must pass before deploying; it runs `tsc --noEmit` for the frontend then Vite.
- `npm run typecheck` covers both workspaces.
- The backend keeps data in memory and flushes atomically to `backend/data/db.json` (250 ms
  debounce) — back that file up before bulk edits.
- The audit trail keeps the newest 500 events inside the same file.
