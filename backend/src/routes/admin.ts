import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { getDB, saveDB, type Database, type Student } from '../db';
import { recordAudit, listAudit } from '../audit';
import { getIndexes } from '../indexes';
import { getAttendanceStats } from '../services';
import { asyncRoute, fail, q } from './helpers';

const router = Router();

function isAdmin(db: Database, adminId: unknown): boolean {
  return typeof adminId === 'string' && db.users.get(adminId)?.role === 'admin';
}

/** Monday-anchored week key, so buckets never split a teaching week. */
function weekKey(date: Date) {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

function getStudentSubjects(db: Database, branch: string, year: number, division: string) {
  return Array.from(db.subjects.values()).filter(
    (subject) => subject.branch === branch && subject.year === year && subject.division === division
  );
}

function studentDetails(student: Student) {
  const db = getDB();
  const user = db.users.get(student.userId);
  const stats = getAttendanceStats(student.id);
  const enrollments = getIndexes().enrollmentsByStudent.get(student.id) ?? [];

  return {
    id: student.id,
    name: user?.name || 'Unknown student',
    email: user?.email || '',
    branch: student.branch,
    year: student.year,
    division: student.division,
    attendanceRate: Math.round(stats.percentage),
    presentCount: stats.totalPresent,
    attendanceCount: stats.totalLectures,
    subjectCount: new Set(enrollments.map((enrollment) => enrollment.subjectId)).size,
  };
}

function getAdminData(db: Database) {
  const students = Array.from(db.students.values()).map((student) => studentDetails(student));
  const { lectureSubject } = getIndexes();

  const branchNames = Array.from(
    new Set([
      ...Array.from(db.subjects.values(), (subject) => subject.branch),
      ...students.map((student) => student.branch),
    ])
  ).sort();

  // One pass per collection keeps this O(n) even with a few hundred students.
  const subjectBranch = new Map<string, string>();
  const subjectCounts = new Map<string, number>();
  for (const subject of db.subjects.values()) {
    subjectBranch.set(subject.id, subject.branch);
    subjectCounts.set(subject.branch, (subjectCounts.get(subject.branch) ?? 0) + 1);
  }

  const lectureCounts = new Map<string, number>();
  for (const lecture of db.lectures.values()) {
    const branch = subjectBranch.get(lecture.subjectId);
    if (branch) lectureCounts.set(branch, (lectureCounts.get(branch) ?? 0) + 1);
  }

  const attendanceTotals = new Map<string, { total: number; present: number }>();
  for (const record of db.attendance.values()) {
    const subjectId = lectureSubject.get(record.lectureId);
    const branch = subjectId ? subjectBranch.get(subjectId) : undefined;
    if (!branch) continue;

    const totals = attendanceTotals.get(branch) ?? { total: 0, present: 0 };
    totals.total += 1;
    if (record.status === 'present') totals.present += 1;
    attendanceTotals.set(branch, totals);
  }

  const branches = branchNames.map((branch) => {
    const branchStudents = students.filter((student) => student.branch === branch);
    const totals = attendanceTotals.get(branch) ?? { total: 0, present: 0 };
    const yearCounts = Object.fromEntries(
      [1, 2, 3, 4].map((year) => [
        year,
        branchStudents.filter((student) => student.year === year).length,
      ])
    );

    return {
      name: branch,
      studentCount: branchStudents.length,
      subjectCount: subjectCounts.get(branch) ?? 0,
      lectureCount: lectureCounts.get(branch) ?? 0,
      attendanceCount: totals.total,
      attendanceRate: totals.total ? Math.round((totals.present / totals.total) * 100) : 0,
      yearCounts,
    };
  });

  return { branches, students };
}

router.get(
  '/overview',
  asyncRoute(async (req, res) => {
    const db = getDB();

    if (!isAdmin(db, q(req.query.adminId))) {
      return fail(res, 403, 'Admin access required');
    }

    const counts = {
      totalUsers: db.users.size,
      totalStudents: db.students.size,
      totalTeachers: db.teachers.size,
      totalSubjects: db.subjects.size,
      totalEnrollments: db.enrollments.size,
      totalLectures: db.lectures.size,
      totalAttendance: db.attendance.size,
    };

    // Bucket the last eight weeks, newest last, in a single pass over attendance.
    const weeks: { key: string; period: string }[] = [];
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    now.setDate(now.getDate() - ((now.getDay() + 6) % 7));

    for (let i = 7; i >= 0; i--) {
      const start = new Date(now);
      start.setDate(start.getDate() - i * 7);
      weeks.push({
        key: start.toISOString().slice(0, 10),
        period: start.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      });
    }

    const lectureWeek = new Map<string, string>();
    for (const lecture of db.lectures.values()) {
      lectureWeek.set(lecture.id, weekKey(lecture.date));
    }

    const buckets = new Map<string, { total: number; present: number }>();
    for (const record of db.attendance.values()) {
      const key = lectureWeek.get(record.lectureId);
      if (!key) continue;

      const bucket = buckets.get(key) ?? { total: 0, present: 0 };
      bucket.total += 1;
      if (record.status === 'present') bucket.present += 1;
      buckets.set(key, bucket);
    }

    const bucketed = weeks.map(({ key, period }) => {
      const bucket = buckets.get(key);
      return {
        period,
        total: bucket?.total ?? 0,
        percentage:
          bucket && bucket.total > 0 ? Math.round((bucket.present / bucket.total) * 1000) / 10 : 0,
      };
    });

    // Trim empty leading/trailing weeks so the chart starts where the term starts.
    const firstIndex = bucketed.findIndex((week) => week.total > 0);
    const lastIndex = bucketed.reduce((last, week, index) => (week.total > 0 ? index : last), -1);
    const weeklyTrend =
      firstIndex === -1
        ? bucketed.map(({ period, percentage }) => ({ period, percentage }))
        : bucketed
            .slice(firstIndex, lastIndex + 1)
            .map(({ period, percentage }) => ({ period, percentage }));

    const density = (
      (counts.totalAttendance /
        Math.max(
          1,
          counts.totalEnrollments * (counts.totalLectures / Math.max(1, counts.totalSubjects))
        )) *
      100
    ).toFixed(0);

    res.json({
      counts,
      weeklyTrend,
      density: Number(density),
      latestLectureDate: Array.from(db.lectures.values()).reduce<Date | null>(
        (latest, lecture) => (!latest || lecture.date > latest ? lecture.date : latest),
        null
      ),
    });
  })
);

router.get(
  '/audit',
  asyncRoute(async (req, res) => {
    const db = getDB();

    if (!isAdmin(db, q(req.query.adminId))) {
      return fail(res, 403, 'Admin access required');
    }

    const limit = Number(q(req.query.limit) ?? 25);
    const offset = Number(q(req.query.offset) ?? 0);

    res.json(
      listAudit({
        limit: Number.isFinite(limit) ? limit : 25,
        offset: Number.isFinite(offset) ? offset : 0,
        action: q(req.query.action),
        query: q(req.query.query),
      })
    );
  })
);

router.get(
  '/students',
  asyncRoute(async (req, res) => {
    const db = getDB();

    if (!isAdmin(db, q(req.query.adminId))) {
      return fail(res, 403, 'Admin access required');
    }

    res.json(getAdminData(db));
  })
);

router.post(
  '/students',
  asyncRoute(async (req, res) => {
    const db = getDB();
    const body = req.body ?? {};

    if (!isAdmin(db, body.adminId)) {
      return fail(res, 403, 'Admin access required');
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const branch = typeof body.branch === 'string' ? body.branch : '';
    const year = Number(body.year);
    const division = typeof body.division === 'string' ? body.division : '';
    const subjects = getStudentSubjects(db, branch, year, division);

    if (!name || !email || !email.includes('@') || password.length < 6) {
      return fail(res, 400, 'Enter a name, valid email, and password with at least 6 characters.');
    }
    if (![1, 2, 3, 4].includes(year) || !['A', 'B', 'C'].includes(division) || subjects.length === 0) {
      return fail(res, 400, 'Choose a valid branch, year, and division with available subjects.');
    }
    if (Array.from(db.users.values()).some((user) => user.email.toLowerCase() === email)) {
      return fail(res, 409, 'A user with this email already exists.');
    }

    const userId = `user-${randomUUID()}`;
    const studentId = `student-${randomUUID()}`;
    const student: Student = { id: studentId, userId, branch, year, division };

    db.users.set(userId, { id: userId, name, email, password, role: 'student', createdAt: new Date() });
    db.students.set(studentId, student);

    for (const subject of subjects) {
      const enrollmentId = `enrollment-${studentId}-${subject.id}`;
      db.enrollments.set(enrollmentId, {
        id: enrollmentId,
        studentId,
        subjectId: subject.id,
        enrolledAt: new Date(),
      });
    }

    saveDB();
    recordAudit({
      action: 'student.created',
      summary: `Created student ${name} (${branch} · Year ${year} · Div ${division})`,
      actorId: body.adminId,
      targetId: studentId,
      metadata: { email },
    });

    res.status(201).json({ student: studentDetails(student) });
  })
);

router.patch(
  '/students',
  asyncRoute(async (req, res) => {
    const db = getDB();
    const body = req.body ?? {};

    if (!isAdmin(db, body.adminId)) {
      return fail(res, 403, 'Admin access required');
    }

    const student = typeof body.studentId === 'string' ? db.students.get(body.studentId) : undefined;
    const user = student ? db.users.get(student.userId) : undefined;
    if (!student || !user) {
      return fail(res, 404, 'Student not found.');
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const branch = typeof body.branch === 'string' ? body.branch : '';
    const year = Number(body.year);
    const division = typeof body.division === 'string' ? body.division : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const subjects = getStudentSubjects(db, branch, year, division);

    if (!name || !email || !email.includes('@') || (password && password.length < 6)) {
      return fail(
        res,
        400,
        'Enter a name, valid email, and optional password with at least 6 characters.'
      );
    }
    if (![1, 2, 3, 4].includes(year) || !['A', 'B', 'C'].includes(division) || subjects.length === 0) {
      return fail(res, 400, 'Choose a valid branch, year, and division with available subjects.');
    }
    if (
      Array.from(db.users.values()).some(
        (existing) => existing.id !== user.id && existing.email.toLowerCase() === email
      )
    ) {
      return fail(res, 409, 'A user with this email already exists.');
    }

    const academicGroupChanged =
      student.branch !== branch || student.year !== year || student.division !== division;

    user.name = name;
    user.email = email;
    if (password) user.password = password;
    student.branch = branch;
    student.year = year;
    student.division = division;

    if (academicGroupChanged) {
      for (const [enrollmentId, enrollment] of db.enrollments) {
        if (enrollment.studentId === student.id) db.enrollments.delete(enrollmentId);
      }
      for (const subject of subjects) {
        const enrollmentId = `enrollment-${student.id}-${subject.id}`;
        db.enrollments.set(enrollmentId, {
          id: enrollmentId,
          studentId: student.id,
          subjectId: subject.id,
          enrolledAt: new Date(),
        });
      }

      // Attendance from the previous section no longer applies. Drop those rows
      // so class averages and the student's overall attendance stay accurate.
      const validLectureIds = new Set(
        Array.from(db.lectures.values())
          .filter((lecture) => subjects.some((subject) => subject.id === lecture.subjectId))
          .map((lecture) => lecture.id)
      );
      for (const [attendanceId, record] of db.attendance) {
        if (record.studentId === student.id && !validLectureIds.has(record.lectureId)) {
          db.attendance.delete(attendanceId);
        }
      }
    }

    saveDB();
    recordAudit({
      action: academicGroupChanged ? 'student.moved' : 'student.updated',
      summary: academicGroupChanged
        ? `Moved ${name} to ${branch} · Year ${year} · Div ${division}`
        : `Updated details for ${name}`,
      actorId: body.adminId,
      targetId: student.id,
    });

    res.json({ student: studentDetails(student) });
  })
);

router.delete(
  '/students',
  asyncRoute(async (req, res) => {
    const db = getDB();
    const body = req.body ?? {};

    if (!isAdmin(db, body.adminId)) {
      return fail(res, 403, 'Admin access required');
    }

    const student =
      typeof body.studentId === 'string' ? db.students.get(body.studentId) : undefined;
    if (!student) {
      return fail(res, 404, 'Student not found.');
    }

    let enrollmentsRemoved = 0;
    for (const [id, enrollment] of db.enrollments) {
      if (enrollment.studentId === student.id) {
        db.enrollments.delete(id);
        enrollmentsRemoved += 1;
      }
    }

    let attendanceRemoved = 0;
    for (const [id, record] of db.attendance) {
      if (record.studentId === student.id) {
        db.attendance.delete(id);
        attendanceRemoved += 1;
      }
    }

    const removedName = db.users.get(student.userId)?.name || student.id;

    db.students.delete(student.id);
    db.users.delete(student.userId);

    saveDB();
    recordAudit({
      action: 'student.deleted',
      summary: `Removed ${removedName} and ${attendanceRemoved} attendance records`,
      actorId: body.adminId,
      targetId: student.id,
    });

    res.json({ deleted: student.id, enrollmentsRemoved, attendanceRemoved });
  })
);

export default router;
