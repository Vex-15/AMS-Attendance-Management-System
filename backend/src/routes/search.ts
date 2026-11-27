import { Router } from 'express';
import { getDB } from '../db';
import { getIndexes } from '../indexes';
import { searchStudents } from '../services';
import { asyncRoute, fail, q } from './helpers';

const router = Router();

router.get(
  '/students',
  asyncRoute(async (req, res) => {
    const studentId = q(req.query.studentId);

    // Direct lookup, used when deep-linking to a single student profile.
    if (studentId) {
      const db = getDB();
      const student = db.students.get(studentId);
      const studentUser = student ? db.users.get(student.userId) : undefined;

      if (!student || !studentUser) {
        return fail(res, 404, 'Student not found');
      }

      return res.json({
        student: {
          id: student.id,
          userId: student.userId,
          branch: student.branch,
          year: student.year,
          division: student.division,
          user: { name: studentUser.name, email: studentUser.email },
        },
      });
    }

    const query = q(req.query.query);
    const teacherId = q(req.query.teacherId);

    if (!query) {
      return fail(res, 400, 'query or studentId parameter required');
    }

    let results = searchStudents(query);

    // Faculty only see students enrolled in the sections they teach.
    if (teacherId) {
      const db = getDB();
      const teacher = db.teachers.get(teacherId);
      if (!teacher) {
        return fail(res, 403, 'Teacher not found');
      }

      const { enrollmentsBySubject } = getIndexes();
      const accessibleStudentIds = new Set<string>();
      for (const subjectId of teacher.subjects) {
        for (const enrollment of enrollmentsBySubject.get(subjectId) ?? []) {
          accessibleStudentIds.add(enrollment.studentId);
        }
      }

      results = results.filter((student) => accessibleStudentIds.has(student.id));
    }

    res.json({ results });
  })
);

export default router;
