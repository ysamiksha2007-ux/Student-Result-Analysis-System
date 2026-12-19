/**
 * Student Result Analysis System
 * analysis.js - Generates statistical metrics and interactive Chart.js visualizations
 */

let passFailChartInstance = null;
let studentWiseChartInstance = null;
let subjectAvgChartInstance = null;
let gradeDistChartInstance = null;

let filtersInitialized = false;

// Apply cohesive institutional typography to Chart.js
if (typeof Chart !== 'undefined' && Chart.defaults) {
  Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
  Chart.defaults.color = '#475569';
}

const TOOLTIP_STYLE = {
  backgroundColor: '#0f172a',
  titleColor: '#f8fafc',
  bodyColor: '#e2e8f0',
  padding: 10,
  cornerRadius: 8,
  displayColors: true
};

document.addEventListener('DOMContentLoaded', () => {
  initAnalysisDashboard();
});

window.addEventListener('appReady', () => {
  initAnalysisDashboard();
});

window.addEventListener('studentsUpdated', () => {
  initAnalysisDashboard();
});

/**
 * Main dashboard initialization function.
 * Computes all aggregate stats and triggers chart rendering.
 */
function initAnalysisDashboard() {
  const students = window.getStudents();
  const isStudentUser = window.isStudent ? window.isStudent() : false;
  const pageTitle = document.getElementById('analysisPageTitle');
  const pageSub = document.getElementById('analysisPageSubtitle');
  if (isStudentUser) {
    if (pageTitle) pageTitle.textContent = 'My Performance Summary';
    if (pageSub) pageSub.textContent = 'Personal subject breakdown and grade summary for your verified records.';
  }

  populateClassFilterOptions(students);
  updateDashboardViews();

  if (!filtersInitialized) {
    filtersInitialized = true;
    const classFilter = document.getElementById('analysisClassFilter');
    if (classFilter) {
      classFilter.addEventListener('change', () => {
        updateDashboardViews();
      });
    }

    const semFilter = document.getElementById('analysisSemesterFilter');
    if (semFilter) {
      semFilter.addEventListener('change', () => {
        updateDashboardViews();
      });
    }
  }
}

/**
 * Populates class filter dropdown dynamically based on saved student records
 */
function populateClassFilterOptions(students) {
  const classFilter = document.getElementById('analysisClassFilter');
  if (!classFilter) return;

  const currentVal = classFilter.value;
  const classes = Array.from(new Set(students.map(s => s.className).filter(Boolean)));

  let optionsHtml = `<option value="all">All Classes</option>`;
  classes.forEach(cls => {
    optionsHtml += `<option value="${cls}">${cls}</option>`;
  });

  classFilter.innerHTML = optionsHtml;
  if (classes.includes(currentVal)) {
    classFilter.value = currentVal;
  }
}

/**
 * Filter students based on currently selected class and semester filters
 */
function getFilteredStudentsForAnalysis() {
  const allStudents = window.getStudents();
  const classFilter = document.getElementById('analysisClassFilter');
  const semesterFilter = document.getElementById('analysisSemesterFilter');
  const selectedClass = classFilter ? classFilter.value : 'all';
  const selectedSemester = semesterFilter ? semesterFilter.value : 'all';

  return allStudents.filter(s => {
    const matchClass = selectedClass === 'all' || s.className === selectedClass;
    const matchSemester = selectedSemester === 'all' || s.semester === selectedSemester;
    return matchClass && matchSemester;
  });
}

/**
 * Calculate statistical aggregates and re-render charts & metrics cards
 */
function updateDashboardViews() {
  const students = getFilteredStudentsForAnalysis();

  const total = students.length;
  let passed = 0;
  let failed = 0;
  let totalPercentageSum = 0;
  let highestPercentage = 0;
  let topStudent = null;

  const gradeCounts = {
    'A+': 0,
    'A': 0,
    'B+': 0,
    'B': 0,
    'C': 0,
    'D': 0,
    'Fail': 0
  };

  const subjectTotals = {};
  const subjectCounts = {};
  const subjectMaxes = {};
  const subjectTypes = {};

  students.forEach(student => {
    const isPass = student.result && student.result.toLowerCase() === 'pass';
    if (isPass) {
      passed++;
    } else {
      failed++;
    }

    const pct = Number(student.percentage) || 0;
    totalPercentageSum += pct;

    if (pct > highestPercentage) {
      highestPercentage = pct;
      topStudent = student;
    }

    const grade = student.grade || (isPass ? 'Pass' : 'Fail');
    if (gradeCounts[grade] !== undefined) {
      gradeCounts[grade]++;
    } else if (!isPass) {
      gradeCounts['Fail']++;
    }

    if (Array.isArray(student.subjects)) {
      student.subjects.forEach(sub => {
        if (!sub || !sub.name) return;
        const subName = sub.name;
        if (!subjectTotals[subName]) {
          subjectTotals[subName] = 0;
          subjectCounts[subName] = 0;
          subjectMaxes[subName] = Number(sub.maxMarks) || 100;
          subjectTypes[subName] = sub.type || (subName.toLowerCase().includes('practical') ? 'Practical' : 'Theory');
        }
        subjectTotals[subName] += Number(sub.marks) || 0;
        subjectCounts[subName]++;
      });
    }
  });

  const passRate = total > 0 ? ((passed / total) * 100).toFixed(1) : '0';
  const averagePercentage = total > 0 ? (totalPercentageSum / total).toFixed(1) : '0';

  updateDomElementText('statTotalStudents', total);
  updateDomElementText('statPassedStudents', passed);
  updateDomElementText('statFailedStudents', failed);
  updateDomElementText('statPassRate', `${passRate}%`);
  updateDomElementText('statClassAverage', `${averagePercentage}%`);
  updateDomElementText('statHighestScore', total > 0 ? `${highestPercentage}%` : 'N/A');
  updateDomElementText('statTopperName', topStudent ? `${topStudent.name} (${topStudent.rollNo})` : 'No records yet');

  updateBatchMarksProgress(students);

  renderPassFailChart(passed, failed);
  renderStudentWisePercentageChart(students);
  renderSubjectAveragesChart(subjectTotals, subjectCounts, subjectMaxes, subjectTypes);
  renderGradeDistributionChart(gradeCounts);
  renderMeritListTable(students);
}

/**
 * Updates the Teacher's batch marks entry completion progress bar
 */
function updateBatchMarksProgress(students) {
  const bar = document.getElementById('batchMarksProgressBar');
  if (!bar) return;

  const classFilter = document.getElementById('analysisClassFilter');
  const semesterFilter = document.getElementById('analysisSemesterFilter');
  const selectedClass = classFilter && classFilter.value !== 'all' ? classFilter.value : 'All Classes';
  const selectedSemester = semesterFilter && semesterFilter.value !== 'all' ? semesterFilter.value : 'All Semesters';

  const stats = window.computeBatchMarksCompletion
    ? window.computeBatchMarksCompletion(students)
    : { totalCount: students.length, completedCount: students.length, pendingCount: 0, percentage: students.length > 0 ? 100 : 0, pendingStudents: [] };

  updateDomElementText('batchProgressLabel', `${selectedClass} · ${selectedSemester}`);
  updateDomElementText('batchProgressTotalCount', stats.totalCount);
  updateDomElementText('batchProgressCompleteCount', stats.completedCount);
  updateDomElementText('batchProgressPendingCount', stats.pendingCount);

  const pctBadgeEl = document.getElementById('batchProgressPctBadge');
  if (pctBadgeEl) {
    pctBadgeEl.textContent = `${stats.completedCount} / ${stats.totalCount} (${stats.percentage}%)`;
    pctBadgeEl.className = `fw-bold mono-font ms-2 ${
      stats.percentage === 100 && stats.totalCount > 0 ? 'text-success' : stats.percentage >= 50 ? 'text-primary' : 'text-warning'
    }`;
  }

  bar.style.width = `${stats.percentage}%`;
  bar.setAttribute('aria-valuenow', String(stats.percentage));
  bar.className = `progress-bar ${
    stats.percentage === 100 && stats.totalCount > 0 ? 'bg-success' : stats.percentage >= 50 ? 'bg-primary' : 'bg-warning'
  }`;

  const subtextEl = document.getElementById('batchProgressSubtext');
  if (subtextEl) {
    if (stats.totalCount === 0) {
      subtextEl.textContent = 'No students found in the selected batch.';
    } else if (stats.pendingCount === 0) {
      subtextEl.innerHTML = `<span class="text-success fw-semibold"><i class="bi bi-check-circle-fill me-1"></i>Batch Complete:</span> All ${stats.totalCount} students in this batch have fully entered result marks.`;
    } else {
      subtextEl.innerHTML = `<span class="text-dark fw-semibold">${stats.completedCount}</span> completed &middot; <span class="text-warning fw-semibold">${stats.pendingCount} pending</span> marks entry in this batch.`;
    }
  }

  const pendingWrapper = document.getElementById('batchPendingListWrapper');
  const pendingList = document.getElementById('batchPendingList');
  if (pendingWrapper && pendingList) {
    if (stats.pendingStudents && stats.pendingStudents.length > 0) {
      pendingWrapper.classList.remove('d-none');
      const preview = stats.pendingStudents.slice(0, 5);
      pendingList.innerHTML = preview.map(st => `
        <a href="students.html?edit=${encodeURIComponent(st.id)}" class="btn btn-outline-secondary btn-sm">
          <span class="mono-font text-primary">${st.rollNo}</span>
          <span>${st.name}</span>
          <i class="bi bi-pencil ms-1"></i>
        </a>
      `).join('') + (stats.pendingStudents.length > 5 ? `<a href="students.html" class="btn btn-light btn-sm">+${stats.pendingStudents.length - 5} more</a>` : '');
    } else {
      pendingWrapper.classList.add('d-none');
      pendingList.innerHTML = '';
    }
  }
}

function updateDomElementText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

/**
 * Chart 1: Doughnut Chart - Passed vs Failed Students
 */
function renderPassFailChart(passed, failed) {
  const canvas = document.getElementById('passFailChart');
  if (!canvas) return;

  if (passFailChartInstance) {
    passFailChartInstance.destroy();
  }

  const hasData = (passed + failed) > 0;
  const dataValues = hasData ? [passed, failed] : [1];
  const bgColors = hasData ? ['#059669', '#dc2626'] : ['#e2e8f0'];
  const labels = hasData ? ['Passed', 'Fail / Backlog'] : ['No Data'];

  const ctx = canvas.getContext('2d');
  passFailChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: dataValues,
        backgroundColor: bgColors,
        borderWidth: 2,
        borderColor: '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            boxWidth: 12,
            padding: 16,
            font: { size: 12, weight: '600' }
          }
        },
        tooltip: {
          ...TOOLTIP_STYLE,
          enabled: hasData,
          callbacks: {
            label: function(context) {
              const total = passed + failed;
              const count = context.raw;
              const pct = total > 0 ? ((count / total) * 100).toFixed(1) : 0;
              return ` ${context.label}: ${count} (${pct}%)`;
            }
          }
        }
      },
      cutout: '66%'
    }
  });
}

/**
 * Chart 2: Bar Chart - Student-wise Percentage
 */
function renderStudentWisePercentageChart(students) {
  const canvas = document.getElementById('studentWiseChart');
  if (!canvas) return;

  if (studentWiseChartInstance) {
    studentWiseChartInstance.destroy();
  }

  const displayStudents = students.slice(0, 16);
  const labels = displayStudents.map(s => s.name.split(' ')[0] + ` (${s.rollNo.slice(-3)})`);
  const percentages = displayStudents.map(s => s.percentage);
  const barColors = displayStudents.map(s => s.result.toLowerCase() === 'pass' ? '#2563eb' : '#dc2626');

  const ctx = canvas.getContext('2d');
  studentWiseChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels.length > 0 ? labels : ['No Students'],
      datasets: [{
        label: 'Percentage (%)',
        data: percentages.length > 0 ? percentages : [0],
        backgroundColor: barColors.length > 0 ? barColors : ['#cbd5e1'],
        borderRadius: 5,
        borderSkipped: false,
        maxBarThickness: 32
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          max: 100,
          ticks: {
            callback: value => `${value}%`,
            font: { size: 11 }
          },
          grid: { color: '#f1f5f9' }
        },
        x: {
          grid: { display: false },
          ticks: {
            font: { size: 11 }
          }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...TOOLTIP_STYLE,
          callbacks: {
            title: context => {
              const idx = context[0]?.dataIndex ?? 0;
              const st = displayStudents[idx];
              return st ? `${st.name} (${st.rollNo})` : context[0].label;
            },
            label: context => ` Aggregate Score: ${context.raw}%`
          }
        }
      }
    }
  });
}

/**
 * Chart 3: Subject-wise Average Marks
 */
function renderSubjectAveragesChart(subjectTotals, subjectCounts, subjectMaxes = {}, subjectTypes = {}) {
  const canvas = document.getElementById('subjectAvgChart');
  if (!canvas) return;

  if (subjectAvgChartInstance) {
    subjectAvgChartInstance.destroy();
  }

  const subjectNames = Object.keys(subjectTotals);
  const averages = subjectNames.map(name => {
    const total = subjectTotals[name];
    const count = subjectCounts[name];
    return count > 0 ? parseFloat((total / count).toFixed(1)) : 0;
  });

  const barColors = subjectNames.map(name => {
    const type = subjectTypes[name] || 'Theory';
    return type === 'Practical' ? '#059669' : '#0284c7';
  });

  const ctx = canvas.getContext('2d');
  subjectAvgChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: subjectNames.length > 0 ? subjectNames.map(n => n.length > 18 ? n.substring(0, 16) + '…' : n) : ['No Subjects'],
      datasets: [{
        label: 'Average Score',
        data: averages.length > 0 ? averages : [0],
        backgroundColor: barColors.length > 0 ? barColors : ['#cbd5e1'],
        borderRadius: 5,
        maxBarThickness: 32
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          max: 100,
          grid: { color: '#f1f5f9' },
          ticks: { font: { size: 11 } }
        },
        x: {
          grid: { display: false },
          ticks: { font: { size: 11 } }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...TOOLTIP_STYLE,
          callbacks: {
            title: context => {
              const full = subjectNames[context[0].dataIndex] || context[0].label;
              const type = subjectTypes[full] || 'Theory';
              return `${full} (${type})`;
            },
            label: context => {
              const full = subjectNames[context.dataIndex] || context.label;
              const maxM = subjectMaxes[full] || 100;
              return ` Batch Average: ${context.raw} / ${maxM} marks`;
            }
          }
        }
      }
    }
  });
}

/**
 * Chart 4: Grade Distribution Chart
 */
function renderGradeDistributionChart(gradeCounts) {
  const canvas = document.getElementById('gradeDistChart');
  if (!canvas) return;

  if (gradeDistChartInstance) {
    gradeDistChartInstance.destroy();
  }

  const grades = ['A+', 'A', 'B+', 'B', 'C', 'D', 'Fail'];
  const counts = grades.map(g => gradeCounts[g] || 0);
  const colors = [
    '#059669',
    '#2563eb',
    '#0284c7',
    '#64748b',
    '#d97706',
    '#eab308',
    '#dc2626'
  ];

  const ctx = canvas.getContext('2d');
  gradeDistChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: grades,
      datasets: [{
        label: 'Students',
        data: counts,
        backgroundColor: colors,
        borderRadius: 5,
        maxBarThickness: 36
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          ticks: { stepSize: 1, font: { size: 11 } },
          grid: { color: '#f1f5f9' }
        },
        x: {
          grid: { display: false },
          ticks: { font: { size: 11, weight: '600' } }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: TOOLTIP_STYLE
      }
    }
  });
}

/**
 * Renders Top Rankers Merit List table on the dashboard
 */
function renderMeritListTable(students) {
  const meritTbody = document.getElementById('meritListBody');
  if (!meritTbody) return;

  const passedStudents = students
    .filter(s => (s.result || '').toLowerCase() === 'pass')
    .sort((a, b) => b.percentage - a.percentage)
    .slice(0, 5);

  if (passedStudents.length === 0) {
    meritTbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted py-4">No passing student records available in the selected batch.</td></tr>`;
    return;
  }

  let html = '';
  passedStudents.forEach((student, idx) => {
    const rankNum = String(idx + 1).padStart(2, '0');
    const rankClass = idx === 0 ? 'rank-1' : idx === 1 ? 'rank-2' : idx === 2 ? 'rank-3' : '';

    html += `
      <tr>
        <td><span class="rank-number ${rankClass}">${rankNum}</span></td>
        <td>
          <a href="result.html?id=${encodeURIComponent(student.id || student.rollNo)}" class="fw-semibold text-dark text-decoration-none">
            ${student.name}
          </a>
          <div class="text-muted fs-8">${student.className} &middot; ${student.semester}</div>
        </td>
        <td class="text-primary fw-semibold mono-font">${student.rollNo}</td>
        <td><span class="grade-badge ${window.getGradeBadgeClass(student.grade)}">${student.grade}</span></td>
        <td class="text-end fw-bold text-success mono-font">${student.percentage}%</td>
      </tr>
    `;
  });

  meritTbody.innerHTML = html;
}

window.initAnalysisDashboard = initAnalysisDashboard;
window.updateDashboardViews = updateDashboardViews;
