import fs from 'node:fs';
import { Router } from 'express';
import { DATA_FILE, getDB } from '../db';

const router = Router();

/** Dataset size, freshness and persistence state. */
router.get('/', (_req, res) => {
  const db = getDB();
  const latestLecture = Array.from(db.lectures.values()).reduce<Date | null>(
    (latest, lecture) => (!latest || lecture.date > latest ? lecture.date : latest),
    null
  );

  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    persistence: {
      file: 'backend/data/db.json',
      available: fs.existsSync(DATA_FILE),
      revision: db.revision,
    },
    counts: {
      users: db.users.size,
      students: db.students.size,
      teachers: db.teachers.size,
      subjects: db.subjects.size,
      enrollments: db.enrollments.size,
      lectures: db.lectures.size,
      attendance: db.attendance.size,
    },
    latestLectureDate: latestLecture ? latestLecture.toISOString() : null,
  });
});

export default router;
