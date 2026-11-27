import { Router } from "express";
import { AttendanceModel, LectureModel, StudentModel, SubjectModel } from "../models.js";
import {
  analyzeTrendFromLectures,
  calculateClassesNeededFromStats,
  getClassAverages,
  getSubjectAnalytics,
  simulateMissingClasses
} from "../services.js";
import { asyncRoute, fail, q } from "./helpers.js";
const router = Router();
router.get(
  "/analytics",
  asyncRoute(async (req, res) => {
    const studentId = q(req.query.studentId);
    if (!studentId) {
      return fail(res, 400, "studentId required");
    }
    const analytics = await getSubjectAnalytics(studentId);
    const subjectIds = analytics.map((subject) => subject.subjectId);
    const [attendanceRecords, lectureDocs, classAverages] = await Promise.all([
      AttendanceModel.find({ studentId }).select("lectureId status").lean(),
      subjectIds.length > 0 ? LectureModel.find({ subjectId: { $in: subjectIds } }).sort({ date: 1 }).lean() : Promise.resolve([]),
      getClassAverages(subjectIds)
    ]);
    const markedByLecture = new Map(
      attendanceRecords.map((record) => [record.lectureId, record.status])
    );
    const lecturesBySubject = /* @__PURE__ */ new Map();
    for (const lecture of lectureDocs) {
      const list = lecturesBySubject.get(lecture.subjectId) ?? [];
      list.push(lecture);
      lecturesBySubject.set(lecture.subjectId, list);
    }
    const attendanceHistory = {};
    const enrichedAnalytics = analytics.map((subject) => {
      const subjectLectures = lecturesBySubject.get(subject.subjectId) ?? [];
      attendanceHistory[subject.subjectId] = subjectLectures.map((lecture) => ({
        lectureId: lecture._id,
        date: lecture.date.toISOString(),
        status: markedByLecture.get(lecture._id) ?? "absent",
        lectureNumber: lecture.lectureNumber,
        subjectName: subject.subjectName,
        subjectCode: subject.subjectCode
      }));
      const newestFirst = [...subjectLectures].reverse();
      const classesNeeded = calculateClassesNeededFromStats(subject.stats);
      const trend = analyzeTrendFromLectures(newestFirst, markedByLecture, subject.stats.percentage);
      return {
        ...subject,
        classesNeeded,
        trend,
        teacherName: subject.teacherName,
        classAverage: classAverages[subject.subjectId] ?? 0
      };
    });
    res.json({ analytics: enrichedAnalytics, attendanceHistory, classAverages });
  })
);
router.post(
  "/simulate",
  asyncRoute(async (req, res) => {
    const { studentId, subjectId, classesToMiss } = req.body ?? {};
    if (typeof studentId !== "string" || typeof subjectId !== "string" || typeof classesToMiss !== "number" || Number.isNaN(classesToMiss)) {
      return fail(res, 400, "studentId, subjectId and a numeric classesToMiss are required");
    }
    const [studentExists, subjectExists] = await Promise.all([
      StudentModel.exists({ _id: studentId }),
      SubjectModel.exists({ _id: subjectId })
    ]);
    if (!studentExists) {
      return fail(res, 404, "Student not found");
    }
    if (!subjectExists) {
      return fail(res, 404, "Subject not found");
    }
    const miss = Math.max(0, Math.min(40, Math.round(classesToMiss)));
    const result = await simulateMissingClasses(studentId, subjectId, miss);
    const projectedStatus = result.predictedPercentage < 75 ? "at-risk" : result.predictedPercentage < 85 ? "warning" : "safe";
    res.json({
      ...result,
      target: 75,
      projectedStatus,
      drop: Math.round((result.currentPercentage - result.predictedPercentage) * 100) / 100
    });
  })
);
var student_default = router;
export {
  student_default as default
};
