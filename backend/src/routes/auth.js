import { Router } from "express";
import { recordAudit } from "../audit.js";
import { StudentModel, TeacherModel, UserModel } from "../models.js";
import { asyncRoute, fail } from "./helpers.js";
const router = Router();
router.post(
  "/login",
  asyncRoute(async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      return fail(res, 400, "Email and password required");
    }
    const normalizedEmail = email.trim().toLowerCase();
    const user = await UserModel.findOne({ email: normalizedEmail, password }).lean();
    if (!user) {
      await recordAudit({
        action: "auth.failed",
        summary: `Failed sign-in attempt for ${email}`,
        metadata: { email: email.slice(0, 120) }
      });
      return fail(res, 401, "Invalid credentials");
    }
    await recordAudit({
      action: "auth.login",
      summary: `${user.name} signed in`,
      actorId: user._id,
      metadata: { role: user.role }
    });
    let roleData = null;
    if (user.role === "student") {
      const student = await StudentModel.findOne({ userId: user._id }).lean();
      if (student) {
        roleData = {
          id: student._id,
          userId: student.userId,
          branch: student.branch,
          year: student.year,
          division: student.division
        };
      }
    } else if (user.role === "teacher") {
      const teacher = await TeacherModel.findOne({ userId: user._id }).lean();
      if (teacher) {
        roleData = {
          id: teacher._id,
          userId: teacher.userId,
          department: teacher.department,
          subjects: teacher.subjects
        };
      }
    }
    res.json({
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
      roleData
    });
  })
);
var auth_default = router;
export {
  auth_default as default
};
