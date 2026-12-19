/**
 * Student Result Analysis System
 * students.js - Handles student records table, searching, filtering, sorting, deletion, and CSV export.
 */

let currentSearchQuery = '';
let currentClassFilter = 'all';
let currentStatusFilter = 'all';
let currentYearFilter = 'all';
let currentSemesterFilter = 'all';
let currentSortOption = 'roll-asc';
let pendingEditParamHandled = false;

document.addEventListener('DOMContentLoaded', () => {
  setupSearchAndFilters();
  setupEditModalEvents();
  renderStudentTable();
});

window.addEventListener('appReady', () => {
  renderStudentTable();
  handleAutoEditParam();
});

window.addEventListener('studentsUpdated', () => {
  renderStudentTable();
  handleAutoEditParam();
});

function handleAutoEditParam() {
  if (pendingEditParamHandled) return;
  if (!window.isTeacher || !window.isTeacher()) return;
  if (window.firebaseBridge && !window.firebaseBridge.areStudentsLoaded()) return;

  const urlParams = new URLSearchParams(window.location.search);
  const editId = urlParams.get('edit');
  if (!editId) return;

  const students = window.getStudents ? window.getStudents() : [];
  if (students.some(s => s.id === editId || s.rollNo === editId)) {
    pendingEditParamHandled = true;
    openEditStudentModal(editId);
  }
}

function populateClassFilterDropdown(students) {
  const classFilter = document.getElementById('classFilterSelect');
  if (!classFilter) return;

  const prev = classFilter.value || 'all';
  const classes = Array.from(new Set(students.map(s => s.className).filter(Boolean)));
  classFilter.innerHTML = `<option value="all">All Courses</option>` + classes.map(c => `<option value="${c}">${c}</option>`).join('');
  if (classes.includes(prev)) {
    classFilter.value = prev;
  } else {
    currentClassFilter = 'all';
  }
}

/**
 * Renders the student records table based on current search, filters, and sort options.
 */
function renderStudentTable() {
  if (window.firebaseBridge && !window.firebaseBridge.areStudentsLoaded()) {
    return;
  }

  const students = window.getStudents();
  const tableBody = document.getElementById('studentTableBody');
  const countBadge = document.getElementById('totalRecordCount');
  const emptyState = document.getElementById('emptyState');
  const tableContainer = document.getElementById('tableContainer');

  if (!tableBody) return;

  populateClassFilterDropdown(students);

  // Filter students based on search, course, status, academic year, and semester
  const filtered = students.filter(student => {
    const studentYear = student.academicYear || window.getAcademicYearForSemester(student.semester);

    const matchesSearch =
      (student.name || '').toLowerCase().includes(currentSearchQuery.toLowerCase()) ||
      (student.rollNo || '').toLowerCase().includes(currentSearchQuery.toLowerCase()) ||
      (student.className || '').toLowerCase().includes(currentSearchQuery.toLowerCase());

    const matchesClass =
      currentClassFilter === 'all' ? true : student.className === currentClassFilter;

    const matchesStatus =
      currentStatusFilter === 'all' ? true :
      currentStatusFilter === 'pass' ? (student.result || '').toLowerCase() === 'pass' :
      (student.result || '').toLowerCase() === 'fail';

    const matchesYear =
      currentYearFilter === 'all' ? true :
      studentYear === currentYearFilter;

    const matchesSemester =
      currentSemesterFilter === 'all' ? true :
      student.semester === currentSemesterFilter;

    return matchesSearch && matchesClass && matchesStatus && matchesYear && matchesSemester;
  });

  // Sort students
  filtered.sort((a, b) => {
    if (currentSortOption === 'roll-asc') return (a.rollNo || '').localeCompare(b.rollNo || '');
    if (currentSortOption === 'name-asc') return (a.name || '').localeCompare(b.name || '');
    if (currentSortOption === 'pct-desc') return b.percentage - a.percentage;
    if (currentSortOption === 'pct-asc') return a.percentage - b.percentage;
    return 0;
  });

  const isStudentUser = window.isStudent ? window.isStudent() : false;
  const pageTitle = document.getElementById('studentsPageTitle');
  const pageSub = document.getElementById('studentsPageSubtitle');
  if (pageTitle && isStudentUser) pageTitle.textContent = 'My Academic Result';
  if (pageSub && isStudentUser) pageSub.textContent = `Showing verified result records linked to ${window.getCurrentUserEmail ? window.getCurrentUserEmail() : 'your account'}.`;

  if (countBadge) {
    countBadge.textContent = isStudentUser
      ? `${filtered.length} Record${filtered.length === 1 ? '' : 's'}`
      : `${filtered.length} of ${students.length} Students`;
  }

  // Handle empty state
  if (filtered.length === 0) {
    if (tableContainer) tableContainer.classList.add('d-none');
    if (emptyState) emptyState.classList.remove('d-none');
    const emptyTitle = document.getElementById('emptyStateTitle');
    const emptyDesc = document.getElementById('emptyStateDesc');
    if (isStudentUser && students.length === 0) {
      if (emptyTitle) emptyTitle.textContent = 'No Result Linked to Your Account Yet';
      if (emptyDesc) emptyDesc.textContent = `No marksheet was found for ${window.getCurrentUserEmail ? window.getCurrentUserEmail() : 'your email'}. Please ask your teacher to add your result using this email address.`;
    } else {
      if (emptyTitle) emptyTitle.textContent = 'No Student Records Match Your Query';
      if (emptyDesc) emptyDesc.textContent = 'Adjust your search or filter selections, or add a new student result.';
    }
    tableBody.innerHTML = '';
    return;
  }

  if (tableContainer) tableContainer.classList.remove('d-none');
  if (emptyState) emptyState.classList.add('d-none');

  let rowsHtml = '';
  const isTeacherUser = window.isTeacher ? window.isTeacher() : false;

  filtered.forEach((student, index) => {
    const isPass = (student.result || '').toLowerCase() === 'pass';
    const studentYear = student.academicYear || window.getAcademicYearForSemester(student.semester);
    const marksComplete = window.hasFullyEnteredMarks ? window.hasFullyEnteredMarks(student) : true;

    const resultBadge = !marksComplete
      ? `<span class="badge-pending">Pending</span>`
      : isPass
        ? `<span class="badge-pass">Pass</span>`
        : `<span class="badge-fail">Fail / Backlog</span>`;

    const gradeBadge = `<span class="grade-badge ${window.getGradeBadgeClass(student.grade)}">${student.grade}</span>`;

    const escapedName = (student.name || '').replace(/'/g, "\\'");
    const actionsHtml = isTeacherUser
      ? `
      <div class="btn-group btn-group-sm" role="group">
        <a href="result.html?id=${encodeURIComponent(student.id || student.rollNo)}" class="btn btn-outline-primary" title="View Detailed Marksheet">
          View
        </a>
        <button type="button" class="btn btn-outline-secondary" onclick="window.openEditStudentModal('${student.id || student.rollNo}')" title="Edit Student Marks & Details">
          <i class="bi bi-pencil"></i>
        </button>
        <button type="button" class="btn btn-outline-danger" onclick="window.confirmDeleteStudent('${student.id || student.rollNo}', '${escapedName}')" title="Delete Student Record">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    `
      : `
      <a href="result.html?id=${encodeURIComponent(student.id || student.rollNo)}" class="btn btn-primary btn-sm" title="View My Detailed Marksheet">
        View Marksheet
      </a>
    `;

    rowsHtml += `
      <tr id="row-${student.id}">
        <td class="text-muted fw-semibold mono-font">${index + 1}</td>
        <td class="fw-bold text-primary mono-font">${student.rollNo}</td>
        <td>
          <div class="fw-semibold text-dark">${student.name}</div>
          <div class="text-muted fs-8">${student.className} &middot; ${student.semester} &middot; ${studentYear}</div>
        </td>
        <td class="mono-font">
          <span class="fw-semibold text-dark">${student.totalMarks}</span>
          <span class="text-muted fs-8">/${student.maxMarks || 500}</span>
        </td>
        <td>
          <div class="d-flex align-items-center gap-2">
            <span class="fw-bold mono-font text-dark" style="min-width: 52px;">${student.percentage}%</span>
            <div class="progress progress-track flex-grow-1" style="height: 6px; min-width: 56px;">
              <div class="progress-bar ${isPass ? 'bg-success' : 'bg-danger'}" role="progressbar" style="width: ${Math.min(student.percentage, 100)}%"></div>
            </div>
          </div>
        </td>
        <td>${gradeBadge}</td>
        <td>${resultBadge}</td>
        <td class="text-end">
          ${actionsHtml}
        </td>
      </tr>
    `;
  });

  tableBody.innerHTML = rowsHtml;
}

/**
 * Setup event listeners for Search Input, Class, Status, Year, Semester, and Sorting filters
 */
function setupSearchAndFilters() {
  const searchInput = document.getElementById('studentSearchInput');
  const classFilter = document.getElementById('classFilterSelect');
  const statusFilter = document.getElementById('statusFilterSelect');
  const yearFilter = document.getElementById('yearFilterSelect');
  const semesterFilter = document.getElementById('semesterFilterSelect');
  const sortSelect = document.getElementById('sortSelect');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const resetEmptyBtn = document.getElementById('btnResetFiltersEmpty');

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      currentSearchQuery = e.target.value.trim();
      if (clearSearchBtn) {
        clearSearchBtn.style.display = currentSearchQuery ? 'inline-flex' : 'none';
      }
      renderStudentTable();
    });
  }

  if (clearSearchBtn && searchInput) {
    clearSearchBtn.addEventListener('click', () => {
      searchInput.value = '';
      currentSearchQuery = '';
      clearSearchBtn.style.display = 'none';
      renderStudentTable();
      searchInput.focus();
    });
  }

  if (classFilter) {
    classFilter.addEventListener('change', (e) => {
      currentClassFilter = e.target.value;
      renderStudentTable();
    });
  }

  if (statusFilter) {
    statusFilter.addEventListener('change', (e) => {
      currentStatusFilter = e.target.value;
      renderStudentTable();
    });
  }

  if (yearFilter) {
    yearFilter.addEventListener('change', (e) => {
      currentYearFilter = e.target.value;
      renderStudentTable();
    });
  }

  if (semesterFilter) {
    semesterFilter.addEventListener('change', (e) => {
      currentSemesterFilter = e.target.value;
      renderStudentTable();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      currentSortOption = e.target.value;
      renderStudentTable();
    });
  }

  if (resetEmptyBtn) {
    resetEmptyBtn.addEventListener('click', () => {
      currentSearchQuery = '';
      currentClassFilter = 'all';
      currentStatusFilter = 'all';
      currentYearFilter = 'all';
      currentSemesterFilter = 'all';
      if (searchInput) searchInput.value = '';
      if (clearSearchBtn) clearSearchBtn.style.display = 'none';
      if (classFilter) classFilter.value = 'all';
      if (statusFilter) statusFilter.value = 'all';
      if (yearFilter) yearFilter.value = 'all';
      if (semesterFilter) semesterFilter.value = 'all';
      renderStudentTable();
    });
  }
}

/**
 * Delete a student by ID or Roll Number with confirmation modal
 */
async function confirmDeleteStudent(studentId, studentName) {
  if (!window.isTeacher || !window.isTeacher()) {
    window.displayAlert('Access Denied: Only Teachers can delete student records.', 'danger');
    return;
  }

  const confirmed = window.showConfirmDialog
    ? await window.showConfirmDialog({
        title: 'Delete Student Record',
        message: `Are you sure you want to permanently remove the result record for "${studentName}"? This action cannot be undone.`,
        confirmText: 'Delete Record',
        confirmVariant: 'danger'
      })
    : true;

  if (confirmed) {
    try {
      await window.deleteStudentFromDb(studentId);
      window.displayAlert(`Record for <strong>${studentName}</strong> was deleted from Firestore.`, 'info');
      renderStudentTable();
    } catch (err) {
      window.displayAlert(`Failed to delete record: ${err.message}`, 'danger');
    }
  }
}

/**
 * Export current students table into a CSV file format for Excel / Google Sheets
 */
function exportToCSV() {
  const students = window.getStudents();
  if (students.length === 0) {
    if (window.displayAlert) window.displayAlert('No student records available to export.', 'warning');
    return;
  }

  let maxSubCount = 0;
  students.forEach(s => {
    if (s.subjects && s.subjects.length > maxSubCount) {
      maxSubCount = s.subjects.length;
    }
  });
  if (maxSubCount === 0) maxSubCount = 5;

  let csvContent = "data:text/csv;charset=utf-8,";
  const headerRow = ["Roll Number", "Student Name", "Class", "Academic Year", "Semester"];
  for (let i = 1; i <= maxSubCount; i++) {
    headerRow.push(`Subject ${i} Name`, `Subject ${i} Marks`, `Subject ${i} Max`);
  }
  headerRow.push("Total Marks", "Max Marks", "Percentage", "Grade", "Result");
  csvContent += headerRow.map(h => `"${h}"`).join(",") + "\n";

  students.forEach(s => {
    const studentYear = s.academicYear || (window.getAcademicYearForSemester ? window.getAcademicYearForSemester(s.semester) : '');
    const row = [
      `"${s.rollNo}"`,
      `"${s.name}"`,
      `"${s.className}"`,
      `"${studentYear}"`,
      `"${s.semester}"`
    ];

    const subs = s.subjects || [];
    for (let i = 0; i < maxSubCount; i++) {
      if (subs[i]) {
        row.push(`"${subs[i].name}"`, subs[i].marks !== undefined ? subs[i].marks : '', subs[i].maxMarks || 100);
      } else {
        row.push('""', '""', '""');
      }
    }

    row.push(
      s.totalMarks,
      s.maxMarks || (subs.length * 100),
      `"${s.percentage}%"`,
      `"${s.grade}"`,
      `"${s.result}"`
    );

    csvContent += row.join(",") + "\n";
  });

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `Student_Results_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Dynamically renders subject input cards into the Edit Modal
 */
function renderEditModalSubjects(course, semester, academicYear, customSubjects = null) {
  const container = document.getElementById('editDynamicSubjectsContainer');
  if (!container) return;
  container.innerHTML = '';

  const year = academicYear || (window.getAcademicYearForSemester ? window.getAcademicYearForSemester(semester) : 'Year 3');

  let subjectsToRender = [];
  if (customSubjects && customSubjects.length > 0) {
    subjectsToRender = customSubjects;
  } else if (window.getSubjectsForCourseAndSemester) {
    subjectsToRender = window.getSubjectsForCourseAndSemester(course, semester, year);
  } else if (window.getSubjectsForSemester) {
    subjectsToRender = window.getSubjectsForSemester(semester, year);
  }

  const tag = document.getElementById('editModalCurriculumTag');
  if (tag) {
    const totalMax = subjectsToRender.reduce((sum, s) => sum + (Number(s.maxMarks) || 100), 0);
    tag.textContent = `${course} · ${semester} (${subjectsToRender.length} subjects · Max ${totalMax})`;
  }

  subjectsToRender.forEach((sub, idx) => {
    const isPractical = sub.type === 'Practical' || (sub.name && sub.name.toLowerCase().includes('practical'));
    const subType = isPractical ? 'Practical' : 'Theory';
    const subCode = sub.code || `SUB${idx + 1}`;
    const subName = sub.name || `Subject ${idx + 1}`;
    const subMax = sub.maxMarks || 100;
    const subMarks = sub.marks !== undefined ? sub.marks : '';

    const col = document.createElement('div');
    col.className = 'col-12 edit-sub-row';
    col.dataset.index = idx;

    const typeLabel = isPractical
      ? '<span class="text-success fw-semibold">Practical</span>'
      : '<span class="text-primary fw-semibold">Theory</span>';

    col.innerHTML = `
      <div class="p-2 bg-light rounded border">
        <div class="d-flex align-items-center justify-content-between mb-1 fs-8 text-muted">
          <div class="d-flex align-items-center gap-2">
            <span class="mono-font fw-bold text-dark">${String(idx + 1).padStart(2, '0')}</span>
            <span aria-hidden="true">&middot;</span>
            <span class="mono-font">${subCode}</span>
            <span aria-hidden="true">&middot;</span>
            ${typeLabel}
          </div>
          <span>Max <strong class="mono-font text-dark">${subMax}</strong> &middot; Pass <strong class="mono-font text-dark">${Math.round(subMax * 0.35)}</strong></span>
        </div>
        <div class="row g-2 align-items-center">
          <div class="col-7">
            <input type="text" class="form-control form-control-sm edit-sub-name" value="${subName}" required />
            <input type="hidden" class="edit-sub-code" value="${subCode}" />
            <input type="hidden" class="edit-sub-type" value="${subType}" />
            <input type="hidden" class="edit-sub-max" value="${subMax}" />
          </div>
          <div class="col-5">
            <div class="input-group input-group-sm">
              <span class="input-group-text">Marks</span>
              <input type="number" class="form-control mono-font edit-sub-marks" min="0" max="${subMax}" value="${subMarks}" placeholder="0-${subMax}" required />
              <span class="input-group-text mono-font">/${subMax}</span>
            </div>
          </div>
        </div>
      </div>
    `;

    col.querySelector('.edit-sub-marks').addEventListener('input', (e) => {
      const maxVal = Number(e.target.getAttribute('max')) || 100;
      if (e.target.value !== '') {
        let val = Number(e.target.value);
        if (val < 0) e.target.value = 0;
        if (val > maxVal) e.target.value = maxVal;
      }
      updateEditModalCalculations();
    });

    container.appendChild(col);
  });

  updateEditModalCalculations();
}

/**
 * Setup Edit Modal Event Listeners
 */
function setupEditModalEvents() {
  const editSemesterSelect = document.getElementById('editSemester');
  const editAcademicYearSelect = document.getElementById('editAcademicYear');
  const editClassNameSelect = document.getElementById('editClassName');
  const btnSync = document.getElementById('btnSyncEditSyllabus');

  function triggerSubjectReload() {
    const course = editClassNameSelect ? editClassNameSelect.value : 'B.Sc. Computer Science';
    const sem = editSemesterSelect ? editSemesterSelect.value : 'Semester 5';
    const year = editAcademicYearSelect ? editAcademicYearSelect.value : (window.getAcademicYearForSemester ? window.getAcademicYearForSemester(sem) : 'Year 3');
    renderEditModalSubjects(course, sem, year, null);
  }

  if (editSemesterSelect) {
    editSemesterSelect.addEventListener('change', () => {
      const sem = editSemesterSelect.value;
      const year = window.getAcademicYearForSemester ? window.getAcademicYearForSemester(sem) : 'Year 3';
      if (editAcademicYearSelect) editAcademicYearSelect.value = year;
      triggerSubjectReload();
    });
  }

  if (editAcademicYearSelect) {
    editAcademicYearSelect.addEventListener('change', () => {
      const year = editAcademicYearSelect.value;
      const yearNum = parseInt(year.replace('Year ', '')) || 1;
      const targetSem = `Semester ${yearNum * 2 - 1}`;
      if (editSemesterSelect) editSemesterSelect.value = targetSem;
      triggerSubjectReload();
    });
  }

  if (editClassNameSelect) {
    editClassNameSelect.addEventListener('change', () => {
      triggerSubjectReload();
    });
  }

  if (btnSync) {
    btnSync.addEventListener('click', () => {
      const course = editClassNameSelect ? editClassNameSelect.value : 'B.Sc. Computer Science';
      const sem = editSemesterSelect ? editSemesterSelect.value : 'Semester 5';
      const year = editAcademicYearSelect ? editAcademicYearSelect.value : (window.getAcademicYearForSemester ? window.getAcademicYearForSemester(sem) : 'Year 3');
      renderEditModalSubjects(course, sem, year, null);
      window.displayAlert(`Subject list synchronized with standard <strong>${course} - ${sem}</strong> syllabus.`, 'info');
    });
  }
}

/**
 * Open Modal to edit a student's marks and details
 */
function openEditStudentModal(studentId) {
  if (!window.isTeacher || !window.isTeacher()) {
    window.displayAlert('Access Denied: Only Teachers can edit student records.', 'danger');
    return;
  }
  const students = window.getStudents();
  const student = students.find(s => s.id === studentId || s.rollNo === studentId);
  if (!student) {
    window.displayAlert('Student record not found.', 'danger');
    return;
  }

  const semester = student.semester || 'Semester 5';
  const academicYear = student.academicYear || (window.getAcademicYearForSemester ? window.getAcademicYearForSemester(semester) : 'Year 3');
  const className = student.className || 'B.Sc. Computer Science';

  document.getElementById('editStudentId').value = student.id || student.rollNo;
  document.getElementById('editRollNo').value = student.rollNo || '';
  document.getElementById('editName').value = student.name || '';
  const emailInput = document.getElementById('editStudentEmail');
  if (emailInput) emailInput.value = student.studentEmail || '';

  const classSelect = document.getElementById('editClassName');
  if (classSelect) classSelect.value = className;

  const semSelect = document.getElementById('editSemester');
  if (semSelect) semSelect.value = semester;

  const yearSelect = document.getElementById('editAcademicYear');
  if (yearSelect) yearSelect.value = academicYear;

  const subs = student.subjects || [];
  renderEditModalSubjects(className, semester, academicYear, subs.length ? subs : null);

  const editModalEl = document.getElementById('editStudentModal');
  if (editModalEl) {
    const modal = bootstrap.Modal.getOrCreateInstance(editModalEl);
    modal.show();
  }
}

/**
 * Live calculation in the edit modal
 */
function updateEditModalCalculations() {
  const container = document.getElementById('editDynamicSubjectsContainer');
  if (!container) return;

  const rows = container.querySelectorAll('.edit-sub-row');
  const subjectsForCalc = [];

  rows.forEach(row => {
    const marksInput = row.querySelector('.edit-sub-marks');
    const maxInput = row.querySelector('.edit-sub-max');
    const val = marksInput && marksInput.value !== '' ? parseFloat(marksInput.value) : 0;
    const max = maxInput ? parseFloat(maxInput.value) || 100 : 100;
    subjectsForCalc.push({
      marks: Math.max(0, Math.min(max, val)),
      maxMarks: max
    });
  });

  const resultData = window.calculateResult(subjectsForCalc);

  const totalEl = document.getElementById('editCalcTotal');
  const pctEl = document.getElementById('editCalcPct');
  const gradeEl = document.getElementById('editCalcGrade');
  const statusEl = document.getElementById('editCalcStatus');

  if (totalEl) totalEl.textContent = `${resultData.totalMarks}/${resultData.maxMarks}`;
  if (pctEl) pctEl.textContent = `${resultData.percentage}%`;
  if (gradeEl) {
    gradeEl.textContent = resultData.grade;
    gradeEl.className = `grade-badge ${window.getGradeBadgeClass(resultData.grade)}`;
  }
  if (statusEl) {
    const isPass = resultData.result === 'Pass';
    statusEl.innerHTML = isPass
      ? '<span class="badge-pass">Pass</span>'
      : `<span class="badge-fail">Fail (${resultData.failedSubjectCount})</span>`;
  }
}

/**
 * Save updated student record
 */
async function saveEditedStudent(e) {
  if (e) e.preventDefault();
  if (!window.isTeacher || !window.isTeacher()) {
    window.displayAlert('Access Denied: Only Teachers can edit student records.', 'danger');
    return;
  }

  const studentId = document.getElementById('editStudentId').value;
  const rollNo = document.getElementById('editRollNo').value.trim();
  const name = document.getElementById('editName').value.trim();
  const studentEmail = (document.getElementById('editStudentEmail')?.value || '').trim().toLowerCase();
  const className = document.getElementById('editClassName').value.trim();
  const semester = document.getElementById('editSemester').value.trim();
  const academicYear = document.getElementById('editAcademicYear').value.trim() || (window.getAcademicYearForSemester ? window.getAcademicYearForSemester(semester) : 'Year 3');

  if (!rollNo || !name || !studentEmail) {
    window.displayAlert('Please provide Roll Number, Student Name, and Student Email.', 'warning');
    return;
  }

  const container = document.getElementById('editDynamicSubjectsContainer');
  const rows = container ? container.querySelectorAll('.edit-sub-row') : [];
  if (rows.length === 0) {
    window.displayAlert('No subjects found in the edit form.', 'warning');
    return;
  }

  const subjects = [];
  rows.forEach(row => {
    const nameInput = row.querySelector('.edit-sub-name');
    const codeInput = row.querySelector('.edit-sub-code');
    const typeInput = row.querySelector('.edit-sub-type');
    const maxInput = row.querySelector('.edit-sub-max');
    const marksInput = row.querySelector('.edit-sub-marks');

    const subName = nameInput ? nameInput.value.trim() : 'Subject';
    const subCode = codeInput ? codeInput.value.trim() : 'SUB';
    const subType = typeInput ? typeInput.value : 'Theory';
    const subMax = maxInput ? Number(maxInput.value) || 100 : 100;
    const subMarks = marksInput && marksInput.value !== '' ? Number(marksInput.value) : 0;

    subjects.push({
      name: subName,
      code: subCode,
      type: subType,
      maxMarks: subMax,
      marks: Math.max(0, Math.min(subMax, subMarks))
    });
  });

  const subjectsForCalc = subjects.map(s => ({ marks: s.marks, maxMarks: s.maxMarks }));
  const resultData = window.calculateResult(subjectsForCalc);

  const students = window.getStudents();
  const studentIndex = students.findIndex(s => s.id === studentId || s.rollNo === studentId);

  if (studentIndex === -1) {
    window.displayAlert('Student record could not be found.', 'danger');
    return;
  }

  const updatedRecord = {
    ...students[studentIndex],
    rollNo,
    name,
    studentEmail,
    className,
    academicYear,
    semester,
    subjects,
    totalMarks: resultData.totalMarks,
    maxMarks: resultData.maxMarks,
    percentage: resultData.percentage,
    grade: resultData.grade,
    result: resultData.result,
    dateAdded: students[studentIndex].dateAdded || new Date().toISOString().slice(0, 10)
  };

  try {
    const saved = await window.saveStudentRecordToDb(updatedRecord, true);
    if (saved) {
      const editModalEl = document.getElementById('editStudentModal');
      if (editModalEl) {
        const modal = bootstrap.Modal.getInstance(editModalEl);
        if (modal) modal.hide();
      }
      window.displayAlert(`Record for <strong>${name}</strong> (${rollNo}) updated (${subjects.length} subjects, ${resultData.totalMarks}/${resultData.maxMarks}).`, 'success');
      renderStudentTable();
    }
  } catch (err) {
    window.displayAlert(`Failed to save changes: ${err.message}`, 'danger');
  }
}

window.confirmDeleteStudent = confirmDeleteStudent;
window.exportToCSV = exportToCSV;
window.renderStudentTable = renderStudentTable;
window.openEditStudentModal = openEditStudentModal;
window.renderEditModalSubjects = renderEditModalSubjects;
window.updateEditModalCalculations = updateEditModalCalculations;
window.saveEditedStudent = saveEditedStudent;
