/**
 * Student Result Analysis System
 * result.js - Renders individual student marksheet and handles print/PDF generation
 */

document.addEventListener('DOMContentLoaded', () => {
  loadIndividualStudentResult();
});

window.addEventListener('appReady', () => {
  loadIndividualStudentResult();
});

window.addEventListener('studentsUpdated', () => {
  loadIndividualStudentResult();
});

/**
 * Parses query params and renders the student's marksheet card
 */
function loadIndividualStudentResult() {
  if (window.firebaseBridge && !window.firebaseBridge.areStudentsLoaded()) {
    return;
  }

  const urlParams = new URLSearchParams(window.location.search);
  const studentId = urlParams.get('id') || urlParams.get('roll');
  const students = window.getStudents();
  const isStudentUser = window.isStudent ? window.isStudent() : false;

  const container = document.getElementById('resultCardContainer');
  const studentPicker = document.getElementById('studentPickerSelect');
  const prevBtn = document.getElementById('prevStudentBtn');
  const nextBtn = document.getElementById('nextStudentBtn');
  const pickerWrapper = document.getElementById('studentPickerWrapper');
  const prevNextWrapper = document.getElementById('prevNextWrapper');

  if (!container) return;

  if (isStudentUser) {
    if (pickerWrapper) pickerWrapper.classList.add('d-none');
    if (prevNextWrapper) prevNextWrapper.classList.add('d-none');
  }

  if (students.length === 0) {
    if (isStudentUser) {
      const userEmail = window.getCurrentUserEmail ? window.getCurrentUserEmail() : '';
      container.innerHTML = `
        <div class="project-card text-center p-5">
          <div class="stat-icon-wrapper bg-primary-subtle text-primary mx-auto mb-3" style="width: 56px; height: 56px;">
            <i class="bi bi-file-earmark-person"></i>
          </div>
          <h4 class="fw-bold text-dark">No Marksheet Linked to Your Account Yet</h4>
          <p class="text-muted small mb-4">
            No student result was found for <strong>${userEmail || 'your email'}</strong>. Ask your teacher to add or update your result using this email address.
          </p>
          <div class="d-flex justify-content-center gap-2 flex-wrap">
            <a href="index.html" class="btn btn-outline-primary btn-sm">Back to Home</a>
            <button type="button" class="btn btn-outline-dark btn-sm" onclick="window.redirectToOppositePortal('teacher')">
              <i class="bi bi-arrow-left-right"></i>Teacher Login
            </button>
          </div>
        </div>
      `;
    } else {
      container.innerHTML = `
        <div class="project-card text-center p-5">
          <div class="stat-icon-wrapper bg-warning-subtle text-warning mx-auto mb-3" style="width: 56px; height: 56px;">
            <i class="bi bi-folder-x"></i>
          </div>
          <h4 class="fw-bold text-dark">No Student Records Found</h4>
          <p class="text-muted small mb-4">Add a student result or load the default sample dataset to inspect marksheets.</p>
          <div class="d-flex justify-content-center gap-2 flex-wrap">
            <a href="add-result.html" class="btn btn-primary btn-sm"><i class="bi bi-plus-circle"></i>Add Student</a>
            <button class="btn btn-outline-secondary btn-sm" onclick="window.resetToSampleData()"><i class="bi bi-arrow-clockwise"></i>Load Sample Data</button>
          </div>
        </div>
      `;
    }
    return;
  }

  if (studentPicker && !isStudentUser) {
    studentPicker.innerHTML = students.map(s => `
      <option value="${s.id || s.rollNo}" ${(s.id === studentId || s.rollNo === studentId) ? 'selected' : ''}>
        ${s.rollNo} · ${s.name} (${s.percentage}%)
      </option>
    `).join('');

    studentPicker.onchange = (e) => {
      window.location.search = `?id=${encodeURIComponent(e.target.value)}`;
    };
  }

  let currentIndex = students.findIndex(s => s.id === studentId || s.rollNo === studentId);
  if (currentIndex === -1) {
    currentIndex = 0;
  }

  const student = students[currentIndex];

  if (!isStudentUser) {
    if (prevBtn) {
      if (currentIndex > 0) {
        prevBtn.classList.remove('disabled');
        prevBtn.href = `result.html?id=${encodeURIComponent(students[currentIndex - 1].id || students[currentIndex - 1].rollNo)}`;
      } else {
        prevBtn.classList.add('disabled');
      }
    }

    if (nextBtn) {
      if (currentIndex < students.length - 1) {
        nextBtn.classList.remove('disabled');
        nextBtn.href = `result.html?id=${encodeURIComponent(students[currentIndex + 1].id || students[currentIndex + 1].rollNo)}`;
      } else {
        nextBtn.classList.add('disabled');
      }
    }
  }

  renderMarksheet(student);
}

/**
 * Builds HTML for the official student marksheet
 */
function renderMarksheet(student) {
  const container = document.getElementById('resultCardContainer');
  if (!container) return;

  const isTeacherUser = window.isTeacher ? window.isTeacher() : false;
  const isPass = (student.result || '').toLowerCase() === 'pass';
  const subjects = student.subjects || [];

  let subjectRowsHtml = '';
  const failedSubjects = [];

  subjects.forEach((sub, idx) => {
    const subMarks = Number(sub.marks) || 0;
    const subMax = Number(sub.maxMarks) || 100;
    const subMinPass = Math.round(subMax * 0.35);
    const subPass = subMarks >= subMinPass;
    if (!subPass) {
      failedSubjects.push(`${sub.name} (${subMarks}/${subMax})`);
    }

    const pct = subMax > 0 ? (subMarks / subMax) * 100 : 0;
    let subGrade = 'Fail';
    if (pct >= 90) subGrade = 'A+';
    else if (pct >= 80) subGrade = 'A';
    else if (pct >= 70) subGrade = 'B+';
    else if (pct >= 60) subGrade = 'B';
    else if (pct >= 50) subGrade = 'C';
    else if (pct >= 35) subGrade = 'D';

    const syllabusSubjects = (window.getSubjectsForCourseAndSemester && student.className && student.semester)
      ? window.getSubjectsForCourseAndSemester(student.className, student.semester, student.academicYear)
      : ((window.getSubjectsForSemester && student.semester) ? window.getSubjectsForSemester(student.semester, student.academicYear) : []);
    const subCode = sub.code || (syllabusSubjects[idx] ? syllabusSubjects[idx].code : `SUB${idx + 1}`);
    const subType = sub.type || (syllabusSubjects[idx] ? syllabusSubjects[idx].type : (sub.name.toLowerCase().includes('practical') ? 'Practical' : 'Theory'));

    const typeColor = subType === 'Practical' ? 'text-success' : 'text-primary';

    subjectRowsHtml += `
      <tr class="${!subPass ? 'table-danger' : ''}">
        <td class="text-center text-muted mono-font">${String(idx + 1).padStart(2, '0')}</td>
        <td>
          <div class="fw-semibold text-dark">${sub.name}</div>
          <div class="fs-8 text-muted">
            <span class="mono-font">${subCode}</span>
            <span aria-hidden="true"> &middot; </span>
            <span class="fw-semibold ${typeColor}">${subType}</span>
          </div>
        </td>
        <td class="text-center mono-font">${subMax}</td>
        <td class="text-center text-muted mono-font">${subMinPass}</td>
        <td class="text-center fw-bold mono-font ${subPass ? 'text-dark' : 'text-danger'}">
          ${subMarks}
        </td>
        <td class="text-center">
          <span class="grade-badge ${window.getGradeBadgeClass(subGrade)}">${subGrade}</span>
        </td>
        <td class="text-center">
          ${subPass
            ? '<span class="badge-pass">Pass</span>'
            : '<span class="badge-fail">Fail / Backlog</span>'}
        </td>
      </tr>
    `;
  });

  const studentYear = student.academicYear || (window.getAcademicYearForSemester ? window.getAcademicYearForSemester(student.semester) : '');
  const calculatedMaxMarks = student.maxMarks || (subjects.reduce((sum, s) => sum + (Number(s.maxMarks) || 100), 0) || 500);
  const aggregateMinPass = Math.round(calculatedMaxMarks * 0.35);
  const currentDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const savedRemark = window.getTeacherRemarks ? (window.getTeacherRemarks(student.rollNo) || '') : '';

  const backlogDiagnosticHtml = failedSubjects.length > 0
    ? `
      <div class="marksheet-diagnostic-box p-3 rounded border border-danger-subtle bg-danger-subtle mb-4 small">
        <div class="fw-bold text-danger mb-1"><i class="bi bi-exclamation-triangle-fill me-1"></i>Backlog Notice</div>
        <div class="text-dark">Minimum passing threshold (35%) was not met in: <strong>${failedSubjects.join(', ')}</strong>.</div>
      </div>
    `
    : '';

  const remarksSectionHtml = `
    <div class="p-3 bg-light rounded border mb-4 small">
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
        <span class="fw-bold text-dark">Faculty / Examiner Remarks</span>
        ${isTeacherUser ? '<span class="fs-8 text-muted no-print">Visible on printed marksheet</span>' : ''}
      </div>
      <div id="marksheetRemarkDisplay" class="text-dark ${savedRemark ? '' : 'text-muted fst-italic'}">
        ${savedRemark ? savedRemark : 'No additional remarks recorded.'}
      </div>
      ${isTeacherUser ? `
        <div class="input-group input-group-sm mt-2 no-print">
          <input type="text" class="form-control" id="teacherRemarkInput" placeholder="Enter faculty remark for this student..." value="${savedRemark.replace(/"/g, '&quot;')}" />
          <button type="button" class="btn btn-outline-primary" id="btnSaveTeacherRemark">Save Remark</button>
        </div>
      ` : ''}
    </div>
  `;

  const marksheetHtml = `
    <div class="marksheet-wrapper" id="printableMarksheet">
      <!-- Institute Header -->
      <div class="marksheet-header">
        <div class="marksheet-seal">
          <i class="bi bi-mortarboard-fill"></i>
        </div>
        <h3 class="fw-bold mb-1 text-dark text-uppercase" style="letter-spacing: 0.04em;">
          Department of Computer Science
        </h3>
        <div class="text-secondary fw-semibold small mb-1">College of Science, Technology &amp; Management</div>
        <p class="text-muted fs-8 mb-3">Affiliated to State University &middot; NAAC Accredited 'A+' Institution</p>
        <div class="pt-2 border-top d-inline-block px-4">
          <span class="fw-bold text-dark text-uppercase small" style="letter-spacing: 0.08em;">Official Statement of Marks</span>
        </div>
      </div>

      <!-- Student Credentials Box -->
      <div class="row g-3 mb-4 p-3 bg-light rounded border">
        <div class="col-sm-6 col-md-3">
          <div class="text-muted fs-8 fw-semibold">Student Name</div>
          <div class="fw-bold text-dark">${student.name}</div>
        </div>
        <div class="col-sm-6 col-md-3">
          <div class="text-muted fs-8 fw-semibold">Roll Number</div>
          <div class="fw-bold text-primary mono-font">${student.rollNo}</div>
        </div>
        <div class="col-sm-6 col-md-3">
          <div class="text-muted fs-8 fw-semibold">Program / Course</div>
          <div class="fw-bold text-dark">${student.className}</div>
        </div>
        <div class="col-sm-6 col-md-3">
          <div class="text-muted fs-8 fw-semibold">Semester &amp; Year</div>
          <div class="fw-bold text-dark">${student.semester} &middot; ${studentYear}</div>
        </div>
      </div>

      <!-- Subject Marks Table -->
      <div class="table-responsive mb-4">
        <table class="table table-bordered align-middle custom-table">
          <thead>
            <tr>
              <th style="width: 6%;" class="text-center">#</th>
              <th style="width: 44%;">Subject &amp; Course Code</th>
              <th style="width: 10%;" class="text-center">Max</th>
              <th style="width: 10%;" class="text-center">Pass</th>
              <th style="width: 10%;" class="text-center">Obtained</th>
              <th style="width: 10%;" class="text-center">Grade</th>
              <th style="width: 10%;" class="text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            ${subjectRowsHtml}
          </tbody>
          <tfoot class="table-light fw-bold">
            <tr>
              <td colspan="2" class="text-end pe-3 text-dark">Aggregate Total</td>
              <td class="text-center mono-font">${calculatedMaxMarks}</td>
              <td class="text-center mono-font text-muted">${aggregateMinPass}</td>
              <td class="text-center text-primary mono-font fs-6">${student.totalMarks}</td>
              <td class="text-center"><span class="grade-badge ${window.getGradeBadgeClass(student.grade)}">${student.grade}</span></td>
              <td class="text-center">
                ${isPass
                  ? '<span class="badge-pass">Pass</span>'
                  : '<span class="badge-fail">Fail / Backlog</span>'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- Final Evaluation Summary Cards -->
      <div class="row g-3 mb-4">
        <div class="col-md-3 col-6">
          <div class="p-3 border rounded text-center bg-light">
            <div class="text-muted fs-8 fw-semibold">Total Marks</div>
            <div class="fs-5 fw-bold text-dark mono-font">${student.totalMarks} <span class="fs-7 text-muted">/ ${calculatedMaxMarks}</span></div>
          </div>
        </div>
        <div class="col-md-3 col-6">
          <div class="p-3 border rounded text-center bg-light">
            <div class="text-muted fs-8 fw-semibold">Percentage</div>
            <div class="fs-5 fw-bold text-primary mono-font">${student.percentage}%</div>
          </div>
        </div>
        <div class="col-md-3 col-6">
          <div class="p-3 border rounded text-center bg-light">
            <div class="text-muted fs-8 fw-semibold mb-1">Overall Grade</div>
            <div>
              <span class="grade-badge ${window.getGradeBadgeClass(student.grade)}">${student.grade}</span>
            </div>
          </div>
        </div>
        <div class="col-md-3 col-6">
          <div class="p-3 border rounded text-center ${isPass ? 'bg-success-subtle border-success-subtle' : 'bg-danger-subtle border-danger-subtle'}">
            <div class="fs-8 fw-semibold ${isPass ? 'text-success' : 'text-danger'}">Final Result</div>
            <div class="fs-5 fw-bold ${isPass ? 'text-success' : 'text-danger'}">
              ${isPass ? 'PASSED' : 'FAIL / BACKLOG'}
            </div>
          </div>
        </div>
      </div>

      ${backlogDiagnosticHtml}
      ${remarksSectionHtml}

      <!-- Grading Scale Reference Legend -->
      <div class="p-3 bg-light rounded border mb-4 fs-8 text-muted">
        <span class="fw-bold text-dark me-2">Grading Scale:</span>
        <span class="mono-font">90–100% A+</span> &middot;
        <span class="mono-font">80–89% A</span> &middot;
        <span class="mono-font">70–79% B+</span> &middot;
        <span class="mono-font">60–69% B</span> &middot;
        <span class="mono-font">50–59% C</span> &middot;
        <span class="mono-font">35–49% D</span> &middot;
        <span class="text-danger fw-semibold">&lt;35% in any subject: Fail / Backlog</span>
      </div>

      <!-- Date and Signature Footers -->
      <div class="row pt-4 mt-4 border-top align-items-end text-center">
        <div class="col-4">
          <p class="fs-8 text-muted mb-1">Date of Issue: <strong class="text-dark">${currentDate}</strong></p>
          <div class="border-top border-dark-subtle pt-1 small fw-semibold text-dark">Class Advisor</div>
        </div>
        <div class="col-4">
          <div class="text-muted fs-8 mb-1"><i class="bi bi-patch-check-fill text-success me-1"></i>Verified Digital Record</div>
          <div class="border-top border-dark-subtle pt-1 small fw-semibold text-dark">Head of Department</div>
        </div>
        <div class="col-4">
          <p class="fs-8 text-muted mb-1">Authorized Signatory</p>
          <div class="border-top border-dark-subtle pt-1 small fw-semibold text-dark">Controller of Examinations</div>
        </div>
      </div>
    </div>
  `;

  container.innerHTML = marksheetHtml;

  // Wire teacher remark save handler
  const saveRemarkBtn = document.getElementById('btnSaveTeacherRemark');
  if (saveRemarkBtn && isTeacherUser) {
    saveRemarkBtn.addEventListener('click', () => {
      const input = document.getElementById('teacherRemarkInput');
      const display = document.getElementById('marksheetRemarkDisplay');
      const val = input ? input.value.trim() : '';
      if (window.saveTeacherRemarks) {
        window.saveTeacherRemarks(student.rollNo, val);
      }
      if (display) {
        display.textContent = val || 'No additional remarks recorded.';
        display.className = val ? 'text-dark' : 'text-muted fst-italic';
      }
      if (window.displayAlert) {
        window.displayAlert('Faculty remark saved to marksheet.', 'success');
      }
    });
  }
}

/**
 * Print result marksheet
 */
function printMarksheet() {
  window.print();
}

window.loadIndividualStudentResult = loadIndividualStudentResult;
window.printMarksheet = printMarksheet;
