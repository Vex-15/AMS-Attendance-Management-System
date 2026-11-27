import { Router } from "express";
import {
  AttendanceModel,
  EnrollmentModel,
  StudentModel,
  TeacherModel,
  UserModel
} from "../models.js";
import { buildStats, getSubjectPercentagesByStudent } from "../services.js";
import { asyncRoute, fail, q } from "./helpers.js";
const router = Router();
const PRESENT_SUM = { $cond: [{ $eq: ["$status", "present"] }, 1, 0] };
router.get(
  "/",
  asyncRoute(async (req, res) => {
    const branch = q(req.query.branch);
    const year = q(req.query.year);
    const division = q(req.query.division);
    const subjectId = q(req.query.subjectId);
    const teacherId = q(req.query.teacherId);
    const filter = {};
    if (branch) filter.branch = branch;
    if (year) filter.year = Number(year);
    if (division) filter.division = division;
    let students = await StudentModel.find(filter).lean();
    if (teacherId) {
      const teacher = await TeacherModel.findById(teacherId).select("subjects").lean();
      if (!teacher) {
        return fail(res, 403, "Teacher not found");
      }
      const accessibleStudentIds = new Set(
        await EnrollmentModel.distinct("studentId", { subjectId: { $in: teacher.subjects } })
      );
      students = students.filter((student) => accessibleStudentIds.has(student._id));
    }
    students.sort(
      (a, b) => a._id.localeCompare(b._id, void 0, { numeric: true, sensitivity: "base" })
    );
    const studentIds = students.map((student) => student._id);
    const [users, subjectStats, overallTotals, percentages] = await Promise.all([
      UserModel.find({ _id: { $in: students.map((student) => student.userId) } }).select("name").lean(),
      subjectId && studentIds.length > 0 ? AttendanceModel.aggregate([
        { $match: { subjectId, studentId: { $in: studentIds } } },
        { $group: { _id: "$studentId", total: { $sum: 1 }, present: { $sum: PRESENT_SUM } } }
      ]) : Promise.resolve([]),
      !subjectId && studentIds.length > 0 ? AttendanceModel.aggregate([
        { $match: { studentId: { $in: studentIds } } },
        { $group: { _id: "$studentId", total: { $sum: 1 }, present: { $sum: PRESENT_SUM } } }
      ]) : Promise.resolve([]),
      !subjectId ? getSubjectPercentagesByStudent(studentIds) : Promise.resolve(/* @__PURE__ */ new Map())
    ]);
    const userNameById = new Map(users.map((user) => [user._id, user.name]));
    const subjectStatsByStudent = new Map(subjectStats.map((row) => [row._id, row]));
    const totalsByStudent = new Map(overallTotals.map((row) => [row._id, row]));
    const rankedStudents = students.map((student) => {
      const base = {
        studentId: student._id,
        name: userNameById.get(student.userId) || "Unknown",
        division: student.division,
        branch: student.branch,
        year: student.year
      };
      if (subjectId) {
        const row = subjectStatsByStudent.get(student._id);
        const stats = buildStats(row?.present ?? 0, row?.total ?? 0);
        return {
          ...base,
          overallPercentage: stats.percentage,
          status: stats.status,
          statusLabel: stats.statusLabel,
          totalPresent: stats.totalPresent,
          totalLectures: stats.totalLectures
        };
      }
      const values = percentages.get(student._id) ?? [];
      const average = values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
      const status = average >= 85 ? "safe" : average >= 75 ? "warning" : "at-risk";
      const statusLabel = status === "safe" ? "Safe" : status === "warning" ? "Warning" : "At Risk";
      const totals = totalsByStudent.get(student._id);
      return {
        ...base,
        overallPercentage: Math.round(average * 100) / 100,
        status,
        statusLabel,
        totalPresent: totals?.present ?? 0,
        totalLectures: totals?.total ?? 0
      };
    });
    rankedStudents.sort((a, b) => b.overallPercentage - a.overallPercentage);
    const ranked = rankedStudents.map((student, index) => ({ ...student, rank: index + 1 }));
    const classAverage = ranked.length > 0 ? Math.round(
      ranked.reduce((sum, student) => sum + student.overallPercentage, 0) / ranked.length * 100
    ) / 100 : 0;
    res.json({ leaderboard: ranked, classAverage, totalStudents: ranked.length });
  })
);
var leaderboard_default = router;
export {
  leaderboard_default as default
};
