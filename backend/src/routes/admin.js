import { randomUUID } from "node:crypto";
import { Router } from "express";
import { listAudit, recordAudit } from "../audit.js";
import {
  AttendanceModel,
  EnrollmentModel,
  LectureModel,
  StudentModel,
  SubjectModel,
  TeacherModel,
  UserModel
} from "../models.js";
import { buildStats, getStudentAttendanceTotals } from "../services.js";
import { asyncRoute, fail, q } from "./helpers.js";
const router = Router();
const PRESENT_SUM = { $cond: [{ $eq: ["$status", "present"] }, 1, 0] };
async function isAdmin(adminId) {
  if (typeof adminId !== "string" || !adminId) return false;
  return Boolean(await UserModel.exists({ _id: adminId, role: "admin" }));
}
function weekKey(date) {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
  return day.toISOString().slice(0, 10);
}
function getStudentSubjects(branch, year, division) {
  return SubjectModel.find({ branch, year, division }).lean();
}
function studentDetails({ student, name, email, totals, subjectCount }) {
  const stats = buildStats(totals?.present ?? 0, totals?.total ?? 0);
  return {
    id: student._id,
    name: name || "Unknown student",
    email,
    branch: student.branch,
    year: student.year,
    division: student.division,
    attendanceRate: Math.round(stats.percentage),
    presentCount: stats.totalPresent,
    attendanceCount: stats.totalLectures,
    subjectCount
  };
}
async function singleStudentDetails(student) {
  const [user, totals, subjectCount] = await Promise.all([
    UserModel.findById(student.userId).select("name email").lean(),
    getStudentAttendanceTotals([student._id]),
    EnrollmentModel.countDocuments({ studentId: student._id })
  ]);
  return studentDetails({
    student,
    name: user?.name ?? "",
    email: user?.email ?? "",
    totals: totals.get(student._id),
    subjectCount
  });
}
async function getAdminData() {
  const [students, subjects, totals, enrollmentCounts] = await Promise.all([
    StudentModel.find().lean(),
    SubjectModel.find().select("branch").lean(),
    getStudentAttendanceTotals(),
    EnrollmentModel.aggregate([
      { $group: { _id: "$studentId", count: { $sum: 1 } } }
    ])
  ]);
  const users = await UserModel.find({
    _id: { $in: students.map((student) => student.userId) }
  }).select("name email").lean();
  const userById = new Map(users.map((user) => [user._id, user]));
  const enrollmentCountByStudent = new Map(
    enrollmentCounts.map((row) => [row._id, row.count])
  );
  students.sort(
    (a, b) => a._id.localeCompare(b._id, void 0, { numeric: true, sensitivity: "base" })
  );
  const studentViews = students.map((student) => {
    const user = userById.get(student.userId);
    return studentDetails({
      student,
      name: user?.name ?? "",
      email: user?.email ?? "",
      totals: totals.get(student._id),
      subjectCount: enrollmentCountByStudent.get(student._id) ?? 0
    });
  });
  const branchNames = Array.from(
    /* @__PURE__ */ new Set([...subjects.map((subject) => subject.branch), ...students.map((student) => student.branch)])
  ).sort();
  const subjectBranch = new Map(subjects.map((subject) => [subject._id, subject.branch]));
  const subjectCounts = /* @__PURE__ */ new Map();
  for (const subject of subjects) {
    subjectCounts.set(subject.branch, (subjectCounts.get(subject.branch) ?? 0) + 1);
  }
  const [lectureGroups, attendanceGroups] = await Promise.all([
    LectureModel.aggregate([
      { $group: { _id: "$subjectId", count: { $sum: 1 } } }
    ]),
    AttendanceModel.aggregate([
      { $group: { _id: "$subjectId", total: { $sum: 1 }, present: { $sum: PRESENT_SUM } } }
    ])
  ]);
  const lectureCounts = /* @__PURE__ */ new Map();
  for (const row of lectureGroups) {
    const branch = subjectBranch.get(row._id);
    if (!branch) continue;
    lectureCounts.set(branch, (lectureCounts.get(branch) ?? 0) + row.count);
  }
  const attendanceTotals = /* @__PURE__ */ new Map();
  for (const row of attendanceGroups) {
    const branch = subjectBranch.get(row._id);
    if (!branch) continue;
    const branchTotals = attendanceTotals.get(branch) ?? { total: 0, present: 0 };
    branchTotals.total += row.total;
    branchTotals.present += row.present;
    attendanceTotals.set(branch, branchTotals);
  }
  const branches = branchNames.map((branch) => {
    const branchStudents = studentViews.filter((student) => student.branch === branch);
    const branchTotals = attendanceTotals.get(branch) ?? { total: 0, present: 0 };
    const yearCounts = Object.fromEntries(
      [1, 2, 3, 4].map((year) => [
        year,
        branchStudents.filter((student) => student.year === year).length
      ])
    );
    return {
      name: branch,
      studentCount: branchStudents.length,
      subjectCount: subjectCounts.get(branch) ?? 0,
      lectureCount: lectureCounts.get(branch) ?? 0,
      attendanceCount: branchTotals.total,
      attendanceRate: branchTotals.total ? Math.round(branchTotals.present / branchTotals.total * 100) : 0,
      yearCounts
    };
  });
  return { branches, students: studentViews };
}
router.get(
  "/overview",
  asyncRoute(async (req, res) => {
    if (!await isAdmin(q(req.query.adminId))) {
      return fail(res, 403, "Admin access required");
    }
    const [
      totalUsers,
      totalStudents,
      totalTeachers,
      totalSubjects,
      totalEnrollments,
      totalLectures,
      totalAttendance,
      latestLecture,
      dailyGroups
    ] = await Promise.all([
      UserModel.estimatedDocumentCount(),
      StudentModel.estimatedDocumentCount(),
      TeacherModel.estimatedDocumentCount(),
      SubjectModel.estimatedDocumentCount(),
      EnrollmentModel.estimatedDocumentCount(),
      LectureModel.estimatedDocumentCount(),
      AttendanceModel.estimatedDocumentCount(),
      LectureModel.findOne().sort({ date: -1 }).select("date").lean(),
      AttendanceModel.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$date", timezone: "UTC" } },
            total: { $sum: 1 },
            present: { $sum: PRESENT_SUM }
          }
        }
      ])
    ]);
    const counts = {
      totalUsers,
      totalStudents,
      totalTeachers,
      totalSubjects,
      totalEnrollments,
      totalLectures,
      totalAttendance
    };
    const weeks = [];
    const now = /* @__PURE__ */ new Date();
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
    for (let i = 7; i >= 0; i -= 1) {
      const start = new Date(monday);
      start.setUTCDate(start.getUTCDate() - i * 7);
      weeks.push({
        key: start.toISOString().slice(0, 10),
        period: start.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          timeZone: "UTC"
        })
      });
    }
    const buckets = /* @__PURE__ */ new Map();
    for (const row of dailyGroups) {
      const key = weekKey(/* @__PURE__ */ new Date(`${row._id}T00:00:00.000Z`));
      const bucket = buckets.get(key) ?? { total: 0, present: 0 };
      bucket.total += row.total;
      bucket.present += row.present;
      buckets.set(key, bucket);
    }
    const bucketed = weeks.map(({ key, period }) => {
      const bucket = buckets.get(key);
      return {
        period,
        total: bucket?.total ?? 0,
        percentage: bucket && bucket.total > 0 ? Math.round(bucket.present / bucket.total * 1e3) / 10 : 0
      };
    });
    const firstIndex = bucketed.findIndex((week) => week.total > 0);
    const lastIndex = bucketed.reduce((last, week, index) => week.total > 0 ? index : last, -1);
    const weeklyTrend = firstIndex === -1 ? bucketed.map(({ period, percentage }) => ({ period, percentage })) : bucketed.slice(firstIndex, lastIndex + 1).map(({ period, percentage }) => ({ period, percentage }));
    const density = (counts.totalAttendance / Math.max(
      1,
      counts.totalEnrollments * (counts.totalLectures / Math.max(1, counts.totalSubjects))
    ) * 100).toFixed(0);
    res.json({
      counts,
      weeklyTrend,
      density: Number(density),
      latestLectureDate: latestLecture?.date ?? null
    });
  })
);
router.get(
  "/audit",
  asyncRoute(async (req, res) => {
    if (!await isAdmin(q(req.query.adminId))) {
      return fail(res, 403, "Admin access required");
    }
    const limit = Number(q(req.query.limit) ?? 25);
    const offset = Number(q(req.query.offset) ?? 0);
    res.json(
      await listAudit({
        limit: Number.isFinite(limit) ? limit : 25,
        offset: Number.isFinite(offset) ? offset : 0,
        action: q(req.query.action),
        query: q(req.query.query)
      })
    );
  })
);
router.get(
  "/students",
  asyncRoute(async (req, res) => {
    if (!await isAdmin(q(req.query.adminId))) {
      return fail(res, 403, "Admin access required");
    }
    res.json(await getAdminData());
  })
);
router.post(
  "/students",
  asyncRoute(async (req, res) => {
    const body = req.body ?? {};
    if (!await isAdmin(body.adminId)) {
      return fail(res, 403, "Admin access required");
    }
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const branch = typeof body.branch === "string" ? body.branch : "";
    const year = Number(body.year);
    const division = typeof body.division === "string" ? body.division : "";
    const subjects = await getStudentSubjects(branch, year, division);
    if (!name || !email || !email.includes("@") || password.length < 6) {
      return fail(res, 400, "Enter a name, valid email, and password with at least 6 characters.");
    }
    if (![1, 2, 3, 4].includes(year) || !["A", "B", "C"].includes(division) || subjects.length === 0) {
      return fail(res, 400, "Choose a valid branch, year, and division with available subjects.");
    }
    if (await UserModel.exists({ email })) {
      return fail(res, 409, "A user with this email already exists.");
    }
    const userId = `user-${randomUUID()}`;
    const studentId = `student-${randomUUID()}`;
    const student = { _id: studentId, userId, branch, year, division };
    await UserModel.create({
      _id: userId,
      name,
      email,
      password,
      role: "student",
      createdAt: /* @__PURE__ */ new Date()
    });
    await StudentModel.create(student);
    if (subjects.length > 0) {
      await EnrollmentModel.insertMany(
        subjects.map((subject) => ({
          _id: `enrollment-${studentId}-${subject._id}`,
          studentId,
          subjectId: subject._id,
          enrolledAt: /* @__PURE__ */ new Date()
        })),
        { ordered: false }
      );
    }
    await recordAudit({
      action: "student.created",
      summary: `Created student ${name} (${branch} \xB7 Year ${year} \xB7 Div ${division})`,
      actorId: body.adminId,
      targetId: studentId,
      metadata: { email }
    });
    res.status(201).json({ student: await singleStudentDetails(student) });
  })
);
router.patch(
  "/students",
  asyncRoute(async (req, res) => {
    const body = req.body ?? {};
    if (!await isAdmin(body.adminId)) {
      return fail(res, 403, "Admin access required");
    }
    const student = typeof body.studentId === "string" ? await StudentModel.findById(body.studentId).lean() : null;
    const user = student ? await UserModel.findById(student.userId).lean() : null;
    if (!student || !user) {
      return fail(res, 404, "Student not found.");
    }
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const branch = typeof body.branch === "string" ? body.branch : "";
    const year = Number(body.year);
    const division = typeof body.division === "string" ? body.division : "";
    const password = typeof body.password === "string" ? body.password : "";
    const subjects = await getStudentSubjects(branch, year, division);
    if (!name || !email || !email.includes("@") || password && password.length < 6) {
      return fail(
        res,
        400,
        "Enter a name, valid email, and optional password with at least 6 characters."
      );
    }
    if (![1, 2, 3, 4].includes(year) || !["A", "B", "C"].includes(division) || subjects.length === 0) {
      return fail(res, 400, "Choose a valid branch, year, and division with available subjects.");
    }
    if (await UserModel.exists({ _id: { $ne: user._id }, email })) {
      return fail(res, 409, "A user with this email already exists.");
    }
    const academicGroupChanged = student.branch !== branch || student.year !== year || student.division !== division;
    await UserModel.updateOne(
      { _id: user._id },
      { $set: { name, email, ...password ? { password } : {} } }
    );
    await StudentModel.updateOne({ _id: student._id }, { $set: { branch, year, division } });
    if (academicGroupChanged) {
      await EnrollmentModel.deleteMany({ studentId: student._id });
      if (subjects.length > 0) {
        await EnrollmentModel.insertMany(
          subjects.map((subject) => ({
            _id: `enrollment-${student._id}-${subject._id}`,
            studentId: student._id,
            subjectId: subject._id,
            enrolledAt: /* @__PURE__ */ new Date()
          })),
          { ordered: false }
        );
      }
      const validLectureIds = await LectureModel.distinct("_id", {
        subjectId: { $in: subjects.map((subject) => subject._id) }
      });
      await AttendanceModel.deleteMany({
        studentId: student._id,
        lectureId: { $nin: validLectureIds }
      });
    }
    await recordAudit({
      action: academicGroupChanged ? "student.moved" : "student.updated",
      summary: academicGroupChanged ? `Moved ${name} to ${branch} \xB7 Year ${year} \xB7 Div ${division}` : `Updated details for ${name}`,
      actorId: body.adminId,
      targetId: student._id
    });
    res.json({
      student: await singleStudentDetails({
        ...student,
        branch,
        year,
        division
      })
    });
  })
);
router.delete(
  "/students",
  asyncRoute(async (req, res) => {
    const body = req.body ?? {};
    if (!await isAdmin(body.adminId)) {
      return fail(res, 403, "Admin access required");
    }
    const student = typeof body.studentId === "string" ? await StudentModel.findById(body.studentId).lean() : null;
    if (!student) {
      return fail(res, 404, "Student not found.");
    }
    const [enrollmentResult, attendanceResult] = await Promise.all([
      EnrollmentModel.deleteMany({ studentId: student._id }),
      AttendanceModel.deleteMany({ studentId: student._id })
    ]);
    const user = await UserModel.findById(student.userId).select("name").lean();
    const removedName = user?.name || student._id;
    await StudentModel.deleteOne({ _id: student._id });
    await UserModel.deleteOne({ _id: student.userId });
    await recordAudit({
      action: "student.deleted",
      summary: `Removed ${removedName} and ${attendanceResult.deletedCount ?? 0} attendance records`,
      actorId: body.adminId,
      targetId: student._id
    });
    res.json({
      deleted: student._id,
      enrollmentsRemoved: enrollmentResult.deletedCount ?? 0,
      attendanceRemoved: attendanceResult.deletedCount ?? 0
    });
  })
);
var admin_default = router;
export {
  admin_default as default
};
