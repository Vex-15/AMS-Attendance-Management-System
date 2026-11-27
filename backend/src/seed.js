import {
  ALL_MODELS,
  AttendanceModel,
  EnrollmentModel,
  LectureModel,
  StudentModel,
  SubjectModel,
  TeacherModel,
  UserModel
} from "./models.js";
import { buildSeedData } from "./seedData.js";
const CHUNK_SIZE = 4e3;
async function insertInChunks(model, documents, label) {
  for (let index = 0; index < documents.length; index += CHUNK_SIZE) {
    const chunk = documents.slice(index, index + CHUNK_SIZE).map(({ id, ...rest }) => ({ _id: id, ...rest }));
    const inserted = await model.insertMany(chunk, { ordered: false });
    if (inserted.length !== chunk.length) {
      throw new Error(
        `[seed] ${label}: expected ${chunk.length} inserts but MongoDB accepted ${inserted.length}`
      );
    }
    if (documents.length > CHUNK_SIZE) {
      process.stdout.write(`\r[seed] ${label}: ${Math.min(documents.length, index + chunk.length)}/${documents.length}`);
    }
  }
  if (documents.length > CHUNK_SIZE) process.stdout.write("\n");
}
async function clearDatabase() {
  for (const model of ALL_MODELS) {
    await model.deleteMany({});
  }
}
async function seedDatabase({ fresh = false } = {}) {
  const started = Date.now();
  if (fresh) {
    console.log("[seed] Clearing existing collections ...");
    await clearDatabase();
  }
  const data = buildSeedData();
  console.log(
    `[seed] Generating ${data.students.length} students, ${data.teachers.length} teachers, ${data.subjects.length} subjects, ${data.lectures.length} lectures ...`
  );
  await insertInChunks(UserModel, data.users, "users");
  await insertInChunks(StudentModel, data.students, "students");
  await insertInChunks(TeacherModel, data.teachers, "teachers");
  await insertInChunks(SubjectModel, data.subjects, "subjects");
  await insertInChunks(EnrollmentModel, data.enrollments, "enrollments");
  await insertInChunks(LectureModel, data.lectures, "lectures");
  await insertInChunks(AttendanceModel, data.attendance, "attendance");
  await Promise.all(ALL_MODELS.map((model) => model.syncIndexes()));
  const seconds = ((Date.now() - started) / 1e3).toFixed(1);
  console.log(
    `[seed] Done in ${seconds}s \u2014 ${data.summary.students} students, ${data.summary.teachers} teachers, ${data.summary.subjects} subjects, ${data.summary.lectures} lectures, ${data.summary.attendance} attendance rows.`
  );
  return data.summary;
}
async function ensureSeeded() {
  const users = await UserModel.estimatedDocumentCount();
  if (users > 0) return false;
  console.log("[seed] Empty database detected \u2014 seeding initial dataset ...");
  await seedDatabase();
  return true;
}
export {
  clearDatabase,
  ensureSeeded,
  seedDatabase
};
