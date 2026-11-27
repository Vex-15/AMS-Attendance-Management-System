import { Router } from 'express';
import { getDB } from '../db';
import { getAttendanceStats, getSubjectAnalytics } from '../services';
import { asyncRoute, fail, q } from './helpers';

const router = Router();

router.get(
  '/',
  asyncRoute(async (req, res) => {
    const branch = q(req.query.branch);
    const year = q(req.query.year);
    const division = q(req.query.division);
    const subjectId = q(req.query.subjectId);
    const teacherId = q(req.query.teacherId);

    const db = getDB();
    let students = Array.from(db.students.values());

    if (branch) students = students.filter((student) => student.branch === branch);
    if (year) students = students.filter((student) => student.year === Number(year));
    if (division) students = students.filter((student) => student.division === division);

    if (teacherId) {
      const teacher = db.teachers.get(teacherId);
      if (!teacher) {
        return fail(res, 403, 'Teacher not found');
      }

      const teacherSubjectIds = new Set(teacher.subjects);
      const accessibleStudentIds = new Set(
        Array.from(db.enrollments.values())
          .filter((enrollment) => teacherSubjectIds.has(enrollment.subjectId))
          .map((enrollment) => enrollment.studentId)
      );
      students = students.filter((student) => accessibleStudentIds.has(student.id));
    }

    const rankedStudents = students.map((student) => {
      const user = db.users.get(student.userId);
      const base = {
        studentId: student.id,
        name: user?.name || 'Unknown',
        division: student.division,
        branch: student.branch,
        year: student.year,
      };

      if (subjectId) {
        const stats = getAttendanceStats(student.id, subjectId);
        return {
          ...base,
          overallPercentage: stats.percentage,
          status: stats.status,
          statusLabel: stats.statusLabel,
          totalPresent: stats.totalPresent,
          totalLectures: stats.totalLectures,
        };
      }

      const analytics = getSubjectAnalytics(student.id);
      const average =
        analytics.length > 0
          ? analytics.reduce((sum, subject) => sum + subject.stats.percentage, 0) / analytics.length
          : 0;

      const status: 'safe' | 'warning' | 'at-risk' =
        average >= 85 ? 'safe' : average >= 75 ? 'warning' : 'at-risk';
      const statusLabel = status === 'safe' ? 'Safe' : status === 'warning' ? 'Warning' : 'At Risk';

      return {
        ...base,
        overallPercentage: Math.round(average * 100) / 100,
        status,
        statusLabel,
        totalPresent: analytics.reduce((sum, subject) => sum + subject.stats.totalPresent, 0),
        totalLectures: analytics.reduce((sum, subject) => sum + subject.stats.totalLectures, 0),
      };
    });

    rankedStudents.sort((a, b) => b.overallPercentage - a.overallPercentage);
    const ranked = rankedStudents.map((student, index) => ({ ...student, rank: index + 1 }));

    const classAverage =
      ranked.length > 0
        ? Math.round(
            (ranked.reduce((sum, student) => sum + student.overallPercentage, 0) / ranked.length) * 100
          ) / 100
        : 0;

    res.json({ leaderboard: ranked, classAverage, totalStudents: ranked.length });
  })
);

export default router;
