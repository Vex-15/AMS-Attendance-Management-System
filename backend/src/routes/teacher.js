import { randomUUID } from "node:crypto";
import { Router } from "express";
import { recordAudit } from "../audit.js";
import {
  AttendanceModel,
  EnrollmentModel,
  LectureModel,
  StudentModel,
  SubjectModel,
  TeacherModel,
  UserModel
} from "../models.js";
import { getClassAnalytics } from "../services.js";
import { asyncRoute, fail, q } from "./helpers.js";
const router = Router();
router.get(
  "/class-analytics",
  asyncRoute(async (req, res) => {
    const teacherId = q(req.query.teacherId);
    const subjectId = q(req.query.subjectId);
    if (!teacherId) {
      return fail(res, 400, "teacherId required");
    }
    const teacher = await TeacherModel.findById(teacherId).select("subjects").lean();
    if (!teacher) {
      return fail(res, 404, "Teacher not found");
    }
    if (subjectId) {
      return res.json(await getClassAnalytics(subjectId));
    }
    res.json({
      subjects: await Promise.all(teacher.subjects.map((id) => getClassAnalytics(id)))
    });
  })
);
router.get(
  "/lecture-attendance",
  asyncRoute(async (req, res) => {
    const lectureId = q(req.query.lectureId);
    if (!lectureId) {
      return fail(res, 400, "lectureId required");
    }
    const lecture = await LectureModel.findById(lectureId).lean();
    if (!lecture) {
      return fail(res, 404, "Lecture not found");
    }
    const [enrollments, subject, attendanceRecords] = await Promise.all([
      EnrollmentModel.find({ subjectId: lecture.subjectId }).lean(),
      SubjectModel.findById(lecture.subjectId).lean(),
      AttendanceModel.find({ lectureId }).select("studentId status").lean()
    ]);
    enrollments.sort(
      (a, b) => a.studentId.localeCompare(b.studentId, void 0, { numeric: true, sensitivity: "base" })
    );
    const [students, users] = await Promise.all([
      StudentModel.find({ _id: { $in: enrollments.map((enrollment) => enrollment.studentId) } }).lean(),
      UserModel.find({
        _id: {
          $in: (await StudentModel.find({
            _id: { $in: enrollments.map((enrollment) => enrollment.studentId) }
          }).select("userId").lean()).map((student) => student.userId)
        }
      }).select("name").lean()
    ]);
    const studentById = new Map(students.map((student) => [student._id, student]));
    const userNameById = new Map(users.map((user) => [user._id, user.name]));
    const statusByStudent = new Map(
      attendanceRecords.map((record) => [record.studentId, record.status])
    );
    const rollPrefix = (subject?.code || "ST").substring(0, 2).toUpperCase();
    const roster = enrollments.map((enrollment, index) => {
      const student = studentById.get(enrollment.studentId);
      const user = student ? userNameById.get(student.userId) : void 0;
      return {
        studentId: enrollment.studentId,
        studentName: user || "Unknown",
        rollNumber: `${rollPrefix}${String(index + 1).padStart(3, "0")}`,
        division: student?.division || "",
        status: statusByStudent.get(enrollment.studentId) ?? null
      };
    });
    res.json({
      lectureId,
      subjectId: lecture.subjectId,
      date: lecture.date.toISOString(),
      lectureNumber: lecture.lectureNumber,
      students: roster
    });
  })
);
router.get(
  "/lectures",
  asyncRoute(async (req, res) => {
    const subjectId = q(req.query.subjectId);
    if (!subjectId) {
      return fail(res, 400, "subjectId required");
    }
    const subject = await SubjectModel.exists({ _id: subjectId });
    if (!subject) {
      return fail(res, 404, "Subject not found");
    }
    const lectures = await LectureModel.find({ subjectId }).sort({ date: 1 }).lean();
    res.json({
      lectures: lectures.map((lecture) => ({
        id: lecture._id,
        subjectId: lecture.subjectId,
        date: lecture.date.toISOString(),
        lectureNumber: lecture.lectureNumber
      }))
    });
  })
);
router.post(
  "/lectures",
  asyncRoute(async (req, res) => {
    const { subjectId, date } = req.body ?? {};
    if (typeof subjectId !== "string" || !subjectId) {
      return fail(res, 400, "subjectId required");
    }
    const subject = await SubjectModel.findById(subjectId).lean();
    if (!subject) {
      return fail(res, 404, "Subject not found");
    }
    const lastLecture = await LectureModel.findOne({ subjectId }).sort({ lectureNumber: -1 }).select("lectureNumber").lean();
    const lectureNumber = (lastLecture?.lectureNumber ?? 0) + 1;
    const when = date ? new Date(date) : /* @__PURE__ */ new Date();
    if (Number.isNaN(when.getTime())) {
      return fail(res, 400, "Invalid lecture date");
    }
    when.setHours(9, 0, 0, 0);
    const lecture = {
      _id: `lecture-${randomUUID()}`,
      subjectId,
      date: when,
      lectureNumber
    };
    await LectureModel.create(lecture);
    await recordAudit({
      action: "lecture.created",
      summary: `Scheduled lecture #${lecture.lectureNumber} for ${subject.name} \u2014 ${subject.division}`,
      actorId: subject.teacherId,
      targetId: lecture._id,
      metadata: { subjectId, date: lecture.date.toISOString() }
    });
    res.status(201).json({
      lecture: {
        id: lecture._id,
        subjectId: lecture.subjectId,
        date: lecture.date.toISOString(),
        lectureNumber: lecture.lectureNumber
      }
    });
  })
);
router.post(
  "/mark-attendance",
  asyncRoute(async (req, res) => {
    const { lectureId, attendanceData, teacherId } = req.body ?? {};
    if (typeof lectureId !== "string" || !Array.isArray(attendanceData)) {
      return fail(res, 400, "lectureId and attendanceData array required");
    }
    const lecture = await LectureModel.findById(lectureId).lean();
    if (!lecture) {
      return fail(res, 404, "Lecture not found");
    }
    const enrolledStudentIds = new Set(
      await EnrollmentModel.distinct("studentId", { subjectId: lecture.subjectId })
    );
    const valid = /* @__PURE__ */ new Map();
    const skipped = [];
    for (const entry of attendanceData) {
      const studentId = typeof entry?.studentId === "string" ? entry.studentId : null;
      const status = entry?.status;
      if (!studentId || status !== "present" && status !== "absent" || !enrolledStudentIds.has(studentId)) {
        if (studentId) skipped.push(studentId);
        continue;
      }
      valid.set(studentId, status);
    }
    let markedCount = 0;
    if (valid.size > 0) {
      const existing = await AttendanceModel.find({ lectureId }).select("studentId").lean();
      const existingStudentIds = new Set(existing.map((record) => record.studentId));
      const toInsert = [];
      const toUpdate = [];
      for (const [studentId, status] of valid) {
        if (existingStudentIds.has(studentId)) {
          toUpdate.push({ studentId, status });
        } else {
          toInsert.push({
            _id: `attendance-${studentId}-${lectureId}`,
            studentId,
            lectureId,
            subjectId: lecture.subjectId,
            date: lecture.date,
            status,
            markedAt: /* @__PURE__ */ new Date()
          });
        }
      }
      if (toInsert.length > 0) {
        await AttendanceModel.insertMany(toInsert, { ordered: false });
      }
      if (toUpdate.length > 0) {
        await AttendanceModel.bulkWrite(
          toUpdate.map(({ studentId, status }) => ({
            updateOne: {
              filter: { studentId, lectureId },
              update: { $set: { status, markedAt: /* @__PURE__ */ new Date() } }
            }
          }))
        );
      }
      markedCount = toInsert.length + toUpdate.length;
      await recordAudit({
        action: "attendance.marked",
        summary: `Marked ${markedCount} student${markedCount === 1 ? "" : "s"} for lecture #${lecture.lectureNumber}`,
        actorId: typeof teacherId === "string" ? teacherId : (await SubjectModel.findById(lecture.subjectId).select("teacherId").lean())?.teacherId,
        targetId: lectureId,
        metadata: { subjectId: lecture.subjectId, marked: markedCount }
      });
    }
    res.json({ success: true, markedCount, skippedCount: skipped.length, lectureId });
  })
);
router.get(
  "/student-attendance",
  asyncRoute(async (req, res) => {
    const teacherId = q(req.query.teacherId);
    const studentId = q(req.query.studentId);
    if (!teacherId || !studentId) {
      return fail(res, 400, "teacherId and studentId are required.");
    }
    const [teacher, student] = await Promise.all([
      TeacherModel.findById(teacherId).select("subjects").lean(),
      StudentModel.findById(studentId).lean()
    ]);
    if (!teacher || !student) {
      return fail(res, 404, "Teacher or student not found.");
    }
    const teacherSubjectIds = new Set(teacher.subjects);
    const enrolledSubjectIds = new Set(
      (await EnrollmentModel.find({ studentId: student._id }).select("subjectId").lean()).map((enrollment) => enrollment.subjectId).filter((subjectId) => teacherSubjectIds.has(subjectId))
    );
    if (enrolledSubjectIds.size === 0) {
      return fail(res, 403, "This student is not enrolled in any of your subjects.");
    }
    const subjectIds = Array.from(enrolledSubjectIds);
    const [user, subjects, attendance] = await Promise.all([
      UserModel.findById(student.userId).select("name").lean(),
      SubjectModel.find({ _id: { $in: subjectIds } }).lean(),
      AttendanceModel.find({ studentId: student._id, subjectId: { $in: subjectIds } }).select("lectureId status").lean()
    ]);
    const markedByLecture = new Map(
      attendance.map((record) => [record.lectureId, record.status])
    );
    const lectures = await LectureModel.find({ subjectId: { $in: subjectIds } }).sort({ date: -1 }).lean();
    const lecturesBySubject = /* @__PURE__ */ new Map();
    for (const lecture of lectures) {
      const list = lecturesBySubject.get(lecture.subjectId) ?? [];
      list.push(lecture);
      lecturesBySubject.set(lecture.subjectId, list);
    }
    const subjectViews = subjects.map((subject) => {
      const subjectLectures = (lecturesBySubject.get(subject._id) ?? []).map((lecture) => ({
        lectureId: lecture._id,
        date: lecture.date.toISOString(),
        lectureNumber: lecture.lectureNumber,
        status: markedByLecture.get(lecture._id) ?? null
      }));
      const markedLectures = subjectLectures.filter((lecture) => lecture.status !== null);
      const presentCount = markedLectures.filter(
        (lecture) => lecture.status === "present"
      ).length;
      return {
        id: subject._id,
        name: subject.name,
        code: subject.code,
        year: subject.year,
        division: subject.division,
        lectureCount: subjectLectures.length,
        markedCount: markedLectures.length,
        presentCount,
        absentCount: markedLectures.length - presentCount,
        attendanceRate: markedLectures.length ? Math.round(presentCount / markedLectures.length * 100) : 0,
        lectures: subjectLectures
      };
    });
    res.json({
      student: {
        id: student._id,
        name: user?.name || "Unknown student",
        branch: student.branch,
        year: student.year,
        division: student.division
      },
      subjects: subjectViews
    });
  })
);
var teacher_default = router;
export {
  teacher_default as default
};
