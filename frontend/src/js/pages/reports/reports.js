import '../../../css/input.css';
import '../../../css/pages/reports.css';
import { getCurrentUser } from '../../services/auth.service.js';
import { getReportData } from '../../services/reports.service.js';
import { renderDashboardLayout, initializeDashboardLayout } from '../../layouts/dashboard-layout.js';
import { renderIcon } from '../../components/icon.js';
import { canViewPage, normalizeRole } from '../../utils/permissions.js';
import { escapeHTML } from '../../utils/helpers.js';

const app = document.querySelector('#app');
const icon = (name, className = '') => renderIcon(name, className);
const number = (value) => new Intl.NumberFormat('en-US').format(value);
const dateToISO = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const currentDate = () => dateToISO(new Date());
const monthStart = () => `${currentDate().slice(0, 7)}-01`;
const weekStart = () => {
  const date = new Date();
  date.setDate(date.getDate() - 6);
  return dateToISO(date);
};

const state = { user: null, role: null, startDate: monthStart(), endDate: currentDate(), data: null, loading: false };

function formatDate(date) {
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'short' }).format(new Date(`${date}T12:00:00`));
}

function formattedRange() {
  return `${new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${state.startDate}T12:00:00`))} – ${new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${state.endDate}T12:00:00`))}`;
}

function pageContent() {
  return `<div class="reports-page">
    <section class="reports-intro"><div><div class="reports-breadcrumb">إدارة النظام ${icon('chevronLeft')} <strong>التقارير والإحصائيات</strong></div><h1>التقارير والإحصائيات</h1><p>نظرة شاملة على بيانات الأطفال والفصول وسجلات الحضور والغياب.</p></div><span class="reports-admin-badge">${icon('badge')} متاحة للمدير</span></section>
    <section class="reports-filter-panel"><div class="reports-presets" role="group" aria-label="فترات سريعة"><button type="button" data-preset="today">اليوم</button><button type="button" data-preset="week">آخر 7 أيام</button><button type="button" data-preset="month" class="active">هذا الشهر</button></div><form class="reports-filter-form" data-filter-form><label>من تاريخ<input type="date" data-start value="${state.startDate}" required></label><label>إلى تاريخ<input type="date" data-end value="${state.endDate}" required></label><div class="reports-filter-actions"><button class="reports-apply" type="submit" data-apply>${icon('refresh')}<span>تطبيق الفترة</span></button><button class="reports-print" type="button" data-print>${icon('attendance')} طباعة التقرير</button></div></form><p class="reports-filter-error" data-filter-error role="alert" hidden></p></section>
    <div class="reports-range-caption">نتائج الفترة: <strong data-range-label>${formattedRange()}</strong></div>
    <section class="reports-kpis" aria-label="ملخص التقارير"><article class="report-kpi children"><div class="report-kpi-top"><span>إجمالي الأطفال</span><i>${icon('child')}</i></div><strong data-kpi="children">—</strong><small>الأطفال المسجلون حاليًا</small></article><article class="report-kpi present"><div class="report-kpi-top"><span>إجمالي الحضور</span><i>${icon('checkin')}</i></div><strong data-kpi="present">—</strong><small>سجلات حضور في الفترة</small></article><article class="report-kpi absent"><div class="report-kpi-top"><span>إجمالي الغياب</span><i>${icon('absent')}</i></div><strong data-kpi="absent">—</strong><small>سجلات غياب في الفترة</small></article><article class="report-kpi rate"><div class="report-kpi-top"><span>نسبة الحضور</span><i>${icon('chart')}</i></div><strong data-kpi="rate">—</strong><small>من السجلات المسجلة فقط</small></article></section>
    <div class="reports-section-title"><div><span>تحليل الحضور</span><h2>سجلات الحضور والغياب</h2></div><span class="reports-period-chip">${icon('calendar')} <b data-period-chip>${formattedRange()}</b></span></div>
    <section class="reports-chart-grid"><article class="reports-panel trend-panel"><header><div><h3>الحضور والغياب خلال الفترة</h3><p>عدد سجلات الحضور والغياب لكل يوم مسجل</p></div><div class="reports-legend"><span><i class="legend-present"></i>حضور</span><span><i class="legend-absent"></i>غياب</span></div></header><div class="trend-chart-wrap" data-trend-chart></div></article><article class="reports-panel distribution-panel"><header><div><h3>نسبة الحضور والغياب</h3><p>توزيع السجلات في الفترة المختارة</p></div></header><div class="attendance-donut-wrap"><div class="attendance-donut" data-donut><div><strong data-donut-rate>—</strong><small>نسبة الحضور</small></div></div></div><div class="donut-legend"><span><i class="legend-present"></i>حضور <b data-donut-present>0</b></span><span><i class="legend-absent"></i>غياب <b data-donut-absent>0</b></span></div><p class="reports-no-period-data" data-no-attendance hidden>لا توجد سجلات حضور لهذه الفترة.</p></article></section>
    <section class="reports-panel capacity-panel"><header><div><h3>إشغال الفصول</h3><p>عدد الأطفال المسجلين مقارنة بالسعة القصوى لكل فصل</p></div><span class="capacity-total" data-capacity-total></span></header><div class="capacity-list" data-capacity-list></div></section>
    <section class="reports-demographics"><div class="reports-section-title"><div><span>التوزيع الحالي</span><h2>الأطفال حسب النوع</h2></div></div><div class="demographics-layout"><article class="reports-panel demographics-chart"><div class="gender-donut" data-gender-donut><div><strong data-gender-total>—</strong><small>طفل</small></div></div><div class="gender-legend"><span><i class="legend-boys"></i>أولاد <b data-gender-boys>0</b></span><span><i class="legend-girls"></i>بنات <b data-gender-girls>0</b></span></div></article><div class="gender-metrics"><article class="gender-card boys"><span class="gender-icon">${icon('child')}</span><div><h3>الأولاد</h3><strong data-boys-count>0</strong><small data-boys-percent>0٪ من الأطفال</small><i><b data-boys-bar></b></i></div></article><article class="gender-card girls"><span class="gender-icon">${icon('child')}</span><div><h3>البنات</h3><strong data-girls-count>0</strong><small data-girls-percent>0٪ من الأطفال</small><i><b data-girls-bar></b></i></div></article></div></div></section>
    <div class="reports-toast" data-reports-toast role="status" aria-live="polite"></div>
  </div>`;
}

function lineChart(daily) {
  if (!daily.length) return `<div class="reports-chart-empty">${icon('chart')}<strong>لا توجد بيانات لهذه الفترة</strong><span>سجّل الحضور في صفحة الحضور والغياب لتظهر الاتجاهات هنا.</span><a href="/pages/attendance.html">الانتقال إلى الحضور</a></div>`;
  const width = 720;
  const height = 235;
  const left = 38;
  const right = 14;
  const top = 16;
  const bottom = 34;
  const max = Math.max(1, ...daily.flatMap((item) => [item.present, item.absent]));
  const x = (index) => daily.length === 1 ? (left + width - right) / 2 : left + index * ((width - left - right) / (daily.length - 1));
  const y = (value) => top + (max - value) / max * (height - top - bottom);
  const points = (key) => daily.map((item, index) => `${x(index).toFixed(1)},${y(item[key]).toFixed(1)}`).join(' ');
  const step = Math.max(1, Math.ceil(daily.length / 7));
  const horizontalGuides = [0, 0.5, 1].map((part) => {
    const gy = top + part * (height - top - bottom);
    const value = Math.round(max * (1 - part));
    return `<line x1="${left}" y1="${gy}" x2="${width - right}" y2="${gy}" class="chart-gridline"/><text x="${left - 8}" y="${gy + 4}" class="chart-axis-label" text-anchor="end">${number(value)}</text>`;
  }).join('');
  const xLabels = daily.map((item, index) => index % step === 0 || index === daily.length - 1 ? `<text x="${x(index)}" y="${height - 7}" class="chart-axis-label" text-anchor="middle">${formatDate(item.date)}</text>` : '').join('');
  const dots = (key, className) => daily.map((item, index) => `<circle cx="${x(index)}" cy="${y(item[key])}" r="3.5" class="${className}"><title>${formatDate(item.date)}: ${number(item[key])}</title></circle>`).join('');
  return `<div class="reports-svg-chart"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="مخطط الحضور والغياب اليومي">${horizontalGuides}<polyline points="${points('present')}" class="chart-line chart-line-present"/><polyline points="${points('absent')}" class="chart-line chart-line-absent"/>${dots('present', 'chart-dot chart-dot-present')}${dots('absent', 'chart-dot chart-dot-absent')}${xLabels}</svg></div>`;
}

function renderCapacity(classes) {
  const totalEnrolled = classes.reduce((sum, item) => sum + item.enrolled, 0);
  const totalCapacity = classes.reduce((sum, item) => sum + (Number(item.capacity) || 0), 0);
  document.querySelector('[data-capacity-total]').textContent = `${number(totalEnrolled)} من ${number(totalCapacity)} مقعد`;
  const list = document.querySelector('[data-capacity-list]');
  list.innerHTML = classes.map((item) => {
    const cap = Number(item.capacity) || 0;
    const percent = cap ? Math.min(100, Math.round(item.enrolled / cap * 100)) : 0;
    const periodCount = item.present + item.absent;
    return `<article class="capacity-row"><div class="capacity-row-heading"><div><strong>${escapeHTML(item.name)}</strong><small>${escapeHTML(item.stage || '')}</small></div><span><b>${number(item.enrolled)}</b> / ${number(cap)} طفل</span><em>${number(percent)}٪</em></div><div class="capacity-track"><i style="width:${percent}%"></i></div><small class="capacity-attendance-note">${periodCount ? `خلال الفترة: ${number(item.present)} حضور و${number(item.absent)} غياب` : 'لا توجد سجلات حضور لهذه الفترة'}</small></article>`;
  }).join('');
  list.hidden = classes.length === 0;
}

function renderData(data) {
  state.data = data;
  document.querySelector('[data-kpi="children"]').textContent = number(data.totalChildren);
  document.querySelector('[data-kpi="present"]').textContent = number(data.present);
  document.querySelector('[data-kpi="absent"]').textContent = number(data.absent);
  document.querySelector('[data-kpi="rate"]').textContent = data.attendanceRate === null ? '—' : `${number(data.attendanceRate)}٪`;
  document.querySelector('[data-range-label]').textContent = formattedRange();
  document.querySelector('[data-period-chip]').textContent = formattedRange();
  document.querySelector('[data-trend-chart]').innerHTML = lineChart(data.daily);
  const totalAttendance = data.present + data.absent;
  const rate = totalAttendance ? Math.round(data.present / totalAttendance * 100) : 0;
  document.querySelector('[data-donut-rate]').textContent = totalAttendance ? `${number(rate)}٪` : '—';
  document.querySelector('[data-donut-present]').textContent = number(data.present);
  document.querySelector('[data-donut-absent]').textContent = number(data.absent);
  document.querySelector('[data-donut]').style.setProperty('--present-share', `${rate}%`);
  document.querySelector('[data-no-attendance]').hidden = totalAttendance !== 0;
  renderCapacity(data.classes);
  const total = data.boys + data.girls;
  const boysShare = total ? Math.round(data.boys / total * 100) : 0;
  const girlsShare = total ? Math.round(data.girls / total * 100) : 0;
  document.querySelector('[data-gender-total]').textContent = number(total);
  document.querySelector('[data-gender-boys]').textContent = number(data.boys);
  document.querySelector('[data-gender-girls]').textContent = number(data.girls);
  document.querySelector('[data-boys-count]').textContent = number(data.boys);
  document.querySelector('[data-girls-count]').textContent = number(data.girls);
  document.querySelector('[data-boys-percent]').textContent = `${number(boysShare)}٪ من الأطفال`;
  document.querySelector('[data-girls-percent]').textContent = `${number(girlsShare)}٪ من الأطفال`;
  document.querySelector('[data-boys-bar]').style.width = `${boysShare}%`;
  document.querySelector('[data-girls-bar]').style.width = `${girlsShare}%`;
  document.querySelector('[data-gender-donut]').style.setProperty('--boys-share', `${boysShare}%`);
}

async function loadReport() {
  const button = document.querySelector('[data-apply]');
  if (state.loading) return;
  state.loading = true;
  button.disabled = true;
  button.querySelector('span').textContent = 'جارٍ تحديث التقرير';
  try {
    const data = await getReportData(state.startDate, state.endDate);
    renderData(data);
  } catch (error) {
    console.error('Could not load reports', error);
    document.querySelector('[data-filter-error]').textContent = 'تعذر تحميل التقرير. حاول مرة أخرى.';
    document.querySelector('[data-filter-error]').hidden = false;
  } finally {
    state.loading = false;
    button.disabled = false;
    button.querySelector('span').textContent = 'تطبيق الفترة';
  }
}

function initializePage() {
  initializeDashboardLayout();
  const startInput = document.querySelector('[data-start]');
  const endInput = document.querySelector('[data-end]');
  document.querySelector('[data-filter-form]').addEventListener('submit', async (event) => {
    event.preventDefault();
    const error = document.querySelector('[data-filter-error]');
    error.hidden = true;
    if (!startInput.value || !endInput.value || startInput.value > endInput.value) {
      error.textContent = 'تأكد أن تاريخ البداية لا يأتي بعد تاريخ النهاية.';
      error.hidden = false;
      return;
    }
    state.startDate = startInput.value;
    state.endDate = endInput.value;
    await loadReport();
  });
  document.querySelectorAll('[data-preset]').forEach((button) => button.addEventListener('click', async () => {
    const today = currentDate();
    state.endDate = today;
    state.startDate = button.dataset.preset === 'today' ? today : button.dataset.preset === 'week' ? weekStart() : monthStart();
    startInput.value = state.startDate;
    endInput.value = state.endDate;
    document.querySelectorAll('[data-preset]').forEach((item) => item.classList.toggle('active', item === button));
    await loadReport();
  }));
  document.querySelector('[data-print]').addEventListener('click', () => window.print());
}

async function start() {
  try {
    state.user = await getCurrentUser();
    state.role = normalizeRole(state.user.role);
    const allowed = canViewPage(state.role, 'reports');
    const content = allowed ? pageContent() : '<section class="reports-denied"><span>لا تملك صلاحية الوصول إلى التقارير</span><p>هذه الصفحة متاحة لمدير النظام فقط.</p><a href="/pages/dashboard.html">العودة إلى لوحة التحكم</a></section>';
    app.innerHTML = renderDashboardLayout({ user: state.user, date: new Date(), activePage: 'reports', content });
    initializeDashboardLayout();
    if (!allowed) return;
    initializePage();
    await loadReport();
  } catch (error) {
    console.error('Could not initialize reports page', error);
    app.innerHTML = '<main class="load-error"><h1>تعذر تحميل صفحة التقارير</h1><p>حاول تحديث الصفحة بعد قليل.</p><button onclick="location.reload()">إعادة المحاولة</button></main>';
  }
}

start();
