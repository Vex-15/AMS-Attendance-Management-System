import { Router } from "express";
import mongoose from "mongoose";
import {
  AttendanceModel,
  EnrollmentModel,
  LectureModel,
  StudentModel,
  SubjectModel,
  TeacherModel,
  UserModel
} from "../models.js";
import { isMongoConnected, pingMongo } from "../mongo.js";
import { asyncRoute } from "./helpers.js";
const router = Router();
router.get(
  "/",
  asyncRoute(async (_req, res) => {
    const [
      users,
      students,
      teachers,
      subjects,
      enrollments,
      lectures,
      attendance,
      latestLecture,
      ping
    ] = await Promise.all([
      UserModel.estimatedDocumentCount(),
      StudentModel.estimatedDocumentCount(),
      TeacherModel.estimatedDocumentCount(),
      SubjectModel.estimatedDocumentCount(),
      EnrollmentModel.estimatedDocumentCount(),
      LectureModel.estimatedDocumentCount(),
      AttendanceModel.estimatedDocumentCount(),
      LectureModel.findOne().sort({ date: -1 }).select("date").lean(),
      pingMongo()
    ]);
    res.json({
      status: ping ? "ok" : "degraded",
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      database: {
        engine: "mongodb",
        connected: isMongoConnected(),
        name: mongoose.connection.name ?? null,
        ping
      },
      counts: { users, students, teachers, subjects, enrollments, lectures, attendance },
      latestLectureDate: latestLecture?.date ?? null
    });
  })
);
var health_default = router;
export {
  health_default as default
};
