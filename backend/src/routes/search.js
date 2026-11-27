import { Router } from "express";
import { EnrollmentModel, StudentModel, TeacherModel, UserModel } from "../models.js";
import { searchStudents } from "../services.js";
import { asyncRoute, fail, q } from "./helpers.js";
const router = Router();
router.get(
  "/students",
  asyncRoute(async (req, res) => {
    const studentId = q(req.query.studentId);
    if (studentId) {
      const student = await StudentModel.findById(studentId).lean();
      const studentUser = student ? await UserModel.findById(student.userId).lean() : null;
      if (!student || !studentUser) {
        return fail(res, 404, "Student not found");
      }
      return res.json({
        student: {
          id: student._id,
          userId: student.userId,
          branch: student.branch,
          year: student.year,
          division: student.division,
          user: { name: studentUser.name, email: studentUser.email }
        }
      });
    }
    const query = q(req.query.query);
    const teacherId = q(req.query.teacherId);
    if (!query) {
      return fail(res, 400, "query or studentId parameter required");
    }
    let results = await searchStudents(query);
    if (teacherId) {
      const teacher = await TeacherModel.findById(teacherId).select("subjects").lean();
      if (!teacher) {
        return fail(res, 403, "Teacher not found");
      }
      const accessibleStudentIds = new Set(
        await EnrollmentModel.distinct("studentId", { subjectId: { $in: teacher.subjects } })
      );
      results = results.filter((student) => accessibleStudentIds.has(student.id));
    }
    res.json({ results });
  })
);
var search_default = router;
export {
  search_default as default
};
