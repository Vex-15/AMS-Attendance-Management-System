import {
  AttendanceModel,
  EnrollmentModel,
  LectureModel,
  StudentModel,
  SubjectModel,
  TeacherModel,
  UserModel
} from "./models.js";
const PRESENT_SUM = { $cond: [{ $eq: ["$status", "present"] }, 1, 0] };
function buildStats(totalPresent, totalLectures) {
  const totalAbsent = totalLectures - totalPresent;
  const percentage = totalLectures > 0 ? totalPresent / totalLectures * 100 : 0;
  let status;
  let statusLabel;
  let statusColor;
  if (percentage < 75) {
    status = "at-risk";
    statusLabel = "At Risk";
    statusColor = "red";
  } else if (percentage < 85) {
    status = "warning";
    statusLabel = "Warning";
    statusColor = "yellow";
  } else {
    status = "safe";
    statusLabel = "Safe";
    statusColor = "green";
  }
  return {
    totalLectures,
    totalPresent,
    totalAbsent,
    percentage: Math.round(percentage * 100) / 100,
    status,
    statusLabel,
    statusColor
  };
}
function round2(value) {
  return Math.round(value * 100) / 100;
}
function getTeacherNameForSubject(subjectId) {
  return SubjectModel.findById(subjectId).select("teacherId").lean().then(async (subject) => {
    if (!subject) return "Unknown";
    const teacher = await TeacherModel.findById(subject.teacherId).select("userId").lean();
    if (!teacher) return "Unknown";
    const user = await UserModel.findById(teacher.userId).select("name").lean();
    return user?.name || "Unknown";
  });
}
async function getAttendanceStats(studentId, subjectId) {
  if (subjectId) {
    const [row] = await AttendanceModel.aggregate([
      { $match: { studentId, subjectId } },
      { $group: { _id: null, total: { $sum: 1 }, present: { $sum: PRESENT_SUM } } }
    ]);
    return buildStats(row?.present ?? 0, row?.total ?? 0);
  }
  const [enrollments, groups] = await Promise.all([
    EnrollmentModel.find({ studentId }).select("subjectId").lean(),
    AttendanceModel.aggregate([
      { $match: { studentId } },
      { $group: { _id: "$subjectId", total: { $sum: 1 }, present: { $sum: PRESENT_SUM } } }
    ])
  ]);
  const allowed = new Set(enrollments.map((enrollment) => enrollment.subjectId));
  let totalLectures = 0;
  let totalPresent = 0;
  for (const group of groups) {
    if (allowed.size > 0 && !allowed.has(group._id)) continue;
    totalLectures += group.total;
    totalPresent += group.present;
  }
  return buildStats(totalPresent, totalLectures);
}
async function getStudentAttendanceTotals(studentIds) {
  const match = studentIds ? { studentId: { $in: studentIds } } : {};
  const rows = await AttendanceModel.aggregate([
    { $match: match },
    { $group: { _id: "$studentId", total: { $sum: 1 }, present: { $sum: PRESENT_SUM } } }
  ]);
  return new Map(rows.map((row) => [row._id, { total: row.total, present: row.present }]));
}
async function getSubjectPercentagesByStudent(studentIds) {
  if (studentIds.length === 0) return /* @__PURE__ */ new Map();
  const rows = await AttendanceModel.aggregate([
    { $match: { studentId: { $in: studentIds } } },
    {
      $group: {
        _id: { studentId: "$studentId", subjectId: "$subjectId" },
        total: { $sum: 1 },
        present: { $sum: PRESENT_SUM }
      }
    }
  ]);
  const byStudent = /* @__PURE__ */ new Map();
  for (const row of rows) {
    const percentage = row.total > 0 ? row.present / row.total * 100 : 0;
    const list = byStudent.get(row._id.studentId) ?? [];
    list.push(percentage);
    byStudent.set(row._id.studentId, list);
  }
  return byStudent;
}
async function getClassAverages(subjectIds) {
  if (subjectIds.length === 0) return {};
  const rows = await AttendanceModel.aggregate([
    { $match: { subjectId: { $in: subjectIds } } },
    {
      $group: {
        _id: { subjectId: "$subjectId", studentId: "$studentId" },
        total: { $sum: 1 },
        present: { $sum: PRESENT_SUM }
      }
    }
  ]);
  const grouped = /* @__PURE__ */ new Map();
  for (const row of rows) {
    const percentage = row.total > 0 ? row.present / row.total * 100 : 0;
    const list = grouped.get(row._id.subjectId) ?? [];
    list.push(percentage);
    grouped.set(row._id.subjectId, list);
  }
  const averages = {};
  for (const subjectId of subjectIds) {
    const values = grouped.get(subjectId) ?? [];
    averages[subjectId] = values.length > 0 ? round2(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;
  }
  return averages;
}
function calculateClassesNeededFromStats(stats, targetPercentage = 75) {
  const { totalPresent, totalLectures } = stats;
  const currentPercentage = stats.percentage;
  if (currentPercentage >= targetPercentage) {
    return {
      classesNeeded: 0,
      message: `You are already at ${currentPercentage}% attendance!`,
      currentPercentage,
      targetPercentage
    };
  }
  const classesNeeded = Math.ceil(
    (targetPercentage / 100 * totalLectures - totalPresent) / (1 - targetPercentage / 100)
  );
  return {
    classesNeeded: Math.max(0, classesNeeded),
    message: `You need ${Math.max(0, classesNeeded)} more classes to reach ${targetPercentage}%`,
    currentPercentage,
    targetPercentage
  };
}
async function calculateClassesNeeded(studentId, subjectId, targetPercentage = 75) {
  const stats = await getAttendanceStats(studentId, subjectId);
  return calculateClassesNeededFromStats(stats, targetPercentage);
}
function latestLectures(lectures) {
  return [...lectures].sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 10);
}
function analyzeTrendFromLectures(subjectLectures, statusByLecture, currentPercentage, lookbackPeriod = 5) {
  if (subjectLectures.length < 10) {
    return {
      estimatedPercentage: currentPercentage,
      trend: "stable",
      trendMessage: "Insufficient data for trend analysis",
      riskStatus: currentPercentage >= 85 ? "safe" : currentPercentage >= 75 ? "warning" : "at-risk"
    };
  }
  const recentLectures = subjectLectures.slice(0, lookbackPeriod);
  const previousLectures = subjectLectures.slice(lookbackPeriod, lookbackPeriod * 2);
  const presentRate = (lectures, fallback) => {
    if (lectures.length === 0) return fallback;
    let present = 0;
    for (const lecture of lectures) {
      if (statusByLecture.get(lecture._id) === "present") present += 1;
    }
    return present / lectures.length;
  };
  const recentRate = presentRate(recentLectures, 0);
  const previousRate = presentRate(previousLectures, recentRate);
  let trend;
  let trendMessage;
  if (recentRate > previousRate + 0.05) {
    trend = "improving";
    trendMessage = `Improving (${Math.round(recentRate * 100)}% vs ${Math.round(previousRate * 100)}%)`;
  } else if (recentRate < previousRate - 0.05) {
    trend = "declining";
    trendMessage = `Declining (${Math.round(recentRate * 100)}% vs ${Math.round(previousRate * 100)}%)`;
  } else {
    trend = "stable";
    trendMessage = `Stable at ${Math.round(recentRate * 100)}%`;
  }
  let estimatedPercentage = currentPercentage;
  if (trend === "improving") estimatedPercentage = Math.min(100, estimatedPercentage + 5);
  else if (trend === "declining") estimatedPercentage = Math.max(0, estimatedPercentage - 5);
  const riskStatus = estimatedPercentage < 75 ? "at-risk" : estimatedPercentage < 85 ? "warning" : "safe";
  return {
    estimatedPercentage: round2(estimatedPercentage),
    trend,
    trendMessage,
    riskStatus
  };
}
async function analyzeTrend(studentId, subjectId, lookbackPeriod = 5) {
  const [lectures, attendance, stats] = await Promise.all([
    LectureModel.find({ subjectId }).sort({ date: -1 }).limit(10).lean(),
    AttendanceModel.find({ studentId, subjectId }).select("lectureId status").lean(),
    getAttendanceStats(studentId, subjectId)
  ]);
  const statusByLecture = new Map(
    attendance.map((record) => [record.lectureId, record.status])
  );
  return analyzeTrendFromLectures(latestLectures(lectures), statusByLecture, stats.percentage, lookbackPeriod);
}
async function simulateMissingClasses(studentId, subjectId, classesToMiss) {
  const stats = await getAttendanceStats(studentId, subjectId);
  const currentPercentage = stats.percentage;
  const newTotal = stats.totalLectures + classesToMiss;
  const predictedPercentage = newTotal > 0 ? stats.totalPresent / newTotal * 100 : currentPercentage;
  return {
    currentPercentage,
    ifMissNext: classesToMiss,
    predictedPercentage: round2(predictedPercentage),
    willReachTarget: predictedPercentage >= 75
  };
}
async function getSubjectAnalytics(studentId) {
  const enrollments = await EnrollmentModel.find({ studentId }).lean();
  if (enrollments.length === 0) return [];
  const subjectIds = enrollments.map((enrollment) => enrollment.subjectId);
  const subjects = await SubjectModel.find({ _id: { $in: subjectIds } }).lean();
  const subjectById = new Map(subjects.map((subject) => [subject._id, subject]));
  const teacherIds = Array.from(new Set(subjects.map((subject) => subject.teacherId)));
  const teachers = await TeacherModel.find({ _id: { $in: teacherIds } }).lean();
  const teacherUsers = await UserModel.find({
    _id: { $in: teachers.map((teacher) => teacher.userId) }
  }).select("name").lean();
  const userNameById = new Map(teacherUsers.map((user) => [user._id, user.name]));
  const teacherIdBySubject = new Map(subjects.map((subject) => [subject._id, subject.teacherId]));
  const teacherById = new Map(teachers.map((teacher) => [teacher._id, teacher]));
  const teacherName = (subjectId) => {
    const teacherId = teacherIdBySubject.get(subjectId);
    if (!teacherId) return "Unknown";
    const teacher = teacherById.get(teacherId);
    if (!teacher) return "Unknown";
    return userNameById.get(teacher.userId) || "Unknown";
  };
  const [attendanceGroups, lectureStats] = await Promise.all([
    AttendanceModel.aggregate([
      { $match: { studentId, subjectId: { $in: subjectIds } } },
      { $group: { _id: "$subjectId", total: { $sum: 1 }, present: { $sum: PRESENT_SUM } } }
    ]),
    LectureModel.aggregate([
      { $match: { subjectId: { $in: subjectIds } } },
      { $group: { _id: "$subjectId", count: { $sum: 1 }, last: { $max: "$date" } } }
    ])
  ]);
  const attendanceBySubject = new Map(attendanceGroups.map((row) => [row._id, row]));
  const lecturesBySubject = new Map(lectureStats.map((row) => [row._id, row]));
  return enrollments.flatMap((enrollment) => {
    const subject = subjectById.get(enrollment.subjectId);
    if (!subject) return [];
    const attendance = attendanceBySubject.get(subject._id);
    const lectures = lecturesBySubject.get(subject._id);
    return [
      {
        subjectId: subject._id,
        subjectName: subject.name,
        subjectCode: subject.code,
        teacherName: teacherName(subject._id),
        stats: buildStats(attendance?.present ?? 0, attendance?.total ?? 0),
        lastLectureDate: lectures?.last ?? null,
        lectureCount: lectures?.count ?? 0
      }
    ];
  }).sort((a, b) => a.stats.percentage - b.stats.percentage);
}
async function getClassAnalytics(subjectId) {
  const subject = await SubjectModel.findById(subjectId).lean();
  if (!subject) {
    return {
      subjectId,
      subjectName: "Unknown subject",
      subjectCode: "\u2014",
      subjectDisplayName: "Unknown subject",
      division: "",
      year: 0,
      totalStudents: 0,
      classAverage: 0,
      lowestPerformers: [],
      dailyAttendance: [],
      recentLectures: 0
    };
  }
  const [enrollments, lectures] = await Promise.all([
    EnrollmentModel.find({ subjectId }).lean(),
    LectureModel.find({ subjectId }).sort({ date: -1 }).lean()
  ]);
  enrollments.sort(
    (a, b) => a.studentId.localeCompare(b.studentId, void 0, { numeric: true, sensitivity: "base" })
  );
  const studentIds = enrollments.map((enrollment) => enrollment.studentId);
  const [students, attendanceByStudent] = await Promise.all([
    studentIds.length > 0 ? StudentModel.find({ _id: { $in: studentIds } }).lean() : Promise.resolve([]),
    studentIds.length > 0 ? AttendanceModel.aggregate([
      { $match: { subjectId, studentId: { $in: studentIds } } },
      { $group: { _id: "$studentId", total: { $sum: 1 }, present: { $sum: PRESENT_SUM } } }
    ]) : Promise.resolve([])
  ]);
  const userDocs = students.length > 0 ? await UserModel.find({ _id: { $in: students.map((student) => student.userId) } }).select("name").lean() : [];
  const userNameById = new Map(userDocs.map((user) => [user._id, user.name]));
  const studentById = new Map(students.map((student) => [student._id, student]));
  const statsByStudent = new Map(attendanceByStudent.map((row) => [row._id, row]));
  const rollPrefix = subject.code.substring(0, 2);
  const enrolledStudentIds = new Set(studentIds);
  const studentStats = enrollments.map((enrollment, index) => {
    const student = studentById.get(enrollment.studentId);
    const attendance = statsByStudent.get(enrollment.studentId);
    return {
      studentId: enrollment.studentId,
      studentName: student ? userNameById.get(student.userId) || "Unknown student" : "Unknown student",
      rollNumber: `${rollPrefix}${String(index + 1).padStart(3, "0")}`,
      division: student?.division || "",
      stats: buildStats(attendance?.present ?? 0, attendance?.total ?? 0)
    };
  });
  const classAverage = studentStats.length > 0 ? studentStats.reduce((sum, student) => sum + student.stats.percentage, 0) / studentStats.length : 0;
  const lowestPerformers = [...studentStats].sort(
    (a, b) => a.stats.percentage - b.stats.percentage
  );
  const recentLectures = lectures.slice(0, 10).reverse();
  const dailyGroups = recentLectures.length > 0 ? await AttendanceModel.aggregate([
    {
      $match: {
        lectureId: { $in: recentLectures.map((lecture) => lecture._id) },
        studentId: { $in: studentIds }
      }
    },
    {
      $group: {
        _id: "$lectureId",
        present: { $sum: PRESENT_SUM },
        total: { $sum: 1 }
      }
    }
  ]) : [];
  const dailyByLecture = new Map(dailyGroups.map((row) => [row._id, row]));
  const dailyAttendance = recentLectures.map((lecture) => {
    const presentCount = dailyByLecture.get(lecture._id)?.present ?? 0;
    return {
      lectureNumber: lecture.lectureNumber,
      date: lecture.date,
      presentCount,
      totalCount: enrollments.length,
      percentage: enrollments.length > 0 ? Math.round(presentCount / enrollments.length * 100) : 0
    };
  });
  const yearLabels = { 1: "FY", 2: "SY", 3: "TY", 4: "BE" };
  return {
    subjectId,
    subjectName: subject.name,
    subjectCode: subject.code,
    subjectDisplayName: `${subject.name} \u2014 ${yearLabels[subject.year] || "Y" + subject.year} ${subject.division}`,
    division: subject.division,
    year: subject.year,
    totalStudents: enrollments.length,
    classAverage: round2(classAverage),
    lowestPerformers,
    dailyAttendance,
    recentLectures: recentLectures.length
  };
}
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
async function searchStudents(query) {
  const pattern = new RegExp(escapeRegExp(query.trim()), "i");
  const users = await UserModel.find({
    role: "student",
    $or: [{ name: pattern }, { email: pattern }]
  }).limit(50).lean();
  if (users.length === 0) return [];
  const students = await StudentModel.find({ userId: { $in: users.map((user) => user._id) } }).lean();
  const userById = new Map(users.map((user) => [user._id, user]));
  return students.sort((a, b) => a._id.localeCompare(b._id, void 0, { numeric: true, sensitivity: "base" })).flatMap((student) => {
    const user = userById.get(student.userId);
    if (!user) return [];
    return [
      {
        id: student._id,
        userId: student.userId,
        branch: student.branch,
        year: student.year,
        division: student.division,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          createdAt: user.createdAt
        }
      }
    ];
  }).slice(0, 20);
}
async function filterAttendanceByStatus(studentId, status) {
  const analytics = await getSubjectAnalytics(studentId);
  if (status === "all") return analytics;
  return analytics.filter((subject) => subject.stats.status === status);
}
export {
  analyzeTrend,
  analyzeTrendFromLectures,
  buildStats,
  calculateClassesNeeded,
  calculateClassesNeededFromStats,
  filterAttendanceByStatus,
  getAttendanceStats,
  getClassAnalytics,
  getClassAverages,
  getStudentAttendanceTotals,
  getSubjectAnalytics,
  getSubjectPercentagesByStudent,
  getTeacherNameForSubject,
  searchStudents,
  simulateMissingClasses
};
