const STUDENTS_PER_DIVISION = 24;
const LECTURE_COUNT = 30;
const BRANCHES = ["Computer Engineering", "Data Science", "AI & ML"];
const DIVISIONS = ["A", "B", "C"];
const YEARS = [1, 2, 3, 4];
const SUBJECT_CATALOG = {
  "Computer Engineering": {
    1: [
      { name: "Engineering Mathematics-I", code: "CE101", shortName: "Maths-I" },
      { name: "Engineering Physics", code: "CE102", shortName: "Physics" },
      { name: "Engineering Chemistry", code: "CE103", shortName: "Chemistry" },
      { name: "Basic Electronics", code: "CE104", shortName: "Electronics" },
      { name: "Programming Fundamentals", code: "CE105", shortName: "Programming" }
    ],
    2: [
      { name: "Data Structures & Algorithms", code: "CE201", shortName: "DSA" },
      { name: "Database Management Systems", code: "CE202", shortName: "DBMS" },
      { name: "Operating Systems", code: "CE203", shortName: "OS" },
      { name: "Computer Networks", code: "CE204", shortName: "CN" },
      { name: "Mathematics-III", code: "CE205", shortName: "Maths-III" }
    ],
    3: [
      { name: "Compiler Design", code: "CE301", shortName: "CD" },
      { name: "Software Engineering", code: "CE302", shortName: "SE" },
      { name: "Distributed Systems", code: "CE303", shortName: "DS" },
      { name: "Artificial Intelligence", code: "CE304", shortName: "AI" },
      { name: "Machine Learning", code: "CE305", shortName: "ML" }
    ],
    4: [
      { name: "Cloud Computing", code: "CE401", shortName: "Cloud" },
      { name: "Deep Learning", code: "CE402", shortName: "DL" },
      { name: "Cyber Security", code: "CE403", shortName: "CySec" },
      { name: "Project Management", code: "CE404", shortName: "PM" },
      { name: "Advanced Algorithms", code: "CE405", shortName: "AdvAlgo" }
    ]
  },
  "Data Science": {
    1: [
      { name: "Engineering Mathematics-I", code: "DS101", shortName: "Maths-I" },
      { name: "Engineering Physics", code: "DS102", shortName: "Physics" },
      { name: "Engineering Chemistry", code: "DS103", shortName: "Chemistry" },
      { name: "Basic Electronics", code: "DS104", shortName: "Electronics" },
      { name: "Intro to Data Science", code: "DS105", shortName: "IntroDI" }
    ],
    2: [
      { name: "Data Structures & Algorithms", code: "DS201", shortName: "DSA" },
      { name: "Database Management Systems", code: "DS202", shortName: "DBMS" },
      { name: "Statistical Methods", code: "DS203", shortName: "Stats" },
      { name: "Data Visualization", code: "DS204", shortName: "DataViz" },
      { name: "Mathematics-III", code: "DS205", shortName: "Maths-III" }
    ],
    3: [
      { name: "Machine Learning", code: "DS301", shortName: "ML" },
      { name: "Big Data Analytics", code: "DS302", shortName: "BigData" },
      { name: "Natural Language Processing", code: "DS303", shortName: "NLP" },
      { name: "Cloud Computing", code: "DS304", shortName: "Cloud" },
      { name: "Data Mining", code: "DS305", shortName: "DataMin" }
    ],
    4: [
      { name: "Deep Learning", code: "DS401", shortName: "DL" },
      { name: "Reinforcement Learning", code: "DS402", shortName: "RL" },
      { name: "MLOps & Deployment", code: "DS403", shortName: "MLOps" },
      { name: "Research Methodology", code: "DS404", shortName: "ResM" },
      { name: "AI Ethics & Governance", code: "DS405", shortName: "AIEthics" }
    ]
  },
  "AI & ML": {
    1: [
      { name: "Engineering Mathematics-I", code: "AI101", shortName: "Maths-I" },
      { name: "Engineering Physics", code: "AI102", shortName: "Physics" },
      { name: "Engineering Chemistry", code: "AI103", shortName: "Chemistry" },
      { name: "Basic Electronics", code: "AI104", shortName: "Electronics" },
      { name: "Intro to AI", code: "AI105", shortName: "IntroAI" }
    ],
    2: [
      { name: "Data Structures & Algorithms", code: "AI201", shortName: "DSA" },
      { name: "Probability & Statistics", code: "AI202", shortName: "ProbStat" },
      { name: "Linear Algebra", code: "AI203", shortName: "LinAlg" },
      { name: "Computer Vision Basics", code: "AI204", shortName: "CV" },
      { name: "Mathematics-III", code: "AI205", shortName: "Maths-III" }
    ],
    3: [
      { name: "Artificial Intelligence", code: "AI301", shortName: "AI" },
      { name: "Machine Learning", code: "AI302", shortName: "ML" },
      { name: "Deep Learning", code: "AI303", shortName: "DL" },
      { name: "Robotics & Automation", code: "AI304", shortName: "Robotics" },
      { name: "NLP & Text Mining", code: "AI305", shortName: "NLP" }
    ],
    4: [
      { name: "Generative AI", code: "AI401", shortName: "GenAI" },
      { name: "Autonomous Systems", code: "AI402", shortName: "AutoSys" },
      { name: "Edge AI", code: "AI403", shortName: "EdgeAI" },
      { name: "AI Project Lab", code: "AI404", shortName: "ProjLab" },
      { name: "AI Ethics & Safety", code: "AI405", shortName: "AISafety" }
    ]
  }
};
const INDIAN_FIRST_NAMES = [
  "Aarav",
  "Aditya",
  "Arjun",
  "Akshay",
  "Anmol",
  "Ashish",
  "Aryan",
  "Ankur",
  "Riya",
  "Radha",
  "Rupali",
  "Rhea",
  "Rina",
  "Ritika",
  "Ruhani",
  "Priya",
  "Pooja",
  "Pallavi",
  "Payal",
  "Purnima",
  "Preeti",
  "Pragati",
  "Neha",
  "Nisha",
  "Nikita",
  "Nandini",
  "Navya",
  "Noor",
  "Naina",
  "Namita",
  "Sneha",
  "Smriti",
  "Sharanya",
  "Sana",
  "Shweta",
  "Sakshi",
  "Swati",
  "Supriya",
  "Kunal",
  "Karan",
  "Keshav",
  "Kavya",
  "Khushi",
  "Kriti",
  "Raj",
  "Rahul",
  "Rohan",
  "Rishabh",
  "Rohit",
  "Raghav",
  "Ranveer",
  "Rajesh",
  "Ananya",
  "Anjali",
  "Avni",
  "Aria",
  "Anika",
  "Anushka",
  "Aparna",
  "Siddharth",
  "Samir",
  "Sandeep",
  "Sanjay",
  "Sameer",
  "Suresh",
  "Sumit",
  "Varun",
  "Vihaan",
  "Vikram",
  "Vishal",
  "Vivek",
  "Vikas",
  "Vaibhav",
  "Manish",
  "Manoj",
  "Mahesh",
  "Madhav",
  "Mayank",
  "Mrigank",
  "Deepak",
  "Dhaval",
  "Dhruv",
  "Devesh",
  "Dilip",
  "Dinesh",
  "Darsh",
  "Dev",
  "Harshita",
  "Harini",
  "Heena",
  "Hina",
  "Harsh",
  "Harsha",
  "Hansika",
  "Ishaan",
  "Ira",
  "Jiya",
  "Kabir",
  "Komal",
  "Lakshya",
  "Mira",
  "Omkar"
];
const LAST_NAMES = [
  "Sharma",
  "Patel",
  "Kulkarni",
  "Iyer",
  "Verma",
  "Nair",
  "Shah",
  "Deshpande",
  "Jain",
  "Gupta",
  "Singh",
  "Kumar",
  "Rao",
  "Reddy",
  "Pillai",
  "Menon",
  "Desai",
  "Yadav",
  "Pandey",
  "Trivedi",
  "Khanna",
  "Bhat",
  "Hegde",
  "Bhatnagar",
  "Chavan",
  "Joshi",
  "Mehta",
  "Pawar",
  "Sawant",
  "Thakur",
  "Naik",
  "Vaidya"
];
const TEACHER_FIRST_NAMES = [
  "Rajendra",
  "Sunita",
  "Anil",
  "Meera",
  "Vikram",
  "Priya",
  "Suresh",
  "Kavita",
  "Arun",
  "Deepa",
  "Nitin",
  "Shalini",
  "Ramesh",
  "Anita",
  "Prakash"
];
const TEACHER_LAST_NAMES = [
  "Deshmukh",
  "Iyer",
  "Kulkarni",
  "Shah",
  "Nair",
  "Singh",
  "Verma",
  "Rao",
  "Patel",
  "Reddy",
  "Mehta",
  "Joshi"
];
function createRandom(initialSeed = 42) {
  let seed = initialSeed;
  return () => {
    seed = seed * 1103515245 + 12345 & 2147483647;
    return seed / 2147483647;
  };
}
function recentWeekdays(now, count) {
  const dates = [];
  let daysBack = 0;
  while (dates.length < count) {
    const candidate = new Date(now);
    candidate.setDate(candidate.getDate() - daysBack);
    candidate.setHours(9, 0, 0, 0);
    const dayOfWeek = candidate.getDay();
    if (dayOfWeek >= 1 && dayOfWeek <= 5) dates.push(candidate);
    daysBack += 1;
  }
  return dates.reverse();
}
function pushTo(map, key, value) {
  const existing = map.get(key);
  if (existing) existing.push(value);
  else map.set(key, [value]);
}
function buildSeedData(now = /* @__PURE__ */ new Date()) {
  const users = [];
  const students = [];
  const teachers = [];
  const subjects = [];
  const enrollments = [];
  const lectures = [];
  users.push({
    id: "user-admin-1",
    name: "Dr. Rajendra Pawar",
    email: "admin@mitaoe.edu.in",
    password: "admin123",
    role: "admin",
    createdAt: now
  });
  const usedEmails = /* @__PURE__ */ new Set(["admin@mitaoe.edu.in"]);
  let subjectIndex = 0;
  for (const branch of BRANCHES) {
    for (const year of YEARS) {
      const definitions = SUBJECT_CATALOG[branch][year];
      for (const definition of definitions) {
        for (const division of DIVISIONS) {
          const teacherIndex = subjectIndex;
          const lastName = TEACHER_LAST_NAMES[teacherIndex % TEACHER_LAST_NAMES.length];
          const firstName = TEACHER_FIRST_NAMES[Math.floor(teacherIndex / TEACHER_LAST_NAMES.length) % TEACHER_FIRST_NAMES.length];
          const teacherId = `teacher-${teacherIndex}`;
          const teacherUserId = `user-teacher-${teacherIndex}`;
          const teacherName = teacherIndex === 0 ? "Prof. Deshmukh" : `Prof. ${firstName} ${lastName}`;
          let teacherEmail = teacherIndex === 0 ? "deshmukh@mitaoe.edu.in" : `${firstName}.${lastName}`.toLowerCase() + "@mitaoe.edu.in";
          if (usedEmails.has(teacherEmail)) {
            teacherEmail = teacherEmail.replace("@", `${teacherIndex}@`);
          }
          usedEmails.add(teacherEmail);
          const subjectId = `subject-${subjectIndex}`;
          users.push({
            id: teacherUserId,
            name: teacherName,
            email: teacherEmail,
            password: "teacher123",
            role: "teacher",
            createdAt: now
          });
          teachers.push({
            id: teacherId,
            userId: teacherUserId,
            department: branch,
            subjects: [subjectId]
          });
          subjects.push({
            id: subjectId,
            name: definition.name,
            code: definition.code,
            teacherId,
            branch,
            year,
            division
          });
          subjectIndex += 1;
        }
      }
    }
  }
  let studentIndex = 0;
  for (const branch of BRANCHES) {
    for (const year of YEARS) {
      for (const division of DIVISIONS) {
        for (let seat = 0; seat < STUDENTS_PER_DIVISION; seat += 1) {
          const firstName = INDIAN_FIRST_NAMES[studentIndex % INDIAN_FIRST_NAMES.length];
          const lastName = LAST_NAMES[(studentIndex * 3 + seat * 5) % LAST_NAMES.length];
          const name = `${firstName} ${lastName}`;
          const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${studentIndex}@mitaoe.edu.in`;
          const userId = `user-student-${studentIndex}`;
          const studentId = `student-${studentIndex}`;
          users.push({
            id: userId,
            name,
            email,
            password: "student123",
            role: "student",
            createdAt: now
          });
          students.push({ id: studentId, userId, branch, year, division });
          studentIndex += 1;
        }
      }
    }
  }
  const subjectsBySection = /* @__PURE__ */ new Map();
  for (const subject of subjects) {
    pushTo(subjectsBySection, `${subject.branch}|${subject.year}|${subject.division}`, subject);
  }
  for (const student of students) {
    const sectionSubjects = subjectsBySection.get(`${student.branch}|${student.year}|${student.division}`) ?? [];
    for (const subject of sectionSubjects) {
      enrollments.push({
        id: `enrollment-${student.id}-${subject.id}`,
        studentId: student.id,
        subjectId: subject.id,
        enrolledAt: now
      });
    }
  }
  const lectureDates = recentWeekdays(now, LECTURE_COUNT);
  let lectureIndex = 0;
  const lecturesBySubject = /* @__PURE__ */ new Map();
  for (const subject of subjects) {
    lectureDates.forEach((lectureDate, index) => {
      const lecture = {
        id: `lecture-${lectureIndex}`,
        subjectId: subject.id,
        date: new Date(lectureDate),
        lectureNumber: index + 1
      };
      lectures.push(lecture);
      pushTo(lecturesBySubject, subject.id, lecture);
      lectureIndex += 1;
    });
  }
  const attendance = /* @__PURE__ */ new Map();
  const random = createRandom(42);
  for (const enrollment of enrollments) {
    const subjectLectures = lecturesBySubject.get(enrollment.subjectId) ?? [];
    const archetype = random();
    let baseRate;
    if (archetype < 0.25) baseRate = 0.88 + random() * 0.12;
    else if (archetype < 0.65) baseRate = 0.75 + random() * 0.13;
    else if (archetype < 0.85) baseRate = 0.65 + random() * 0.1;
    else baseRate = 0.4 + random() * 0.25;
    subjectLectures.forEach((lecture, position) => {
      const dayOfWeek = lecture.date.getDay();
      let dayModifier = 0;
      if (dayOfWeek === 1) dayModifier = -0.08;
      if (dayOfWeek === 5) dayModifier = -0.04;
      const progress = position / subjectLectures.length;
      const recencyBoost = progress * 0.05;
      let examDip = 0;
      if (lecture.lectureNumber >= 12 && lecture.lectureNumber <= 14) examDip = -0.15;
      if (lecture.lectureNumber >= 25 && lecture.lectureNumber <= 27) examDip = -0.1;
      const finalRate = Math.min(0.98, Math.max(0.1, baseRate + dayModifier + recencyBoost + examDip));
      const isPresent = random() < finalRate;
      attendance.set(`${enrollment.studentId}|${lecture.id}`, {
        id: `attendance-${enrollment.studentId}-${lecture.id}`,
        studentId: enrollment.studentId,
        lectureId: lecture.id,
        subjectId: lecture.subjectId,
        date: lecture.date,
        status: isPresent ? "present" : "absent",
        markedAt: lecture.date
      });
    });
  }
  applyIntentionalPatterns({ attendance, students, enrollments, lectures, lecturesBySubject, now });
  return {
    users,
    students,
    teachers,
    subjects,
    enrollments,
    lectures,
    attendance: Array.from(attendance.values()),
    summary: {
      students: students.length,
      teachers: teachers.length,
      subjects: subjects.length,
      lectures: lectures.length,
      attendance: attendance.size,
      generatedAt: now
    }
  };
}
function applyIntentionalPatterns({
  attendance,
  students,
  enrollments,
  lecturesBySubject,
  now
}) {
  const subjectIdsByStudent = /* @__PURE__ */ new Map();
  for (const enrollment of enrollments) {
    pushTo(subjectIdsByStudent, enrollment.studentId, enrollment.subjectId);
  }
  const lectureIndex = /* @__PURE__ */ new Map();
  for (const lectures of lecturesBySubject.values()) {
    for (const lecture of lectures) lectureIndex.set(lecture.id, lecture);
  }
  const studentLectures = (studentId) => (subjectIdsByStudent.get(studentId) ?? []).flatMap((subjectId) => lecturesBySubject.get(subjectId) ?? []).sort((a, b) => a.date.getTime() - b.date.getTime());
  const mark = (studentId, lectureId, status) => {
    const lecture = lectureIndex.get(lectureId);
    if (!lecture) return;
    attendance.set(`${studentId}|${lectureId}`, {
      id: `attendance-${studentId}-${lectureId}`,
      studentId,
      lectureId,
      subjectId: lecture.subjectId,
      date: lecture.date,
      status,
      markedAt: /* @__PURE__ */ new Date()
    });
  };
  const section = (year, division) => students.filter(
    (student) => student.branch === "Computer Engineering" && student.year === year && student.division === division
  );
  const year2A = section(2, "A");
  const year2B = section(2, "B");
  const year2C = section(2, "C");
  year2A.slice(0, 3).forEach((student) => {
    studentLectures(student.id).forEach((lecture) => mark(student.id, lecture.id, "present"));
  });
  year2A.slice(3, 8).forEach((student) => {
    const lectures = studentLectures(student.id);
    const third = Math.floor(lectures.length / 3);
    lectures.forEach((lecture, index) => {
      const rate = index < third ? 0.58 : index < third * 2 ? 0.74 : 0.9;
      mark(student.id, lecture.id, Math.random() < rate ? "present" : "absent");
    });
  });
  year2B.slice(0, 5).forEach((student) => {
    const lectures = studentLectures(student.id);
    const third = Math.floor(lectures.length / 3);
    lectures.forEach((lecture, index) => {
      const rate = index < third ? 0.93 : index < third * 2 ? 0.75 : 0.58;
      mark(student.id, lecture.id, Math.random() < rate ? "present" : "absent");
    });
  });
  year2C.slice(0, 8).forEach((student) => {
    studentLectures(student.id).forEach((lecture) => {
      mark(student.id, lecture.id, Math.random() < 0.45 ? "present" : "absent");
    });
  });
  year2A.slice(0, 2).forEach((student) => {
    studentLectures(student.id).forEach((lecture) => {
      const daysAgo = (now.getTime() - lecture.date.getTime()) / (1e3 * 60 * 60 * 24);
      if (daysAgo <= 18) mark(student.id, lecture.id, "present");
    });
  });
}
export {
  BRANCHES,
  DIVISIONS,
  LECTURE_COUNT,
  STUDENTS_PER_DIVISION,
  YEARS,
  buildSeedData
};
