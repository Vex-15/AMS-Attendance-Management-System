import { Router } from 'express';
import { getDB, type Lecture } from '../db';
import {
  getSubjectAnalytics,
  calculateClassesNeeded,
  analyzeTrend,
  getClassAnalytics,
  getTeacherNameForSubject,
  simulateMissingClasses,
} from '../services';
import { asyncRoute, fail, q } from './helpers';

const router = Router();

router.get(
  '/analytics',
  asyncRoute(async (req, res) => {
    const studentId = q(req.query.studentId);
    if (!studentId) {
      return fail(res, 400, 'studentId required');
    }

    const db = getDB();
    const analytics = getSubjectAnalytics(studentId);

    const attendanceHistory: Record<
      string,
      Array<{
        lectureId: string;
        date: string;
        status: 'present' | 'absent';
        lectureNumber: number;
        subjectName: string;
        subjectCode: string;
      }>
    > = {};
    const classAverages: Record<string, number> = {};

    // One pass over attendance instead of scanning it per lecture.
    const markedByLecture = new Map<string, 'present' | 'absent'>();
    for (const record of db.attendance.values()) {
      if (record.studentId === studentId) markedByLecture.set(record.lectureId, record.status);
    }

    const lecturesBySubject = new Map<string, Lecture[]>();
    for (const lecture of db.lectures.values()) {
      const list = lecturesBySubject.get(lecture.subjectId) ?? [];
      list.push(lecture);
      lecturesBySubject.set(lecture.subjectId, list);
    }

    const enrichedAnalytics = analytics.map((subject) => {
      const classesNeeded = calculateClassesNeeded(studentId, subject.subjectId);
      const trend = analyzeTrend(studentId, subject.subjectId);
      const teacherName = getTeacherNameForSubject(subject.subjectId);

      const subjectLectures = (lecturesBySubject.get(subject.subjectId) ?? []).sort(
        (a, b) => a.date.getTime() - b.date.getTime()
      );

      attendanceHistory[subject.subjectId] = subjectLectures.map((lecture) => ({
        lectureId: lecture.id,
        date: lecture.date.toISOString(),
        status: markedByLecture.get(lecture.id) ?? 'absent',
        lectureNumber: lecture.lectureNumber,
        subjectName: subject.subjectName,
        subjectCode: subject.subjectCode,
      }));

      const classAnalytics = getClassAnalytics(subject.subjectId);
      classAverages[subject.subjectId] = classAnalytics.classAverage;

      return {
        ...subject,
        classesNeeded,
        trend,
        teacherName,
        classAverage: classAnalytics.classAverage,
      };
    });

    res.json({ analytics: enrichedAnalytics, attendanceHistory, classAverages });
  })
);

router.post(
  '/simulate',
  asyncRoute(async (req, res) => {
    const { studentId, subjectId, classesToMiss } = req.body ?? {};

    if (
      typeof studentId !== 'string' ||
      typeof subjectId !== 'string' ||
      typeof classesToMiss !== 'number' ||
      Number.isNaN(classesToMiss)
    ) {
      return fail(res, 400, 'studentId, subjectId and a numeric classesToMiss are required');
    }

    const db = getDB();
    if (!db.students.has(studentId)) {
      return fail(res, 404, 'Student not found');
    }
    if (!db.subjects.has(subjectId)) {
      return fail(res, 404, 'Subject not found');
    }

    const miss = Math.max(0, Math.min(40, Math.round(classesToMiss)));
    const result = simulateMissingClasses(studentId, subjectId, miss);
    const projectedStatus =
      result.predictedPercentage < 75
        ? 'at-risk'
        : result.predictedPercentage < 85
          ? 'warning'
          : 'safe';

    res.json({
      ...result,
      target: 75,
      projectedStatus,
      drop: Math.round((result.currentPercentage - result.predictedPercentage) * 100) / 100,
    });
  })
);

export default router;
