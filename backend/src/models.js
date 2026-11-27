import mongoose, { Schema } from "mongoose";
const schemaOptions = { versionKey: false };
const userSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, required: true, enum: ["student", "teacher", "admin"] },
    createdAt: { type: Date, default: () => /* @__PURE__ */ new Date() }
  },
  { ...schemaOptions, collection: "users" }
);
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1 });
const studentSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true },
    branch: { type: String, required: true },
    year: { type: Number, required: true, min: 1, max: 4 },
    division: { type: String, required: true }
  },
  { ...schemaOptions, collection: "students" }
);
studentSchema.index({ userId: 1 }, { unique: true });
studentSchema.index({ branch: 1, year: 1, division: 1 });
const teacherSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true },
    department: { type: String, required: true },
    subjects: { type: [String], default: [] }
  },
  { ...schemaOptions, collection: "teachers" }
);
teacherSchema.index({ userId: 1 }, { unique: true });
teacherSchema.index({ department: 1 });
const subjectSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    code: { type: String, required: true },
    teacherId: { type: String, required: true },
    branch: { type: String, required: true },
    year: { type: Number, required: true },
    division: { type: String, required: true }
  },
  { ...schemaOptions, collection: "subjects" }
);
subjectSchema.index({ teacherId: 1 });
subjectSchema.index({ branch: 1, year: 1, division: 1 });
const enrollmentSchema = new Schema(
  {
    _id: { type: String, required: true },
    studentId: { type: String, required: true },
    subjectId: { type: String, required: true },
    enrolledAt: { type: Date, default: () => /* @__PURE__ */ new Date() }
  },
  { ...schemaOptions, collection: "enrollments" }
);
enrollmentSchema.index({ studentId: 1, subjectId: 1 }, { unique: true });
enrollmentSchema.index({ subjectId: 1 });
const lectureSchema = new Schema(
  {
    _id: { type: String, required: true },
    subjectId: { type: String, required: true },
    date: { type: Date, required: true },
    lectureNumber: { type: Number, required: true }
  },
  { ...schemaOptions, collection: "lectures" }
);
lectureSchema.index({ subjectId: 1, date: 1 });
lectureSchema.index({ subjectId: 1, lectureNumber: 1 });
const attendanceSchema = new Schema(
  {
    _id: { type: String, required: true },
    studentId: { type: String, required: true },
    lectureId: { type: String, required: true },
    subjectId: { type: String, required: true },
    date: { type: Date, required: true },
    status: { type: String, required: true, enum: ["present", "absent"] },
    markedAt: { type: Date, default: () => /* @__PURE__ */ new Date() }
  },
  { ...schemaOptions, collection: "attendance" }
);
attendanceSchema.index({ studentId: 1, lectureId: 1 }, { unique: true });
attendanceSchema.index({ studentId: 1, subjectId: 1 });
attendanceSchema.index({ lectureId: 1 });
attendanceSchema.index({ subjectId: 1, studentId: 1 });
attendanceSchema.index({ date: -1 });
const auditSchema = new Schema(
  {
    _id: { type: String, required: true },
    action: { type: String, required: true },
    summary: { type: String, required: true },
    actorId: { type: String, required: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true, enum: ["student", "teacher", "admin", "system"] },
    targetId: { type: String },
    metadata: { type: Schema.Types.Mixed },
    at: { type: Date, default: () => /* @__PURE__ */ new Date() }
  },
  { ...schemaOptions, collection: "audit" }
);
auditSchema.index({ at: -1 });
auditSchema.index({ action: 1 });
function existingModel(name) {
  return mongoose.models[name];
}
const UserModel = existingModel("User") ?? mongoose.model("User", userSchema);
const StudentModel = existingModel("Student") ?? mongoose.model("Student", studentSchema);
const TeacherModel = existingModel("Teacher") ?? mongoose.model("Teacher", teacherSchema);
const SubjectModel = existingModel("Subject") ?? mongoose.model("Subject", subjectSchema);
const EnrollmentModel = existingModel("Enrollment") ?? mongoose.model("Enrollment", enrollmentSchema);
const LectureModel = existingModel("Lecture") ?? mongoose.model("Lecture", lectureSchema);
const AttendanceModel = existingModel("Attendance") ?? mongoose.model("Attendance", attendanceSchema);
const AuditModel = existingModel("Audit") ?? mongoose.model("Audit", auditSchema);
const ALL_MODELS = [
  UserModel,
  StudentModel,
  TeacherModel,
  SubjectModel,
  EnrollmentModel,
  LectureModel,
  AttendanceModel,
  AuditModel
];
export {
  ALL_MODELS,
  AttendanceModel,
  AuditModel,
  EnrollmentModel,
  LectureModel,
  StudentModel,
  SubjectModel,
  TeacherModel,
  UserModel
};
