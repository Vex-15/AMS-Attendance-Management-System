import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { getDB, saveDB, type Lecture } from '../db';
import { recordAudit } from '../audit';
import { getIndexes } from '../indexes';
import { getClassAnalytics } from '../services';
import { asyncRoute, fail, q } from './helpers';

const router = Router();

router.get(
  '/class-analytics',
  asyncRoute(async (req, res) => {
    const teacherId = q(req.query.teacherId);
    const subjectId = q(req.query.subjectId);

    if (!teacherId) {
      return fail(res, 400, 'teacherId required');
    }

    const db = getDB();
    const teacher = db.teachers.get(teacherId);
    if (!teacher) {
      return fail(res, 404, 'Teacher not found');
    }

    if (subjectId) {
      return res.json(getClassAnalytics(subjectId));
    }

    res.json({ subjects: teacher.subjects.map((id) => getClassAnalytics(id)) });
  })
);

router.get(
  '/lecture-attendance',
  asyncRoute(async (req, res) => {
    const lectureId = q(req.query.lectureId);
    if (!lectureId) {
      return fail(res, 400, 'lectureId required');
    }

    const db = getDB();
    const lecture = db.lectures.get(lectureId);
    if (!lecture) {
      return fail(res, 404, 'Lecture not found');
    }

    const enrollments = Array.from(db.enrollments.values()).filter(
      (enrollment) => enrollment.subjectId === lecture.subjectId
    );
    const attendanceRecords = Array.from(db.attendance.values()).filter(
      (record) => record.lectureId === lectureId
    );

    // Roll numbers must match the analytics table: subject-code prefix + roster position.
    const subject = db.subjects.get(lecture.subjectId);
    const rollPrefix = (subject?.code || 'ST').substring(0, 2).toUpperCase();

    const students = enrollments.map((enrollment, index) => {
      const student = db.students.get(enrollment.studentId);
      const user = student ? db.users.get(student.userId) : null;
      const attendance = attendanceRecords.find(
        (record) => record.studentId === enrollment.studentId
      );

      return {
        studentId: enrollment.studentId,
        studentName: user?.name || 'Unknown',
        rollNumber: `${rollPrefix}${String(index + 1).padStart(3, '0')}`,
        division: student?.division || '',
        status: attendance?.status ?? null,
      };
    });

    res.json({
      lectureId,
      subjectId: lecture.subjectId,
      date: lecture.date.toISOString(),
      lectureNumber: lecture.lectureNumber,
      students,
    });
  })
);

router.get(
  '/lectures',
  asyncRoute(async (req, res) => {
    const subjectId = q(req.query.subjectId);
    if (!subjectId) {
      return fail(res, 400, 'subjectId required');
    }

    const db = getDB();
    if (!db.subjects.has(subjectId)) {
      return fail(res, 404, 'Subject not found');
    }

    const lectures = Array.from(db.lectures.values())
      .filter((lecture) => lecture.subjectId === subjectId)
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .map((lecture) => ({
        id: lecture.id,
        subjectId: lecture.subjectId,
        date: lecture.date.toISOString(),
        lectureNumber: lecture.lectureNumber,
      }));

    res.json({ lectures });
  })
);

/** Schedules the next lecture for a subject (09:00 on the given day). */
router.post(
  '/lectures',
  asyncRoute(async (req, res) => {
    const { subjectId, date } = req.body ?? {};

    if (typeof subjectId !== 'string' || !subjectId) {
      return fail(res, 400, 'subjectId required');
    }

    const db = getDB();
    const subject = db.subjects.get(subjectId);
    if (!subject) {
      return fail(res, 404, 'Subject not found');
    }

    const existing = Array.from(db.lectures.values()).filter(
      (lecture) => lecture.subjectId === subjectId
    );
    const lectureNumber =
      existing.reduce((max, lecture) => Math.max(max, lecture.lectureNumber), 0) + 1;

    const when = date ? new Date(date) : new Date();
    if (Number.isNaN(when.getTime())) {
      return fail(res, 400, 'Invalid lecture date');
    }
    when.setHours(9, 0, 0, 0);

    const lecture: Lecture = {
      id: `lecture-${randomUUID()}`,
      subjectId,
      date: when,
      lectureNumber,
    };

    db.lectures.set(lecture.id, lecture);
    saveDB();
    recordAudit({
      action: 'lecture.created',
      summary: `Scheduled lecture #${lecture.lectureNumber} for ${subject.name} — ${subject.division}`,
      actorId: subject.teacherId,
      targetId: lecture.id,
      metadata: { subjectId, date: lecture.date.toISOString() },
    });

    res.status(201).json({
      lecture: {
        id: lecture.id,
        subjectId: lecture.subjectId,
        date: lecture.date.toISOString(),
        lectureNumber: lecture.lectureNumber,
      },
    });
  })
);

router.post(
  '/mark-attendance',
  asyncRoute(async (req, res) => {
    const { lectureId, attendanceData, teacherId } = req.body ?? {};

    if (typeof lectureId !== 'string' || !Array.isArray(attendanceData)) {
      return fail(res, 400, 'lectureId and attendanceData array required');
    }

    const db = getDB();
    const lecture = db.lectures.get(lectureId);
    if (!lecture) {
      return fail(res, 404, 'Lecture not found');
    }

    // Only students actually enrolled in this subject may be marked.
    const enrolledStudentIds = new Set(
      (getIndexes().enrollmentsBySubject.get(lecture.subjectId) ?? []).map(
        (enrollment) => enrollment.studentId
      )
    );

    let markedCount = 0;
    const skipped: string[] = [];

    for (const entry of attendanceData as Array<{ studentId?: unknown; status?: unknown }>) {
      const studentId = typeof entry?.studentId === 'string' ? entry.studentId : null;
      const status = entry?.status;

      if (
        !studentId ||
        (status !== 'present' && status !== 'absent') ||
        !enrolledStudentIds.has(studentId)
      ) {
        if (studentId) skipped.push(studentId);
        continue;
      }

      const attendanceId = `attendance-${studentId}-${lectureId}`;
      db.attendance.set(attendanceId, {
        id: attendanceId,
        studentId,
        lectureId,
        status,
        markedAt: new Date(),
      });
      markedCount += 1;
    }

    if (markedCount > 0) {
      saveDB();
      recordAudit({
        action: 'attendance.marked',
        summary: `Marked ${markedCount} student${markedCount === 1 ? '' : 's'} for lecture #${lecture.lectureNumber}`,
        actorId:
          typeof teacherId === 'string'
            ? teacherId
            : db.subjects.get(lecture.subjectId)?.teacherId,
        targetId: lectureId,
        metadata: { subjectId: lecture.subjectId, marked: markedCount },
      });
    }

    res.json({ success: true, markedCount, skippedCount: skipped.length, lectureId });
  })
);

router.get(
  '/student-attendance',
  asyncRoute(async (req, res) => {
    const db = getDB();
    const teacherId = q(req.query.teacherId);
    const studentId = q(req.query.studentId);

    if (!teacherId || !studentId) {
      return fail(res, 400, 'teacherId and studentId are required.');
    }

    const teacher = db.teachers.get(teacherId);
    const student = db.students.get(studentId);
    if (!teacher || !student) {
      return fail(res, 404, 'Teacher or student not found.');
    }

    const teacherSubjectIds = new Set(teacher.subjects);
    const enrolledSubjectIds = new Set(
      Array.from(db.enrollments.values())
        .filter(
          (enrollment) =>
            enrollment.studentId === student.id && teacherSubjectIds.has(enrollment.subjectId)
        )
        .map((enrollment) => enrollment.subjectId)
    );

    if (enrolledSubjectIds.size === 0) {
      return fail(res, 403, 'This student is not enrolled in any of your subjects.');
    }

    const user = db.users.get(student.userId);

    // Index attendance once instead of scanning it for every lecture.
    const markedByLecture = new Map<string, 'present' | 'absent'>();
    for (const record of db.attendance.values()) {
      if (record.studentId === student.id) markedByLecture.set(record.lectureId, record.status);
    }

    const subjects = Array.from(enrolledSubjectIds)
      .map((subjectId) => db.subjects.get(subjectId))
      .filter((subject) => subject !== undefined)
      .map((subject) => {
        const lectures = Array.from(db.lectures.values())
          .filter((lecture) => lecture.subjectId === subject.id)
          .map((lecture) => ({
            lectureId: lecture.id,
            date: lecture.date.toISOString(),
            lectureNumber: lecture.lectureNumber,
            status: markedByLecture.get(lecture.id) ?? null,
          }))
          .sort((a, b) => b.date.localeCompare(a.date));

        const markedLectures = lectures.filter((lecture) => lecture.status !== null);
        const presentCount = markedLectures.filter(
          (lecture) => lecture.status === 'present'
        ).length;

        return {
          id: subject.id,
          name: subject.name,
          code: subject.code,
          year: subject.year,
          division: subject.division,
          lectureCount: lectures.length,
          markedCount: markedLectures.length,
          presentCount,
          absentCount: markedLectures.length - presentCount,
          attendanceRate: markedLectures.length
            ? Math.round((presentCount / markedLectures.length) * 100)
            : 0,
          lectures,
        };
      });

    res.json({
      student: {
        id: student.id,
        name: user?.name || 'Unknown student',
        branch: student.branch,
        year: student.year,
        division: student.division,
      },
      subjects,
    });
  })
);

export default router;
