/**
 * Student Result Analysis System
 * app.js - Core application logic, LocalStorage management, grading engine, and Role-Based Access Control.
 * 
 * Rules:
 * - Minimum 35% (35 marks out of 100) in EACH subject is required to pass.
 * - If marks in ANY subject < 35, Result = "Fail" (Backlog in that subject).
 * - Roles: Teacher (can add/edit/delete/reset data) & Student (view-only access).
 */

// LocalStorage keys
const STORAGE_KEY = 'student_results_system_data';
const LOGGED_IN_KEY = 'student_results_system_logged_in';
const ROLE_STORAGE_KEY = 'student_results_system_role';
const CURRENT_STUDENT_KEY = 'student_results_system_student_roll';
const REGISTERED_USERS_KEY = 'student_results_system_registered_users';
const CURRENT_USER_NAME_KEY = 'student_results_system_user_name';
const TEACHER_REMARKS_KEY = 'student_results_system_teacher_remarks';

/**
 * Get all teacher remarks from LocalStorage
 * @param {string} [rollNo] Optional roll number
 * @returns {string|Object}
 */
function getTeacherRemarks(rollNo) {
  try {
    const raw = localStorage.getItem(TEACHER_REMARKS_KEY);
    const data = raw ? JSON.parse(raw) : {};
    return rollNo ? (data[rollNo] || '') : data;
  } catch (err) {
    console.error('Error reading teacher remarks:', err);
    return rollNo ? '' : {};
  }
}

/**
 * Save custom teacher remarks for a student
 * @param {string} rollNo 
 * @param {string} remarks 
 * @returns {boolean}
 */
function saveTeacherRemarks(rollNo, remarks) {
  if (!rollNo) return false;
  try {
    const raw = localStorage.getItem(TEACHER_REMARKS_KEY);
    const data = raw ? JSON.parse(raw) : {};
    data[rollNo] = (remarks || '').trim();
    localStorage.setItem(TEACHER_REMARKS_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error('Error saving teacher remarks:', err);
    return false;
  }
}

/**
 * Get all registered user accounts from LocalStorage
 * @returns {Array} Array of user objects
 */
function getRegisteredUsers() {
  try {
    const raw = localStorage.getItem(REGISTERED_USERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error('Error loading registered users:', err);
    return [];
  }
}

/**
 * Course, Academic Year & Semester Curriculum Mapping
 * Defines standard theory and practical subjects, course codes, and max marks per Course and Semester.
 */
const COURSE_CURRICULUM_DATA = {
  'B.Sc. Computer Science': {
    code: 'BSC_CS',
    name: 'B.Sc. Computer Science',
    shortName: 'B.Sc CS',
    durationYears: 3,
    semesters: {
      'Semester 1': [
        { code: 'CS101', name: 'Problem Solving & C Programming', type: 'Theory', maxMarks: 100 },
        { code: 'CS102', name: 'Computer Organization & Architecture', type: 'Theory', maxMarks: 100 },
        { code: 'CS103', name: 'Mathematical Foundations of Computer Science', type: 'Theory', maxMarks: 100 },
        { code: 'CS104', name: 'Descriptive Statistics', type: 'Theory', maxMarks: 100 },
        { code: 'CS105', name: 'Technical Communication & English', type: 'Theory', maxMarks: 100 },
        { code: 'CS106P', name: 'Practical: C Programming Lab', type: 'Practical', maxMarks: 100 },
        { code: 'CS107P', name: 'Practical: Linux & Open Source Tools', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 2': [
        { code: 'CS201', name: 'Object Oriented Programming using C++', type: 'Theory', maxMarks: 100 },
        { code: 'CS202', name: 'Digital Electronics & Logic Design', type: 'Theory', maxMarks: 100 },
        { code: 'CS203', name: 'Discrete Mathematics', type: 'Theory', maxMarks: 100 },
        { code: 'CS204', name: 'Probability Theory & Methods', type: 'Theory', maxMarks: 100 },
        { code: 'CS205', name: 'Environmental Studies', type: 'Theory', maxMarks: 100 },
        { code: 'CS206P', name: 'Practical: C++ Programming Lab', type: 'Practical', maxMarks: 100 },
        { code: 'CS207P', name: 'Practical: Digital Electronics Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 3': [
        { code: 'CS301', name: 'Data Structures using C/C++', type: 'Theory', maxMarks: 100 },
        { code: 'CS302', name: 'Relational Database Management Systems (RDBMS)', type: 'Theory', maxMarks: 100 },
        { code: 'CS303', name: 'Computer Networks', type: 'Theory', maxMarks: 100 },
        { code: 'CS304', name: 'Linear Algebra & Numerical Methods', type: 'Theory', maxMarks: 100 },
        { code: 'CS305', name: 'Software Engineering Principles', type: 'Theory', maxMarks: 100 },
        { code: 'CS306P', name: 'Practical: Data Structures Lab', type: 'Practical', maxMarks: 100 },
        { code: 'CS307P', name: 'Practical: SQL & Database Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 4': [
        { code: 'CS401', name: 'Advanced Data Structures & Algorithms', type: 'Theory', maxMarks: 100 },
        { code: 'CS402', name: 'Microprocessor Architecture & Assembly', type: 'Theory', maxMarks: 100 },
        { code: 'CS403', name: 'Statistical Computing with R', type: 'Theory', maxMarks: 100 },
        { code: 'CS404', name: 'System Programming & Operating Concepts', type: 'Theory', maxMarks: 100 },
        { code: 'CS405', name: 'Software Quality Assurance & Testing', type: 'Theory', maxMarks: 100 },
        { code: 'CS406P', name: 'Practical: Advanced Algorithms & R Lab', type: 'Practical', maxMarks: 100 },
        { code: 'CS407P', name: 'Practical: Microprocessor Programming Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 5': [
        { code: 'CS501', name: 'Core Java', type: 'Theory', maxMarks: 100 },
        { code: 'CS502', name: 'Operating Systems (OS)', type: 'Theory', maxMarks: 100 },
        { code: 'CS503', name: 'Database Technologies', type: 'Theory', maxMarks: 100 },
        { code: 'CS504', name: 'Web Technology', type: 'Theory', maxMarks: 100 },
        { code: 'CS505', name: 'Applied Mathematics', type: 'Theory', maxMarks: 100 },
        { code: 'CS506', name: 'Theory of Computer Science (TCS)', type: 'Theory', maxMarks: 100 },
        { code: 'CS507P', name: 'Practical: Core Java & Web Technology', type: 'Practical', maxMarks: 100 },
        { code: 'CS508P', name: 'Practical: Database Technologies & OS', type: 'Practical', maxMarks: 100 },
        { code: 'CS509P', name: 'Practical: Foundation of AI and ML', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 6': [
        { code: 'CS601', name: 'Advanced Java & Enterprise Frameworks', type: 'Theory', maxMarks: 100 },
        { code: 'CS602', name: 'Artificial Intelligence & Machine Learning', type: 'Theory', maxMarks: 100 },
        { code: 'CS603', name: 'Cloud Computing & Virtualization', type: 'Theory', maxMarks: 100 },
        { code: 'CS604', name: 'Cyber Security & Cryptography', type: 'Theory', maxMarks: 100 },
        { code: 'CS605', name: 'Software Project Management', type: 'Theory', maxMarks: 100 },
        { code: 'CS606P', name: 'Practical: AI & Machine Learning with Python', type: 'Practical', maxMarks: 100 },
        { code: 'CS607P', name: 'Practical: Enterprise Java & Cloud Deployment', type: 'Practical', maxMarks: 100 },
        { code: 'CS608P', name: 'Practical: Major Capstone Project & Viva', type: 'Practical', maxMarks: 100 }
      ]
    }
  },
  'BCA': {
    code: 'BCA',
    name: 'BCA (Bachelor of Computer Applications)',
    shortName: 'BCA',
    durationYears: 3,
    semesters: {
      'Semester 1': [
        { code: 'BCA101', name: 'Programming in C & Logic Development', type: 'Theory', maxMarks: 100 },
        { code: 'BCA102', name: 'Fundamentals of Computers & IT', type: 'Theory', maxMarks: 100 },
        { code: 'BCA103', name: 'Mathematical Foundations for Computing', type: 'Theory', maxMarks: 100 },
        { code: 'BCA104', name: 'Principles of Management', type: 'Theory', maxMarks: 100 },
        { code: 'BCA105P', name: 'Practical: C Programming Lab', type: 'Practical', maxMarks: 100 },
        { code: 'BCA106P', name: 'Practical: Office Tools & PC Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 2': [
        { code: 'BCA201', name: 'Object Oriented Programming with C++', type: 'Theory', maxMarks: 100 },
        { code: 'BCA202', name: 'Data Structures & File Organization', type: 'Theory', maxMarks: 100 },
        { code: 'BCA203', name: 'Financial Accounting & Costing', type: 'Theory', maxMarks: 100 },
        { code: 'BCA204', name: 'Numerical & Statistical Methods', type: 'Theory', maxMarks: 100 },
        { code: 'BCA205P', name: 'Practical: C++ Data Structures Lab', type: 'Practical', maxMarks: 100 },
        { code: 'BCA206P', name: 'Practical: Accounting Applications Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 3': [
        { code: 'BCA301', name: 'Relational Database Management Systems', type: 'Theory', maxMarks: 100 },
        { code: 'BCA302', name: 'Java Programming Concepts', type: 'Theory', maxMarks: 100 },
        { code: 'BCA303', name: 'Operating Systems & Shell Scripting', type: 'Theory', maxMarks: 100 },
        { code: 'BCA304', name: 'Computer Networks & Internet Technologies', type: 'Theory', maxMarks: 100 },
        { code: 'BCA305P', name: 'Practical: Oracle/SQL DBMS Lab', type: 'Practical', maxMarks: 100 },
        { code: 'BCA306P', name: 'Practical: Core Java Programming Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 4': [
        { code: 'BCA401', name: 'Full Stack Web Technologies', type: 'Theory', maxMarks: 100 },
        { code: 'BCA402', name: 'Python Programming & Data Handling', type: 'Theory', maxMarks: 100 },
        { code: 'BCA403', name: 'Software Engineering & Agile Methodologies', type: 'Theory', maxMarks: 100 },
        { code: 'BCA404', name: 'E-Commerce & Digital Marketing', type: 'Theory', maxMarks: 100 },
        { code: 'BCA405P', name: 'Practical: Web Development Lab', type: 'Practical', maxMarks: 100 },
        { code: 'BCA406P', name: 'Practical: Python Scripting Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 5': [
        { code: 'BCA501', name: 'Mobile Application Development (Android)', type: 'Theory', maxMarks: 100 },
        { code: 'BCA502', name: 'C# and .NET Framework Programming', type: 'Theory', maxMarks: 100 },
        { code: 'BCA503', name: 'Data Warehousing & Data Mining', type: 'Theory', maxMarks: 100 },
        { code: 'BCA504', name: 'Information Security & Cyber Laws', type: 'Theory', maxMarks: 100 },
        { code: 'BCA505P', name: 'Practical: Android Mobile Apps Lab', type: 'Practical', maxMarks: 100 },
        { code: 'BCA506P', name: 'Practical: .NET & C# Applications Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 6': [
        { code: 'BCA601', name: 'Cloud Computing Technologies', type: 'Theory', maxMarks: 100 },
        { code: 'BCA602', name: 'Artificial Intelligence Fundamentals', type: 'Theory', maxMarks: 100 },
        { code: 'BCA603', name: 'Internet of Things (IoT) Applications', type: 'Theory', maxMarks: 100 },
        { code: 'BCA604P', name: 'Practical: Major Application Project', type: 'Practical', maxMarks: 100 },
        { code: 'BCA605P', name: 'Practical: Comprehensive Project Viva', type: 'Practical', maxMarks: 100 }
      ]
    }
  },
  'B.Tech Computer Science': {
    code: 'BTECH_CSE',
    name: 'B.Tech Computer Science & Engineering',
    shortName: 'B.Tech CSE',
    durationYears: 4,
    semesters: {
      'Semester 1': [
        { code: 'CS101', name: 'Engineering Mathematics I', type: 'Theory', maxMarks: 100 },
        { code: 'CS102', name: 'Engineering Physics & Optics', type: 'Theory', maxMarks: 100 },
        { code: 'CS103', name: 'Problem Solving & Python Programming', type: 'Theory', maxMarks: 100 },
        { code: 'CS104', name: 'Basic Electrical & Electronics Engineering', type: 'Theory', maxMarks: 100 },
        { code: 'CS105P', name: 'Practical: Python Programming Lab', type: 'Practical', maxMarks: 100 },
        { code: 'CS106P', name: 'Practical: Engineering Physics & Hardware Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 2': [
        { code: 'CS201', name: 'Engineering Mathematics II', type: 'Theory', maxMarks: 100 },
        { code: 'CS202', name: 'Programming in C & Data Structures Basics', type: 'Theory', maxMarks: 100 },
        { code: 'CS203', name: 'Digital Logic & Microprocessor Fundamentals', type: 'Theory', maxMarks: 100 },
        { code: 'CS204', name: 'Environmental Science & Engineering', type: 'Theory', maxMarks: 100 },
        { code: 'CS205P', name: 'Practical: C Programming & Data Structures Lab', type: 'Practical', maxMarks: 100 },
        { code: 'CS206P', name: 'Practical: Digital Electronics Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 3': [
        { code: 'CS301', name: 'Discrete Mathematics & Graph Theory', type: 'Theory', maxMarks: 100 },
        { code: 'CS302', name: 'Data Structures & Algorithms in C++', type: 'Theory', maxMarks: 100 },
        { code: 'CS303', name: 'Computer Organization & Architecture', type: 'Theory', maxMarks: 100 },
        { code: 'CS304', name: 'Object Oriented Programming with Java', type: 'Theory', maxMarks: 100 },
        { code: 'CS305P', name: 'Practical: Data Structures Lab', type: 'Practical', maxMarks: 100 },
        { code: 'CS306P', name: 'Practical: Java Programming Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 4': [
        { code: 'CS401', name: 'Design & Analysis of Algorithms', type: 'Theory', maxMarks: 100 },
        { code: 'CS402', name: 'Database Management Systems (DBMS)', type: 'Theory', maxMarks: 100 },
        { code: 'CS403', name: 'Operating Systems Principles', type: 'Theory', maxMarks: 100 },
        { code: 'CS404', name: 'Formal Languages & Automata Theory', type: 'Theory', maxMarks: 100 },
        { code: 'CS405P', name: 'Practical: Algorithms & Benchmarking Lab', type: 'Practical', maxMarks: 100 },
        { code: 'CS406P', name: 'Practical: DBMS & OS Kernel Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 5': [
        { code: 'CS501', name: 'Computer Networks & Internet Protocols', type: 'Theory', maxMarks: 100 },
        { code: 'CS502', name: 'Theory of Computation & Automata', type: 'Theory', maxMarks: 100 },
        { code: 'CS503', name: 'Software Engineering & System Design', type: 'Theory', maxMarks: 100 },
        { code: 'CS504', name: 'Web Technology & Cloud Applications', type: 'Theory', maxMarks: 100 },
        { code: 'CS505', name: 'Microprocessors & Embedded Systems', type: 'Theory', maxMarks: 100 },
        { code: 'CS506P', name: 'Practical: Computer Networks Simulation Lab', type: 'Practical', maxMarks: 100 },
        { code: 'CS507P', name: 'Practical: Web Tech & Cloud Lab', type: 'Practical', maxMarks: 100 },
        { code: 'CS508P', name: 'Practical: Microprocessor Interfacing Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 6': [
        { code: 'CS601', name: 'Compiler Design & Construction', type: 'Theory', maxMarks: 100 },
        { code: 'CS602', name: 'Artificial Intelligence & Machine Learning', type: 'Theory', maxMarks: 100 },
        { code: 'CS603', name: 'Cryptography & Network Security', type: 'Theory', maxMarks: 100 },
        { code: 'CS604', name: 'Big Data Systems & Analytics', type: 'Theory', maxMarks: 100 },
        { code: 'CS605P', name: 'Practical: Compiler Design Lab', type: 'Practical', maxMarks: 100 },
        { code: 'CS606P', name: 'Practical: AI & Machine Learning Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 7': [
        { code: 'CS701', name: 'Deep Learning & Neural Networks', type: 'Theory', maxMarks: 100 },
        { code: 'CS702', name: 'Cloud Computing & Distributed Systems', type: 'Theory', maxMarks: 100 },
        { code: 'CS703', name: 'DevOps & Continuous Integration', type: 'Theory', maxMarks: 100 },
        { code: 'CS704P', name: 'Practical: Cloud & DevOps Lab', type: 'Practical', maxMarks: 100 },
        { code: 'CS705P', name: 'Practical: Capstone Major Project Phase I', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 8': [
        { code: 'CS801', name: 'Quantum Computing Fundamentals', type: 'Theory', maxMarks: 100 },
        { code: 'CS802', name: 'High Performance Parallel Computing', type: 'Theory', maxMarks: 100 },
        { code: 'CS803P', name: 'Practical: Industry Internship / Research Dissertation', type: 'Practical', maxMarks: 100 },
        { code: 'CS804P', name: 'Practical: Capstone Major Project Phase II & Defense', type: 'Practical', maxMarks: 100 }
      ]
    }
  },
  'M.Sc. Computer Science': {
    code: 'MSC_CS',
    name: 'M.Sc. Computer Science',
    shortName: 'M.Sc CS',
    durationYears: 2,
    semesters: {
      'Semester 1': [
        { code: 'MSC101', name: 'Advanced Data Structures & Algorithms', type: 'Theory', maxMarks: 100 },
        { code: 'MSC102', name: 'Advanced Operating Systems & Virtualization', type: 'Theory', maxMarks: 100 },
        { code: 'MSC103', name: 'Advanced Database Systems & NoSQL', type: 'Theory', maxMarks: 100 },
        { code: 'MSC104', name: 'Mathematical Foundations & Optimization', type: 'Theory', maxMarks: 100 },
        { code: 'MSC105P', name: 'Practical: Advanced Algorithms Lab', type: 'Practical', maxMarks: 100 },
        { code: 'MSC106P', name: 'Practical: Distributed Systems & DB Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 2': [
        { code: 'MSC201', name: 'Artificial Intelligence & Knowledge Systems', type: 'Theory', maxMarks: 100 },
        { code: 'MSC202', name: 'Machine Learning & Statistical Pattern Recognition', type: 'Theory', maxMarks: 100 },
        { code: 'MSC203', name: 'Advanced Computer Networks & Security', type: 'Theory', maxMarks: 100 },
        { code: 'MSC204', name: 'Cloud Computing Architecture', type: 'Theory', maxMarks: 100 },
        { code: 'MSC205P', name: 'Practical: Machine Learning Lab', type: 'Practical', maxMarks: 100 },
        { code: 'MSC206P', name: 'Practical: Cloud & Network Security Lab', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 3': [
        { code: 'MSC301', name: 'Deep Learning & Computer Vision', type: 'Theory', maxMarks: 100 },
        { code: 'MSC302', name: 'Natural Language Processing & LLMs', type: 'Theory', maxMarks: 100 },
        { code: 'MSC303', name: 'Big Data Analytics & Data Engineering', type: 'Theory', maxMarks: 100 },
        { code: 'MSC304P', name: 'Practical: Deep Learning & NLP Lab', type: 'Practical', maxMarks: 100 },
        { code: 'MSC305P', name: 'Practical: Research Seminar & Preliminary Project', type: 'Practical', maxMarks: 100 }
      ],
      'Semester 4': [
        { code: 'MSC401', name: 'Research Methodology & Technical Writing', type: 'Theory', maxMarks: 100 },
        { code: 'MSC402P', name: 'Practical: Master Dissertation & Viva Voce', type: 'Practical', maxMarks: 200 }
      ]
    }
  }
};

// Aliased backwards compatibility
const CURRICULUM_DATA = COURSE_CURRICULUM_DATA;

/**
 * Normalizes course name string to a canonical course key
 * @param {string} courseName
 * @returns {string}
 */
function normalizeCourseName(courseName) {
  if (!courseName) return 'B.Sc. Computer Science';
  const c = courseName.trim().toLowerCase();
  if (c.includes('bca')) return 'BCA';
  if (c.includes('b.tech') || c.includes('btech') || c.includes('engineering') || c.includes('cse')) return 'B.Tech Computer Science';
  if (c.includes('m.sc') || c.includes('msc') || c.includes('master')) return 'M.Sc. Computer Science';
  if (c.includes('bsc') || c.includes('b.sc') || c.includes('computer science')) return 'B.Sc. Computer Science';
  return 'B.Sc. Computer Science';
}

/**
 * Derives academic year from semester string
 * @param {string} semester
 * @returns {string} e.g. 'Year 1', 'Year 2', 'Year 3', 'Year 4'
 */
function getAcademicYearForSemester(semester) {
  if (!semester) return 'Year 2';
  const clean = semester.toString().toLowerCase();
  if (clean.includes('1') || clean.includes('sem 1') || clean.includes('sem 2') || clean.includes('first') || clean.includes('1st')) return 'Year 1';
  if (clean.includes('3') || clean.includes('4') || clean.includes('sem 3') || clean.includes('sem 4') || clean.includes('second') || clean.includes('2nd')) return 'Year 2';
  if (clean.includes('5') || clean.includes('6') || clean.includes('sem 5') || clean.includes('sem 6') || clean.includes('third') || clean.includes('3rd')) return 'Year 3';
  if (clean.includes('7') || clean.includes('8') || clean.includes('sem 7') || clean.includes('sem 8') || clean.includes('fourth') || clean.includes('4th')) return 'Year 4';
  return 'Year 2';
}

/**
 * Retrieves valid semesters for a specific course
 * @param {string} courseName 
 * @returns {Array<string>}
 */
function getCourseSemesters(courseName) {
  const normCourse = normalizeCourseName(courseName);
  const course = COURSE_CURRICULUM_DATA[normCourse] || COURSE_CURRICULUM_DATA['B.Sc. Computer Science'];
  return Object.keys(course.semesters);
}

/**
 * Retrieves subjects array for a given course and semester
 * @param {string} [courseName]
 * @param {string} semester
 * @param {string} [academicYear]
 * @returns {Array<{code: string, name: string, type: string, maxMarks: number}>}
 */
function getSubjectsForCourseAndSemester(courseName, semester, academicYear) {
  const normCourse = normalizeCourseName(courseName);
  const courseData = COURSE_CURRICULUM_DATA[normCourse] || COURSE_CURRICULUM_DATA['B.Sc. Computer Science'];
  
  if (courseData.semesters[semester]) {
    return courseData.semesters[semester];
  }
  
  const cleanSem = (semester || '').toString().toLowerCase();
  for (const sKey in courseData.semesters) {
    if (sKey.toLowerCase() === cleanSem || sKey.toLowerCase().replace(/\s+/g, '') === cleanSem.replace(/\s+/g, '')) {
      return courseData.semesters[sKey];
    }
  }

  const numMatch = cleanSem.match(/\d+/);
  if (numMatch) {
    const semName = `Semester ${numMatch[0]}`;
    if (courseData.semesters[semName]) {
      return courseData.semesters[semName];
    }
  }

  if (cleanSem.includes('5') && courseData.semesters['Semester 5']) {
    return courseData.semesters['Semester 5'];
  }

  // Fallback to Semester 5 of B.Sc. Computer Science if specified or Semester 1
  return courseData.semesters['Semester 5'] || courseData.semesters['Semester 1'];
}

/**
 * Backward compatible subject resolver
 * @param {string} semester
 * @param {string} [academicYear]
 * @returns {Array<{code: string, name: string, type: string, maxMarks: number}>}
 */
function getSubjectsForSemester(semester, academicYear) {
  return getSubjectsForCourseAndSemester('B.Sc. Computer Science', semester, academicYear);
}

/**
 * Register a new user (Teacher or Student)
 * @param {Object} userData 
 * @returns {Object|boolean} Created user or false
 */
function registerUser({ role, name, username, rollNo, password, department, className, semester }) {
  const users = getRegisteredUsers();
  const trimmedName = (name || '').trim();
  const trimmedRole = role === 'student' ? 'student' : 'teacher';

  if (!trimmedName) {
    displayAlert('Please provide a full name.', 'warning');
    return false;
  }

  if (trimmedRole === 'teacher') {
    const cleanUsername = (username || '').trim().toLowerCase();
    if (!cleanUsername) {
      displayAlert('Please provide a teacher username or email.', 'warning');
      return false;
    }
    if (!password || password.length < 3) {
      displayAlert('Password must be at least 3 characters.', 'warning');
      return false;
    }

    const existing = users.find(u => u.role === 'teacher' && (u.username || '').toLowerCase() === cleanUsername);
    if (existing || cleanUsername === 'admin' || cleanUsername === 'teacher') {
      displayAlert(`Username "${cleanUsername}" is already taken. Please choose another username.`, 'warning');
      return false;
    }

    const newUser = {
      id: 'teacher_' + Date.now(),
      role: 'teacher',
      name: trimmedName,
      username: cleanUsername,
      password: password,
      department: (department || 'Computer Science & Engineering').trim(),
      dateRegistered: new Date().toISOString()
    };

    users.push(newUser);
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
    displayAlert(`Account created successfully for ${trimmedName}! You can now sign in.`, 'success');
    return newUser;

  } else {
    // Student Registration
    const cleanRoll = (rollNo || '').trim().toUpperCase();
    if (!cleanRoll) {
      displayAlert('Please enter a valid Roll Number.', 'warning');
      return false;
    }

    const existingUser = users.find(u => u.role === 'student' && (u.rollNo || '').toUpperCase() === cleanRoll);
    if (existingUser) {
      displayAlert(`Student with Roll Number "${cleanRoll}" is already registered. Please log in.`, 'warning');
      return false;
    }

    const newUser = {
      id: 'student_' + Date.now(),
      role: 'student',
      name: trimmedName,
      rollNo: cleanRoll,
      password: password || '',
      className: (className || 'B.Sc. Computer Science').trim(),
      semester: (semester || 'Semester 4').trim(),
      dateRegistered: new Date().toISOString()
    };

    users.push(newUser);
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));

    // Also register this student into the active students dataset if not already present!
    const students = getStudents();
    const studentInDb = students.find(s => (s.rollNo || '').toUpperCase() === cleanRoll);
    if (!studentInDb) {
      const semSubjects = getSubjectsForSemester(newUser.semester);
      const studentSubjects = semSubjects.map(sub => ({ name: sub.name, marks: 0, code: sub.code }));
      const newStudentEntry = {
        id: 'std_' + Date.now(),
        rollNo: cleanRoll,
        name: trimmedName,
        className: newUser.className,
        academicYear: getAcademicYearForSemester(newUser.semester),
        semester: newUser.semester,
        subjects: studentSubjects,
        totalMarks: 0,
        maxMarks: 500,
        percentage: 0,
        grade: 'F',
        result: 'Fail',
        dateAdded: new Date().toISOString().slice(0, 10)
      };
      students.push(newStudentEntry);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
    }

    displayAlert(`Student account created successfully for ${trimmedName} (${cleanRoll})! You can now sign in.`, 'success');
    return newUser;
  }
}

/**
 * Get active user's display name from Firebase Auth session
 * @returns {string}
 */
function getCurrentUserName() {
  const session = window.firebaseBridge ? window.firebaseBridge.getAuthSession() : null;
  if (session && session.authenticated && session.user) {
    return (session.profile && session.profile.name) || session.user.displayName || session.user.email || 'User';
  }
  return '';
}

/**
 * Get active user's email from Firebase Auth session
 * @returns {string}
 */
function getCurrentUserEmail() {
  const session = window.firebaseBridge ? window.firebaseBridge.getAuthSession() : null;
  if (session && session.authenticated && session.user && session.user.email) {
    return session.user.email.toLowerCase();
  }
  return '';
}

/**
 * Check if the user is currently authenticated and email verified
 * @returns {boolean}
 */
function isLoggedIn() {
  const session = window.firebaseBridge ? window.firebaseBridge.getAuthSession() : null;
  return Boolean(session && session.authenticated && session.emailVerified);
}

/**
 * Route protection:
 * - index.html is the public landing page (never forced to login)
 * - login.html is the auth portal
 * - Protected pages (add-result.html, students.html, analysis.html, result.html) require verified login
 */
async function checkAuthGuard() {
  const currentPath = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const publicPages = ['', 'index.html', 'login.html'];

  if (!window.firebaseBridge) return;
  const session = await window.firebaseBridge.waitForAuthInit();

  if (!session.authenticated || !session.emailVerified) {
    if (!publicPages.includes(currentPath)) {
      const targetRole = currentPath === 'add-result.html' ? '?role=teacher' : '';
      window.location.replace(`login.html${targetRole}`);
    }
    return;
  }

  // Enforce Student cannot use add-result.html
  if (currentPath === 'add-result.html' && session.activeRole !== 'teacher') {
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.innerHTML = `
        <div class="container my-5">
          <div class="project-card p-5 text-center mx-auto" style="max-width: 600px;">
            <div class="stat-icon-wrapper bg-warning-subtle text-warning mx-auto mb-3" style="width: 64px; height: 64px; font-size: 1.8rem;">
              <i class="bi bi-shield-lock-fill"></i>
            </div>
            <h3 class="fw-bold text-dark mb-2">Teacher Access Required</h3>
            <p class="text-muted mb-4">
              You are currently signed in to the <strong>Student Portal</strong>. Only Teachers can add, edit, or delete student results. Students can view their own marksheet.
            </p>
            <div class="d-flex flex-wrap justify-content-center gap-2">
              <button type="button" class="btn btn-primary fw-semibold px-4" onclick="window.redirectToOppositePortal('teacher')">
                <i class="bi bi-arrow-left-right me-1"></i> Redirect to Teacher Login
              </button>
              <a href="result.html" class="btn btn-outline-secondary px-4">
                <i class="bi bi-file-earmark-text me-1"></i> View My Marksheet
              </a>
            </div>
          </div>
        </div>
      `;
    }
  }

  setupAuthUI();
  window.dispatchEvent(new CustomEvent('appReady', { detail: session }));
}

// Run auth guard on load
document.addEventListener('DOMContentLoaded', () => {
  checkAuthGuard();
});

// Standard 5 default subjects fallback
const DEFAULT_SUBJECTS = getSubjectsForSemester('Semester 4').map(s => s.name);

// Initial realistic sample data representing diverse Courses, Academic Years and Semesters
const SAMPLE_STUDENTS = [
  {
    id: 'std_101',
    rollNo: 'CS-2024-001',
    name: 'Aarav Sharma',
    studentEmail: 'aarav.sharma@student.edu',
    className: 'B.Sc. Computer Science',
    academicYear: 'Year 3',
    semester: 'Semester 5',
    subjects: [
      { name: 'Core Java', marks: 92, code: 'CS501', type: 'Theory', maxMarks: 100 },
      { name: 'Operating Systems (OS)', marks: 88, code: 'CS502', type: 'Theory', maxMarks: 100 },
      { name: 'Database Technologies', marks: 95, code: 'CS503', type: 'Theory', maxMarks: 100 },
      { name: 'Web Technology', marks: 90, code: 'CS504', type: 'Theory', maxMarks: 100 },
      { name: 'Applied Mathematics', marks: 86, code: 'CS505', type: 'Theory', maxMarks: 100 },
      { name: 'Theory of Computer Science (TCS)', marks: 84, code: 'CS506', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: Core Java & Web Technology', marks: 94, code: 'CS507P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Database Technologies & OS', marks: 92, code: 'CS508P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Foundation of AI and ML', marks: 96, code: 'CS509P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 817,
    maxMarks: 900,
    percentage: 90.78,
    grade: 'A+',
    result: 'Pass',
    dateAdded: '2025-01-15'
  },
  {
    id: 'std_102',
    rollNo: 'CS-2024-002',
    name: 'Priya Patel',
    studentEmail: 'priya.patel@student.edu',
    className: 'B.Sc. Computer Science',
    academicYear: 'Year 3',
    semester: 'Semester 5',
    subjects: [
      { name: 'Core Java', marks: 85, code: 'CS501', type: 'Theory', maxMarks: 100 },
      { name: 'Operating Systems (OS)', marks: 82, code: 'CS502', type: 'Theory', maxMarks: 100 },
      { name: 'Database Technologies', marks: 84, code: 'CS503', type: 'Theory', maxMarks: 100 },
      { name: 'Web Technology', marks: 88, code: 'CS504', type: 'Theory', maxMarks: 100 },
      { name: 'Applied Mathematics', marks: 78, code: 'CS505', type: 'Theory', maxMarks: 100 },
      { name: 'Theory of Computer Science (TCS)', marks: 80, code: 'CS506', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: Core Java & Web Technology', marks: 90, code: 'CS507P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Database Technologies & OS', marks: 88, code: 'CS508P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Foundation of AI and ML', marks: 92, code: 'CS509P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 767,
    maxMarks: 900,
    percentage: 85.22,
    grade: 'A',
    result: 'Pass',
    dateAdded: '2025-01-16'
  },
  {
    id: 'std_103',
    rollNo: 'CS-2024-003',
    name: 'Kunal Deshmukh',
    studentEmail: 'kunal.deshmukh@student.edu',
    className: 'B.Sc. Computer Science',
    academicYear: 'Year 3',
    semester: 'Semester 5',
    subjects: [
      { name: 'Core Java', marks: 62, code: 'CS501', type: 'Theory', maxMarks: 100 },
      { name: 'Operating Systems (OS)', marks: 58, code: 'CS502', type: 'Theory', maxMarks: 100 },
      { name: 'Database Technologies', marks: 60, code: 'CS503', type: 'Theory', maxMarks: 100 },
      { name: 'Web Technology', marks: 64, code: 'CS504', type: 'Theory', maxMarks: 100 },
      { name: 'Applied Mathematics', marks: 55, code: 'CS505', type: 'Theory', maxMarks: 100 },
      { name: 'Theory of Computer Science (TCS)', marks: 30, code: 'CS506', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: Core Java & Web Technology', marks: 70, code: 'CS507P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Database Technologies & OS', marks: 68, code: 'CS508P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Foundation of AI and ML', marks: 72, code: 'CS509P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 539,
    maxMarks: 900,
    percentage: 59.89,
    grade: 'Fail',
    result: 'Fail',
    dateAdded: '2025-01-17'
  },
  {
    id: 'std_104',
    rollNo: 'BCA-2024-004',
    name: 'Rohan Verma',
    studentEmail: 'rohan.verma@student.edu',
    className: 'BCA',
    academicYear: 'Year 1',
    semester: 'Semester 1',
    subjects: [
      { name: 'Programming in C & Logic Development', marks: 82, code: 'BCA101', type: 'Theory', maxMarks: 100 },
      { name: 'Fundamentals of Computers & IT', marks: 80, code: 'BCA102', type: 'Theory', maxMarks: 100 },
      { name: 'Mathematical Foundations for Computing', marks: 85, code: 'BCA103', type: 'Theory', maxMarks: 100 },
      { name: 'Principles of Management', marks: 76, code: 'BCA104', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: C Programming Lab', marks: 88, code: 'BCA105P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Office Tools & PC Lab', marks: 84, code: 'BCA106P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 495,
    maxMarks: 600,
    percentage: 82.5,
    grade: 'A',
    result: 'Pass',
    dateAdded: '2025-01-18'
  },
  {
    id: 'std_105',
    rollNo: 'BCA-2024-005',
    name: 'Sneha Kulkarni',
    studentEmail: 'sneha.kulkarni@student.edu',
    className: 'BCA',
    academicYear: 'Year 3',
    semester: 'Semester 5',
    subjects: [
      { name: 'Mobile Application Development (Android)', marks: 84, code: 'BCA501', type: 'Theory', maxMarks: 100 },
      { name: 'C# and .NET Framework Programming', marks: 82, code: 'BCA502', type: 'Theory', maxMarks: 100 },
      { name: 'Data Warehousing & Data Mining', marks: 85, code: 'BCA503', type: 'Theory', maxMarks: 100 },
      { name: 'Information Security & Cyber Laws', marks: 80, code: 'BCA504', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: Android Mobile Apps Lab', marks: 89, code: 'BCA505P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: .NET & C# Applications Lab', marks: 88, code: 'BCA506P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 508,
    maxMarks: 600,
    percentage: 84.67,
    grade: 'A',
    result: 'Pass',
    dateAdded: '2025-01-19'
  },
  {
    id: 'std_106',
    rollNo: 'BTECH-2024-006',
    name: 'Ananya Gupta',
    studentEmail: 'ananya.gupta@student.edu',
    className: 'B.Tech Computer Science',
    academicYear: 'Year 2',
    semester: 'Semester 4',
    subjects: [
      { name: 'Design & Analysis of Algorithms', marks: 88, code: 'CS401', type: 'Theory', maxMarks: 100 },
      { name: 'Database Management Systems (DBMS)', marks: 85, code: 'CS402', type: 'Theory', maxMarks: 100 },
      { name: 'Operating Systems Principles', marks: 82, code: 'CS403', type: 'Theory', maxMarks: 100 },
      { name: 'Formal Languages & Automata Theory', marks: 80, code: 'CS404', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: Algorithms & Benchmarking Lab', marks: 90, code: 'CS405P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: DBMS & OS Kernel Lab', marks: 87, code: 'CS406P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 512,
    maxMarks: 600,
    percentage: 85.33,
    grade: 'A',
    result: 'Pass',
    dateAdded: '2025-01-20'
  },
  {
    id: 'std_107',
    rollNo: 'BTECH-2024-007',
    name: 'Tanvi Joshi',
    studentEmail: 'tanvi.joshi@student.edu',
    className: 'B.Tech Computer Science',
    academicYear: 'Year 4',
    semester: 'Semester 7',
    subjects: [
      { name: 'Deep Learning & Neural Networks', marks: 96, code: 'CS701', type: 'Theory', maxMarks: 100 },
      { name: 'Cloud Computing & Distributed Systems', marks: 94, code: 'CS702', type: 'Theory', maxMarks: 100 },
      { name: 'DevOps & Continuous Integration', marks: 95, code: 'CS703', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: Cloud & DevOps Lab', marks: 98, code: 'CS704P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Capstone Major Project Phase I', marks: 92, code: 'CS705P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 475,
    maxMarks: 500,
    percentage: 95.0,
    grade: 'A+',
    result: 'Pass',
    dateAdded: '2025-01-21'
  },
  {
    id: 'std_108',
    rollNo: 'MSC-2024-008',
    name: 'Vikram Singh',
    studentEmail: 'vikram.singh@student.edu',
    className: 'M.Sc. Computer Science',
    academicYear: 'Year 1',
    semester: 'Semester 2',
    subjects: [
      { name: 'Artificial Intelligence & Knowledge Systems', marks: 88, code: 'MSC201', type: 'Theory', maxMarks: 100 },
      { name: 'Machine Learning & Statistical Pattern Recognition', marks: 85, code: 'MSC202', type: 'Theory', maxMarks: 100 },
      { name: 'Advanced Computer Networks & Security', marks: 82, code: 'MSC203', type: 'Theory', maxMarks: 100 },
      { name: 'Cloud Computing Architecture', marks: 86, code: 'MSC204', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: Machine Learning Lab', marks: 90, code: 'MSC205P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Cloud & Network Security Lab', marks: 89, code: 'MSC206P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 520,
    maxMarks: 600,
    percentage: 86.67,
    grade: 'A',
    result: 'Pass',
    dateAdded: '2025-01-22'
  },
  {
    id: 'std_109',
    rollNo: 'CS-2024-009',
    name: 'Meera Nair',
    studentEmail: 'meera.nair@student.edu',
    className: 'B.Sc. Computer Science',
    academicYear: 'Year 2',
    semester: 'Semester 3',
    subjects: [
      { name: 'Data Structures using C/C++', marks: 88, code: 'CS301', type: 'Theory', maxMarks: 100 },
      { name: 'Relational Database Management Systems (RDBMS)', marks: 91, code: 'CS302', type: 'Theory', maxMarks: 100 },
      { name: 'Computer Networks', marks: 84, code: 'CS303', type: 'Theory', maxMarks: 100 },
      { name: 'Linear Algebra & Numerical Methods', marks: 79, code: 'CS304', type: 'Theory', maxMarks: 100 },
      { name: 'Software Engineering Principles', marks: 86, code: 'CS305', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: Data Structures Lab', marks: 92, code: 'CS306P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: SQL & Database Lab', marks: 90, code: 'CS307P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 610,
    maxMarks: 700,
    percentage: 87.14,
    grade: 'A',
    result: 'Pass',
    dateAdded: '2025-01-23'
  },
  {
    id: 'std_110',
    rollNo: 'CS-2024-010',
    name: 'Aditya Kulkarni',
    studentEmail: 'aditya.kulkarni@student.edu',
    className: 'B.Sc. Computer Science',
    academicYear: 'Year 1',
    semester: 'Semester 1',
    subjects: [
      { name: 'Problem Solving & C Programming', marks: 76, code: 'CS101', type: 'Theory', maxMarks: 100 },
      { name: 'Computer Organization & Architecture', marks: 72, code: 'CS102', type: 'Theory', maxMarks: 100 },
      { name: 'Mathematical Foundations of Computer Science', marks: 68, code: 'CS103', type: 'Theory', maxMarks: 100 },
      { name: 'Descriptive Statistics', marks: 74, code: 'CS104', type: 'Theory', maxMarks: 100 },
      { name: 'Technical Communication & English', marks: 80, code: 'CS105', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: C Programming Lab', marks: 85, code: 'CS106P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Linux & Open Source Tools', marks: 82, code: 'CS107P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 537,
    maxMarks: 700,
    percentage: 76.71,
    grade: 'B+',
    result: 'Pass',
    dateAdded: '2025-01-24'
  },
  {
    id: 'std_111',
    rollNo: 'CS-2024-011',
    name: 'Ishaan Sengupta',
    studentEmail: 'ishaan.sengupta@student.edu',
    className: 'B.Sc. Computer Science',
    academicYear: 'Year 3',
    semester: 'Semester 6',
    subjects: [
      { name: 'Advanced Java & Enterprise Frameworks', marks: 90, code: 'CS601', type: 'Theory', maxMarks: 100 },
      { name: 'Artificial Intelligence & Machine Learning', marks: 94, code: 'CS602', type: 'Theory', maxMarks: 100 },
      { name: 'Cloud Computing & Virtualization', marks: 89, code: 'CS603', type: 'Theory', maxMarks: 100 },
      { name: 'Cyber Security & Cryptography', marks: 87, code: 'CS604', type: 'Theory', maxMarks: 100 },
      { name: 'Software Project Management', marks: 85, code: 'CS605', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: AI & Machine Learning with Python', marks: 95, code: 'CS606P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Enterprise Java & Cloud Deployment', marks: 92, code: 'CS607P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Major Capstone Project & Viva', marks: 96, code: 'CS608P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 728,
    maxMarks: 800,
    percentage: 91.0,
    grade: 'A+',
    result: 'Pass',
    dateAdded: '2025-01-25'
  },
  {
    id: 'std_112',
    rollNo: 'BCA-2024-012',
    name: 'Diya Menon',
    studentEmail: 'diya.menon@student.edu',
    className: 'BCA',
    academicYear: 'Year 2',
    semester: 'Semester 3',
    subjects: [
      { name: 'Relational Database Management Systems', marks: 64, code: 'BCA301', type: 'Theory', maxMarks: 100 },
      { name: 'Java Programming Concepts', marks: 58, code: 'BCA302', type: 'Theory', maxMarks: 100 },
      { name: 'Operating Systems & Shell Scripting', marks: 61, code: 'BCA303', type: 'Theory', maxMarks: 100 },
      { name: 'Computer Networks & Internet Technologies', marks: 55, code: 'BCA304', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: Oracle/SQL DBMS Lab', marks: 72, code: 'BCA305P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Core Java Programming Lab', marks: 70, code: 'BCA306P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 380,
    maxMarks: 600,
    percentage: 63.33,
    grade: 'B',
    result: 'Pass',
    dateAdded: '2025-01-26'
  },
  {
    id: 'std_113',
    rollNo: 'BCA-2024-013',
    name: 'Siddharth Roy',
    studentEmail: 'siddharth.roy@student.edu',
    className: 'BCA',
    academicYear: 'Year 2',
    semester: 'Semester 4',
    subjects: [
      { name: 'Full Stack Web Technologies', marks: 48, code: 'BCA401', type: 'Theory', maxMarks: 100 },
      { name: 'Python Programming & Data Handling', marks: 28, code: 'BCA402', type: 'Theory', maxMarks: 100 },
      { name: 'Software Engineering & Agile Methodologies', marks: 52, code: 'BCA403', type: 'Theory', maxMarks: 100 },
      { name: 'E-Commerce & Digital Marketing', marks: 60, code: 'BCA404', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: Web Development Lab', marks: 66, code: 'BCA405P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Python Scripting Lab', marks: 54, code: 'BCA406P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 308,
    maxMarks: 600,
    percentage: 51.33,
    grade: 'Fail',
    result: 'Fail',
    dateAdded: '2025-01-27'
  },
  {
    id: 'std_114',
    rollNo: 'BTECH-2024-014',
    name: 'Neha Choudhary',
    studentEmail: 'neha.choudhary@student.edu',
    className: 'B.Tech Computer Science',
    academicYear: 'Year 3',
    semester: 'Semester 5',
    subjects: [
      { name: 'Computer Networks & Internet Protocols', marks: 78, code: 'CS501', type: 'Theory', maxMarks: 100 },
      { name: 'Theory of Computation & Automata', marks: 74, code: 'CS502', type: 'Theory', maxMarks: 100 },
      { name: 'Software Engineering & System Design', marks: 82, code: 'CS503', type: 'Theory', maxMarks: 100 },
      { name: 'Web Technology & Cloud Applications', marks: 86, code: 'CS504', type: 'Theory', maxMarks: 100 },
      { name: 'Microprocessors & Embedded Systems', marks: 71, code: 'CS505', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: Computer Networks Simulation Lab', marks: 88, code: 'CS506P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Web Tech & Cloud Lab', marks: 90, code: 'CS507P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Microprocessor Interfacing Lab', marks: 84, code: 'CS508P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 653,
    maxMarks: 800,
    percentage: 81.63,
    grade: 'A',
    result: 'Pass',
    dateAdded: '2025-01-28'
  },
  {
    id: 'std_115',
    rollNo: 'MSC-2024-015',
    name: 'Kabir Malhotra',
    studentEmail: 'kabir.malhotra@student.edu',
    className: 'M.Sc. Computer Science',
    academicYear: 'Year 2',
    semester: 'Semester 3',
    subjects: [
      { name: 'Deep Learning & Computer Vision', marks: 91, code: 'MSC301', type: 'Theory', maxMarks: 100 },
      { name: 'Natural Language Processing & LLMs', marks: 89, code: 'MSC302', type: 'Theory', maxMarks: 100 },
      { name: 'Big Data Analytics & Data Engineering', marks: 86, code: 'MSC303', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: Deep Learning & NLP Lab', marks: 94, code: 'MSC304P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Research Seminar & Preliminary Project', marks: 92, code: 'MSC305P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 452,
    maxMarks: 500,
    percentage: 90.4,
    grade: 'A+',
    result: 'Pass',
    dateAdded: '2025-01-29'
  },
  {
    id: 'std_116',
    rollNo: 'CS-2024-016',
    name: 'Samiksha Yadav',
    studentEmail: 'ysamiksha2007@gmail.com',
    className: 'B.Sc. Computer Science',
    academicYear: 'Year 3',
    semester: 'Semester 5',
    subjects: [
      { name: 'Core Java', marks: 93, code: 'CS501', type: 'Theory', maxMarks: 100 },
      { name: 'Operating Systems (OS)', marks: 89, code: 'CS502', type: 'Theory', maxMarks: 100 },
      { name: 'Database Technologies', marks: 92, code: 'CS503', type: 'Theory', maxMarks: 100 },
      { name: 'Web Technology', marks: 94, code: 'CS504', type: 'Theory', maxMarks: 100 },
      { name: 'Applied Mathematics', marks: 87, code: 'CS505', type: 'Theory', maxMarks: 100 },
      { name: 'Theory of Computer Science (TCS)', marks: 88, code: 'CS506', type: 'Theory', maxMarks: 100 },
      { name: 'Practical: Core Java & Web Technology', marks: 96, code: 'CS507P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Database Technologies & OS', marks: 94, code: 'CS508P', type: 'Practical', maxMarks: 100 },
      { name: 'Practical: Foundation of AI and ML', marks: 95, code: 'CS509P', type: 'Practical', maxMarks: 100 }
    ],
    totalMarks: 828,
    maxMarks: 900,
    percentage: 92.0,
    grade: 'A+',
    result: 'Pass',
    dateAdded: '2025-01-30'
  }
];

/**
 * ==========================================
 * ROLE MANAGEMENT & AUTHENTICATION
 * ==========================================
 */

/**
 * Get the current active user role ('teacher' or 'student' or null if unauthenticated)
 */
function getCurrentRole() {
  const session = window.firebaseBridge ? window.firebaseBridge.getAuthSession() : null;
  if (!session || !session.authenticated || !session.emailVerified) return null;
  return session.activeRole || 'student';
}

/**
 * Check if current user has active teacher CRUD privileges
 */
function isTeacher() {
  const session = window.firebaseBridge ? window.firebaseBridge.getAuthSession() : null;
  return Boolean(
    session &&
    session.authenticated &&
    session.emailVerified &&
    session.firestoreRole === 'teacher' &&
    session.activeRole === 'teacher'
  );
}

/**
 * Check if current user is in student view (only sees own record)
 */
function isStudent() {
  const session = window.firebaseBridge ? window.firebaseBridge.getAuthSession() : null;
  return Boolean(session && session.authenticated && session.emailVerified && session.activeRole === 'student');
}

/**
 * Get active student roll number (if set on user profile)
 */
function getCurrentStudentRoll() {
  const session = window.firebaseBridge ? window.firebaseBridge.getAuthSession() : null;
  return (session && session.profile && session.profile.rollNo) ? session.profile.rollNo : '';
}

/**
 * Redirect between Student and Teacher portals/logins
 * @param {'teacher'|'student'} targetRole
 */
async function redirectToOppositePortal(targetRole) {
  const session = window.firebaseBridge ? window.firebaseBridge.getAuthSession() : null;
  if (session && session.authenticated) {
    if (targetRole === 'student' && session.firestoreRole === 'teacher') {
      window.firebaseBridge.switchPortalView('student');
      return;
    }
    if (targetRole === 'teacher' && session.firestoreRole === 'teacher') {
      window.firebaseBridge.switchPortalView('teacher');
      return;
    }
    await window.firebaseBridge.signOutFirebase();
  }
  window.location.href = `login.html?role=${targetRole}`;
}

/**
 * Logout active user and redirect to login or landing page
 */
async function logoutUser() {
  if (window.firebaseBridge) {
    await window.firebaseBridge.signOutFirebase();
  }
  window.location.replace('login.html');
}

/**
 * Load student records from Firestore cache (Teacher: all students; Student: own records only).
 * @returns {Array} Array of student objects
 */
function getStudents() {
  if (!window.firebaseBridge || !isLoggedIn()) {
    return [];
  }
  const list = window.firebaseBridge.getCachedStudents() || [];
  return list.map(s => ({
    ...s,
    academicYear: s.academicYear || getAcademicYearForSemester(s.semester)
  }));
}

/**
 * Save or update a single student record in Firestore (Teacher only).
 */
async function saveStudentRecordToDb(record, isEdit = false) {
  if (!isTeacher()) {
    displayAlert('Access Denied: Only Teachers can create or modify student records.', 'danger');
    return null;
  }
  return await window.firebaseBridge.saveStudentToFirestore(record, isEdit);
}

/**
 * Delete a student record in Firestore (Teacher only).
 */
async function deleteStudentFromDb(studentId) {
  if (!isTeacher()) {
    displayAlert('Access Denied: Only Teachers can delete student records.', 'danger');
    return false;
  }
  await window.firebaseBridge.deleteStudentFromFirestore(studentId);
  return true;
}

/**
 * Legacy helper wrapper kept for compatibility; prefers saveStudentRecordToDb
 */
function saveStudents() {
  return true;
}

/**
 * Load default 15 sample student records into Firestore (Teacher only).
 */
async function resetToSampleData() {
  if (!isTeacher()) {
    displayAlert('Access Denied: Only Teachers can seed sample records.', 'danger');
    return;
  }
  const confirmed = await showConfirmDialog({
    title: 'Load Sample Student Records',
    message: `Load the ${SAMPLE_STUDENTS.length} sample student records into your Firestore database? Existing records with matching IDs will be refreshed.`,
    confirmText: `Load ${SAMPLE_STUDENTS.length} Records`,
    confirmVariant: 'primary'
  });
  if (confirmed) {
    try {
      displayAlert(`Seeding ${SAMPLE_STUDENTS.length} sample records to Firestore...`, 'info');
      await window.firebaseBridge.seedSampleStudentsToFirestore(SAMPLE_STUDENTS);
      displayAlert(`${SAMPLE_STUDENTS.length} sample student records loaded into Firestore successfully!`, 'success');
      if (typeof window.renderStudentTable === 'function') window.renderStudentTable();
      window.dispatchEvent(new CustomEvent('studentsUpdated'));
    } catch (err) {
      displayAlert(`Failed to load sample records: ${err.message}`, 'danger');
    }
  }
}

// Auto-seed sample students once if empty, and ensure Samiksha Yadav (B.Sc. CS TY) is present
const AUTO_SEEDED_KEY = 'sras_auto_seeded_15_v1';
const SAMIKSHA_SEEDED_KEY = 'sras_seeded_samiksha_v1';
window.addEventListener('appReady', async (ev) => {
  const session = ev.detail;
  if (
    !session ||
    !session.authenticated ||
    !session.emailVerified ||
    session.firestoreRole !== 'teacher' ||
    !window.firebaseBridge ||
    !window.firebaseBridge.areStudentsLoaded()
  ) {
    return;
  }

  const cached = window.firebaseBridge.getCachedStudents() || [];
  if (cached.length === 0 && !localStorage.getItem(AUTO_SEEDED_KEY)) {
    localStorage.setItem(AUTO_SEEDED_KEY, '1');
    localStorage.setItem(SAMIKSHA_SEEDED_KEY, '1');
    try {
      await window.firebaseBridge.seedSampleStudentsToFirestore(SAMPLE_STUDENTS);
      if (typeof window.renderStudentTable === 'function') window.renderStudentTable();
      window.dispatchEvent(new CustomEvent('studentsUpdated'));
    } catch (err) {
      console.warn('Initial sample student auto-seed skipped:', err);
    }
    return;
  }

  const samikshaRecord = SAMPLE_STUDENTS.find(s => s.id === 'std_116');
  const alreadyExists = cached.some(
    s => s.id === 'std_116' || (s.name || '').trim().toLowerCase() === 'samiksha yadav'
  );
  if (samikshaRecord && !alreadyExists && !localStorage.getItem(SAMIKSHA_SEEDED_KEY)) {
    localStorage.setItem(SAMIKSHA_SEEDED_KEY, '1');
    try {
      await window.firebaseBridge.saveStudentToFirestore(samikshaRecord, false);
      if (typeof window.renderStudentTable === 'function') window.renderStudentTable();
      window.dispatchEvent(new CustomEvent('studentsUpdated'));
    } catch (err) {
      console.warn('Samiksha Yadav seed skipped:', err);
    }
  }
});

/**
 * Placeholder disabled for safety
 */
function clearAllRecords() {
  displayAlert('Bulk clear is disabled for database safety.', 'warning');
}

/**
 * Core Grading Engine
 * Computes Total Marks, Percentage, Grade, and Pass/Fail/Backlog status.
 * Supports both arrays of numerical marks and arrays of subject objects ({ marks, maxMarks }).
 * 
 * Rules:
 * - Minimum 35% in EACH subject is required to pass.
 * - If marks in ANY subject < (0.35 * maxMarks), Result = "Fail" and student has a Backlog in that subject.
 * - Percentage = (Total Marks / Total Max Marks) * 100
 * - 90-100: A+ (Outstanding)
 * - 80-89: A (Excellent)
 * - 70-79: B+ (Very Good)
 * - 60-69: B (Good)
 * - 50-59: C (Second Class)
 * - 35-49: D (Pass Class)
 * - Below 35% (or failed in any subject): Fail / Backlog
 * 
 * @param {Array<number|Object>} itemsArray - Array of numerical marks or subject objects
 * @returns {Object} Object containing totalMarks, maxMarks, percentage, grade, result, hasFailedSubject, failedSubjectCount
 */
function calculateResult(itemsArray) {
  let totalMarks = 0;
  let totalMaxMarks = 0;
  let hasFailedSubject = false;
  let failedSubjectCount = 0;
  const failedSubjectIndexes = [];

  const list = Array.isArray(itemsArray) ? itemsArray : [];

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    let mark = 0;
    let max = 100;

    if (item !== null && typeof item === 'object') {
      mark = Number(item.marks) || 0;
      max = Number(item.maxMarks) || 100;
    } else {
      mark = Number(item) || 0;
      max = 100;
    }

    totalMarks += mark;
    totalMaxMarks += max;

    // Rule: below 35% in any subject triggers fail / backlog
    const minPass = max * 0.35;
    if (mark < minPass) {
      hasFailedSubject = true;
      failedSubjectCount++;
      failedSubjectIndexes.push(i);
    }
  }

  const maxMarks = totalMaxMarks > 0 ? totalMaxMarks : (list.length > 0 ? list.length * 100 : 500);
  const percentage = maxMarks > 0 ? parseFloat(((totalMarks / maxMarks) * 100).toFixed(2)) : 0;

  let grade = 'Fail';
  let result = 'Pass';

  if (hasFailedSubject || percentage < 35) {
    result = 'Fail';
    grade = 'Fail';
  } else if (percentage >= 90) {
    grade = 'A+';
  } else if (percentage >= 80) {
    grade = 'A';
  } else if (percentage >= 70) {
    grade = 'B+';
  } else if (percentage >= 60) {
    grade = 'B';
  } else if (percentage >= 50) {
    grade = 'C';
  } else if (percentage >= 35) {
    grade = 'D';
  } else {
    grade = 'Fail';
    result = 'Fail';
  }

  return {
    totalMarks,
    maxMarks,
    percentage,
    grade,
    result,
    hasFailedSubject,
    failedSubjectCount,
    failedSubjectIndexes
  };
}

/**
 * Get CSS badge class for a given grade
 * @param {string} grade 
 * @returns {string} Bootstrap badge class string
 */
function getGradeBadgeClass(grade) {
  switch (grade) {
    case 'A+': return 'bg-success text-white';
    case 'A': return 'bg-primary text-white';
    case 'B+': return 'bg-info text-dark';
    case 'B': return 'bg-secondary text-white';
    case 'C': return 'bg-warning text-dark';
    case 'D': return 'bg-light text-dark border';
    default: return 'bg-danger text-white';
  }
}

/**
 * Global Alert Banner helper
 * Displays an alert box at the top of the page.
 * @param {string} message 
 * @param {'success'|'danger'|'warning'|'info'} type 
 * @param {string} containerId 
 */
function displayAlert(message, type = 'success', containerId = 'alert-container') {
  const container = document.getElementById(containerId);
  if (!container) return;

  const iconClass = type === 'success' ? 'bi-check-circle-fill' : 
                    type === 'danger' ? 'bi-exclamation-triangle-fill' : 
                    type === 'warning' ? 'bi-exclamation-circle-fill' : 'bi-info-circle-fill';

  container.innerHTML = `
    <div class="alert alert-${type} alert-dismissible fade show shadow-sm d-flex align-items-center" role="alert">
      <i class="bi ${iconClass} me-2 fs-5"></i>
      <div class="flex-grow-1">${message}</div>
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    </div>
  `;

  // Auto dismiss after 4 seconds
  setTimeout(() => {
    const alertEl = container.querySelector('.alert');
    if (alertEl) {
      alertEl.classList.remove('show');
      setTimeout(() => {
        if (container) container.innerHTML = '';
      }, 300);
    }
  }, 4000);
}

/**
 * Reusable Bootstrap confirmation modal (replaces native browser confirm())
 * @param {{ title?: string, message: string, confirmText?: string, cancelText?: string, confirmVariant?: string }} opts
 * @returns {Promise<boolean>}
 */
function showConfirmDialog(opts = {}) {
  const title = opts.title || 'Confirm Action';
  const message = opts.message || 'Are you sure you want to continue?';
  const confirmText = opts.confirmText || 'Confirm';
  const cancelText = opts.cancelText || 'Cancel';
  const confirmVariant = opts.confirmVariant || 'primary';

  let modalEl = document.getElementById('globalConfirmModal');
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = 'globalConfirmModal';
    modalEl.className = 'modal fade';
    modalEl.tabIndex = -1;
    modalEl.setAttribute('aria-hidden', 'true');
    modalEl.innerHTML = `
      <div class="modal-dialog modal-dialog-centered" style="max-width: 440px;">
        <div class="modal-content border shadow-lg" style="border-radius: 12px;">
          <div class="modal-header border-bottom py-3 px-4">
            <h6 class="modal-title fw-bold text-dark mb-0" id="globalConfirmTitle"></h6>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body px-4 py-3">
            <p class="text-muted small mb-0" id="globalConfirmMessage" style="line-height: 1.6;"></p>
          </div>
          <div class="modal-footer border-top bg-light px-4 py-2 d-flex justify-content-end gap-2">
            <button type="button" class="btn btn-outline-secondary btn-sm" id="globalConfirmCancelBtn" data-bs-dismiss="modal"></button>
            <button type="button" class="btn btn-sm fw-semibold" id="globalConfirmOkBtn"></button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modalEl);
  }

  const titleEl = modalEl.querySelector('#globalConfirmTitle');
  const msgEl = modalEl.querySelector('#globalConfirmMessage');
  const cancelBtn = modalEl.querySelector('#globalConfirmCancelBtn');
  const okBtn = modalEl.querySelector('#globalConfirmOkBtn');

  if (titleEl) titleEl.textContent = title;
  if (msgEl) msgEl.textContent = message;
  if (cancelBtn) cancelBtn.textContent = cancelText;
  if (okBtn) {
    okBtn.textContent = confirmText;
    okBtn.className = `btn btn-${confirmVariant} btn-sm fw-semibold`;
  }

  if (!window.bootstrap || !window.bootstrap.Modal) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    let resolved = false;
    const modalInstance = window.bootstrap.Modal.getOrCreateInstance(modalEl);

    const onConfirm = () => {
      resolved = true;
      modalInstance.hide();
      cleanup();
      resolve(true);
    };

    const onHidden = () => {
      cleanup();
      if (!resolved) resolve(false);
    };

    const cleanup = () => {
      okBtn?.removeEventListener('click', onConfirm);
      modalEl.removeEventListener('hidden.bs.modal', onHidden);
    };

    okBtn?.addEventListener('click', onConfirm, { once: true });
    modalEl.addEventListener('hidden.bs.modal', onHidden, { once: true });
    modalInstance.show();
  });
}

/**
 * Render Navbar User Info & Update Role Visibility Elements
 */
function setupAuthUI() {
  const loggedIn = isLoggedIn();
  const currentRole = getCurrentRole();
  const currentUserName = getCurrentUserName();
  const currentEmail = getCurrentUserEmail();

  const navList = document.querySelector('.navbar-nav');
  let authNavContainer = document.getElementById('navbarUserSection');

  if (!authNavContainer && navList) {
    authNavContainer = document.createElement('li');
    authNavContainer.id = 'navbarUserSection';
    authNavContainer.className = 'nav-item ms-lg-3 ps-lg-3 border-start-lg mt-2 mt-lg-0 d-flex align-items-center gap-2 flex-wrap';
    navList.appendChild(authNavContainer);
  }

  if (authNavContainer) {
    if (!loggedIn) {
      authNavContainer.innerHTML = `
        <a href="login.html?role=student" class="nav-link px-2 py-1">Student Login</a>
        <a href="login.html?role=teacher" class="nav-link px-2 py-1">Teacher Login</a>
        <a href="login.html#signup" class="btn btn-primary btn-sm">Sign Up</a>
      `;
    } else if (currentRole === 'teacher') {
      authNavContainer.innerHTML = `
        <div class="nav-user-meta pe-1" title="${currentEmail}">
          <span class="fw-semibold text-dark text-truncate" style="max-width: 150px;">${currentUserName}</span>
          <span class="text-muted">&middot;</span>
          <span class="nav-user-role">Teacher</span>
        </div>
        <button type="button" class="btn btn-outline-secondary btn-sm" onclick="window.redirectToOppositePortal('student')" title="Switch to Student Portal">
          <i class="bi bi-arrow-left-right"></i>Student View
        </button>
        <button type="button" class="btn btn-outline-secondary btn-sm" onclick="window.logoutUser()" title="Sign Out">
          <i class="bi bi-box-arrow-right"></i>Sign Out
        </button>
      `;
    } else {
      authNavContainer.innerHTML = `
        <div class="nav-user-meta pe-1" title="${currentEmail}">
          <span class="fw-semibold text-dark text-truncate" style="max-width: 150px;">${currentUserName}</span>
          <span class="text-muted">&middot;</span>
          <span class="nav-user-role role-student">Student</span>
        </div>
        <button type="button" class="btn btn-outline-primary btn-sm" onclick="window.redirectToOppositePortal('teacher')" title="Switch to Teacher Login">
          <i class="bi bi-arrow-left-right"></i>Teacher Login
        </button>
        <button type="button" class="btn btn-outline-secondary btn-sm" onclick="window.logoutUser()" title="Sign Out">
          <i class="bi bi-box-arrow-right"></i>Sign Out
        </button>
      `;
    }
  }

  // Toggle visibility classes based on Auth & Role
  document.querySelectorAll('.teacher-only').forEach(el => {
    el.classList.toggle('d-none', !(loggedIn && currentRole === 'teacher'));
  });

  document.querySelectorAll('.student-only').forEach(el => {
    el.classList.toggle('d-none', !(loggedIn && currentRole === 'student'));
  });

  document.querySelectorAll('.auth-only').forEach(el => {
    el.classList.toggle('d-none', !loggedIn);
  });

  document.querySelectorAll('.guest-only').forEach(el => {
    el.classList.toggle('d-none', loggedIn);
  });
}

/**
 * Injects a clean, uniform institutional footer on app pages (excluding login.html)
 */
function injectInstitutionalFooter() {
  const currentPath = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
  if (currentPath === 'login.html') return;
  if (document.querySelector('.custom-footer')) return;

  const year = new Date().getFullYear();
  const footer = document.createElement('footer');
  footer.className = 'custom-footer no-print';
  footer.innerHTML = `
    <div class="container d-flex flex-wrap align-items-center justify-content-between gap-2">
      <div class="d-flex align-items-center gap-2">
        <span class="fw-bold text-dark">ResultSys</span>
        <span aria-hidden="true">&middot;</span>
        <span>Student Result Analysis System &copy; ${year}</span>
      </div>
      <div class="d-flex align-items-center gap-3">
        <a href="index.html">Home</a>
        <a href="students.html" class="auth-only d-none">Records</a>
        <a href="analysis.html" class="auth-only d-none">Analytics</a>
        <a href="result.html" class="auth-only d-none">Marksheets</a>
        <a href="login.html" class="guest-only">Portal Sign In</a>
      </div>
    </div>
  `;
  document.body.appendChild(footer);
  setupAuthUI();
}

// Listen for Firebase auth changes
window.addEventListener('firebaseAuthChanged', () => {
  setupAuthUI();
});

// Auto-run auth UI and footer setup on load
document.addEventListener('DOMContentLoaded', () => {
  setupAuthUI();
  injectInstitutionalFooter();
});

/**
 * Checks whether a student record has marks entered for every subject
 * @param {Object} student
 * @returns {boolean}
 */
function hasFullyEnteredMarks(student) {
  if (!student || !Array.isArray(student.subjects) || student.subjects.length === 0) {
    return false;
  }
  let hasPositiveScore = false;
  for (let i = 0; i < student.subjects.length; i++) {
    const sub = student.subjects[i];
    if (!sub || sub.marks === null || sub.marks === undefined || sub.marks === '') {
      return false;
    }
    const markNum = Number(sub.marks);
    const maxNum = Number(sub.maxMarks) || 100;
    if (Number.isNaN(markNum) || markNum < 0 || markNum > maxNum) {
      return false;
    }
    if (markNum > 0) {
      hasPositiveScore = true;
    }
  }
  return hasPositiveScore || (Number(student.totalMarks) || 0) > 0;
}

/**
 * Computes completion metrics for a batch of students
 * @param {Array} students
 * @returns {{ totalCount: number, completedCount: number, pendingCount: number, percentage: number, pendingStudents: Array }}
 */
function computeBatchMarksCompletion(students) {
  const list = Array.isArray(students) ? students : [];
  const totalCount = list.length;
  let completedCount = 0;
  const pendingStudents = [];

  list.forEach(s => {
    if (hasFullyEnteredMarks(s)) {
      completedCount++;
    } else {
      pendingStudents.push({
        id: s.id || s.rollNo,
        rollNo: s.rollNo || '',
        name: s.name || 'Student',
        className: s.className || '',
        semester: s.semester || ''
      });
    }
  });

  const pendingCount = pendingStudents.length;
  const percentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return { totalCount, completedCount, pendingCount, percentage, pendingStudents };
}

// Make functions accessible globally on window
window.STORAGE_KEY = STORAGE_KEY;
window.CURRICULUM_DATA = CURRICULUM_DATA;
window.COURSE_CURRICULUM_DATA = COURSE_CURRICULUM_DATA;
window.normalizeCourseName = normalizeCourseName;
window.getAcademicYearForSemester = getAcademicYearForSemester;
window.getCourseSemesters = getCourseSemesters;
window.getSubjectsForCourseAndSemester = getSubjectsForCourseAndSemester;
window.getSubjectsForSemester = getSubjectsForSemester;
window.DEFAULT_SUBJECTS = DEFAULT_SUBJECTS;
window.SAMPLE_STUDENTS = SAMPLE_STUDENTS;
window.isLoggedIn = isLoggedIn;
window.getCurrentRole = getCurrentRole;
window.isTeacher = isTeacher;
window.isStudent = isStudent;
window.getCurrentStudentRoll = getCurrentStudentRoll;
window.getCurrentUserName = getCurrentUserName;
window.getCurrentUserEmail = getCurrentUserEmail;
window.redirectToOppositePortal = redirectToOppositePortal;
window.logoutUser = logoutUser;
window.setupAuthUI = setupAuthUI;
window.showConfirmDialog = showConfirmDialog;
window.getStudents = getStudents;
window.saveStudents = saveStudents;
window.saveStudentRecordToDb = saveStudentRecordToDb;
window.deleteStudentFromDb = deleteStudentFromDb;
window.resetToSampleData = resetToSampleData;
window.clearAllRecords = clearAllRecords;
window.calculateResult = calculateResult;
window.getGradeBadgeClass = getGradeBadgeClass;
window.displayAlert = displayAlert;
window.TEACHER_REMARKS_KEY = TEACHER_REMARKS_KEY;
window.getTeacherRemarks = getTeacherRemarks;
window.saveTeacherRemarks = saveTeacherRemarks;
window.hasFullyEnteredMarks = hasFullyEnteredMarks;
window.computeBatchMarksCompletion = computeBatchMarksCompletion;


