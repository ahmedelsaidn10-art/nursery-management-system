import '../../../css/input.css';
import '../../../css/pages/attendance.css';
import { getCurrentUser } from '../../services/auth.service.js';
import { listChildren, listChildClassrooms } from '../../services/children.service.js';
import { listAttendance, updateAttendance, markAttendancePresent } from '../../services/attendance.service.js';
import { listTeachers } from '../../services/teachers.service.js';
import { renderDashboardLayout, initializeDashboardLayout } from '../../layouts/dashboard-layout.js';
import { renderIcon } from '../../components/icon.js';
import { applySavedTheme } from '../../components/theme-toggle.js';
import { canViewPage, normalizeRole } from '../../utils/permissions.js';
import { escapeHTML } from '../../utils/helpers.js';

applySavedTheme();
const app = document.querySelector('#app');
const icon = (name, className = '') => renderIcon(name, className);
const number = (value) => new Intl.NumberFormat('en-US').format(value);
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const state = { user: null, role: null, children: [], classrooms: [], attendance: [], date: today(), query: '', classroomId: 'all', status: 'all', assignedClassIds: [] };

function canEditAttendance() {
  if (state.date !== today()) return false;
  if (state.role === 'Admin') return true;
  return ['Employee', 'Teacher'].includes(state.role) && Boolean(state.user?.canMarkAttendance);
}

function attendancePermissionNotice() {
  if (!['Employee', 'Teacher'].includes(state.role) || state.user?.canMarkAttendance) return '';
  return '<div class="attendance-notice">\u062d\u0633\u0627\u0628\u0643 \u063a\u064a\u0631 \u0645\u0635\u0631\u062d \u0644\u0647 \u0628\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062d\u0636\u0648\u0631 \u0648\u0627\u0644\u063a\u064a\u0627\u0628. \u0627\u0637\u0644\u0628 \u0645\u0646 \u0645\u062f\u064a\u0631 \u0627\u0644\u0646\u0638\u0627\u0645 \u062a\u0641\u0639\u064a\u0644 \u0627\u0644\u0635\u0644\u0627\u062d\u064a\u0629 \u0644\u062d\u0633\u0627\u0628\u0643.</div>';
}

function scopedChildren() {
  if (state.role !== 'Teacher') return state.children;
  return state.children.filter((child) => state.assignedClassIds.includes(child.classroomId));
}

function childStatus(childId) {
  return state.attendance.find((record) => record.childId === childId)?.status ?? 'unrecorded';
}

function className(id) {
  return state.classrooms.find((item) => item.id === id)?.name ?? 'فصل غير محدد';
}

function visibleChildren() {
  const query = state.query.trim().toLocaleLowerCase('ar');
  return scopedChildren().filter((child) => {
    if (state.classroomId !== 'all' && child.classroomId !== state.classroomId) return false;
    if (state.status !== 'all' && childStatus(child.id) !== state.status) return false;
    return `${child.name} ${child.guardianName} ${className(child.classroomId)}`.toLocaleLowerCase('ar').includes(query);
  });
}

function statusLabel(status) {
  return status === 'present' ? 'حاضر' : status === 'absent' ? 'غائب' : 'لم يسجل';
}

function card(child) {
  const status = childStatus(child.id);
  return `<article class="attendance-child-card" data-status="${status}">
    <header class="attendance-child-header"><span class="attendance-avatar">${escapeHTML(child.name.slice(0, 1))}</span><div class="attendance-child-heading"><h3>${escapeHTML(child.name)}</h3><span>${escapeHTML(className(child.classroomId))}</span></div><span class="attendance-status ${status}"><i></i>${statusLabel(status)}</span></header>
    <div class="attendance-guardian"><span>${icon('userPlus')} ولي الأمر</span><strong>${escapeHTML(child.guardianName || 'غير مسجل')}</strong></div>
    <div class="attendance-actions"><button type="button" class="attendance-mark present ${status === 'present' ? 'selected' : ''}" ${canEditAttendance() ? '' : 'disabled'} data-attendance="present" data-child-id="${escapeHTML(child.id)}" aria-pressed="${status === 'present'}">${icon('check')} حاضر</button><button type="button" class="attendance-mark absent ${status === 'absent' ? 'selected' : ''}" ${canEditAttendance() ? '' : 'disabled'} data-attendance="absent" data-child-id="${escapeHTML(child.id)}" aria-pressed="${status === 'absent'}">${icon('close')} غائب</button></div>
  </article>`;
}

function pageContent() {
  const teacher = state.role === 'Teacher';
  const classes = teacher ? state.classrooms.filter((item) => state.assignedClassIds.includes(item.id)) : state.classrooms;
  const editNotice = state.date !== today()
    ? '<div class="attendance-notice">\u062a\u0642\u062f\u0631 \u062a\u0639\u0631\u0636 \u0627\u0644\u0633\u062c\u0644\u0627\u062a \u0627\u0644\u0633\u0627\u0628\u0642\u0629 \u0644\u0644\u0645\u0631\u0627\u062c\u0639\u0629\u060c \u0648\u0644\u0627 \u064a\u0645\u0643\u0646 \u062a\u0639\u062f\u064a\u0644\u0647\u0627.</div>'
    : attendancePermissionNotice();
  const dateLabel = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${state.date}T12:00:00`));
  return `<div class="attendance-page">
    <section class="attendance-intro"><div><div class="attendance-breadcrumb">إدارة النظام ${icon('chevronLeft')} <strong>الحضور والغياب</strong></div><div class="attendance-title-row"><h1>الحضور والغياب</h1><span class="attendance-live-pill">تسجيل يومي</span></div><p>تابع حضور الأطفال وسجل الحالة لكل طفل حسب التاريخ والفصل.</p></div><label class="attendance-date-pill">${icon('calendar')}<span data-date-label>${dateLabel}</span><input type="date" value="${state.date}" max="${today()}" data-date aria-label="تاريخ الحضور"></label></section>
    ${teacher ? '<div class="attendance-notice">' + icon('lock') + '<span>تظهر لك سجلات الأطفال في الفصول المسندة إليك فقط.</span></div>' : ''}
    <div data-edit-notice>${editNotice}</div>
    <section class="attendance-stats" aria-label="ملخص الحضور"><article class="attendance-stat total"><span>${icon('child')}</span><div><small>إجمالي الأطفال</small><strong data-kpi="total">0</strong></div></article><article class="attendance-stat present"><span>${icon('checkin')}</span><div><small>الحاضرون</small><strong data-kpi="present">0</strong><em data-percent="present">0٪</em></div></article><article class="attendance-stat absent"><span>${icon('absent')}</span><div><small>الغائبون</small><strong data-kpi="absent">0</strong><em data-percent="absent">0٪</em></div></article><article class="attendance-stat unrecorded"><span>${icon('clock')}</span><div><small>لم يتم التسجيل</small><strong data-kpi="unrecorded">0</strong><em data-percent="unrecorded">0٪</em></div></article></section>
    <section class="attendance-toolbar"><label class="attendance-search">${icon('search')}<input type="search" data-search placeholder="ابحث باسم الطفل أو ولي الأمر" aria-label="ابحث عن طفل"></label><label class="attendance-select"><span class="sr-only">الفصل الدراسي</span><select data-class-filter aria-label="الفصل الدراسي"><option value="all">جميع الفصول</option>${classes.map((item) => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)}</option>`).join('')}</select>${icon('expand')}</label><label class="attendance-select"><span class="sr-only">حالة الحضور</span><select data-status-filter aria-label="حالة الحضور"><option value="all">كل الحالات</option><option value="present">حاضر</option><option value="absent">غائب</option><option value="unrecorded">لم يسجل</option></select>${icon('expand')}</label><button class="attendance-reset" type="button" data-reset>${icon('refresh')} إعادة التعيين</button></section>
    <section class="attendance-list-section"><div class="attendance-list-heading"><div><span>سجل اليوم</span><h2>قائمة الأطفال <b data-visible-count>0</b></h2></div><button class="attendance-mark-all" type="button" data-mark-all ${canEditAttendance() ? '' : 'disabled'}>${icon('check')} تحديد الظاهرين كحاضرين</button></div><div class="attendance-grid" data-grid></div><div class="attendance-empty" data-empty hidden>${icon('search')}<strong>لا توجد نتائج مطابقة</strong><span>جرّب تغيير البحث أو الفلاتر.</span></div></section>
    <section class="attendance-progress"><div><span class="attendance-progress-icon">${icon('trend')}</span><div><strong>اكتمال تسجيل الحضور</strong><small>نسبة الأطفال الذين تم تسجيل حالتهم لهذا اليوم</small></div></div><div class="attendance-progress-bar"><div><span><b data-completion>0٪</b></span><i><em data-progress></em></i></div><button type="button" data-print>${icon('attendance')} طباعة التقرير</button></div></section>
  </div>`;
}

function updateSummary() {
  const children = scopedChildren();
  const counts = { total: children.length, present: 0, absent: 0, unrecorded: 0 };
  for (const child of children) counts[childStatus(child.id)] += 1;
  for (const key of ['total', 'present', 'absent', 'unrecorded']) document.querySelector(`[data-kpi="${key}"]`).textContent = number(counts[key]);
  for (const key of ['present', 'absent', 'unrecorded']) document.querySelector(`[data-percent="${key}"]`).textContent = `${number(counts.total ? Math.round(counts[key] / counts.total * 100) : 0)}٪`;
  const completion = counts.total ? Math.round((counts.total - counts.unrecorded) / counts.total * 100) : 0;
  document.querySelector('[data-completion]').textContent = `${number(completion)}٪`;
  document.querySelector('[data-progress]').style.width = `${completion}%`;
}

function renderCards() {
  const children = visibleChildren();
  const notice = document.querySelector('[data-edit-notice]');
  if (notice) {
    notice.innerHTML = state.date !== today()
      ? '<div class="attendance-notice">\u062a\u0642\u062f\u0631 \u062a\u0639\u0631\u0636 \u0627\u0644\u0633\u062c\u0644\u0627\u062a \u0627\u0644\u0633\u0627\u0628\u0642\u0629 \u0644\u0644\u0645\u0631\u0627\u062c\u0639\u0629\u060c \u0648\u0644\u0627 \u064a\u0645\u0643\u0646 \u062a\u0639\u062f\u064a\u0644\u0647\u0627.</div>'
      : attendancePermissionNotice();
    notice.hidden = !notice.innerHTML;
  }
  const grid = document.querySelector('[data-grid]');
  grid.innerHTML = children.map(card).join('');
  grid.hidden = children.length === 0;
  document.querySelector('[data-mark-all]').disabled = !canEditAttendance();
  document.querySelector('[data-empty]').hidden = children.length !== 0;
  document.querySelector('[data-visible-count]').textContent = number(children.length);
  updateSummary();
}

async function refreshAttendance() {
  state.attendance = await listAttendance(state.date);
  renderCards();
}

function initializePage() {
  initializeDashboardLayout();
  document.querySelector('[data-search]').addEventListener('input', (event) => { state.query = event.target.value; renderCards(); });
  document.querySelector('[data-class-filter]').addEventListener('change', (event) => { state.classroomId = event.target.value; renderCards(); });
  document.querySelector('[data-status-filter]').addEventListener('change', (event) => { state.status = event.target.value; renderCards(); });
  document.querySelector('[data-reset]').addEventListener('click', () => {
    state.query = ''; state.classroomId = 'all'; state.status = 'all';
    document.querySelector('[data-search]').value = '';
    document.querySelector('[data-class-filter]').value = 'all';
    document.querySelector('[data-status-filter]').value = 'all';
    renderCards();
  });
  document.querySelector('[data-date]').addEventListener('change', async (event) => {
    if (!event.target.value) return;
    state.date = event.target.value;
    document.querySelector('[data-date-label]').textContent = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${state.date}T12:00:00`));
    await refreshAttendance();
  });
  document.querySelector('[data-grid]').addEventListener('click', async (event) => {
    const button = event.target.closest('[data-attendance]');
    if (!button || !canEditAttendance()) return;
    button.disabled = true;
    try {
      await updateAttendance(state.date, button.dataset.childId, button.dataset.attendance);
      await refreshAttendance();
    } catch (error) { console.error('Could not update attendance', error); }
  });
  document.querySelector('[data-mark-all]').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    if (!canEditAttendance()) return;
    button.disabled = true;
    try {
      const childIds = visibleChildren().map((child) => child.id);
      if (!childIds.length) return;
      await markAttendancePresent(state.date, childIds);
      await refreshAttendance();
    } catch (error) { console.error('Could not mark attendance', error); }
    finally { button.disabled = false; }
  });
  document.querySelector('[data-print]').addEventListener('click', () => window.print());
}

async function loadPage() {
  try {
    state.user = await getCurrentUser();
    state.role = normalizeRole(state.user.role);
    [state.children, state.classrooms] = await Promise.all([listChildren(), listChildClassrooms()]);
    if (state.role === 'Teacher') {
      state.assignedClassIds = state.user.assignedClassIds ?? state.user.assignedClasses?.map((item) => typeof item === 'string' ? item : item.id) ?? [];
      if (!state.assignedClassIds.length && state.user.id) {
        const teachers = await listTeachers();
        const teacher = teachers.find((item) => item.id === state.user.id || item.email === state.user.email);
        const classroom = state.classrooms.find((item) => item.name === teacher?.classroom.split(' (')[0]);
        if (classroom) state.assignedClassIds = [classroom.id];
      }
    }
    const allowed = canViewPage(state.role, 'attendance');
    const content = allowed ? pageContent() : '<section class="attendance-denied"><h1>لا تملك صلاحية الوصول لهذه الصفحة</h1><p>تواصل مع مدير النظام لمعرفة صلاحيات حسابك.</p><a href="/pages/dashboard.html">العودة إلى لوحة التحكم</a></section>';
    app.innerHTML = renderDashboardLayout({ user: state.user, date: state.date, activePage: 'attendance', content });
    initializeDashboardLayout();
    if (!allowed) return;
    state.attendance = await listAttendance(state.date);
    renderCards();
    initializePage();
  } catch (error) {
    console.error('Could not load attendance page', error);
    app.innerHTML = '<main class="load-error"><h1>تعذر تحميل صفحة الحضور</h1><p>حاول تحديث الصفحة بعد قليل.</p><button onclick="location.reload()">إعادة المحاولة</button></main>';
  }
}

loadPage();
